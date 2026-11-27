import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { execFile } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import type { IncomingMessage, ServerResponse } from 'http';
import path from 'path';
import { promisify } from 'util';
import { defineConfig, type Plugin } from 'vite';
import { wsSyncPlugin } from './vite-plugins/wsSyncPlugin';

const execFileAsync = promisify(execFile);

const MANIM_CACHE_DIR = path.resolve(import.meta.dirname, '.manim-cache');
const KROMA_DATA_DIR = path.resolve(import.meta.dirname, '.kroma-data');
const KROMA_SESSION_FILE = path.resolve(KROMA_DATA_DIR, 'session.json');
const MAX_MANIM_BODY_BYTES = 128 * 1024;
const MAX_STORAGE_BODY_BYTES = 16 * 1024 * 1024;
const ALLOWED_QUALITIES = new Set(['low', 'medium', 'high']);

const QUALITY_CONFIG: Record<
  'low' | 'medium' | 'high',
  { flag: string; fps: number; label: string }
> = {
  low: { flag: '-ql', fps: 30, label: '480p30' },
  medium: { flag: '-qm', fps: 30, label: '720p30' },
  high: { flag: '-qh', fps: 60, label: '1080p60' },
};

function readJsonBody(
  req: IncomingMessage,
  maxBytes = MAX_MANIM_BODY_BYTES
): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(
          new Error(`El cuerpo de la solicitud excede el límite de ${Math.round(maxBytes / 1024)} KB.`)
        );
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        const parsed = raw ? (JSON.parse(raw) as unknown) : {};
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(new Error('El cuerpo JSON debe ser un objeto válido.'));
          return;
        }
        resolve(parsed as Record<string, unknown>);
      } catch {
        reject(new Error('JSON inválido en la solicitud.'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, data: Record<string, unknown>) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function extractSafeSceneName(code: string, preferred?: string): string {
  if (preferred && /^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(preferred.trim())) {
    return preferred.trim();
  }
  const match = code.match(
    /class\s+([A-Za-z_][A-Za-z0-9_]{0,63})\s*\(\s*(?:[A-Za-z0-9_.]*Scene[A-Za-z0-9_]*)\s*\)/
  );
  return match ? match[1] : 'KromaScene';
}

function findFirstMp4Recursive(dir: string): string | null {
  if (!fs.existsSync(dir)) return null;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findFirstMp4Recursive(full);
      if (found) return found;
    } else if (entry.isFile() && entry.name.endsWith('.mp4')) {
      return full;
    }
  }
  return null;
}

