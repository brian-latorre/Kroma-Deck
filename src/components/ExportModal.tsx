import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileDown,
  Film,
  FolderOpen,
  Loader2,
  Presentation,
  Printer,
  Terminal,
  X,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import {
  Deck,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  ProjectIdentity,
  StyleVariant,
  ThemeMode,
  WhiteboardSheet,
} from '../types/presentation';
import {
  ExportPage,
  buildExportPages,
  cloneAndInlineCssForExport,
} from '../utils/pdfExportHelper';
import { sanitizeSlideForExport } from '../utils/slideSteps';
import { renderStrokeElement } from './AnnotationLayer';
import { resolveCustomTokenStyle } from './SlideBackdropLayer';
import { SlideRenderer } from './SlideRenderer';

export type ExportModalMode = 'pdf' | 'video';

interface ExportModalProps {
  open: boolean;
  mode: ExportModalMode;
  deck: Deck;
  theme: ThemeMode;
  variant: StyleVariant;
  identity: ProjectIdentity;
  whiteboardsBySlide?: Record<string, WhiteboardSheet[]>;
  onTriggerPdfPrint: (outputName: string) => void;
  onClose: () => void;
}

function sanitizeFileSlug(raw: string): string {
  return (
    raw
      .trim()
      .replace(/[<>:"/\\|?*]+/g, '')
      .replace(/\s+/g, '-')
      .slice(0, 80) || 'presentacion-16-9'
  );
}

function waitForPaint(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.setTimeout(resolve, 90);
      });
    });
  });
}

interface SaveFilePickerOptions {
  suggestedName?: string;
  types?: { description: string; accept: Record<string, string[]> }[];
}

interface FileSystemWritableFileStream {
  write: (data: Blob) => Promise<void>;
  close: () => Promise<void>;
}

