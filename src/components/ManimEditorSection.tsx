import React, { useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Code2,
  Copy,
  Film,
  Link2,
  Loader2,
  Play,
  Terminal,
  Upload,
} from 'lucide-react';
import { ManimClipItem, ManimQuality, VideoSourceType } from '../types/presentation';
import { saveAssetBlob } from '../utils/assetStore';
import { DEFAULT_MANIM_SCENE_CODE } from '../utils/manimLibraryStorage';

export interface VideoMediaPatch {
  sourceType?: VideoSourceType;
  src?: string;
  assetId?: string;
  filename?: string;
  fps?: number;
  manimCode?: string;
  manimQuality?: ManimQuality;
  manimClipName?: string;
}

interface ManimEditorSectionProps {
  sourceType: VideoSourceType;
  src?: string;
  assetId?: string;
  filename?: string;
  fps?: number;
  manimCode?: string;
  manimQuality?: ManimQuality;
  manimClipName?: string;
  onUpdate: (patch: VideoMediaPatch) => void;
  onSaveToManimLibrary?: (clip: Omit<ManimClipItem, 'id' | 'createdAt'>) => void;
}

const QUALITIES: { id: ManimQuality; label: string; hint: string }[] = [
  { id: 'low', label: '-ql (480p)', hint: 'Rápido' },
  { id: 'medium', label: '-qm (720p)', hint: 'Medio' },
  { id: 'high', label: '-qh (1080p)', hint: 'HD' },
];