function manimRenderPlugin(): Plugin {
  return {
    name: 'kroma-manim-local-renderer',
    configureServer(server) {
      // Serve cached intra-frame MP4 files with HTTP Range support for instant seeking
      server.middlewares.use('/api/manim/cache', (req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          next();
          return;
        }
        const rawName = (req.url || '').split('?')[0].replace(/^\/+/, '');
        if (!/^[a-f0-9]{16,64}\.mp4$/.test(rawName)) {
          sendJson(res, 400, { ok: false, error: 'Nombre de clip inválido.' });
          return;
        }
        const resolved = path.resolve(MANIM_CACHE_DIR, rawName);
        if (!resolved.startsWith(MANIM_CACHE_DIR + path.sep) || !fs.existsSync(resolved)) {
          sendJson(res, 404, { ok: false, error: 'Clip no encontrado en caché.' });
          return;
        }

        const stat = fs.statSync(resolved);
        const fileSize = stat.size;
        const rangeHeader = req.headers.range;

        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');

        if (rangeHeader) {
          const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader);
          if (!match) {
            res.statusCode = 416;
            res.setHeader('Content-Range', `bytes */${fileSize}`);
            res.end();
            return;
          }
          const start = parseInt(match[1], 10);
          const end = match[2] ? Math.min(parseInt(match[2], 10), fileSize - 1) : fileSize - 1;
          if (start >= fileSize || start > end) {
            res.statusCode = 416;
            res.setHeader('Content-Range', `bytes */${fileSize}`);
            res.end();
            return;
          }
          res.statusCode = 206;
          res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
          res.setHeader('Content-Length', end - start + 1);
          if (req.method === 'HEAD') {
            res.end();
            return;
          }
          fs.createReadStream(resolved, { start, end }).pipe(res);
          return;
        }

        res.statusCode = 200;
        res.setHeader('Content-Length', fileSize);
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        fs.createReadStream(resolved).pipe(res);
      });

      // Compile Manim Python Scene -> intra-frame MP4 cached by SHA-256 hash
      server.middlewares.use('/api/manim/render', async (req, res, next) => {
        if (req.method !== 'POST') {
          next();
          return;
        }

        try {
          const body = await readJsonBody(req);
          const code = typeof body.code === 'string' ? body.code.trim() : '';
          const rawQuality = typeof body.quality === 'string' ? body.quality : 'low';
          const quality: 'low' | 'medium' | 'high' = ALLOWED_QUALITIES.has(rawQuality)
            ? (rawQuality as 'low' | 'medium' | 'high')
            : 'low';
          const preferredScene = typeof body.sceneName === 'string' ? body.sceneName : undefined;

          if (!code) {
            sendJson(res, 400, { ok: false, error: 'El código Python de Manim está vacío.' });
            return;
          }

          const sceneName = extractSafeSceneName(code, preferredScene);
          const qCfg = QUALITY_CONFIG[quality];
          const hash = crypto
            .createHash('sha256')
            .update(`${quality}|${sceneName}|${code}`)
            .digest('hex')
            .slice(0, 32);

          fs.mkdirSync(MANIM_CACHE_DIR, { recursive: true });
          const finalMp4 = path.resolve(MANIM_CACHE_DIR, `${hash}.mp4`);
          if (!finalMp4.startsWith(MANIM_CACHE_DIR + path.sep)) {
            sendJson(res, 400, { ok: false, error: 'Ruta de caché inválida.' });
            return;
          }

          const publicUrl = `/api/manim/cache/${hash}.mp4`;
          const cliCommand = `manim ${qCfg.flag} --fps ${qCfg.fps} scene.py ${sceneName} && ffmpeg -y -i media/videos/scene/*/ ${sceneName}.mp4 -c:v libx264 -g 1 -keyint_min 1 -pix_fmt yuv420p -movflags +faststart ${hash}.mp4`;

          if (fs.existsSync(finalMp4)) {
            sendJson(res, 200, {
              ok: true,
              cached: true,
              hash,
              url: publicUrl,
              fps: qCfg.fps,
              sceneName,
              logs: `Recuperado al instante desde caché local (.manim-cache/${hash}.mp4).`,
            });
            return;
          }

          const tmpWorkDir = path.resolve(MANIM_CACHE_DIR, `tmp-${hash}-${Date.now()}`);
          fs.mkdirSync(tmpWorkDir, { recursive: true });
          const tmpPyPath = path.join(tmpWorkDir, 'scene.py');
          const mediaDir = path.join(tmpWorkDir, 'media');
          fs.writeFileSync(tmpPyPath, code, 'utf8');

          const logs: string[] = [];
          try {
            const manimArgs = [
              qCfg.flag,
              '--fps',
              String(qCfg.fps),
              '--format=mp4',
              '--media_dir',
              mediaDir,
              tmpPyPath,
              sceneName,
            ];
            const { stdout, stderr } = await execFileAsync('manim', manimArgs, {
              cwd: tmpWorkDir,
              timeout: 120000,
              maxBuffer: 8 * 1024 * 1024,
            });
            if (stdout) logs.push(stdout.trim());
            if (stderr) logs.push(stderr.trim());

            const renderedMp4 = findFirstMp4Recursive(mediaDir);
            if (!renderedMp4) {
              sendJson(res, 200, {
                ok: false,
                error: `Manim finalizó pero no generó ningún .mp4 para la clase "${sceneName}". Verifica el nombre de la clase Scene.`,
                logs: logs.join('\n'),
                command: cliCommand,
              });
              return;
            }

            // Intra-frame optimization with FFmpeg (-g 1 -keyint_min 1 -movflags +faststart) for instant frame-by-frame stepping
            try {
              const ffArgs = [
                '-y',
                '-i',
                renderedMp4,
                '-c:v',
                'libx264',
                '-g',
                '1',
                '-keyint_min',
                '1',
                '-pix_fmt',
                'yuv420p',
                '-movflags',
                '+faststart',
                '-an',
                finalMp4,
              ];
              await execFileAsync('ffmpeg', ffArgs, { timeout: 60000 });
              logs.push('FFmpeg intra-frame (-g 1 +faststart) aplicado correctamente.');
            } catch {
              // Fallback: copy Manim's raw MP4 directly if ffmpeg is unavailable
              fs.copyFileSync(renderedMp4, finalMp4);
              logs.push('FFmpeg no disponible; se guardó el MP4 directo de Manim.');
            }

            sendJson(res, 200, {
              ok: true,
              cached: false,
              hash,
              url: publicUrl,
              fps: qCfg.fps,
              sceneName,
              logs: logs.filter(Boolean).join('\n').slice(-4000),
            });
          } catch (err: unknown) {
            const e = err as NodeJS.ErrnoException & { stdout?: string; stderr?: string };
            if (e.code === 'ENOENT') {
              sendJson(res, 200, {
                ok: false,
                missingManim: true,
                error:
                  'Manim no está instalado en este servidor. Ejecuta el comando localmente y sube el .mp4 resultante o instala Manim en tu entorno local.',
                command: `manim ${qCfg.flag} --fps ${qCfg.fps} scene.py ${sceneName}`,
                ffmpegCommand: `ffmpeg -y -i ${sceneName}.mp4 -c:v libx264 -g 1 -keyint_min 1 -pix_fmt yuv420p -movflags +faststart ${sceneName}_intra.mp4`,
                logs: 'CLI "manim" no encontrado en PATH.',
              });
              return;
            }
            const errLogs = [e.stdout, e.stderr, e.message].filter(Boolean).join('\n');
            sendJson(res, 200, {
              ok: false,
              error: 'Error al compilar la escena con Manim.',
              logs: errLogs.slice(-4000),
              command: `manim ${qCfg.flag} --fps ${qCfg.fps} scene.py ${sceneName}`,
            });
          } finally {
            try {
              fs.rmSync(tmpWorkDir, { recursive: true, force: true });
            } catch {
              // Ignore temp cleanup errors
            }
          }
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Error procesando solicitud.';
          sendJson(res, 400, { ok: false, error: message });
        }
      });
    },
  };
}

