import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  Circle,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Square,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  ActiveStrokeStyle,
  DrawingShape,
  StrokeStyle,
} from '../types/presentation';
import { DEFAULT_SHORTCUTS, ShortcutConfig, formatShortcutKey } from '../utils/shortcuts';

interface DrawingPopoverProps {
  /** Whether the extended style & stroke-width drawer is open inline */
  expanded: boolean;
  onToggleExpanded: () => void;
  isPenActive: boolean;
  onActivatePen: () => void;
  penColor: string;
  penWidth: number;
  penOpacity: number;
  penStyle: StrokeStyle;
  favoritePenPrimary: ActiveStrokeStyle;
  favoritePenSecondary: ActiveStrokeStyle;
  penSmoothing: number;
  drawingShape: DrawingShape;
  favoriteColors: string[];
  shortcuts?: ShortcutConfig;
  onSelectPenColor: (color: string) => void;
  onSelectPenWidth: (width: number) => void;
  onSelectPenOpacity: (opacity: number) => void;
  onSelectPenStyle: (style: ActiveStrokeStyle) => void;
  onSetFavoritePenPrimary: (style: ActiveStrokeStyle) => void;
  onSetFavoritePenSecondary: (style: ActiveStrokeStyle) => void;
  onChangePenSmoothing: (level: number) => void;
  onSelectDrawingShape: (shape: DrawingShape) => void;
  onAddFavoriteColor: (color: string) => void;
  onUpdateFavoriteColor: (index: number, color: string) => void;
  onRemoveFavoriteColor: (index: number) => void;
  onResetFavoriteColors?: () => void;
}

const PEN_STYLES: { id: ActiveStrokeStyle; label: string; shortLabel: string; hint: string }[] = [
  { id: 'cal-1-one-euro', label: 'Calígrafo 1', shortLabel: 'Cal. 1', hint: 'Baja latencia' },
  {
    id: 'cal-2-lazy-brush',
    label: 'Calígrafo 2 · Precisión',
    shortLabel: 'Cal. 2',
    hint: 'Perfeccionista',
  },
  { id: 'thin', label: 'Uniforme', shortLabel: 'Uniforme', hint: 'Grosor constante' },
  { id: 'highlighter', label: 'Resaltador', shortLabel: 'Resalt.', hint: 'Trazo ancho' },
  { id: 'dashed', label: 'Discontinuo', shortLabel: 'Punteado', hint: 'Trazo punteado' },
];

const QUICK_WIDTHS = [2, 3.5, 6, 10, 16];
const QUICK_OPACITIES = [0.35, 0.6, 0.85, 1];

const QUICK_COLOR_PRESETS: { label: string; value: string }[] = [
  { label: 'Blanco', value: '#FFFFFF' },
  { label: 'Negro', value: '#111827' },
  { label: 'Rojo', value: '#EF4444' },
  { label: 'Naranja', value: '#F97316' },
  { label: 'Amarillo', value: '#FACC15' },
  { label: 'Verde', value: '#10B981' },
  { label: 'Cian', value: '#38BDF8' },
  { label: 'Azul', value: '#3B82F6' },
  { label: 'Violeta', value: '#8B5CF6' },
  { label: 'Rosa', value: '#EC4899' },
];

