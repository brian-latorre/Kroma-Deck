import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  FilePlus2,
  FlaskConical,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  ExperimentProposal,
  ProjectIdentity,
  SLIDE_LAYOUT_META,
  Slide,
  SlideLayout,
  StyleVariant,
  ThemeMode,
} from '../types/presentation';
import { hydrateSlide } from '../data/demoDecks';
import { CanvasStage } from './CanvasStage';

interface ExperimentsInboxModalProps {
  open: boolean;
  experiments: ExperimentProposal[];
  theme: ThemeMode;
  variant: StyleVariant;
  identity: ProjectIdentity;
  onApplyExperiment: (proposal: ExperimentProposal, mode: 'replace' | 'insert') => void;
  onDiscardExperiment: (id: string) => void;
  onAddExperiment: (proposal: ExperimentProposal) => void;
  onRestoreDemoExperiments: () => void;
  onClose: () => void;
}

const VALID_LAYOUTS = new Set<SlideLayout>(SLIDE_LAYOUT_META.map((m) => m.id));

export const ExperimentsInboxModal: React.FC<ExperimentsInboxModalProps> = ({
  open,
  experiments,
  theme,
  variant,
  identity,
  onApplyExperiment,
  onDiscardExperiment,
  onAddExperiment,
  onRestoreDemoExperiments,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(experiments[0]?.id ?? null);
  const [previewProgress, setPreviewProgress] = useState<number>(100);
  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [rawJson, setRawJson] = useState<string>('');
  const [jsonError, setJsonError] = useState<string | null>(null);

  useEffect(() => {
    if (!experiments.some((e) => e.id === selectedId)) {
      setSelectedId(experiments[0]?.id ?? null);
    }
  }, [experiments, selectedId]);

  useEffect(() => {
    setPreviewProgress(100);
  }, [selectedId]);

  if (!open) return null;

  const activeProposal = experiments.find((e) => e.id === selectedId) ?? experiments[0] ?? null;

  const handleImportProposal = () => {
    setJsonError(null);
    const trimmed = rawJson.trim();
    if (!trimmed) {
      setJsonError('Pega el JSON de la propuesta experimental generada por IA.');
      return;
    }

    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      // Accepts either full ExperimentProposal { title, ruleChallenged, rationale, slide }
      // or a bare Slide object { layout, title, elements... }
      const rawSlide = (parsed.slide ?? parsed) as Partial<Slide>;
      if (!rawSlide || typeof rawSlide !== 'object') {
        setJsonError('El JSON debe contener un objeto "slide" válido.');
        return;
      }

      const layout: SlideLayout =
        typeof rawSlide.layout === 'string' && VALID_LAYOUTS.has(rawSlide.layout as SlideLayout)
          ? (rawSlide.layout as SlideLayout)
          : 'custom-scene';

      const hydratedSlide = hydrateSlide({
        ...(rawSlide as Slide),
        id: `slide-exp-${Date.now().toString(36)}`,
        layout,
      });

      const proposal: ExperimentProposal = {
        id: `exp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        title:
          typeof parsed.title === 'string' && parsed.title.trim()
            ? parsed.title.trim()
            : hydratedSlide.title || 'Propuesta experimental IA',
        ruleChallenged:
          typeof parsed.ruleChallenged === 'string' && parsed.ruleChallenged.trim()
            ? parsed.ruleChallenged.trim()
            : 'Propuesta experimental libre fuera de los layouts convencionales.',
        rationale:
          typeof parsed.rationale === 'string' && parsed.rationale.trim()
            ? parsed.rationale.trim()
            : 'Importada desde JSON para validación visual en vivo antes de aplicarla al mazo.',
        createdAt: 'Propuesta IA · Importada',
        slide: hydratedSlide,
      };

      onAddExperiment(proposal);
      setSelectedId(proposal.id);
      setRawJson('');
      setShowAddForm(false);
    } catch {
      setJsonError('JSON inválido. Verifica comillas y llaves antes de agregar la propuesta.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pruebas y Propuestas Experimentales de IA"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl h-[86vh] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11151d] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/35 flex items-center justify-center shrink-0">
              <FlaskConical className="w-4 h-4 text-amber-500" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                Pruebas · Bandeja de Propuestas Experimentales
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Revisa diseños alternativos que cuestionan reglas estándar antes de llevarlos al mazo oficial
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowAddForm((v) => !v);
                setJsonError(null);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                showAddForm
                  ? 'border-sky-500 bg-sky-500 text-slate-950'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Pegar propuesta IA (JSON)</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar pruebas"
              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Optional Paste Proposal JSON Drawer */}
        {showAddForm && (
          <div className="px-5 py-3.5 bg-slate-50 dark:bg-[#0d1017] border-b border-slate-200 dark:border-slate-800 space-y-2 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Nueva propuesta experimental (JSON de slide o formato {'{ title, ruleChallenged, slide }'})
              </span>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                Cancelar
              </button>
            </div>
            <textarea
              rows={4}
              value={rawJson}
              onKeyDown={(e) => e.stopPropagation()}
              onChange={(e) => setRawJson(e.target.value)}
              placeholder='{"title":"Layout experimental","ruleChallenged":"Rompe retícula estándar...","slide":{"layout":"custom-scene","title":"...","elements":[...]}}'
              className="w-full px-3 py-2 text-xs font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131720] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-sky-500"
            />
            {jsonError && (
              <p className="text-xs text-red-600 dark:text-red-400">{jsonError}</p>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleImportProposal}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-sky-500 text-slate-950 hover:bg-sky-400 transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Agregar a bandeja de Pruebas</span>
              </button>
            </div>
          </div>
        )}

        {/* Main Content */}
        {experiments.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-3">
            <FlaskConical className="w-10 h-10 text-slate-400" />
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              No hay propuestas pendientes por revisar
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
              Pega una propuesta generada por IA en JSON o restaura las propuestas de demostración
              para probar el flujo de evaluación visual.
            </p>
            <button
              type="button"
              onClick={onRestoreDemoExperiments}
              className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restaurar propuestas de demostración</span>
            </button>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex overflow-hidden">
            {/* Left Proposal Queue */}
            <aside className="w-72 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0d1017] p-3 space-y-2 overflow-y-auto admin-scroll">
              {experiments.map((prop) => {
                const isSelected = activeProposal?.id === prop.id;
                return (
                  <button
                    key={prop.id}
                    type="button"
                    onClick={() => setSelectedId(prop.id)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-amber-500 bg-amber-500/10 text-slate-900 dark:text-slate-100'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono uppercase text-amber-600 dark:text-amber-400 font-semibold">
                        {prop.createdAt}
                      </span>
                    </div>
                    <h3 className="mt-1 text-xs font-semibold leading-snug">{prop.title}</h3>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                      {prop.ruleChallenged}
                    </p>
                  </button>
                );
              })}
            </aside>

            {/* Right Interactive Review Stage */}
            {activeProposal && (
              <div className="flex-1 min-w-0 overflow-y-auto p-5 space-y-4 admin-scroll">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      {activeProposal.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {activeProposal.rationale}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDiscardExperiment(activeProposal.id)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-red-500/35 text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Descartar</span>
                  </button>
                </div>

                {/* Rule Challenged Callout */}
                <div className="rounded-lg border border-amber-500/40 bg-amber-500/8 px-3.5 py-2.5 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="block text-[11px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                      Regla cuestionada
                    </span>
                    <p className="text-xs text-slate-800 dark:text-slate-200 mt-0.5 leading-relaxed">
                      {activeProposal.ruleChallenged}
                    </p>
                  </div>
                </div>

                {/* Real Interactive 16:9 Preview */}
                <div className="space-y-2">
                  <div className="w-full aspect-video rounded-lg overflow-hidden border border-slate-300 dark:border-slate-700 bg-slate-950 shadow-sm">
                    <CanvasStage
                      slide={activeProposal.slide}
                      theme={theme}
                      variant={variant}
                      identity={identity}
                      animProgress={previewProgress}
                      showAnnotations={false}
                    />
                  </div>
                  <div className="flex items-center gap-3 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#151a24]">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      Probar animación
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={previewProgress}
                      onChange={(e) => setPreviewProgress(Number(e.target.value))}
                      className="flex-1 h-1.5 accent-amber-500 cursor-pointer"
                    />
                    <span className="text-[11px] font-mono text-slate-700 dark:text-slate-300 w-9 text-right tabular-nums">
                      {previewProgress}%
                    </span>
                  </div>
                </div>

                {/* Accept & Apply Actions */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onApplyExperiment(activeProposal, 'replace');
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-sky-500" />
                    <span>Aceptar y reemplazar slide actual</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onApplyExperiment(activeProposal, 'insert');
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors cursor-pointer"
                  >
                    <FilePlus2 className="w-3.5 h-3.5" />
                    <span>Aceptar e insertar como nuevo slide</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
