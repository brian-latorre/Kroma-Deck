import React, { useEffect, useState } from 'react';
import { Keyboard, RotateCcw, X } from 'lucide-react';
import {
  DEFAULT_SHORTCUTS,
  SHORTCUT_METADATA,
  ShortcutActionId,
  ShortcutConfig,
  findShortcutCollision,
  formatShortcutKey,
  normalizeShortcutKey,
} from '../utils/shortcuts';

interface ShortcutsModalProps {
  open: boolean;
  shortcuts: ShortcutConfig;
  onChangeShortcuts: (next: ShortcutConfig) => void;
  onClose: () => void;
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({
  open,
  shortcuts,
  onChangeShortcuts,
  onClose,
}) => {
  const [capturingId, setCapturingId] = useState<ShortcutActionId | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'warning' | 'info';
    text: string;
    pendingSwap?: { actionId: ShortcutActionId; collidedId: ShortcutActionId; key: string };
  } | null>(null);

  useEffect(() => {
    if (!open) {
      setCapturingId(null);
      setFeedback(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (capturingId) {
        e.preventDefault();
        e.stopPropagation();

        if (e.key === 'Escape') {
          setCapturingId(null);
          setFeedback(null);
          return;
        }

        // Ignore pure modifier presses while waiting for the actual key
        if (
          e.key === 'Shift' ||
          e.key === 'Control' ||
          e.key === 'Alt' ||
          e.key === 'Meta'
        ) {
          return;
        }

        if (e.ctrlKey || e.metaKey || e.altKey) {
          setFeedback({
            tone: 'warning',
            text: 'Usa una sola tecla sin Ctrl, Alt ni Cmd (letras, números o F1–F12).',
          });
          return;
        }

        const normalized = normalizeShortcutKey(e.key);
        if (!normalized) {
          setFeedback({
            tone: 'warning',
            text: `La tecla "${e.key}" está reservada por el sistema y no puede asignarse.`,
          });
          return;
        }

        if (shortcuts[capturingId] === normalized) {
          setCapturingId(null);
          setFeedback(null);
          return;
        }

        const collisionId = findShortcutCollision(shortcuts, capturingId, normalized);
        if (collisionId) {
          const collidedLabel =
            SHORTCUT_METADATA.find((m) => m.id === collisionId)?.label ?? collisionId;
          setFeedback({
            tone: 'warning',
            text: `La tecla "${formatShortcutKey(normalized)}" ya está asignada a "${collidedLabel}".`,
            pendingSwap: { actionId: capturingId, collidedId: collisionId, key: normalized },
          });
          setCapturingId(null);
          return;
        }

        onChangeShortcuts({
          ...shortcuts,
          [capturingId]: normalized,
        });
        setCapturingId(null);
        setFeedback(null);
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [open, capturingId, shortcuts, onChangeShortcuts, onClose]);

  if (!open) return null;

  const isDefault = SHORTCUT_METADATA.every(
    (m) => shortcuts[m.id] === DEFAULT_SHORTCUTS[m.id]
  );

  const handleConfirmSwap = () => {
    if (!feedback?.pendingSwap) return;
    const { actionId, collidedId, key } = feedback.pendingSwap;
    const previousKey = shortcuts[actionId];
    onChangeShortcuts({
      ...shortcuts,
      [actionId]: key,
      [collidedId]: previousKey,
    });
    setFeedback({
      tone: 'info',
      text: `Teclas intercambiadas correctamente (${formatShortcutKey(key)} ↔ ${formatShortcutKey(previousKey)}).`,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Configurar atajos de teclado"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141417] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-800 dark:text-neutral-100">
              <Keyboard className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Atajos de teclado
              </h2>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Haz clic en una acción y pulsa la nueva tecla para asignarla
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar configuración de atajos"
            className="w-7 h-7 rounded-md inline-flex items-center justify-center text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Collision / Status Banner */}
        {feedback && (
          <div
            className={`mx-5 mt-3 px-3 py-2 rounded-lg border text-xs flex items-center justify-between gap-2 ${
              feedback.tone === 'warning'
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200'
                : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
            }`}
          >
            <span className="leading-snug">{feedback.text}</span>
            {feedback.pendingSwap && (
              <button
                type="button"
                onClick={handleConfirmSwap}
                className="shrink-0 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:opacity-90 cursor-pointer"
              >
                Intercambiar
              </button>
            )}
          </div>
        )}

        {/* Action List */}
        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-1.5">
          {SHORTCUT_METADATA.map((item) => {
            const isCapturing = capturingId === item.id;
            const currentKey = shortcuts[item.id];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setCapturingId(isCapturing ? null : item.id);
                }}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                  isCapturing
                    ? 'border-neutral-900 dark:border-neutral-100 bg-neutral-100 dark:bg-neutral-800/90'
                    : 'border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-[#19191d] hover:bg-neutral-100 dark:hover:bg-neutral-800/70'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                    {item.label}
                  </div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-snug">
                    {item.description}
                  </div>
                </div>
                <span
                  className={`shrink-0 min-w-[44px] h-7 px-2.5 inline-flex items-center justify-center rounded-md font-mono text-xs font-bold border ${
                    isCapturing
                      ? 'border-neutral-900 dark:border-neutral-100 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 animate-pulse'
                      : 'border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#111114] text-neutral-900 dark:text-neutral-100'
                  }`}
                >
                  {isCapturing ? 'Pulsa tecla…' : formatShortcutKey(currentKey)}
                </span>
              </button>
            );
          })}

          <div className="pt-2 text-[11px] text-neutral-500 dark:text-neutral-400 space-y-1 px-1">
            <div>
              • <strong className="font-mono text-neutral-700 dark:text-neutral-300">Esc</strong> siempre devuelve al Cursor desde cualquier herramienta de dibujo.
            </div>
            <div>
              • <strong className="font-mono text-neutral-700 dark:text-neutral-300">Alt + Rueda</strong> en modo cursor salta diapositiva al 100%; en modo lápiz ajusta el grosor en pasos de 0.5 px.
            </div>
            <div>
              • <strong className="font-mono text-neutral-700 dark:text-neutral-300">Alt + Flechas</strong> salta directamente a la diapositiva anterior o siguiente al 100%.
            </div>
            <div>
              • <strong className="font-mono text-neutral-700 dark:text-neutral-300">F</strong> alterna pantalla completa en la vista de Presentación.
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 px-5 py-3 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#111114]">
          <button
            type="button"
            disabled={isDefault}
            onClick={() => {
              setCapturingId(null);
              setFeedback(null);
              onChangeShortcuts({ ...DEFAULT_SHORTCUTS });
            }}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#19191d] text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-40 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restaurar por defecto</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="h-8 px-4 rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 text-xs font-semibold hover:opacity-90 cursor-pointer"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
};
