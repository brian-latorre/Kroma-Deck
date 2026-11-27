import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, PlusCircle, RefreshCw, Upload, X } from 'lucide-react';
import { Deck, Slide } from '../types/presentation';
import { hydrateDecks, hydrateSlide } from '../data/demoDecks';
import { auditSlideVisualQuality } from '../utils/visualQaLinter';

export type JsonModalMode = 'import-deck' | 'paste-slide' | 'replace-slide' | 'insert-slide';

interface DeckJsonModalProps {
  open: boolean;
  mode: JsonModalMode;
  activeDeckTitle?: string;
  onImportDeck: (deck: Deck) => void;
  onReplaceDeck: (deck: Deck) => void;
  onReplaceSlide: (slide: Slide) => void;
  onInsertSlide: (slide: Slide) => void;
  onClose: () => void;
}

function stripCodeFences(text: string): string {
  const trimmed = text.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

function parseDeckCandidate(
  rawText: string
): { deck: Deck; qaErrors: number; qaWarnings: number } | { error: string } | null {
  const cleaned = stripCodeFences(rawText);
  if (!cleaned) return null;

  try {
    const parsed = JSON.parse(cleaned) as unknown;
    let candidateDeck: Deck;

    if (Array.isArray(parsed)) {
      if (parsed.length === 0) {
        return { error: 'El arreglo de diapositivas está vacío.' };
      }
      candidateDeck = {
        id: `deck-import-${Date.now()}`,
        title: 'Presentación Importada',
        subtitle: 'Esquema cargado desde JSON',
        defaultVariant: 'standard',
        defaultIdentity: 'core-cs',
        slides: parsed as Slide[],
      };
    } else if (
      parsed &&
      typeof parsed === 'object' &&
      Array.isArray((parsed as Partial<Deck>).slides)
    ) {
      const deckObj = parsed as Partial<Deck>;
      if (!deckObj.slides || deckObj.slides.length === 0) {
        return { error: 'La presentación debe contener al menos una diapositiva en "slides".' };
      }
      candidateDeck = {
        id: deckObj.id
          ? `${deckObj.id}-${Date.now().toString(36).slice(-3)}`
          : `deck-import-${Date.now()}`,
        title: deckObj.title || 'Presentación Importada',
        subtitle: deckObj.subtitle || 'Cargada desde esquema JSON',
        defaultTheme:
          deckObj.defaultTheme === 'light' || deckObj.defaultTheme === 'dark'
            ? deckObj.defaultTheme
            : undefined,
        defaultVariant: deckObj.defaultVariant ?? 'standard',
        defaultIdentity: deckObj.defaultIdentity ?? 'core-cs',
        courseId: deckObj.courseId,
        courseName: deckObj.courseName,
        customTokens: deckObj.customTokens,
        slides: deckObj.slides,
      };
    } else {
      return {
        error:
          'Formato inválido: se esperaba un objeto Deck con "slides" o un arreglo de diapositivas.',
      };
    }

    const [hydrated] = hydrateDecks([candidateDeck]);
    let qaErrors = 0;
    let qaWarnings = 0;
    for (const s of hydrated.slides) {
      const issues = auditSlideVisualQuality(s);
      for (const issue of issues) {
        if (issue.severity === 'error') qaErrors += 1;
        else qaWarnings += 1;
      }
    }

    return { deck: hydrated, qaErrors, qaWarnings };
  } catch {
    return { error: 'JSON inválido. Verifica comillas, llaves y comas antes de aplicar.' };
  }
}

export const DeckJsonModal: React.FC<DeckJsonModalProps> = ({
  open,
  mode,
  activeDeckTitle,
  onImportDeck,
  onReplaceDeck,
  onReplaceSlide,
  onInsertSlide,
  onClose,
}) => {
  const [rawJson, setRawJson] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [slideAction, setSlideAction] = useState<'replace' | 'insert'>(
    mode === 'insert-slide' ? 'insert' : 'replace'
  );

  useEffect(() => {
    if (open) {
      setError(null);
      setSlideAction(mode === 'insert-slide' ? 'insert' : 'replace');
    }
  }, [open, mode]);

  const isSlideMode = mode !== 'import-deck';

  const deckPreview = useMemo(() => {
    if (!open || isSlideMode) return null;
    return parseDeckCandidate(rawJson);
  }, [open, isSlideMode, rawJson]);

  if (!open) return null;

  const copy = isSlideMode
    ? {
        title: 'Pegar slide (JSON)',
        subtitle:
          'Pega el objeto JSON de un solo slide (incluyendo "custom-scene" con elementos "scene-3d", "svg-graphic", "code-stepper" o "video") y elige si reemplaza el actual o se inserta a continuación.',
        placeholder:
          '{ "layout": "custom-scene", "title": "Escena 3D Interactiva", "subtitle": "", "elements": [ ... ] }',
        cta: slideAction === 'replace' ? 'Reemplazar slide actual' : 'Insertar como nuevo slide',
      }
    : {
        title: 'Pegar / Reemplazar presentación (JSON)',
        subtitle:
          'Pega el JSON completo de un Deck devuelto por la IA. Podrás verificar el resumen de validación y elegir si reemplaza la presentación activa (con Ctrl+Z) o se importa como una presentación nueva.',
        placeholder:
          '{ "title": "Mi Presentación", "defaultTheme": "dark", "defaultVariant": "standard", "defaultIdentity": "core-cs", "slides": [ ... ] }',
        cta: 'Importar presentación',
      };

  const handleSubmitSlide = () => {
    setError(null);
    const cleaned = stripCodeFences(rawJson);
    if (!cleaned) {
      setError('Pega el JSON antes de confirmar.');
      return;
    }

    try {
      const parsed = JSON.parse(cleaned) as unknown;
      let candidateSlide: Slide | null = null;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const obj = parsed as Partial<Slide> & { slides?: Slide[] };
        if (Array.isArray(obj.slides) && obj.slides.length > 0) {
          candidateSlide = obj.slides[0];
        } else if (typeof obj.layout === 'string' || Array.isArray(obj.elements)) {
          candidateSlide = obj as Slide;
        }
      } else if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0] === 'object') {
        candidateSlide = parsed[0] as Slide;
      }

      if (!candidateSlide) {
        setError(
          'Formato inválido: se esperaba un objeto Slide con "layout" (por ejemplo "custom-scene", "open-flow", "layered-architecture", etc.).'
        );
        return;
      }

      const hydrated = hydrateSlide({
        ...candidateSlide,
        layout:
          candidateSlide.layout ??
          (Array.isArray(candidateSlide.elements) ? 'custom-scene' : 'cover-centered'),
        id:
          slideAction === 'insert'
            ? `slide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
            : candidateSlide.id || `slide-${Date.now()}`,
      });

      if (slideAction === 'replace') {
        onReplaceSlide(hydrated);
      } else {
        onInsertSlide(hydrated);
      }
      setRawJson('');
      setError(null);
      onClose();
    } catch {
      setError('JSON inválido. Verifica comillas, llaves y comas antes de aplicar.');
    }
  };

  const handleApplyDeck = (action: 'replace' | 'import') => {
    setError(null);
    const result = parseDeckCandidate(rawJson);
    if (!result) {
      setError('Pega el JSON completo del Deck antes de confirmar.');
      return;
    }
    if ('error' in result) {
      setError(result.error);
      return;
    }

    if (action === 'replace') {
      onReplaceDeck(result.deck);
    } else {
      onImportDeck(result.deck);
    }
    setRawJson('');
    setError(null);
    onClose();
  };

  const validDeckSummary = deckPreview && 'deck' in deckPreview ? deckPreview : null;
  const liveParseError = deckPreview && 'error' in deckPreview ? deckPreview.error : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={copy.title}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl flex flex-col rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121214] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center gap-2">
            <Upload className="w-4 h-4 text-neutral-700 dark:text-neutral-200" />
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              {copy.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal JSON"
            className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
            {copy.subtitle}
          </p>

          {isSlideMode && (
            <div className="grid grid-cols-2 gap-2 p-1 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#0e0e10]">
              <button
                type="button"
                onClick={() => setSlideAction('replace')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  slideAction === 'replace'
                    ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950'
                    : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/60 dark:hover:bg-neutral-800'
                }`}
              >
                Reemplazar slide actual
              </button>
              <button
                type="button"
                onClick={() => setSlideAction('insert')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  slideAction === 'insert'
                    ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950'
                    : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/60 dark:hover:bg-neutral-800'
                }`}
              >
                Insertar como nuevo slide
              </button>
            </div>
          )}

          <textarea
            value={rawJson}
            onChange={(e) => {
              setRawJson(e.target.value);
              if (error) setError(null);
            }}
            onKeyDown={(e) => e.stopPropagation()}
            rows={12}
            placeholder={copy.placeholder}
            className="w-full p-3 text-xs font-mono rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#0b0b0c] text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-neutral-500 resize-y admin-scroll"
          />

          {/* Live Validation Summary for Full Deck JSON */}
          {!isSlideMode && validDeckSummary && (
            <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-emerald-800 dark:text-emerald-200 inline-flex items-center gap-1.5 min-w-0">
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{validDeckSummary.deck.title}</span>
                </span>
                <span className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
                  {validDeckSummary.deck.slides.length} diapositivas
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-neutral-700 dark:text-neutral-300">
                <span>
                  Variante: <code className="font-mono">{validDeckSummary.deck.defaultVariant}</code>
                </span>
                <span>·</span>
                <span>
                  Identidad: <code className="font-mono">{validDeckSummary.deck.defaultIdentity}</code>
                </span>
                <span>·</span>
                {validDeckSummary.qaErrors + validDeckSummary.qaWarnings === 0 ? (
                  <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                    QA Visual: 0 alertas
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-medium">
                    <AlertTriangle className="w-3 h-3" />
                    <span>
                      QA: {validDeckSummary.qaErrors} err · {validDeckSummary.qaWarnings} adv
                    </span>
                  </span>
                )}
              </div>
              {activeDeckTitle && (
                <p className="text-[10px] text-neutral-600 dark:text-neutral-400">
                  Si eliges «Reemplazar presentación actual», se actualizará «{activeDeckTitle}» y podrás deshacer con Ctrl+Z.
                </p>
              )}
            </div>
          )}

          {(error || liveParseError) && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400">
              {error ?? liveParseError}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 px-5 py-3 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#0e0e10]">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-medium rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            Cancelar
          </button>

          {isSlideMode ? (
            <button
              type="button"
              onClick={handleSubmitSlide}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:opacity-90 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{copy.cta}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleApplyDeck('import')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Importar como nueva presentación</span>
              </button>
              <button
                type="button"
                onClick={() => handleApplyDeck('replace')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:opacity-90 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reemplazar presentación actual</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