export const ManimEditorSection: React.FC<ManimEditorSectionProps> = ({
  sourceType,
  src = '',
  assetId,
  filename = '',
  fps = 30,
  manimCode,
  manimQuality = 'low',
  manimClipName = '',
  onUpdate,
  onSaveToManimLibrary,
}) => {
  const [rendering, setRendering] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [renderLog, setRenderLog] = useState<string | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [cliFallback, setCliFallback] = useState<string | null>(null);
  const [copiedCli, setCopiedCli] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [clipNameDraft, setClipNameDraft] = useState(manimClipName || 'Clip Manim');
  const [clipTagsDraft, setClipTagsDraft] = useState('manim, animacion');
  const [savedClipNotice, setSavedClipNotice] = useState(false);

  const effectiveCode = manimCode ?? DEFAULT_MANIM_SCENE_CODE;
  const stopKeys = (e: React.KeyboardEvent) => e.stopPropagation();

  const handleLocalVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setRenderError(null);
    try {
      const saved = await saveAssetBlob(file, { name: file.name });
      onUpdate({
        sourceType: 'local',
        assetId: saved.assetId,
        src: '',
        filename: file.name,
      });
      setRenderLog(`Video guardado en IndexedDB (${file.name}).`);
    } catch (err) {
      setRenderError(err instanceof Error ? err.message : 'No se pudo almacenar el video local.');
    } finally {
      setUploading(false);
    }
  };

  const handleRenderManim = async () => {
    setRendering(true);
    setRenderError(null);
    setRenderLog(null);
    setCliFallback(null);

    try {
      const resp = await fetch('/api/manim/render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: effectiveCode,
          quality: manimQuality,
        }),
      });
      const data = await resp.json();

      if (!resp.ok || !data.ok) {
        setRenderError(data.error || 'Error al renderizar Manim.');
        if (data.cliCommand) {
          setCliFallback(String(data.cliCommand));
        }
        if (data.logs) {
          setRenderLog(String(data.logs));
        }
        return;
      }

      onUpdate({
        sourceType: 'manim',
        src: data.videoUrl,
        assetId: undefined,
        filename: `${data.hash?.slice(0, 10) || 'manim'}.mp4`,
        manimCode: effectiveCode,
        manimQuality,
      });
      setRenderLog(
        data.cached
          ? 'Clip recuperado desde caché SHA-256 (instantáneo).'
          : 'Renderizado Manim completado con keyframes intra-frame (FFmpeg -g 1).'
      );
    } catch (err) {
      setRenderError(
        err instanceof Error
          ? `No se pudo conectar con /api/manim/render: ${err.message}`
          : 'No se pudo conectar con el servidor local de render Manim.'
      );
    } finally {
      setRendering(false);
    }
  };

  const handleCommitSaveClip = () => {
    if (!onSaveToManimLibrary) return;
    const cleanName = clipNameDraft.trim() || 'Clip Manim';
    const tags = clipTagsDraft
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    onSaveToManimLibrary({
      name: cleanName,
      tags,
      code: effectiveCode,
      quality: manimQuality,
      cachedVideoUrl: src && src.startsWith('/api/manim/cache/') ? src : undefined,
      fps,
    });
    onUpdate({ manimClipName: cleanName });
    setSaveOpen(false);
    setSavedClipNotice(true);
    window.setTimeout(() => setSavedClipNotice(false), 2400);
  };

  return (
    <div className="space-y-2.5">
      {/* 3 Production Video Sources: Manim, Local File, URL */}
      <div className="grid grid-cols-3 gap-1">
        {(
          [
            { id: 'manim', label: 'Manim', icon: <Code2 className="w-3 h-3" /> },
            { id: 'local', label: 'Archivo', icon: <Upload className="w-3 h-3" /> },
            { id: 'url', label: 'URL', icon: <Link2 className="w-3 h-3" /> },
          ] as { id: VideoSourceType; label: string; icon: React.ReactNode }[]
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onUpdate({ sourceType: item.id })}
            className={
              sourceType === item.id
                ? 'inline-flex items-center justify-center gap-1 py-1.5 text-[11px] font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer'
                : 'inline-flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium rounded-md border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer'
            }
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {/* FPS selector for exact frame-by-frame stepping */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-medium text-neutral-500 dark:text-neutral-400">
          Cadencia frame-by-frame
        </span>
        <div className="inline-flex items-center gap-1">
          {[30, 60].map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => onUpdate({ fps: val })}
              className={
                fps === val
                  ? 'px-2 py-0.5 text-[10px] font-mono font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer'
                  : 'px-2 py-0.5 text-[10px] font-mono rounded border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer'
              }
            >
              {val} fps
            </button>
          ))}
        </div>
      </div>

      {/* SOURCE 1: LOCAL FILE -> IndexedDB */}
      {sourceType === 'local' && (
        <div className="space-y-1.5 p-2 rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a]">
          <label className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-[11px] font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:opacity-90 cursor-pointer">
            {uploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Film className="w-3.5 h-3.5" />
            )}
            <span>{uploading ? 'Guardando en IndexedDB…' : 'Cargar .mp4 / .webm local'}</span>
            <input
              type="file"
              accept="video/mp4,video/webm,video/*"
              onChange={handleLocalVideoUpload}
              className="hidden"
            />
          </label>
          <p className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
            {assetId
              ? `Activo IndexedDB: ${filename || assetId}`
              : 'Se almacena localmente en IndexedDB para mantener el JSON ligero.'}
          </p>
        </div>
      )}

      {/* SOURCE 2: DIRECT URL */}
      {sourceType === 'url' && (
        <div className="space-y-1">
          <label className="text-[10px] font-medium text-neutral-500 dark:text-neutral-400">
            URL directa de video (.mp4 / .webm)
          </label>
          <input
            type="url"
            value={src}
            onKeyDown={stopKeys}
            onChange={(e) =>
              onUpdate({
                sourceType: 'url',
                src: e.target.value,
                assetId: undefined,
                filename: e.target.value.split('/').pop() || 'remote_video.mp4',
              })
            }
            placeholder="https://servidor.com/animacion.mp4"
            className="w-full px-2 py-1.5 text-[11px] font-mono rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-neutral-500"
          />
        </div>
      )}

      {/* SOURCE 3: MANIM PYTHON EDITOR + LOCAL RENDER */}
      {sourceType === 'manim' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] font-medium text-neutral-500 dark:text-neutral-400">
              Calidad Manim
            </span>
            <div className="inline-flex items-center gap-1">
              {QUALITIES.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onUpdate({ manimQuality: q.id })}
                  title={q.hint}
                  className={
                    manimQuality === q.id
                      ? 'px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer'
                      : 'px-1.5 py-0.5 text-[10px] font-mono rounded border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer'
                  }
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          <textarea
            value={effectiveCode}
            onKeyDown={stopKeys}
            onChange={(e) => onUpdate({ manimCode: e.target.value })}
            rows={8}
            spellCheck={false}
            placeholder="from manim import *..."
            className="w-full px-2.5 py-2 text-[11px] font-mono leading-relaxed rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-950 text-neutral-100 focus:outline-none focus:border-neutral-500 resize-y"
          />

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={rendering}
              onClick={handleRenderManim}
              className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-[11px] font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {rendering ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>{rendering ? 'Renderizando…' : 'Renderizar'}</span>
            </button>

            {onSaveToManimLibrary && (
              <button
                type="button"
                onClick={() => {
                  setClipNameDraft(manimClipName || 'Clip Manim');
                  setSaveOpen((v) => !v);
                }}
                className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-[11px] font-medium rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>Guardar clip</span>
              </button>
            )}
          </div>

          {saveOpen && (
            <div className="p-2 rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] space-y-1.5">
              <input
                type="text"
                value={clipNameDraft}
                onKeyDown={stopKeys}
                onChange={(e) => setClipNameDraft(e.target.value)}
                placeholder="Nombre del clip Manim"
                className="w-full px-2 py-1 text-[11px] rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0e0e10] text-neutral-900 dark:text-neutral-100"
              />
              <input
                type="text"
                value={clipTagsDraft}
                onKeyDown={stopKeys}
                onChange={(e) => setClipTagsDraft(e.target.value)}
                placeholder="Etiquetas separadas por coma (ej: algebra, vectores)"
                className="w-full px-2 py-1 text-[11px] rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0e0e10] text-neutral-900 dark:text-neutral-100"
              />
              <div className="flex justify-end gap-1">
                <button
                  type="button"
                  onClick={() => setSaveOpen(false)}
                  className="px-2 py-1 text-[10px] rounded border border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleCommitSaveClip}
                  className="px-2.5 py-1 text-[10px] font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer"
                >
                  Guardar en Biblioteca
                </button>
              </div>
            </div>
          )}

          {savedClipNotice && (
            <div className="px-2.5 py-1.5 text-[11px] rounded-md border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
              Clip guardado en Biblioteca → Clips Manim.
            </div>
          )}
        </div>
      )}

      {/* Render / Upload feedback & CLI fallback */}
      {renderLog && !renderError && (
        <div className="px-2.5 py-1.5 text-[10px] rounded-md border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 whitespace-pre-wrap break-words">
          {renderLog}
        </div>
      )}

      {renderError && (
        <div className="p-2.5 rounded-md border border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200 space-y-1.5">
          <p className="text-[11px] font-medium leading-snug">{renderError}</p>
          {cliFallback && (
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider opacity-80">
                  <Terminal className="w-3 h-3" />
                  Comando CLI local
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(cliFallback).catch(() => {});
                    setCopiedCli(true);
                    window.setTimeout(() => setCopiedCli(false), 1800);
                  }}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold rounded bg-black/15 dark:bg-white/10 hover:opacity-85 cursor-pointer"
                >
                  {copiedCli ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedCli ? 'Copiado' : 'Copiar'}</span>
                </button>
              </div>
              <pre className="p-2 rounded bg-neutral-950 text-neutral-100 text-[10px] font-mono overflow-x-auto whitespace-pre-wrap break-all">
                {cliFallback}
              </pre>
            </div>
          )}
          {renderLog && (
            <pre className="max-h-24 overflow-y-auto p-1.5 rounded bg-black/20 text-[10px] font-mono whitespace-pre-wrap break-words">
              {renderLog}
            </pre>
          )}
        </div>
      )}
    </div>
  );
};
