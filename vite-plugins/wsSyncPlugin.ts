import type { IncomingMessage, ServerResponse } from 'http';
import type { Duplex } from 'stream';
import type { Plugin } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';

interface CachedAssetEntry {
  buffer: Buffer;
  contentType: string;
  updatedAt: number;
}

const MAX_SINGLE_ASSET_BYTES = 96 * 1024 * 1024; // 96 MB per video/image asset
const MAX_TOTAL_CACHE_BYTES = 384 * 1024 * 1024; // 384 MB in-memory cap
const SAFE_ASSET_ID_RE = /^[A-Za-z0-9._-]{3,128}$/;

function sendJson(res: ServerResponse, status: number, payload: Record<string, unknown>) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function readRawBody(req: IncomingMessage, maxBytes: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('ASSET_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function isWsSyncUpgradeUrl(url: string | undefined): boolean {
  if (!url) return false;
  return url === '/ws-sync' || url.startsWith('/ws-sync?') || url.startsWith('/ws-sync/');
}

/**
 * Modular Vite dev-server plugin providing:
 * 1. Ultra-low-latency raw WebSocket relay at `/ws-sync` without interfering with Vite HMR.
 * 2. In-memory binary asset sync endpoints (`POST/GET/HEAD /api/sync-assets/:assetId`)
 *    so IndexedDB images/videos from the host PC load seamlessly on LAN mobile clients.
 */
export function wsSyncPlugin(): Plugin {
  return {
    name: 'kroma-ws-sync-plugin',
    configureServer(server) {
      const wss = new WebSocketServer({ noServer: true });
      const assetStore = new Map<string, CachedAssetEntry>();
      let totalCacheBytes = 0;

      const evictIfNeeded = (incomingBytes: number) => {
        if (totalCacheBytes + incomingBytes <= MAX_TOTAL_CACHE_BYTES) return;
        const entries = Array.from(assetStore.entries()).sort(
          (a, b) => a[1].updatedAt - b[1].updatedAt
        );
        for (const [id, entry] of entries) {
          if (totalCacheBytes + incomingBytes <= MAX_TOTAL_CACHE_BYTES) break;
          assetStore.delete(id);
          totalCacheBytes = Math.max(0, totalCacheBytes - entry.buffer.length);
        }
      };

      // Raw broadcast relay: never parses or mutates high-frequency drawing/laser/camera frames
      wss.on('connection', (ws: WebSocket) => {
        ws.on('message', (data, isBinary) => {
          wss.clients.forEach((client) => {
            if (client !== ws && client.readyState === WebSocket.OPEN) {
              try {
                client.send(data, { binary: isBinary });
              } catch {
                // Ignore transient send failures on closing sockets
              }
            }
          });
        });

        ws.on('error', () => {
          // Swallow client socket errors so abrupt mobile disconnects never crash Vite
        });
      });

      const handleUpgrade = (req: IncomingMessage, socket: Duplex, head: Buffer) => {
        if (!isWsSyncUpgradeUrl(req.url)) {
          // Leave Vite HMR and all other upgrade paths completely untouched
          return;
        }
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
      };

      server.httpServer?.on('upgrade', handleUpgrade);
      server.httpServer?.once('close', () => {
        server.httpServer?.off('upgrade', handleUpgrade);
        assetStore.clear();
        totalCacheBytes = 0;
        wss.close();
      });

      // Lightweight HTTP middleware for IndexedDB -> LAN binary asset synchronization
      server.middlewares.use('/api/sync-assets', async (req, res, next) => {
        const rawPath = (req.url || '').split('?')[0].replace(/^\/+/, '');
        const assetId = decodeURIComponent(rawPath);

        if (!assetId || !SAFE_ASSET_ID_RE.test(assetId)) {
          sendJson(res, 400, { ok: false, error: 'assetId inválido.' });
          return;
        }

        if (req.method === 'HEAD') {
          const existing = assetStore.get(assetId);
          if (!existing) {
            res.statusCode = 404;
            res.end();
            return;
          }
          res.statusCode = 200;
          res.setHeader('Content-Type', existing.contentType);
          res.setHeader('Content-Length', existing.buffer.length);
          res.setHeader('Cache-Control', 'public, max-age=3600');
          res.end();
          return;
        }

        if (req.method === 'GET') {
          const entry = assetStore.get(assetId);
          if (!entry) {
            res.statusCode = 404;
            res.end();
            return;
          }

          entry.updatedAt = Date.now();
          const totalSize = entry.buffer.length;
          const rangeHeader = req.headers.range;

          res.setHeader('Content-Type', entry.contentType);
          res.setHeader('Accept-Ranges', 'bytes');
          res.setHeader('Cache-Control', 'public, max-age=3600');

          if (rangeHeader) {
            const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader);
            if (!match) {
              res.statusCode = 416;
              res.setHeader('Content-Range', `bytes */${totalSize}`);
              res.end();
              return;
            }
            const start = parseInt(match[1], 10);
            const end = match[2] ? Math.min(parseInt(match[2], 10), totalSize - 1) : totalSize - 1;
            if (start >= totalSize || start > end) {
              res.statusCode = 416;
              res.setHeader('Content-Range', `bytes */${totalSize}`);
              res.end();
              return;
            }
            const slice = entry.buffer.subarray(start, end + 1);
            res.statusCode = 206;
            res.setHeader('Content-Range', `bytes ${start}-${end}/${totalSize}`);
            res.setHeader('Content-Length', slice.length);
            res.end(slice);
            return;
          }

          res.statusCode = 200;
          res.setHeader('Content-Length', totalSize);
          res.end(entry.buffer);
          return;
        }

        if (req.method === 'POST') {
          try {
            const buffer = await readRawBody(req, MAX_SINGLE_ASSET_BYTES);
            const rawContentType = req.headers['content-type'];
            const contentType =
              typeof rawContentType === 'string' && rawContentType.trim()
                ? rawContentType.split(';')[0].trim()
                : 'application/octet-stream';

            const prev = assetStore.get(assetId);
            if (prev) {
              totalCacheBytes = Math.max(0, totalCacheBytes - prev.buffer.length);
            }
            evictIfNeeded(buffer.length);

            assetStore.set(assetId, {
              buffer,
              contentType,
              updatedAt: Date.now(),
            });
            totalCacheBytes += buffer.length;

            sendJson(res, 200, { ok: true, assetId, bytes: buffer.length });
          } catch (err) {
            const isTooLarge = err instanceof Error && err.message === 'ASSET_TOO_LARGE';
            sendJson(res, isTooLarge ? 413 : 400, {
              ok: false,
              error: isTooLarge
                ? 'El archivo supera el límite de 96 MB.'
                : 'No se pudo almacenar el activo binario.',
            });
          }
          return;
        }

        next();
      });
    },
  };
}
