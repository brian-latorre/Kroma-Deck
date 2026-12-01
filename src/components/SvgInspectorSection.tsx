import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Download,
  Palette,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  downloadSvgFile,
  extractSvgColors,
  formatSvgMarkup,
  prepareSvgForCanva,
  replaceSvgColor,
  resolveColorToHex,
  validateSvgMarkup,
} from '../utils/svgTools';

export interface SvgInspectorSectionProps {
  svgMarkup: string;
  elementLabel?: string;
  onChangeSvg: (nextSvg: string) => void;
}

export const SvgInspectorSection: React.FC<SvgInspectorSectionProps> = ({
  svgMarkup,
  elementLabel,
  onChangeSvg,
}) => {
  const initialSvgRef = useRef<string>(svgMarkup);
  const lastCommittedRef = useRef<string>(svgMarkup);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const [draftSvg, setDraftSvg] = useState<string>(svgMarkup);
  const [validationError, setValidationError] = useState<string | null>(() => {
    const check = validateSvgMarkup(svgMarkup);
    return check.valid ? null : check.error ?? 'Código SVG inválido.';
  });
  const [importError, setImportError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [codeEditorOpen, setCodeEditorOpen] = useState(true);

  // Sync external changes (e.g., Undo/Redo or external mutations) without clobbering active invalid draft
  useEffect(() => {
    if (svgMarkup !== lastCommittedRef.current) {
      lastCommittedRef.current = svgMarkup;
      setDraftSvg(svgMarkup);
      const check = validateSvgMarkup(svgMarkup);
      setValidationError(check.valid ? null : check.error ?? 'Código SVG inválido.');
    }
  }, [svgMarkup]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const stopKeys = (e: React.KeyboardEvent) => e.stopPropagation();

  const detectedColors = useMemo(() => extractSvgColors(svgMarkup), [svgMarkup]);
  const isCurrentSvgValid = useMemo(() => validateSvgMarkup(svgMarkup).valid, [svgMarkup]);

  const commitValidSvg = (nextSvg: string) => {
    lastCommittedRef.current = nextSvg;
    setDraftSvg(nextSvg);
    setValidationError(null);
    setImportError(null);
    onChangeSvg(nextSvg);
  };

  const handleDownloadCanva = () => {
    if (!isCurrentSvgValid) return;
    const canvaSvg = prepareSvgForCanva(svgMarkup);
    downloadSvgFile(canvaSvg, elementLabel || 'grafico-svg');
  };

  const handleCopySvg = async () => {
    if (!isCurrentSvgValid) return;
    const canvaSvg = prepareSvgForCanva(svgMarkup);
    try {
      await navigator.clipboard.writeText(canvaSvg);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 1500);
    } catch {
      // Fallback copy via temporary textarea if clipboard permission is restricted
      const helper = document.createElement('textarea');
      helper.value = canvaSvg;
      helper.style.position = 'fixed';
      helper.style.opacity = '0';
      document.body.appendChild(helper);
      helper.select();
      document.execCommand('copy');
      document.body.removeChild(helper);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 1500);
    }
  };

  const handleImportSvgFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const check = validateSvgMarkup(content);
      if (!check.valid) {
        setImportError(check.error ?? 'El archivo seleccionado no es un SVG válido.');
        return;
      }
      commitValidSvg(content.trim());
    };
    reader.onerror = () => {
      setImportError('No se pudo leer el archivo .svg local.');
    };
    reader.readAsText(file);
  };

  const handleColorPick = (originalColor: string, nextHex: string) => {
    const updated = replaceSvgColor(svgMarkup, originalColor, nextHex);
    if (updated !== svgMarkup) {
      commitValidSvg(updated);
    }
  };

  const handleDraftChange = (nextDraft: string) => {
    setDraftSvg(nextDraft);
    setImportError(null);
    const check = validateSvgMarkup(nextDraft);
    if (check.valid) {
      setValidationError(null);
      lastCommittedRef.current = nextDraft;
      onChangeSvg(nextDraft);
    } else {
      setValidationError(check.error ?? 'Error de sintaxis XML en el SVG.');
    }
  };

  const handleFormatCode = () => {
    const check = validateSvgMarkup(draftSvg);
    if (!check.valid) {
      setValidationError(check.error ?? 'Corrige el SVG antes de formatear.');
      return;
    }
    const formatted = formatSvgMarkup(draftSvg);
    commitValidSvg(formatted);
  };

  const handleRestoreInitial = () => {
    commitValidSvg(initialSvgRef.current);
  };

  const canRestore = draftSvg !== initialSvgRef.current;

  return (
    <div className="rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121214] divide-y divide-neutral-200 dark:divide-neutral-800 overflow-hidden">
      {/* 1. Header + Canva-ready Quick Export & Local SVG Import */}
      <div className="p-2.5 space-y-2 bg-neutral-50/70 dark:bg-[#17171a]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-neutral-800 dark:text-neutral-100 truncate">
            SVG · Exportación Canva
          </span>

          <input
            ref={fileInputRef}
            type="file"
            accept=".svg,image/svg+xml"
            onChange={handleImportSvgFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Importar o reemplazar desde un archivo .svg local"
            className="h-6 px-2 inline-flex items-center gap-1 text-[11px] font-medium rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121214] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
          >
            <Upload className="w-3 h-3" />
            <span>Importar .svg</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={!isCurrentSvgValid}
            onClick={handleDownloadCanva}
            title="Descarga SVG limpio con variables CSS resueltas a HEX y viewBox explícito para Canva"
            className="h-7 px-2 inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:opacity-90 disabled:opacity-40 transition-opacity cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Descargar .SVG (Canva)</span>
          </button>

          <button
            type="button"
            disabled={!isCurrentSvgValid}
            onClick={handleCopySvg}
            title="Copiar SVG resuelto listo para pegar o importar"
            className="h-7 px-2 inline-flex items-center justify-center gap-1.5 text-[11px] font-medium rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121214] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-40 transition-colors cursor-pointer"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <Copy className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">{copied ? 'Copiado' : 'Copiar SVG'}</span>
          </button>
        </div>

        {importError && (
          <div className="flex items-start gap-1.5 text-[11px] text-rose-600 dark:text-rose-400">
            <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span className="leading-snug break-words">{importError}</span>
          </div>
        )}
      </div>

      {/* 2. Detected Color Palette (Live Visual Editing) */}
      <div className="p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-neutral-700 dark:text-neutral-200">
            <Palette className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" />
            <span>Paleta detectada</span>
          </span>
          <span className="font-mono text-[11px] tabular-nums text-neutral-500 dark:text-neutral-400">
            {detectedColors.length}
          </span>
        </div>

        {detectedColors.length === 0 ? (
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
            No se detectaron colores editables en fill, stroke o stop-color.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-1.5">
            {detectedColors.map((color, index) => {
              const isCssVar = color.trim().startsWith('var(');
              const resolvedHex = resolveColorToHex(color) ?? '#000000';
              const tooltip = isCssVar
                ? `${color} → ${resolvedHex} (selecciona para fijar HEX)`
                : color;

              return (
                <label
                  key={index}
                  title={tooltip}
                  className="h-7 px-1.5 flex items-center gap-1.5 rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors cursor-pointer min-w-0"
                >
                  <input
                    type="color"
                    value={resolvedHex}
                    onChange={(e) => handleColorPick(color, e.target.value)}
                    aria-label={`Cambiar color ${color}`}
                    className="w-4 h-4 p-0 border-0 rounded-sm bg-transparent cursor-pointer shrink-0"
                  />
                  <span className="font-mono text-[11px] tabular-nums text-neutral-800 dark:text-neutral-200 truncate flex-1">
                    {color}
                  </span>
                  {isCssVar && (
                    <span className="font-mono text-[9px] uppercase text-neutral-400 dark:text-neutral-500 shrink-0">
                      var
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. Collapsible SVG Code Editor with Live XML Validation */}
      <div className="p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={() => setCodeEditorOpen((open) => !open)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 hover:text-neutral-950 dark:hover:text-white cursor-pointer"
          >
            {codeEditorOpen ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
            <Code2 className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" />
            <span>Código SVG</span>
          </button>

          {codeEditorOpen && (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={handleFormatCode}
                disabled={Boolean(validationError)}
                title="Formatear e indentar código SVG (2 espacios)"
                className="h-6 px-2 inline-flex items-center gap-1 text-[11px] font-medium rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-40 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                <span>Formatear</span>
              </button>

              <button
                type="button"
                onClick={handleRestoreInitial}
                disabled={!canRestore}
                title="Restaurar al SVG inicial de esta sesión"
                className="h-6 px-2 inline-flex items-center gap-1 text-[11px] font-medium rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-40 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Restaurar</span>
              </button>
            </div>
          )}
        </div>

        {codeEditorOpen && (
          <div className="space-y-1.5">
            <textarea
              rows={9}
              spellCheck={false}
              value={draftSvg}
              onKeyDown={stopKeys}
              onChange={(e) => handleDraftChange(e.target.value)}
              placeholder='<svg viewBox="0 0 800 600" xmlns="http://www.w3.org/2000/svg">...</svg>'
              className={`w-full px-2.5 py-2 font-mono text-[11px] leading-relaxed tabular-nums rounded-md border bg-neutral-50 dark:bg-[#0e0e11] text-neutral-900 dark:text-neutral-100 focus:outline-none resize-y ${
                validationError
                  ? 'border-rose-500/70 focus:border-rose-500'
                  : 'border-neutral-200 dark:border-neutral-800 focus:border-neutral-500'
              }`}
            />

            {validationError && (
              <div className="flex items-start gap-1.5 px-2 py-1.5 rounded-md border border-rose-500/30 bg-rose-500/5 text-[11px] text-rose-600 dark:text-rose-400">
                <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <span className="leading-snug break-words">
                  XML inválido (cambios no aplicados al slide): {validationError}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