function parseHexToNormalized(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  if (/^#[0-9a-fA-F]{6}$/.test(withHash)) return withHash.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(withHash)) {
    const r = withHash[1];
    const g = withHash[2];
    const b = withHash[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return null;
}

function isLightColor(hex: string): boolean {
  const norm = parseHexToNormalized(hex);
  if (!norm) return false;
  const r = parseInt(norm.slice(1, 3), 16);
  const g = parseInt(norm.slice(3, 5), 16);
  const b = parseInt(norm.slice(5, 7), 16);
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
  return luminance > 168;
}

function pickNextSuggestedColor(existing: string[]): string {
  const lower = new Set(existing.map((c) => c.toLowerCase()));
  for (const preset of QUICK_COLOR_PRESETS) {
    if (!lower.has(preset.value.toLowerCase())) {
      return preset.value;
    }
  }
  // Fallback vivid color not in existing list
  const extra = ['#14B8A6', '#F43F5E', '#A3E635', '#6366F1', '#FB7185', '#FBBF24'];
  for (const c of extra) {
    if (!lower.has(c.toLowerCase())) return c;
  }
  return '#FFFFFF';
}

export const DrawingPopover: React.FC<DrawingPopoverProps> = ({
  expanded,
  onToggleExpanded,
  isPenActive,
  onActivatePen,
  penColor,
  penWidth,
  penOpacity,
  penStyle,
  favoritePenPrimary,
  favoritePenSecondary,
  penSmoothing,
  drawingShape,
  favoriteColors,
  shortcuts = DEFAULT_SHORTCUTS,
  onSelectPenColor,
  onSelectPenWidth,
  onSelectPenOpacity,
  onSelectPenStyle,
  onSetFavoritePenPrimary,
  onSetFavoritePenSecondary,
  onChangePenSmoothing,
  onSelectDrawingShape,
  onAddFavoriteColor,
  onUpdateFavoriteColor,
  onRemoveFavoriteColor,
  onResetFavoriteColors,
}) => {
  const [colorEditorMode, setColorEditorMode] = useState<'closed' | 'add' | 'edit'>('closed');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [draftColor, setDraftColor] = useState<string>(() => parseHexToNormalized(penColor) ?? '#FFFFFF');
  const [hexInput, setHexInput] = useState<string>(() => parseHexToNormalized(penColor) ?? '#FFFFFF');
  const [duplicateHint, setDuplicateHint] = useState<boolean>(false);

  useEffect(() => {
    if (colorEditorMode === 'closed') {
      const norm = parseHexToNormalized(penColor);
      if (norm) {
        setDraftColor(norm);
        setHexInput(norm);
      }
    }
  }, [penColor, colorEditorMode]);

  // If the swatch being edited was deleted externally, close edit mode safely
  useEffect(() => {
    if (colorEditorMode === 'edit' && (editingIndex === null || editingIndex >= favoriteColors.length)) {
      setColorEditorMode('closed');
      setEditingIndex(null);
    }
  }, [colorEditorMode, editingIndex, favoriteColors.length]);

  const drawKeyLabel = formatShortcutKey(shortcuts.toggleDraw);

  const shapeItems: {
    id: DrawingShape;
    label: string;
    shortcutKey: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'freehand',
      label: 'Libre',
      shortcutKey: drawKeyLabel,
      icon: <Pencil className="w-3 h-3" />,
    },
    {
      id: 'line',
      label: 'Línea',
      shortcutKey: formatShortcutKey(shortcuts.line),
      icon: <Minus className="w-3 h-3 -rotate-45" />,
    },
    {
      id: 'arrow',
      label: 'Flecha',
      shortcutKey: formatShortcutKey(shortcuts.arrow),
      icon: <ArrowUpRight className="w-3 h-3" />,
    },
    {
      id: 'rect',
      label: 'Rectángulo',
      shortcutKey: formatShortcutKey(shortcuts.rect),
      icon: <Square className="w-3 h-3" />,
    },
    {
      id: 'ellipse',
      label: 'Elipse',
      shortcutKey: formatShortcutKey(shortcuts.ellipse),
      icon: <Circle className="w-3 h-3" />,
    },
  ];

  const activeStyleMeta = PEN_STYLES.find((s) => s.id === penStyle) ?? PEN_STYLES[0];
  const activeFavoriteIdx = favoriteColors.findIndex(
    (c) => c.toLowerCase() === penColor.toLowerCase()
  );

  const openAddColorBar = () => {
    if (colorEditorMode === 'add') {
      setColorEditorMode('closed');
      setDuplicateHint(false);
      return;
    }
    const currentNorm = parseHexToNormalized(penColor);
    const currentAlreadySaved =
      currentNorm !== null &&
      favoriteColors.some((c) => c.toLowerCase() === currentNorm.toLowerCase());
    const initial =
      currentNorm && !currentAlreadySaved ? currentNorm : pickNextSuggestedColor(favoriteColors);
    setEditingIndex(null);
    setDraftColor(initial);
    setHexInput(initial);
    setDuplicateHint(false);
    setColorEditorMode('add');
  };

  const openEditColorBar = (idx: number) => {
    const target = favoriteColors[idx];
    if (!target) return;
    const norm = parseHexToNormalized(target) ?? '#FFFFFF';
    setEditingIndex(idx);
    setDraftColor(norm);
    setHexInput(norm);
    setDuplicateHint(false);
    setColorEditorMode('edit');
    onSelectPenColor(norm);
    if (!isPenActive) onActivatePen();
  };

  const applyDraftColor = (nextRaw: string) => {
    const norm = parseHexToNormalized(nextRaw);
    setDuplicateHint(false);
    if (!norm) return;
    setDraftColor(norm);
    setHexInput(norm);
    onSelectPenColor(norm);
    if (!isPenActive) onActivatePen();
    if (colorEditorMode === 'edit' && editingIndex !== null) {
      onUpdateFavoriteColor(editingIndex, norm);
    }
  };

  const handleConfirmAddColor = () => {
    const norm = parseHexToNormalized(hexInput) ?? parseHexToNormalized(draftColor);
    if (!norm) return;
    const exists = favoriteColors.some((c) => c.toLowerCase() === norm.toLowerCase());
    if (exists) {
      onSelectPenColor(norm);
      if (!isPenActive) onActivatePen();
      setDuplicateHint(true);
      return;
    }
    onAddFavoriteColor(norm);
    onSelectPenColor(norm);
    if (!isPenActive) onActivatePen();
    setDuplicateHint(false);
    setColorEditorMode('closed');
  };

  const handleHexInputChange = (val: string) => {
    setHexInput(val);
    setDuplicateHint(false);
    const norm = parseHexToNormalized(val);
    if (norm) {
      setDraftColor(norm);
      onSelectPenColor(norm);
      if (!isPenActive) onActivatePen();
      if (colorEditorMode === 'edit' && editingIndex !== null) {
        onUpdateFavoriteColor(editingIndex, norm);
      }
    }
  };

  return (
    <div
      aria-label="Controles directos del lápiz"
      className="space-y-1.5 pt-1.5 border-t border-neutral-100 dark:border-neutral-800/80"
    >
      {/* DIRECT ROW A: Shapes + Quick Style/Width Toggle (Always visible, zero popovers) */}
      <div className="flex flex-wrap items-center justify-between gap-1">
        <div className="inline-flex items-center gap-0.5 rounded-md bg-neutral-100 dark:bg-[#1a1a1e] border border-neutral-200 dark:border-neutral-800 p-0.5">
          {shapeItems.map((sh) => {
            const active = isPenActive && drawingShape === sh.id;
            return (
              <button
                key={sh.id}
                type="button"
                onClick={() => {
                  onSelectDrawingShape(sh.id);
                  if (!isPenActive) onActivatePen();
                }}
                title={`${sh.label} (${sh.shortcutKey})`}
                className={
                  active
                    ? 'h-6 px-1.5 inline-flex items-center gap-1 rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 text-[10px] font-semibold cursor-pointer'
                    : 'h-6 px-1.5 inline-flex items-center gap-1 rounded text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 text-[10px] font-medium cursor-pointer'
                }
              >
                {sh.icon}
                <span className="hidden sm:inline leading-none">{sh.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onToggleExpanded}
          aria-expanded={expanded}
          title={expanded ? 'Ocultar estilo y grosor del lápiz' : 'Mostrar estilo y grosor del lápiz'}
          className={
            expanded
              ? 'h-6 px-1.5 inline-flex items-center gap-1 rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 text-[10px] font-semibold cursor-pointer'
              : 'h-6 px-1.5 inline-flex items-center gap-1 rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-[10px] font-medium cursor-pointer'
          }
        >
          <SlidersHorizontal className="w-3 h-3" />
          <span>{activeStyleMeta.shortLabel}</span>
          <span className="font-mono tabular-nums opacity-80">{penWidth.toFixed(1)}</span>
          {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>
      </div>

      {/* DIRECT ROW B: Favorite Colors Swatches + Add (+) + Edit + Reset (Always visible, 1-click access) */}
      <div className="flex flex-wrap items-center gap-1.5">
        {favoriteColors.map((col, idx) => {
          const active = penColor.toLowerCase() === col.toLowerCase();
          const isEditing = colorEditorMode === 'edit' && editingIndex === idx;
          const light = isLightColor(col);
          return (
            <div key={`${idx}-${col}`} className="relative group">
              <button
                type="button"
                onClick={() => {
                  if (colorEditorMode === 'edit' && editingIndex === idx) {
                    setColorEditorMode('closed');
                    setEditingIndex(null);
                    return;
                  }
                  setColorEditorMode('closed');
                  setEditingIndex(null);
                  onSelectPenColor(col);
                  if (!isPenActive) onActivatePen();
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  openEditColorBar(idx);
                }}
                title={`${col.toUpperCase()} · Clic: usar · Clic derecho: editar`}
                className="w-6 h-6 rounded-full border transition-transform hover:scale-110 cursor-pointer flex items-center justify-center"
                style={{
                  backgroundColor: col,
                  borderColor:
                    active || isEditing
                      ? 'var(--accent, #3b82f6)'
                      : light
                        ? 'rgba(100,116,139,0.55)'
                        : 'rgba(128,128,128,0.4)',
                  boxShadow:
                    active || isEditing ? '0 0 0 2px rgba(59,130,246,0.45)' : 'none',
                }}
              >
                {active && (
                  <Check
                    className="w-3 h-3"
                    style={{ color: light ? '#0f172a' : '#ffffff' }}
                  />
                )}
              </button>
              {favoriteColors.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (editingIndex === idx) {
                      setColorEditorMode('closed');
                      setEditingIndex(null);
                    }
                    onRemoveFavoriteColor(idx);
                  }}
                  title="Quitar color favorito"
                  className="hidden group-hover:flex absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 items-center justify-center cursor-pointer"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              )}
            </div>
          );
        })}

        {/* Add new favorite color (+) */}
        <button
          type="button"
          onClick={openAddColorBar}
          aria-pressed={colorEditorMode === 'add'}
          title="Agregar nuevo color favorito"
          className={
            colorEditorMode === 'add'
              ? 'h-6 px-1.5 rounded-full bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 inline-flex items-center gap-0.5 text-[10px] font-semibold cursor-pointer'
              : 'w-6 h-6 rounded-full border border-dashed border-neutral-400 dark:border-neutral-600 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex items-center justify-center cursor-pointer'
          }
        >
          <Plus className="w-3 h-3" />
          {colorEditorMode === 'add' && <span>Nuevo</span>}
        </button>

        {/* Edit currently active favorite color */}
        {activeFavoriteIdx !== -1 && (
          <button
            type="button"
            onClick={() => {
              if (colorEditorMode === 'edit' && editingIndex === activeFavoriteIdx) {
                setColorEditorMode('closed');
                setEditingIndex(null);
              } else {
                openEditColorBar(activeFavoriteIdx);
              }
            }}
            aria-pressed={colorEditorMode === 'edit'}
            title="Editar color seleccionado"
            className={
              colorEditorMode === 'edit'
                ? 'h-6 px-1.5 rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 inline-flex items-center gap-1 text-[10px] font-semibold cursor-pointer'
                : 'h-6 w-6 rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex items-center justify-center cursor-pointer'
            }
          >
            <Pencil className="w-3 h-3" />
          </button>
        )}

        {/* Restore default colors (always recovers Pure White #FFFFFF & essentials in 1 click) */}
        {onResetFavoriteColors && (
          <button
            type="button"
            onClick={() => {
              setColorEditorMode('closed');
              setEditingIndex(null);
              setDuplicateHint(false);
              onResetFavoriteColors();
            }}
            title="Restablecer colores predeterminados (incluye Blanco #FFFFFF)"
            className="h-6 w-6 rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex items-center justify-center cursor-pointer ml-auto"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* INLINE COLOR CREATOR / EDITOR (opens inline without any floating popup) */}
      {colorEditorMode !== 'closed' && (
        <div className="p-2 rounded-md bg-neutral-50 dark:bg-[#17171a] border border-neutral-200 dark:border-neutral-800 space-y-2">
          <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
            <span>
              {colorEditorMode === 'add'
                ? 'Agregar color favorito'
                : `Editando color #${(editingIndex ?? 0) + 1}`}
            </span>
            <button
              type="button"
              onClick={() => {
                setColorEditorMode('closed');
                setEditingIndex(null);
                setDuplicateHint(false);
              }}
              title="Cerrar editor de color"
              className="p-0.5 rounded text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-100 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>

          {/* Quick 1-click presets including Pure White (#FFFFFF) & Black (#111827) */}
          <div className="flex flex-wrap items-center gap-1">
            {QUICK_COLOR_PRESETS.map((preset) => {
              const selected = draftColor.toLowerCase() === preset.value.toLowerCase();
              const light = isLightColor(preset.value);
              return (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => applyDraftColor(preset.value)}
                  title={`${preset.label} (${preset.value})`}
                  className="w-5 h-5 rounded-full border transition-transform hover:scale-110 cursor-pointer flex items-center justify-center"
                  style={{
                    backgroundColor: preset.value,
                    borderColor: selected
                      ? 'var(--accent, #3b82f6)'
                      : light
                        ? 'rgba(100,116,139,0.55)'
                        : 'rgba(128,128,128,0.4)',
                    boxShadow: selected ? '0 0 0 2px rgba(59,130,246,0.45)' : 'none',
                  }}
                >
                  {selected && (
                    <Check
                      className="w-2.5 h-2.5"
                      style={{ color: light ? '#0f172a' : '#ffffff' }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Native color picker + Editable #HEX input + Action buttons */}
          <div className="flex items-center gap-1.5">
            <label
              title="Elegir cualquier color"
              className="relative w-7 h-7 rounded-md border border-neutral-300 dark:border-neutral-700 overflow-hidden shrink-0 cursor-pointer"
              style={{ backgroundColor: draftColor }}
            >
              <input
                type="color"
                value={parseHexToNormalized(draftColor) ?? '#FFFFFF'}
                onChange={(e) => applyDraftColor(e.target.value)}
                aria-label="Selector de color libre"
                className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
              />
            </label>

            <input
              type="text"
              value={hexInput}
              onChange={(e) => handleHexInputChange(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter' && colorEditorMode === 'add') {
                  e.preventDefault();
                  handleConfirmAddColor();
                } else if (e.key === 'Escape') {
                  setColorEditorMode('closed');
                  setEditingIndex(null);
                }
              }}
              placeholder="#FFFFFF"
              maxLength={7}
              aria-label="Código hexadecimal del color"
              className="w-[82px] h-7 px-2 rounded-md border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#111114] font-mono text-[11px] uppercase text-neutral-900 dark:text-neutral-100 outline-none focus:border-neutral-500 select-text"
            />

            {colorEditorMode === 'add' ? (
              <button
                type="button"
                onClick={handleConfirmAddColor}
                className="h-7 px-2.5 inline-flex items-center gap-1 rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 text-[11px] font-semibold cursor-pointer ml-auto"
              >
                <Plus className="w-3 h-3" />
                <span>Añadir</span>
              </button>
            ) : (
              <div className="flex items-center gap-1 ml-auto">
                {editingIndex !== null && favoriteColors.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      onRemoveFavoriteColor(editingIndex);
                      setColorEditorMode('closed');
                      setEditingIndex(null);
                    }}
                    title="Eliminar este color favorito"
                    className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-neutral-200 dark:border-neutral-700 text-neutral-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setColorEditorMode('closed');
                    setEditingIndex(null);
                  }}
                  className="h-7 px-2.5 rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 text-[11px] font-semibold cursor-pointer"
                >
                  Listo
                </button>
              </div>
            )}
          </div>

          {duplicateHint && (
            <p className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
              Ese color ya está en tus favoritos. Elige otro tono o edita el existente.
            </p>
          )}
        </div>
      )}

      {/* INLINE EXPANDABLE PEN DETAILS: Stroke Width + Pen Style (stays open cleanly, never a popup) */}
      {expanded && (
        <div className="pt-1.5 border-t border-neutral-100 dark:border-neutral-800/80 space-y-2">
          {/* Stroke Width Slider + Quick Presets */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              <span>Grosor (Alt + Rueda)</span>
              <span className="font-mono text-neutral-900 dark:text-neutral-100 tabular-nums">
                {penWidth.toFixed(1)} px
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={1}
                max={32}
                step={0.5}
                value={penWidth}
                onChange={(e) => {
                  onSelectPenWidth(Number(e.target.value));
                  if (!isPenActive) onActivatePen();
                }}
                aria-label="Grosor del trazo"
                className="flex-1 h-1.5 accent-neutral-900 dark:accent-neutral-100 cursor-pointer"
              />
              <div className="inline-flex items-center gap-0.5 shrink-0">
                {QUICK_WIDTHS.map((w) => {
                  const isActiveW = Math.abs(penWidth - w) < 0.4;
                  return (
                    <button
                      key={w}
                      type="button"
                      onClick={() => {
                        onSelectPenWidth(w);
                        if (!isPenActive) onActivatePen();
                      }}
                      className={
                        isActiveW
                          ? 'w-5 h-5 rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 flex items-center justify-center cursor-pointer'
                          : 'w-5 h-5 rounded border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center cursor-pointer'
                      }
                      title={`Grosor ${w}px`}
                    >
                      <span
                        className="rounded-full block"
                        style={{
                          width: Math.max(3, Math.min(11, w * 0.6)),
                          height: Math.max(3, Math.min(11, w * 0.6)),
                          backgroundColor: isActiveW ? 'currentColor' : penColor,
                          border:
                            !isActiveW && isLightColor(penColor)
                              ? '1px solid rgba(100,116,139,0.55)'
                              : 'none',
                        }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Stroke Opacity / Tonality Slider + Quick Presets (100% solid by default) */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              <span>Tonalidad / Opacidad</span>
              <span className="font-mono text-neutral-900 dark:text-neutral-100 tabular-nums">
                {Math.round(penOpacity * 100)}%
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={10}
                max={100}
                step={5}
                value={Math.round(penOpacity * 100)}
                onChange={(e) => {
                  onSelectPenOpacity(Number(e.target.value) / 100);
                  if (!isPenActive) onActivatePen();
                }}
                aria-label="Tonalidad u opacidad del lápiz"
                className="flex-1 h-1.5 accent-neutral-900 dark:accent-neutral-100 cursor-pointer"
              />
              <div className="inline-flex items-center gap-0.5 shrink-0">
                {QUICK_OPACITIES.map((op) => {
                  const pct = Math.round(op * 100);
                  const isActiveOp = Math.abs(penOpacity - op) < 0.03;
                  return (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => {
                        onSelectPenOpacity(op);
                        if (!isPenActive) onActivatePen();
                      }}
                      className={
                        isActiveOp
                          ? 'h-5 px-1.5 rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 text-[9px] font-mono font-semibold cursor-pointer'
                          : 'h-5 px-1.5 rounded border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-[9px] font-mono cursor-pointer'
                      }
                      title={`Opacidad ${pct}%`}
                    >
                      {pct}%
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Pen Style with Dual Favorites (★ Primary / ☆ Secondary for X toggle) */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              <span>Tipo de trazo</span>
              <span className="font-mono normal-case text-neutral-400">
                Tecla {drawKeyLabel}: ★ ↔ ☆
              </span>
            </div>

            <div className="grid grid-cols-1 gap-1">
              {PEN_STYLES.map((st) => {
                const active = penStyle === st.id;
                const isPrimary = favoritePenPrimary === st.id;
                const isSecondary = favoritePenSecondary === st.id;

                return (
                  <div key={st.id} className="space-y-1">
                    <div
                      className={`flex items-center justify-between gap-1 px-2 py-0.5 rounded-md border transition-colors ${
                        active
                          ? 'bg-neutral-900 dark:bg-neutral-100 border-neutral-900 dark:border-neutral-100 text-white dark:text-neutral-950'
                          : 'border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectPenStyle(st.id);
                          if (drawingShape !== 'freehand') {
                            onSelectDrawingShape('freehand');
                          }
                          if (!isPenActive) onActivatePen();
                        }}
                        className="flex-1 min-w-0 text-left flex items-center justify-between gap-1.5 cursor-pointer py-0.5"
                      >
                        <span className="text-[11px] font-semibold truncate">{st.label}</span>
                        <span
                          className={`text-[9px] font-mono shrink-0 ${
                            active ? 'opacity-75' : 'text-neutral-400 dark:text-neutral-500'
                          }`}
                        >
                          {st.hint}
                        </span>
                      </button>

                      {/* Dual favorite star buttons: ★ (Primary) & ☆ (Secondary) */}
                      <div className="inline-flex items-center gap-0.5 shrink-0 pl-1 border-l border-current/15">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSetFavoritePenPrimary(st.id);
                          }}
                          title={`Fijar como Favorito 1 (★ · predeterminado con ${drawKeyLabel})`}
                          aria-label={`Fijar ${st.label} como Favorito 1`}
                          className={`w-5 h-5 inline-flex items-center justify-center rounded transition-colors cursor-pointer ${
                            isPrimary
                              ? active
                                ? 'text-amber-400 dark:text-amber-600'
                                : 'text-amber-500 dark:text-amber-400'
                              : active
                                ? 'text-white/35 dark:text-neutral-950/35 hover:text-amber-300 dark:hover:text-amber-600'
                                : 'text-neutral-300 dark:text-neutral-600 hover:text-amber-500'
                          }`}
                        >
                          <Star className={`w-3 h-3 ${isPrimary ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSetFavoritePenSecondary(st.id);
                          }}
                          title={`Fijar como Favorito 2 (☆ · alternar con ${drawKeyLabel})`}
                          aria-label={`Fijar ${st.label} como Favorito 2`}
                          className={`w-5 h-5 inline-flex items-center justify-center rounded text-[11px] leading-none font-bold transition-colors cursor-pointer ${
                            isSecondary
                              ? active
                                ? 'text-sky-300 dark:text-sky-700 bg-white/15 dark:bg-black/10'
                                : 'text-sky-600 dark:text-sky-400 bg-sky-500/15'
                              : active
                                ? 'text-white/35 dark:text-neutral-950/35 hover:text-sky-300 dark:hover:text-sky-700'
                                : 'text-neutral-400 dark:text-neutral-600 hover:text-sky-500'
                          }`}
                        >
                          ☆
                        </button>
                      </div>
                    </div>

                    {/* Inline smoothing level control when Calígrafo 2 · Precisión is active */}
                    {st.id === 'cal-2-lazy-brush' && active && (
                      <div className="px-2 py-1 rounded-md bg-neutral-100 dark:bg-[#111114] border border-neutral-200 dark:border-neutral-800 space-y-0.5">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-medium text-neutral-600 dark:text-neutral-300">
                            Suavizado (Lazy Brush)
                          </span>
                          <span className="font-mono font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                            {Math.round(penSmoothing)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={10}
                          max={100}
                          step={5}
                          value={penSmoothing}
                          onChange={(e) => onChangePenSmoothing(Number(e.target.value))}
                          aria-label="Nivel de suavizado de Calígrafo 2"
                          className="w-full h-1.5 accent-neutral-900 dark:accent-neutral-100 cursor-pointer"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