function diskStoragePlugin(): Plugin {
  return {
    name: 'kroma-disk-storage',
    configureServer(server) {
      server.middlewares.use('/api/storage/session', async (req, res, next) => {
        if (req.method === 'GET') {
          try {
            if (!fs.existsSync(KROMA_SESSION_FILE)) {
              sendJson(res, 200, { ok: true, exists: false, data: null });
              return;
            }
            const raw = fs.readFileSync(KROMA_SESSION_FILE, 'utf8');
            const parsed = JSON.parse(raw) as unknown;
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
              sendJson(res, 200, { ok: true, exists: false, data: null });
              return;
            }
            sendJson(res, 200, {
              ok: true,
              exists: true,
              data: parsed as Record<string, unknown>,
            });
          } catch {
            sendJson(res, 200, { ok: true, exists: false, data: null });
          }
          return;
        }

        if (req.method === 'POST') {
          try {
            const body = await readJsonBody(req, MAX_STORAGE_BODY_BYTES);
            if (!Array.isArray(body.decks) || body.decks.length === 0) {
              sendJson(res, 400, { ok: false, error: 'Payload de sesión inválido: falta decks.' });
              return;
            }
            fs.mkdirSync(KROMA_DATA_DIR, { recursive: true });
            const tmpFile = path.resolve(
              KROMA_DATA_DIR,
              `session.${process.pid}.${Date.now()}.tmp`
            );
            fs.writeFileSync(tmpFile, JSON.stringify(body), 'utf8');
            fs.renameSync(tmpFile, KROMA_SESSION_FILE);
            sendJson(res, 200, {
              ok: true,
              updatedAt: typeof body.updatedAt === 'number' ? body.updatedAt : Date.now(),
            });
          } catch (err: unknown) {
            const message =
              err instanceof Error ? err.message : 'Error guardando sesión en disco.';
            sendJson(res, 400, { ok: false, error: message });
          }
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      diskStoragePlugin(),
      manimRenderPlugin(),
      wsSyncPlugin(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      host: true,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