interface FileSystemFileHandle {
  createWritable: () => Promise<FileSystemWritableFileStream>;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  mode,
  deck,
  theme,
  variant,
  identity,
  whiteboardsBySlide,
  onTriggerPdfPrint,
  onClose,
}) => {
  const [folderName, setFolderName] = useState<string>(deck.title);
  const [resolution, setResolution] = useState<'1080p' | '720p'>('1080p');
  const [fps, setFps] = useState<30 | 60>(60);
  const [rangeStart, setRangeStart] = useState<number>(1);
  const [rangeEnd, setRangeEnd] = useState<number>(deck.slides.length);
  const [copiedConfig, setCopiedConfig] = useState<boolean>(false);

  // Direct PDF generation state
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);
  const [pdfProgress, setPdfProgress] = useState<{ current: number; total: number }>({
    current: 0,
    total: 0,
  });
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [renderPageState, setRenderPageState] = useState<ExportPage | null>(null);
  const offscreenRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      setFolderName(deck.title);
      setRangeStart(1);
      setRangeEnd(deck.slides.length);
      setPdfError(null);
    }
  }, [open, deck.id, deck.title, deck.slides.length]);

  const exportPages = useMemo(
    () => buildExportPages(deck, whiteboardsBySlide),
    [deck, whiteboardsBySlide]
  );

  const savedWhiteboardCount = useMemo(
    () => exportPages.filter((p) => p.kind === 'whiteboard').length,
    [exportPages]
  );

  const safeStart = Math.max(1, Math.min(deck.slides.length, rangeStart));
  const safeEnd = Math.max(safeStart, Math.min(deck.slides.length, rangeEnd));

  const remotionRenderConfig = useMemo(() => {
    const selectedSlides = deck.slides
      .slice(safeStart - 1, safeEnd)
      .map((s) => sanitizeSlideForExport(s));
    const width = resolution === '1080p' ? 1920 : 1280;
    const height = resolution === '1080p' ? 1080 : 720;
    const slug = sanitizeFileSlug(folderName || deck.title);

    return {
      engine: 'remotion-on-demand',
      outputPath: `exports/${slug}/${slug}-${resolution}-${fps}fps.mp4`,
      compositionId: 'KromaDeckVideo',
      renderOptions: {
        width,
        height,
        fps,
        codec: 'h264',
        pixelFormat: 'yuv420p',
      },
      designLayers: {
        theme,
        variant,
        identity,
      },
      slideRange: {
        from: safeStart,
        to: safeEnd,
        count: selectedSlides.length,
      },
      deckSnapshot: {
        id: deck.id,
        title: deck.title,
        slides: selectedSlides,
      },
    };
  }, [deck, folderName, resolution, fps, safeStart, safeEnd, theme, variant, identity]);

  if (!open) return null;

  const handleDirectPdfDownload = async () => {
    if (exportingPdf) return;
    setPdfError(null);
    setExportingPdf(true);
    const total = exportPages.length;
    setPdfProgress({ current: 0, total });

    const filename = `${sanitizeFileSlug(folderName || deck.title)}.pdf`;

    try {
      if (document.fonts && document.fonts.ready) {
        await Promise.race([
          document.fonts.ready,
          new Promise<void>((resolve) => window.setTimeout(resolve, 1500)),
        ]);
      }

      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'px',
        format: [LOGICAL_WIDTH, LOGICAL_HEIGHT],
        hotfixes: ['px_scaling'],
      });

      for (let i = 0; i < total; i++) {
        const page = exportPages[i];
        setPdfProgress({ current: i + 1, total });
        setRenderPageState(page);

        await waitForPaint();

        const node = offscreenRef.current;
        if (!node) {
          throw new Error('No se pudo inicializar el lienzo off-screen 1920×1080.');
        }

        const keyframe = page.kind === 'slide' ? page.keyframe : 100;
        const { clone, cleanup } = cloneAndInlineCssForExport(node, keyframe);

        let dataUrl: string;
        try {
          dataUrl = await toPng(clone, {
            width: LOGICAL_WIDTH,
            height: LOGICAL_HEIGHT,
            pixelRatio: 1.25,
            cacheBust: true,
          });
        } finally {
          cleanup();
        }

        if (i > 0) {
          pdf.addPage([LOGICAL_WIDTH, LOGICAL_HEIGHT], 'landscape');
        }
        pdf.addImage(dataUrl, 'PNG', 0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT, undefined, 'FAST');
      }

      const pdfBlob = pdf.output('blob');
      const winWithPicker = window as Window & {
        showSaveFilePicker?: (opts: SaveFilePickerOptions) => Promise<FileSystemFileHandle>;
      };

      let savedViaPicker = false;
      if (typeof winWithPicker.showSaveFilePicker === 'function') {
        try {
          const handle = await winWithPicker.showSaveFilePicker({
            suggestedName: filename,
            types: [
              {
                description: 'Documento PDF (16:9)',
                accept: { 'application/pdf': ['.pdf'] },
              },
            ],
          });
          const writable = await handle.createWritable();
          await writable.write(pdfBlob);
          await writable.close();
          savedViaPicker = true;
        } catch (pickerErr) {
          const errName = pickerErr instanceof Error ? pickerErr.name : '';
          if (errName === 'AbortError') {
            setRenderPageState(null);
            setExportingPdf(false);
            return;
          }
        }
      }

      if (!savedViaPicker) {
        const url = URL.createObjectURL(pdfBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      }

      setRenderPageState(null);
      setExportingPdf(false);
      onClose();
    } catch (err) {
      setRenderPageState(null);
      setExportingPdf(false);
      setPdfError(
        err instanceof Error
          ? `No se pudo generar el PDF directo: ${err.message}. Puedes usar "Imprimir PDF vectorial".`
          : 'No se pudo generar el PDF directo. Usa "Imprimir PDF vectorial" como alternativa.'
      );
    }
  };

  const handleCopyRemotionConfig = () => {
    const serialized = JSON.stringify(remotionRenderConfig, null, 2);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(serialized).catch(() => {});
    }
    setCopiedConfig(true);
    window.setTimeout(() => setCopiedConfig(false), 2200);
  };

  const handleDownloadRemotionConfig = () => {
    const serialized = JSON.stringify(remotionRenderConfig, null, 2);
    const blob = new Blob([serialized], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFileSlug(folderName || deck.title)}-remotion.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const inputClass =
    'w-full px-3 py-2 text-xs rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#17171a] text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-neutral-500';

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'pdf' ? 'Exportar PDF 16:9' : 'Exportar Video MP4'}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-5"
        onClick={() => {
          if (!exportingPdf) onClose();
        }}
      >
        <div
          className="w-full max-w-xl rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121214] shadow-2xl flex flex-col overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center border border-neutral-200 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-100">
                {mode === 'pdf' ? <FileDown className="w-4 h-4" /> : <Film className="w-4 h-4" />}
              </div>
              <div>
                <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  {mode === 'pdf' ? 'Exportar PDF (16:9)' : 'Exportar Video (.mp4)'}
                </h2>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  {mode === 'pdf'
                    ? 'Colores CSS resueltos en línea · 1920×1080 congelado en pdfKeyframe'
                    : 'Compilación on-demand mediante Remotion sin costo en la nube'}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={exportingPdf}
              onClick={onClose}
              aria-label="Cerrar exportación"
              className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-40 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="p-5 space-y-4 max-h-[72vh] overflow-y-auto overflow-x-hidden admin-scroll">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                <FolderOpen className="w-3.5 h-3.5 text-neutral-500" />
                <span>Nombre del archivo / presentación</span>
              </label>
              <input
                type="text"
                value={folderName}
                disabled={exportingPdf}
                onKeyDown={(e) => e.stopPropagation()}
                onChange={(e) => setFolderName(e.target.value)}
                placeholder="Ej. Arquitectura-Sistemas-2026"
                className={inputClass}
              />
            </div>

            {mode === 'pdf' ? (
              <>
                <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#0e0e10] p-3 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-neutral-700 dark:text-neutral-300">
                    <span>
                      Páginas incluidas ({exportPages.length}
                      {savedWhiteboardCount > 0
                        ? ` · ${deck.slides.length} slides + ${savedWhiteboardCount} pizarra${savedWhiteboardCount > 1 ? 's' : ''}`
                        : ''}
                      )
                    </span>
                    <span className="font-mono text-neutral-500 dark:text-neutral-400">
                      pdfKeyframe
                    </span>
                  </div>
                  <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1 admin-scroll">
                    {exportPages.map((page, pageIdx) => (
                      <div
                        key={page.id}
                        className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded bg-white dark:bg-[#17171a] border border-neutral-200/80 dark:border-neutral-800"
                      >
                        <span className="truncate text-neutral-800 dark:text-neutral-200 inline-flex items-center gap-1.5 min-w-0">
                          <span className="font-mono text-neutral-400 shrink-0">
                            {String(pageIdx + 1).padStart(2, '0')}.
                          </span>
                          {page.kind === 'whiteboard' && (
                            <Presentation className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          )}
                          <span className="truncate">{page.label}</span>
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-neutral-700 dark:text-neutral-300 shrink-0">
                          {page.kind === 'slide' ? `${page.keyframe}%` : 'Pizarra'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {exportingPdf && (
                  <div className="rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-[#17171a] p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs font-medium text-neutral-900 dark:text-neutral-100">
                      <span className="inline-flex items-center gap-2">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>
                          Renderizando página {pdfProgress.current} / {pdfProgress.total}…
                        </span>
                      </span>
                      <span className="font-mono text-[11px] tabular-nums">
                        {pdfProgress.total > 0
                          ? Math.round((pdfProgress.current / pdfProgress.total) * 100)
                          : 0}
                        %
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
                      <div
                        className="h-full bg-neutral-900 dark:bg-neutral-100 transition-all duration-200"
                        style={{
                          width: `${
                            pdfProgress.total > 0
                              ? (pdfProgress.current / pdfProgress.total) * 100
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {pdfError && (
                  <p className="text-xs px-3 py-2 rounded-md border border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300">
                    {pdfError}
                  </p>
                )}

                <p className="text-[11px] leading-relaxed text-neutral-500 dark:text-neutral-400">
                  <strong>Descargar PDF directo</strong> resuelve las variables CSS en cada SVG y
                  genera el archivo <code>.pdf</code> 16:9 al instante. Usa{' '}
                  <strong>Imprimir PDF vectorial</strong> para texto seleccionable nativo.
                </p>
              </>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                      Resolución
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(['1080p', '720p'] as const).map((res) => (
                        <button
                          key={res}
                          type="button"
                          onClick={() => setResolution(res)}
                          className={
                            resolution === res
                              ? 'px-2.5 py-1.5 text-xs font-mono font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 transition-colors cursor-pointer'
                              : 'px-2.5 py-1.5 text-xs font-mono font-medium rounded-md border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer'
                          }
                        >
                          {res}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                      Cuadros por segundo (FPS)
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {([30, 60] as const).map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => setFps(rate)}
                          className={
                            fps === rate
                              ? 'px-2.5 py-1.5 text-xs font-mono font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 transition-colors cursor-pointer'
                              : 'px-2.5 py-1.5 text-xs font-mono font-medium rounded-md border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer'
                          }
                        >
                          {rate} FPS
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                      Slide inicial
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={deck.slides.length}
                      value={safeStart}
                      onKeyDown={(e) => e.stopPropagation()}
                      onChange={(e) => setRangeStart(Number(e.target.value))}
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                      Slide final (máx. {deck.slides.length})
                    </label>
                    <input
                      type="number"
                      min={safeStart}
                      max={deck.slides.length}
                      value={safeEnd}
                      onKeyDown={(e) => e.stopPropagation()}
                      onChange={(e) => setRangeEnd(Number(e.target.value))}
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                </div>

                <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#0e0e10] p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                    <Terminal className="w-3.5 h-3.5" />
                    <span>Compilación local bajo demanda (Remotion)</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-neutral-600 dark:text-neutral-400">
                    El renderizado de video `.mp4` se ejecuta localmente bajo demanda con Remotion
                    usando este manifiesto JSON determinista.
                  </p>
                  <div className="px-2.5 py-1.5 rounded bg-neutral-900 text-neutral-200 font-mono text-[11px] truncate">
                    npx remotion render KromaDeckVideo {remotionRenderConfig.outputPath} --props=config.json
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          <div className="px-5 py-3.5 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#0e0e10] flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              disabled={exportingPdf}
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-medium rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-40 cursor-pointer"
            >
              Cancelar
            </button>

            {mode === 'pdf' ? (
              <>
                <button
                  type="button"
                  disabled={exportingPdf}
                  onClick={() => {
                    onClose();
                    onTriggerPdfPrint(sanitizeFileSlug(folderName || deck.title));
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimir PDF vectorial</span>
                </button>
                <button
                  type="button"
                  disabled={exportingPdf}
                  onClick={handleDirectPdfDownload}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
                >
                  {exportingPdf ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Generando PDF…</span>
                    </>
                  ) : (
                    <>
                      <FileDown className="w-3.5 h-3.5" />
                      <span>Descargar PDF directo</span>
                    </>
                  )}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleDownloadRemotionConfig}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Descargar JSON</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyRemotionConfig}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:opacity-90 transition-opacity cursor-pointer"
                >
                  {copiedConfig ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Config Remotion copiada</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar config Remotion</span>
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Off-screen deterministic 1920×1080 capture stage for direct PDF generation */}
      {renderPageState && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            left: '-99999px',
            top: 0,
            width: `${LOGICAL_WIDTH}px`,
            height: `${LOGICAL_HEIGHT}px`,
            pointerEvents: 'none',
            zIndex: -1,
            overflow: 'hidden',
          }}
        >
          <div
            ref={offscreenRef}
            data-theme={
              renderPageState.kind === 'slide'
                ? renderPageState.slide.theme ?? deck.defaultTheme ?? theme
                : theme
            }
            data-variant={
              renderPageState.kind === 'slide'
                ? renderPageState.slide.variant ?? deck.defaultVariant ?? variant
                : variant
            }
            data-identity={
              renderPageState.kind === 'slide'
                ? renderPageState.slide.identity ?? deck.defaultIdentity ?? identity
                : identity
            }
            className="slide-theme-root slide-bg-layer"
            style={{
              ...(renderPageState.kind === 'slide'
                ? resolveCustomTokenStyle(deck.customTokens, renderPageState.slide.customTokens)
                : resolveCustomTokenStyle(deck.customTokens, undefined)),
              width: `${LOGICAL_WIDTH}px`,
              height: `${LOGICAL_HEIGHT}px`,
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            {renderPageState.kind === 'slide' ? (
              <SlideRenderer
                slide={renderPageState.slide}
                animProgress={renderPageState.keyframe}
                liveLoopPhase={renderPageState.keyframe}
                isInspectingKeyframe={true}
                editable={false}
                canDragBlocks={false}
                selectedElementId={null}
                isPrint={true}
              />
            ) : (
              <svg
                viewBox={`0 0 ${LOGICAL_WIDTH} ${LOGICAL_HEIGHT}`}
                width={LOGICAL_WIDTH}
                height={LOGICAL_HEIGHT}
                shapeRendering="geometricPrecision"
                className="w-full h-full block"
              >
                {renderPageState.sheet.strokes.map((stroke) => renderStrokeElement(stroke))}
              </svg>
            )}
          </div>
        </div>
      )}
    </>
  );
};
