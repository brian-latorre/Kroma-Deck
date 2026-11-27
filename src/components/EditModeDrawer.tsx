import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowDownToLine,
  ArrowLeft,
  ArrowUp,
  ArrowUpToLine,
  BookmarkPlus,
  Box,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardPaste,
  Code2,
  Copy,
  Crop,
  Download,
  Eye,
  Film,
  Group,
  Image as ImageIcon,
  Layers,
  Library,
  Lock,
  Maximize2,
  Minimize2,
  Palette,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Shapes,
  Sparkles,
  Square,
  Trash2,
  Type,
  Undo2,
  Ungroup,
  Unlock,
  Upload,
  Wand2,
} from 'lucide-react';
import { DEFAULT_VIDEO_STAGE } from '../data/demoDecks';
import {
  SLIDE_TEMPLATE_CATEGORIES,
  SLIDE_TEMPLATE_REGISTRY,
  SlideTemplateCategoryId,
} from '../data/slideTemplates';
import { VisualizationTemplate } from '../data/visualizationLibrary';
import {
  ANIMATION_CURVES,
  AnimationCurve,
  CustomElementType,
  CustomLibraryItem,
  CustomSceneElement,
  CustomTokens,
  DEFAULT_SLIDE_ANIMATION,
  ELEMENT_ACCENT_SWATCHES,
  ElementContainerStyle,
  ElementStyleOverride,
  ElementVisualShadow,
  ElementVisualStyle,
  ImageFit,
  ImageMask,
  ManimClipItem,
  PLAYBACK_MODES,
  PlaybackMode,
  ProjectIdentity,
  SLIDE_LAYOUT_META,
  Scene3DConfig,
  Slide,
  SlideAnimationConfig,
  SlideBackdrop,
  SlideBackdropGlow,
  SlideBackdropPattern,
  SlideLayout,
  StyleVariant,
  ThemeMode,
  VideoStageData,
} from '../types/presentation';
import { dataUrlToBlob, saveAssetBlob } from '../utils/assetStore';
import { parseCustomLibraryJson } from '../utils/customLibraryStorage';
import { fileOrBlobToOptimizedDataUrl } from '../utils/imageOptimize';
import { getSelectableElementsForSlide, resolveHighlight } from '../utils/slideElements';
import { QuickAiActionType } from '../utils/slideSteps';
import { VisualQaIssue } from '../utils/visualQaLinter';
import { CanvasStage } from './CanvasStage';
import { ManimEditorSection } from './ManimEditorSection';
import { NumericScrubInput } from './NumericScrubInput';
import { DEFAULT_SCENE_3D_CONFIG } from './Scene3DRenderer';

export type EditDrawerTab = 'insert' | 'inspector' | 'ai-json';

export type CopiedBadgeType =
  | 'deck'
  | 'slide'
  | 'ai-context'
  | 'ai-deck-context'
  | 'master-new-deck'
  | 'master-iterate-deck'
  | 'qa-fix'
  | 'quick-ai'
  | null;

interface EditModeDrawerProps {
  slide: Slide;
  theme?: ThemeMode;
  variant?: StyleVariant;
  identity?: ProjectIdentity;
  deckCustomTokens?: CustomTokens;
  canDeleteSlide: boolean;
  activeTab: EditDrawerTab;
  onChangeTab: (tab: EditDrawerTab) => void;
  selectedElementId: string | null;
  multiSelectedIds?: string[];
  croppingElementId?: string | null;
  currentVisualProgress: number;
  isInspectingKeyframe: boolean;
  visualQaIssues?: VisualQaIssue[];
  onHoverQaElements?: (ids: string[], severity?: 'error' | 'warning') => void;
  onAutoFixQa?: () => void;
  onCopyQaFixPrompt?: () => void;
  onCopyQuickAiPrompt?: (kind: QuickAiActionType) => void;
  onSelectElement: (id: string | null) => void;
  onToggleCropElement?: (id: string | null) => void;
  onUnlockToFreeScene?: () => void;
  onQuickAddElement?: (type: CustomElementType) => void;
  onDuplicateSelectedElement?: () => void;
  onGroupSelected?: () => void;
  onUngroupSelected?: () => void;
  onReorderElementLayer?: (id: string, action: 'front' | 'forward' | 'backward' | 'back') => void;
  onSaveElementToLibrary?: (element: CustomSceneElement, name: string, category: string) => void;
  onSaveSlideAsStandard?: (name: string, category: string) => void;
  onImportCustomItems?: (items: CustomLibraryItem[]) => void;
  onSaveManimClip?: (clip: Omit<ManimClipItem, 'id' | 'createdAt'>) => void;
  onOpenLibrary?: () => void;
  onApplyUniversalTemplate?: (template: VisualizationTemplate) => void;
  onChangeLayout: (layout: SlideLayout) => void;
  onUpdateSlide: (updater: (prev: Slide) => Slide) => void;
  onResetPositions: () => void;
  onReplayEntrance: () => void;
  onChangePlaybackMode: (mode: PlaybackMode) => void;
  onInspectPdfKeyframe: (keyframe: number) => void;
  onTogglePreviewPdfKeyframe: () => void;
  onDeleteCurrentSlide: () => void;
  onCopyAiContext: () => void;
  onCopyAiDeckContext?: () => void;
  onCopyMasterNewDeckPrompt?: () => void;
  onCopyMasterIterateDeckPrompt?: () => void;
  onCopySlideJson: () => void;
  onOpenPasteSlideJson: () => void;
  onExportDeckJson?: (embedAssets: boolean) => void;
  onOpenImportJson: () => void;
  copiedBadge: CopiedBadgeType;
  canUndoEdit?: boolean;
  canRedoEdit?: boolean;
  onUndoEdit?: () => void;
  onRedoEdit?: () => void;
  fullscreenEditMode?: boolean;
  onToggleFullscreenEdit?: () => void;
}

const CONTAINER_STYLES: { id: ElementContainerStyle; label: string }[] = [
  { id: 'default', label: 'Base' },
  { id: 'solid', label: 'Sólido' },
  { id: 'outline', label: 'Contorno' },
  { id: 'open', label: 'Abierto' },
  { id: 'elevated', label: 'Elevado' },
  { id: 'glass', label: 'Glass' },
  { id: 'gradient', label: 'Gradiente' },
  { id: 'accent-bar', label: 'Barra Acento' },
  { id: 'technical-frame', label: 'Marco HUD' },
  { id: 'pill', label: 'Pastilla' },
];

const SVG_CONTAINER_STYLES: { id: ElementContainerStyle; label: string }[] = [
  { id: 'open', label: 'Abierto' },
  { id: 'technical-frame', label: 'Marco HUD' },
  { id: 'elevated', label: 'Elevado' },
  { id: 'glass', label: 'Glass' },
  { id: 'outline', label: 'Contorno' },
];

const SHADOW_PRESETS: { id: ElementVisualShadow; label: string }[] = [
  { id: 'none', label: 'Ninguna' },
  { id: 'soft', label: 'Suave' },
  { id: 'deep', label: 'Profunda' },
  { id: 'glow', label: 'Glow' },
];

const BACKDROP_PATTERNS: { id: SlideBackdropPattern; label: string }[] = [
  { id: 'inherit', label: 'Heredar' },
  { id: 'dots', label: 'Puntos' },
  { id: 'grid', label: 'Grilla' },
  { id: 'isometric', label: 'Isométrico' },
  { id: 'diagonal', label: 'Diagonal' },
  { id: 'none', label: 'Limpio' },
];

const BACKDROP_GLOWS: { id: SlideBackdropGlow; label: string }[] = [
  { id: 'none', label: 'Sin halo' },
  { id: 'top-right', label: 'Sup. Der.' },
  { id: 'bottom-left', label: 'Inf. Izq.' },
  { id: 'center', label: 'Centro' },
  { id: 'dual', label: 'Dual' },
];

const TEMPLATE_SAVE_CATEGORIES = [
  'Portadas',
  'Bento & Datos',
  'Narrativa & Editorial',
  'Arquitectura & Procesos',
  'Comparativas',
  'Mis Estándares',
];

const QUICK_ADD_ITEMS: { type: CustomElementType; label: string; icon: React.ReactNode }[] = [
  { type: 'text', label: 'Texto', icon: <Type className="w-3.5 h-3.5" /> },
  { type: 'image', label: 'Imagen', icon: <ImageIcon className="w-3.5 h-3.5" /> },
  { type: 'container', label: 'Forma / Caja', icon: <Square className="w-3.5 h-3.5" /> },
  { type: 'svg-graphic', label: 'Gráfico SVG', icon: <Shapes className="w-3.5 h-3.5" /> },
  { type: 'scene-3d', label: 'Escena 3D', icon: <Box className="w-3.5 h-3.5" /> },
  { type: 'code-stepper', label: 'Código', icon: <Code2 className="w-3.5 h-3.5" /> },
  { type: 'video', label: 'Video / Manim', icon: <Film className="w-3.5 h-3.5" /> },
];

export const EditModeDrawer: React.FC<EditModeDrawerProps> = ({
  slide,
  theme = 'dark',
  variant = 'standard',
  identity = 'core-cs',
  deckCustomTokens,
  canDeleteSlide,
  activeTab,
  onChangeTab,
  selectedElementId,
  multiSelectedIds = [],
  croppingElementId = null,
  currentVisualProgress,
  isInspectingKeyframe,
  visualQaIssues = [],
  onHoverQaElements,
  onAutoFixQa,
  onCopyQaFixPrompt,
  onCopyQuickAiPrompt,
  onSelectElement,
  onToggleCropElement,
  onUnlockToFreeScene,
  onQuickAddElement,
  onDuplicateSelectedElement,
  onGroupSelected,
  onUngroupSelected,
  onReorderElementLayer,
  onSaveElementToLibrary,
  onSaveSlideAsStandard,
  onImportCustomItems,
  onSaveManimClip,
  onOpenLibrary,
  onApplyUniversalTemplate,
  onChangeLayout,
  onUpdateSlide,
  onResetPositions,
  onReplayEntrance,
  onChangePlaybackMode,
  onInspectPdfKeyframe,
  onTogglePreviewPdfKeyframe,
  onDeleteCurrentSlide,
  onCopyAiContext,
  onCopyAiDeckContext,
  onCopyMasterNewDeckPrompt,
  onCopyMasterIterateDeckPrompt,
  onCopySlideJson,
  onOpenPasteSlideJson,
  onExportDeckJson,
  onOpenImportJson,
  copiedBadge,
  canUndoEdit = false,
  canRedoEdit = false,
  onUndoEdit,
  onRedoEdit,
  fullscreenEditMode = false,
  onToggleFullscreenEdit,
}) => {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [scene3dDraft, setScene3dDraft] = useState('');
  const [scene3dError, setScene3dError] = useState<string | null>(null);
  const [savingSlideOpen, setSavingSlideOpen] = useState(false);
  const [savingInsertTplOpen, setSavingInsertTplOpen] = useState(false);
  const [saveSlideName, setSaveSlideName] = useState('');
  const [saveSlideCategory, setSaveSlideCategory] = useState('Portadas');
  const [savingElOpen, setSavingElOpen] = useState(false);
  const [saveElName, setSaveElName] = useState('');
  const [saveElCategory, setSaveElCategory] = useState('Bloques');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [templateImportError, setTemplateImportError] = useState<string | null>(null);
  const [activeTemplateCategory, setActiveTemplateCategory] = useState<'all' | SlideTemplateCategoryId>('all');
  const [visualStyleOpen, setVisualStyleOpen] = useState(false);
  const [backdropOpen, setBackdropOpen] = useState(false);
  const [tokensOpen, setTokensOpen] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);
  const [embedAssetsExport, setEmbedAssetsExport] = useState(true);
  const importTemplateInputRef = useRef<HTMLInputElement | null>(null);

  const flashSavedNotice = (msg: string) => {
    setSavedNotice(msg);
    window.setTimeout(() => {
      setSavedNotice((curr) => (curr === msg ? null : curr));
    }, 2400);
  };

  useEffect(() => {
    setConfirmingDelete(false);
  }, [slide.id]);

  const customElements = slide.elements ?? [];
  const selectedCustomEl =
    slide.layout === 'custom-scene' && selectedElementId
      ? customElements.find((e) => e.id === selectedElementId) ?? null
      : null;

  const selectableLegacyElements = getSelectableElementsForSlide(slide);
  const activeLegacyElement =
    slide.layout !== 'custom-scene'
      ? selectableLegacyElements.find((el) => el.id === selectedElementId) ?? null
      : null;

  useEffect(() => {
    if (selectedCustomEl?.type === 'scene-3d') {
      setScene3dDraft(
        JSON.stringify(selectedCustomEl.scene3d ?? DEFAULT_SCENE_3D_CONFIG, null, 2)
      );
      setScene3dError(null);
    }
  }, [selectedCustomEl?.id, selectedCustomEl?.type]);

  const stopKeys = (e: React.KeyboardEvent) => e.stopPropagation();

  const animConfig: SlideAnimationConfig = {
    ...DEFAULT_SLIDE_ANIMATION,
    ...(slide.animation ?? {}),
  };

  const updateAnimation = (patch: Partial<SlideAnimationConfig>) => {
    onUpdateSlide((prev) => ({
      ...prev,
      animation: {
        ...DEFAULT_SLIDE_ANIMATION,
        ...(prev.animation ?? {}),
        ...patch,
      },
    }));
  };

  const updateCustomElement = (elId: string, patch: Partial<CustomSceneElement>) => {
    onUpdateSlide((prev) => ({
      ...prev,
      elements: (prev.elements ?? []).map((item) =>
        item.id === elId ? { ...item, ...patch } : item
      ),
    }));
  };

  const updateElementVisualStyle = (elId: string, patch: Partial<ElementVisualStyle>) => {
    onUpdateSlide((prev) => ({
      ...prev,
      elements: (prev.elements ?? []).map((item) => {
        if (item.id !== elId) return item;
        const merged: ElementVisualStyle = { ...(item.visualStyle ?? {}), ...patch };
        for (const k of Object.keys(merged) as (keyof ElementVisualStyle)[]) {
          if (merged[k] === undefined || merged[k] === '') {
            delete merged[k];
          }
        }
        return {
          ...item,
          visualStyle: Object.keys(merged).length > 0 ? merged : undefined,
        };
      }),
    }));
  };

  const updateSlideBackdrop = (patch: Partial<SlideBackdrop>) => {
    onUpdateSlide((prev) => {
      const merged: SlideBackdrop = { ...(prev.backdrop ?? {}), ...patch };
      if (!merged.splitPanel) delete merged.splitPanel;
      const hasContent =
        (merged.pattern && merged.pattern !== 'inherit') ||
        (merged.glow && merged.glow !== 'none') ||
        Boolean(merged.splitPanel);
      return {
        ...prev,
        backdrop: hasContent ? merged : undefined,
      };
    });
  };

  const updateSlideCustomTokens = (patch: Partial<CustomTokens>) => {
    onUpdateSlide((prev) => {
      const merged: CustomTokens = { ...(prev.customTokens ?? {}), ...patch };
      for (const k of Object.keys(merged) as (keyof CustomTokens)[]) {
        if (!merged[k] || !String(merged[k]).trim()) {
          delete merged[k];
        }
      }
      return {
        ...prev,
        customTokens: Object.keys(merged).length > 0 ? merged : undefined,
      };
    });
  };

  const handleImportTemplateFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onImportCustomItems) return;
    setTemplateImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = typeof reader.result === 'string' ? reader.result : '';
        const imported = parseCustomLibraryJson(text);
        onImportCustomItems(imported);
        flashSavedNotice(`Importada(s) ${imported.length} plantilla(s) en Mis Estándares`);
      } catch (err) {
        setTemplateImportError(
          err instanceof Error ? err.message : 'No se pudo importar el JSON de plantilla.'
        );
      }
    };
    reader.readAsText(file);
  };

  const deleteCustomElement = (elId: string) => {
    onUpdateSlide((prev) => ({
      ...prev,
      elements: (prev.elements ?? []).filter((item) => item.id !== elId),
    }));
    onSelectElement(null);
  };

  const updateLegacyElementStyle = (id: string, patch: Partial<ElementStyleOverride>) => {
    onUpdateSlide((prev) => ({
      ...prev,
      elementStyles: {
        ...(prev.elementStyles ?? {}),
        [id]: {
          ...(prev.elementStyles?.[id] ?? {}),
          ...patch,
        },
      },
    }));
  };

  const updateVideoStageData = (patch: Partial<VideoStageData>) => {
    onUpdateSlide((prev) => ({
      ...prev,
      videoData: {
        ...DEFAULT_VIDEO_STAGE,
        ...(prev.videoData ?? {}),
        ...patch,
      },
    }));
  };

  const handleImageFileUpload = async (
    elId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImageUploading(true);
    setImageUploadError(null);
    try {
      const optimized = await fileOrBlobToOptimizedDataUrl(file);
      const blob = await dataUrlToBlob(optimized.dataUrl);
      const { assetId } = await saveAssetBlob(blob, { name: file.name });
      updateCustomElement(elId, {
        assetId,
        imageSrc: '',
        imageAlt: file.name.replace(/\.[^.]+$/, ''),
      });
      flashSavedNotice('Imagen almacenada en IndexedDB');
    } catch (err) {
      setImageUploadError(
        err instanceof Error ? err.message : 'No se pudo procesar la imagen.'
      );
    } finally {
      setImageUploading(false);
    }
  };

  const hasMovedAnything =
    Object.values(slide.blockOffsets ?? {}).some(
      (o) => Math.abs(o.x) > 0.5 || Math.abs(o.y) > 0.5
    ) ||
    Object.values(slide.connectorOverrides ?? {}).some(
      (c) => c.dx1 !== 0 || c.dy1 !== 0 || c.dx2 !== 0 || c.dy2 !== 0
    );

  const canGroupNow =
    slide.layout === 'custom-scene' &&
    multiSelectedIds.length >= 2 &&
    Boolean(onGroupSelected);
  const canUngroupNow =
    slide.layout === 'custom-scene' &&
    Boolean(selectedCustomEl?.groupId) &&
    Boolean(onUngroupSelected);

  const qaErrors = visualQaIssues.filter((i) => i.severity === 'error').length;
  const qaWarnings = visualQaIssues.filter((i) => i.severity === 'warning').length;

  const inputCls =
    'w-full px-2 py-1.5 text-xs rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-neutral-500';
  const labelCls = 'block text-[10px] font-medium text-neutral-500 dark:text-neutral-400 mb-1';

  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121214] overflow-hidden">
      {/* Compact 3-Tab Header + Undo/Redo + Expand */}
      <div className="px-2 py-1.5 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/80 dark:bg-[#161619] flex items-center justify-between gap-1.5 shrink-0">
        <div
          role="tablist"
          aria-label="Pestañas de edición"
          className="flex-1 grid grid-cols-3 gap-0.5 p-0.5 rounded-md bg-neutral-200/70 dark:bg-[#0c0c0e]"
        >
          {(
            [
              { id: 'insert', label: 'Insertar' },
              { id: 'inspector', label: 'Inspector' },
              { id: 'ai-json', label: 'IA / JSON' },
            ] as { id: EditDrawerTab; label: string }[]
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeTab(tab.id)}
                className={
                  active
                    ? 'relative py-1 px-1.5 text-[11px] font-semibold rounded bg-white dark:bg-[#1d1d21] text-neutral-950 dark:text-white shadow-xs cursor-pointer transition-colors'
                    : 'relative py-1 px-1.5 text-[11px] font-medium rounded text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer transition-colors'
                }
              >
                <span>{tab.label}</span>
                {tab.id === 'ai-json' && visualQaIssues.length > 0 && (
                  <span
                    className={`ml-1 inline-flex items-center justify-center min-w-[15px] h-[15px] px-1 text-[9px] font-mono font-bold rounded-full ${
                      qaErrors > 0
                        ? 'bg-rose-500 text-white'
                        : 'bg-amber-400 text-neutral-950'
                    }`}
                  >
                    {visualQaIssues.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="inline-flex items-center gap-0.5 shrink-0">
          {onUndoEdit && (
            <button
              type="button"
              onClick={onUndoEdit}
              disabled={!canUndoEdit}
              title="Deshacer (Ctrl+Z)"
              className="h-7 w-7 inline-flex items-center justify-center rounded-md text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 disabled:opacity-30 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
          )}
          {onRedoEdit && (
            <button
              type="button"
              onClick={onRedoEdit}
              disabled={!canRedoEdit}
              title="Rehacer (Ctrl+Y)"
              className="h-7 w-7 inline-flex items-center justify-center rounded-md text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 disabled:opacity-30 cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          )}
          {onToggleFullscreenEdit && (
            <button
              type="button"
              onClick={onToggleFullscreenEdit}
              title={fullscreenEditMode ? 'Salir de pantalla completa' : 'Editor en pantalla completa'}
              className="h-7 w-7 inline-flex items-center justify-center rounded-md text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 cursor-pointer"
            >
              {fullscreenEditMode ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Transient toast inside drawer */}
      {savedNotice && (
        <div className="mx-3 mt-2 px-2.5 py-1.5 text-[11px] font-medium rounded-md border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 shrink-0">
          {savedNotice}
        </div>
      )}

      {/* Scrollable Tab Body */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3 space-y-4 admin-scroll">
        {/* ================================================================
            TAB 1: INSERTAR
           ================================================================ */}
        {activeTab === 'insert' && (
          <>
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                  Agregar al lienzo
                </h3>
                <span className="text-[10px] font-mono text-neutral-400">1920×1080</span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {QUICK_ADD_ITEMS.map((item) => (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => {
                      onQuickAddElement?.(item.type);
                      onChangeTab('inspector');
                    }}
                    className="flex items-center gap-2 px-2.5 py-2 text-xs font-medium rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] text-neutral-800 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors cursor-pointer"
                  >
                    <span className="text-neutral-500 dark:text-neutral-400">{item.icon}</span>
                    <span className="truncate">{item.label}</span>
                  </button>
                ))}
              </div>
            </section>

            {/* Open Full Library (Universal Templates + Mis Estándares + Clips Manim) */}
            {onOpenLibrary && (
              <section className="space-y-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={onOpenLibrary}
                  className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:opacity-90 cursor-pointer"
                >
                  <Library className="w-3.5 h-3.5" />
                  <span>Abrir Biblioteca (Plantillas · Estándares · Manim)</span>
                </button>
              </section>
            )}

            {/* Categorized High-Craft Template Registry + Quick Authoring */}
            {onApplyUniversalTemplate && (
              <section className="space-y-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    Plantillas visuales
                  </h3>
                  <span className="text-[10px] font-mono text-neutral-400">
                    {SLIDE_TEMPLATE_REGISTRY.length} diseños
                  </span>
                </div>

                {/* Category filter pills */}
                <div className="flex items-center gap-1 overflow-x-auto pb-0.5 admin-scroll">
                  <button
                    type="button"
                    onClick={() => setActiveTemplateCategory('all')}
                    className={
                      activeTemplateCategory === 'all'
                        ? 'px-2 py-0.5 text-[10px] font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 whitespace-nowrap shrink-0 cursor-pointer'
                        : 'px-2 py-0.5 text-[10px] font-medium rounded border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 whitespace-nowrap shrink-0 cursor-pointer'
                    }
                  >
                    Todas
                  </button>
                  {SLIDE_TEMPLATE_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveTemplateCategory(cat.id)}
                      className={
                        activeTemplateCategory === cat.id
                          ? 'px-2 py-0.5 text-[10px] font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 whitespace-nowrap shrink-0 cursor-pointer'
                          : 'px-2 py-0.5 text-[10px] font-medium rounded border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 whitespace-nowrap shrink-0 cursor-pointer'
                      }
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {SLIDE_TEMPLATE_REGISTRY.filter(
                    (tpl) =>
                      activeTemplateCategory === 'all' || tpl.category === activeTemplateCategory
                  ).map((tpl) => {
                    const catLabel =
                      SLIDE_TEMPLATE_CATEGORIES.find((c) => c.id === tpl.category)?.label ?? '';
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => onApplyUniversalTemplate(tpl)}
                        className="px-2.5 py-2 text-left rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#17171a] hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors cursor-pointer"
                      >
                        <div className="text-[9px] font-mono uppercase tracking-wide text-neutral-400 truncate">
                          {catLabel}
                        </div>
                        <div className="text-[11px] font-semibold text-neutral-900 dark:text-neutral-100 truncate mt-0.5">
                          {tpl.name}
                        </div>
                        <div className="text-[10px] text-neutral-500 dark:text-neutral-400 line-clamp-2 leading-snug mt-0.5">
                          {tpl.summary}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Quick Template Authoring: Save current slide as template + Import template JSON */}
                {(onSaveSlideAsStandard || onImportCustomItems) && (
                  <div className="space-y-1.5 pt-1">
                    <div className="grid grid-cols-2 gap-1.5">
                      {onSaveSlideAsStandard && (
                        <button
                          type="button"
                          onClick={() => {
                            setSaveSlideName(slide.title || 'Nueva plantilla');
                            setSavingInsertTplOpen((v) => !v);
                          }}
                          className="inline-flex items-center justify-center gap-1 py-1.5 px-2 text-[10px] font-semibold rounded-md border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#17171a] text-neutral-800 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                        >
                          <BookmarkPlus className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">Guardar como plantilla</span>
                        </button>
                      )}
                      {onImportCustomItems && (
                        <>
                          <input
                            ref={importTemplateInputRef}
                            type="file"
                            accept="application/json,.json"
                            onChange={handleImportTemplateFile}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => importTemplateInputRef.current?.click()}
                            className="inline-flex items-center justify-center gap-1 py-1.5 px-2 text-[10px] font-medium rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                          >
                            <Upload className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">Importar plantilla JSON</span>
                          </button>
                        </>
                      )}
                    </div>

                    {templateImportError && (
                      <p className="text-[10px] text-rose-500">{templateImportError}</p>
                    )}

                    {savingInsertTplOpen && onSaveSlideAsStandard && (
                      <div className="p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] space-y-2">
                        <div className="w-full aspect-video rounded-md overflow-hidden border border-neutral-200 dark:border-neutral-800 bg-neutral-950 pointer-events-none select-none">
                          <CanvasStage
                            slide={slide}
                            theme={theme}
                            variant={variant}
                            identity={identity}
                            deckCustomTokens={deckCustomTokens}
                            animProgress={100}
                            showAnnotations={false}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>Nombre de la plantilla</label>
                          <input
                            type="text"
                            value={saveSlideName}
                            onKeyDown={stopKeys}
                            onChange={(e) => setSaveSlideName(e.target.value)}
                            placeholder="Ej. Portada Producto Q4"
                            className={inputCls}
                          />
                        </div>
                        <div className="flex items-end gap-1.5">
                          <div className="flex-1 min-w-0">
                            <label className={labelCls}>Categoría</label>
                            <select
                              value={saveSlideCategory}
                              onChange={(e) => setSaveSlideCategory(e.target.value)}
                              className={inputCls}
                            >
                              {TEMPLATE_SAVE_CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              onSaveSlideAsStandard(
                                saveSlideName.trim() || slide.title || 'Plantilla personalizada',
                                saveSlideCategory.trim() || 'Mis Estándares'
                              );
                              setSavingInsertTplOpen(false);
                              flashSavedNotice('Slide guardado como plantilla en Mis Estándares');
                            }}
                            className="px-3 py-1.5 text-[11px] font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 shrink-0 cursor-pointer"
                          >
                            Guardar
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}

            {/* Elements / Layers overview on current slide */}
            {slide.layout === 'custom-scene' && customElements.length > 0 && (
              <section className="space-y-1.5 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 flex items-center gap-1">
                    <Layers className="w-3 h-3" />
                    <span>Capas del slide ({customElements.length})</span>
                  </h3>
                  <span className="text-[10px] text-neutral-400">Shift+clic agrupa</span>
                </div>
                <div className="space-y-1 max-h-48 overflow-y-auto pr-0.5 admin-scroll">
                  {[...customElements]
                    .sort((a, b) => (b.zIndex ?? 0) - (a.zIndex ?? 0))
                    .map((el) => {
                      const active = selectedElementId === el.id;
                      return (
                        <div
                          key={el.id}
                          onClick={() => {
                            onSelectElement(el.id);
                            onChangeTab('inspector');
                          }}
                          className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-xs cursor-pointer transition-colors ${
                            active
                              ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 font-semibold'
                              : 'bg-neutral-50 dark:bg-[#17171a] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[10px] font-mono opacity-60">
                              z{el.zIndex ?? 1}
                            </span>
                            <span className="truncate">{el.label || el.title || el.type}</span>
                            {el.groupId && (
                              <span className="text-[9px] font-mono px-1 rounded bg-black/15 dark:bg-white/15">
                                G
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateCustomElement(el.id, { locked: !el.locked });
                            }}
                            title={el.locked ? 'Desbloquear capa' : 'Bloquear capa'}
                            className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer shrink-0"
                          >
                            {el.locked ? (
                              <Lock className="w-3 h-3 text-amber-500" />
                            ) : (
                              <Unlock className="w-3 h-3 opacity-45" />
                            )}
                          </button>
                        </div>
                      );
                    })}
                </div>
              </section>
            )}

            {/* Compact Layout Switcher */}
            <section className="space-y-1.5 pt-2 border-t border-neutral-200 dark:border-neutral-800">
              <label className={labelCls}>Arquetipo del slide</label>
              <select
                value={slide.layout}
                onChange={(e) => onChangeLayout(e.target.value as SlideLayout)}
                className={inputCls}
              >
                {SLIDE_LAYOUT_META.map((meta) => (
                  <option key={meta.id} value={meta.id}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </section>
          </>
        )}

        {/* ================================================================
            TAB 2: INSPECTOR (STRICTLY CONTEXTUAL: ELEMENT vs SLIDE)
           ================================================================ */}
        {activeTab === 'inspector' && (
          <>
            {/* CASE A: CUSTOM-SCENE ELEMENT SELECTED */}
            {selectedCustomEl ? (
              <div className="space-y-3">
                {/* Contextual Element Header */}
                <div className="flex items-center justify-between gap-1.5 pb-2 border-b border-neutral-200 dark:border-neutral-800">
                  <button
                    type="button"
                    onClick={() => onSelectElement(null)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white cursor-pointer"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    <span>Slide</span>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateCustomElement(selectedCustomEl.id, {
                          locked: !selectedCustomEl.locked,
                        })
                      }
                      title={selectedCustomEl.locked ? 'Desbloquear elemento' : 'Bloquear elemento (Candado)'}
                      className={`p-1.5 rounded-md border text-xs cursor-pointer ${
                        selectedCustomEl.locked
                          ? 'border-amber-500/60 bg-amber-500/15 text-amber-600 dark:text-amber-300'
                          : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                      }`}
                    >
                      {selectedCustomEl.locked ? (
                        <Lock className="w-3.5 h-3.5" />
                      ) : (
                        <Unlock className="w-3.5 h-3.5" />
                      )}
                    </button>

                    {canGroupNow && (
                      <button
                        type="button"
                        onClick={onGroupSelected}
                        title="Agrupar selección (Ctrl+G)"
                        className="p-1.5 rounded-md border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        <Group className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {canUngroupNow && (
                      <button
                        type="button"
                        onClick={onUngroupSelected}
                        title="Desagrupar (Ctrl+Shift+G)"
                        className="p-1.5 rounded-md border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        <Ungroup className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {onDuplicateSelectedElement && (
                      <button
                        type="button"
                        onClick={onDuplicateSelectedElement}
                        title="Duplicar (Ctrl+D)"
                        className="p-1.5 rounded-md border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {onSaveElementToLibrary && (
                      <button
                        type="button"
                        onClick={() => {
                          setSaveElName(selectedCustomEl.label || selectedCustomEl.title || 'Bloque');
                          setSavingElOpen((v) => !v);
                        }}
                        title="Guardar bloque en Mis Estándares"
                        className="p-1.5 rounded-md border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => deleteCustomElement(selectedCustomEl.id)}
                      title="Eliminar elemento (Supr)"
                      className="p-1.5 rounded-md border border-neutral-200 dark:border-neutral-800 text-neutral-500 hover:text-rose-500 hover:border-rose-500/40 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Inline Save Element to Library Form */}
                {savingElOpen && onSaveElementToLibrary && (
                  <div className="p-2 rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] space-y-1.5">
                    <input
                      type="text"
                      value={saveElName}
                      onKeyDown={stopKeys}
                      onChange={(e) => setSaveElName(e.target.value)}
                      placeholder="Nombre del bloque"
                      className={inputCls}
                    />
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={saveElCategory}
                        onKeyDown={stopKeys}
                        onChange={(e) => setSaveElCategory(e.target.value)}
                        placeholder="Categoría"
                        className={inputCls}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onSaveElementToLibrary(
                            selectedCustomEl,
                            saveElName.trim() || 'Bloque',
                            saveElCategory.trim() || 'Bloques'
                          );
                          setSavingElOpen(false);
                          flashSavedNotice('Bloque guardado en Mis Estándares');
                        }}
                        className="px-2.5 py-1.5 text-[11px] font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 shrink-0 cursor-pointer"
                      >
                        Guardar
                      </button>
                    </div>
                  </div>
                )}

                {/* Label & Geometry */}
                <div className="space-y-2">
                  <div>
                    <label className={labelCls}>Etiqueta ({selectedCustomEl.type})</label>
                    <input
                      type="text"
                      value={selectedCustomEl.label ?? ''}
                      onKeyDown={stopKeys}
                      onChange={(e) =>
                        updateCustomElement(selectedCustomEl.id, { label: e.target.value })
                      }
                      className={inputCls}
                    />
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    <div>
                      <label className={labelCls}>X</label>
                      <NumericScrubInput
                        compact
                        value={Math.round(selectedCustomEl.x)}
                        onChange={(v) => updateCustomElement(selectedCustomEl.id, { x: Math.round(v) })}
                        ariaLabel="Posición X"
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Y</label>
                      <NumericScrubInput
                        compact
                        value={Math.round(selectedCustomEl.y)}
                        onChange={(v) => updateCustomElement(selectedCustomEl.id, { y: Math.round(v) })}
                        ariaLabel="Posición Y"
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Ancho</label>
                      <NumericScrubInput
                        compact
                        min={44}
                        value={Math.round(selectedCustomEl.w)}
                        onChange={(v) =>
                          updateCustomElement(selectedCustomEl.id, { w: Math.max(44, Math.round(v)) })
                        }
                        ariaLabel="Ancho"
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Alto</label>
                      <NumericScrubInput
                        compact
                        min={44}
                        value={Math.round(selectedCustomEl.h)}
                        onChange={(v) =>
                          updateCustomElement(selectedCustomEl.id, { h: Math.max(44, Math.round(v)) })
                        }
                        ariaLabel="Alto"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <label className={labelCls}>Rotación</label>
                      <NumericScrubInput
                        compact
                        suffix="°"
                        value={Math.round(selectedCustomEl.rotation ?? 0)}
                        onChange={(v) =>
                          updateCustomElement(selectedCustomEl.id, {
                            rotation: ((Math.round(v) % 360) + 360) % 360,
                          })
                        }
                        ariaLabel="Rotación"
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Opacidad</label>
                      <NumericScrubInput
                        compact
                        min={0}
                        max={100}
                        suffix="%"
                        value={Math.round((selectedCustomEl.opacity ?? 1) * 100)}
                        onChange={(v) =>
                          updateCustomElement(selectedCustomEl.id, {
                            opacity: Math.max(0, Math.min(1, v / 100)),
                          })
                        }
                        ariaLabel="Opacidad"
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Radio</label>
                      <NumericScrubInput
                        compact
                        min={0}
                        max={200}
                        suffix="px"
                        value={Math.round(selectedCustomEl.borderRadius ?? 8)}
                        onChange={(v) =>
                          updateCustomElement(selectedCustomEl.id, {
                            borderRadius: Math.max(0, Math.round(v)),
                          })
                        }
                        ariaLabel="Radio de esquina"
                      />
                    </div>
                  </div>

                  {/* Layer Order & Step */}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    {onReorderElementLayer && (
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => onReorderElementLayer(selectedCustomEl.id, 'back')}
                          title="Enviar al fondo"
                          className="p-1.5 rounded border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                        >
                          <ArrowDownToLine className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onReorderElementLayer(selectedCustomEl.id, 'backward')}
                          title="Bajar capa"
                          className="p-1.5 rounded border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onReorderElementLayer(selectedCustomEl.id, 'forward')}
                          title="Subir capa"
                          className="p-1.5 rounded border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onReorderElementLayer(selectedCustomEl.id, 'front')}
                          title="Traer al frente"
                          className="p-1.5 rounded border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                        >
                          <ArrowUpToLine className="w-3 h-3" />
                        </button>
                      </div>
                    )}

                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-neutral-500">Paso</span>
                      <NumericScrubInput
                        compact
                        min={0}
                        max={20}
                        value={selectedCustomEl.revealStep ?? 0}
                        onChange={(v) =>
                          updateCustomElement(selectedCustomEl.id, {
                            revealStep: Math.max(0, Math.round(v)) || undefined,
                          })
                        }
                        ariaLabel="Paso de revelación"
                        className="w-14"
                      />
                    </div>
                  </div>
                </div>

                {/* TYPE-SPECIFIC: TEXT / CONTAINER */}
                {(selectedCustomEl.type === 'text' || selectedCustomEl.type === 'container') && (
                  <div className="space-y-2.5 pt-2.5 border-t border-neutral-200 dark:border-neutral-800">
                    <div>
                      <label className={labelCls}>Título</label>
                      <input
                        type="text"
                        value={selectedCustomEl.title ?? ''}
                        onKeyDown={stopKeys}
                        onChange={(e) =>
                          updateCustomElement(selectedCustomEl.id, { title: e.target.value })
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Contenido</label>
                      <textarea
                        rows={3}
                        value={selectedCustomEl.content ?? ''}
                        onKeyDown={stopKeys}
                        onChange={(e) =>
                          updateCustomElement(selectedCustomEl.id, { content: e.target.value })
                        }
                        className={inputCls}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className={labelCls}>Tamaño (px)</label>
                        <NumericScrubInput
                          compact
                          min={14}
                          max={160}
                          value={selectedCustomEl.fontSize ?? 32}
                          onChange={(v) =>
                            updateCustomElement(selectedCustomEl.id, {
                              fontSize: Math.max(14, Math.round(v)),
                            })
                          }
                          ariaLabel="Tamaño tipográfico"
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Alineación</label>
                        <div className="grid grid-cols-3 gap-0.5">
                          {(['left', 'center', 'right'] as const).map((al) => (
                            <button
                              key={al}
                              type="button"
                              onClick={() => updateCustomElement(selectedCustomEl.id, { align: al })}
                              className={
                                (selectedCustomEl.align ?? 'left') === al
                                  ? 'py-1 text-[10px] font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer'
                                  : 'py-1 text-[10px] rounded border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 cursor-pointer'
                              }
                            >
                              {al === 'left' ? 'Izq' : al === 'center' ? 'Cen' : 'Der'}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Container style (10 rich & classic surfaces) */}
                    <div>
                      <label className={labelCls}>Superficie / Contenedor</label>
                      <div className="grid grid-cols-2 gap-1">
                        {CONTAINER_STYLES.map((cs) => (
                          <button
                            key={cs.id}
                            type="button"
                            onClick={() =>
                              updateCustomElement(selectedCustomEl.id, { containerStyle: cs.id })
                            }
                            className={
                              (selectedCustomEl.containerStyle ?? 'default') === cs.id
                                ? 'py-1 px-1.5 text-[10px] font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer truncate'
                                : 'py-1 px-1.5 text-[10px] rounded border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer truncate'
                            }
                          >
                            {cs.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Highlight + Accent Swatches */}
                    <div className="flex items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-1.5 text-xs text-neutral-700 dark:text-neutral-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(selectedCustomEl.highlighted)}
                          onChange={(e) =>
                            updateCustomElement(selectedCustomEl.id, {
                              highlighted: e.target.checked,
                            })
                          }
                        />
                        <span>Destacar con acento</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(selectedCustomEl.isBackground)}
                          onChange={(e) =>
                            updateCustomElement(selectedCustomEl.id, {
                              isBackground: e.target.checked,
                            })
                          }
                        />
                        <span>Fondo QA</span>
                      </label>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {ELEMENT_ACCENT_SWATCHES.map((sw) => (
                        <button
                          key={sw.label}
                          type="button"
                          title={sw.label}
                          onClick={() =>
                            updateCustomElement(selectedCustomEl.id, {
                              accentColor: sw.value || undefined,
                            })
                          }
                          className={`w-5 h-5 rounded-full border cursor-pointer ${
                            (selectedCustomEl.accentColor ?? '') === sw.value
                              ? 'ring-2 ring-offset-1 ring-neutral-900 dark:ring-white'
                              : 'border-neutral-300 dark:border-neutral-700'
                          }`}
                          style={{
                            backgroundColor: sw.value || 'var(--accent)',
                          }}
                        />
                      ))}
                    </div>

                    {/* Collapsible Advanced Visual Style (visualStyle) */}
                    {(() => {
                      const vs = selectedCustomEl.visualStyle ?? {};
                      const hasVs = Object.keys(vs).length > 0;
                      return (
                        <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
                          <button
                            type="button"
                            onClick={() => setVisualStyleOpen((v) => !v)}
                            className="w-full flex items-center justify-between gap-2 text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 hover:text-neutral-950 dark:hover:text-white cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              {visualStyleOpen ? (
                                <ChevronDown className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5" />
                              )}
                              <span>Estilo visual avanzado</span>
                              {hasVs && (
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              )}
                            </span>
                            <span className="text-[10px] font-mono font-normal text-neutral-400">
                              visualStyle
                            </span>
                          </button>

                          {visualStyleOpen && (
                            <div className="space-y-2 pl-1">
                              <div>
                                <label className={labelCls}>Sombra</label>
                                <div className="grid grid-cols-4 gap-1">
                                  {SHADOW_PRESETS.map((sh) => (
                                    <button
                                      key={sh.id}
                                      type="button"
                                      onClick={() =>
                                        updateElementVisualStyle(selectedCustomEl.id, {
                                          shadow: sh.id,
                                        })
                                      }
                                      className={
                                        (vs.shadow ?? 'none') === sh.id
                                          ? 'py-1 text-[10px] font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer'
                                          : 'py-1 text-[10px] rounded border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 cursor-pointer'
                                      }
                                    >
                                      {sh.label}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div className="grid grid-cols-2 gap-1.5">
                                <div>
                                  <label className={labelCls}>Fondo CSS</label>
                                  <input
                                    type="text"
                                    value={vs.background ?? ''}
                                    onKeyDown={stopKeys}
                                    onChange={(e) =>
                                      updateElementVisualStyle(selectedCustomEl.id, {
                                        background: e.target.value,
                                      })
                                    }
                                    placeholder="#111827 o var(--…)"
                                    className={inputCls}
                                  />
                                </div>
                                <div>
                                  <label className={labelCls}>Color de texto</label>
                                  <input
                                    type="text"
                                    value={vs.textColor ?? ''}
                                    onKeyDown={stopKeys}
                                    onChange={(e) =>
                                      updateElementVisualStyle(selectedCustomEl.id, {
                                        textColor: e.target.value,
                                      })
                                    }
                                    placeholder="Heredar"
                                    className={inputCls}
                                  />
                                </div>
                              </div>

                              <div>
                                <label className={labelCls}>Gradiente CSS</label>
                                <input
                                  type="text"
                                  value={vs.gradient ?? ''}
                                  onKeyDown={stopKeys}
                                  onChange={(e) =>
                                    updateElementVisualStyle(selectedCustomEl.id, {
                                      gradient: e.target.value,
                                    })
                                  }
                                  placeholder="linear-gradient(135deg, …)"
                                  className={inputCls}
                                />
                              </div>

                              <div className="grid grid-cols-2 gap-1.5">
                                <div>
                                  <label className={labelCls}>Color borde</label>
                                  <input
                                    type="text"
                                    value={vs.borderColor ?? ''}
                                    onKeyDown={stopKeys}
                                    onChange={(e) =>
                                      updateElementVisualStyle(selectedCustomEl.id, {
                                        borderColor: e.target.value,
                                      })
                                    }
                                    placeholder="Heredar"
                                    className={inputCls}
                                  />
                                </div>
                                <div>
                                  <label className={labelCls}>Grosor borde</label>
                                  <NumericScrubInput
                                    compact
                                    min={0}
                                    max={12}
                                    suffix="px"
                                    value={vs.borderWidth ?? 0}
                                    onChange={(v) =>
                                      updateElementVisualStyle(selectedCustomEl.id, {
                                        borderWidth:
                                          v <= 0 ? undefined : Math.max(0, Math.min(12, Math.round(v))),
                                      })
                                    }
                                    ariaLabel="Grosor de borde"
                                  />
                                </div>
                              </div>

                              <div className="grid grid-cols-3 gap-1.5">
                                <div>
                                  <label className={labelCls}>Peso fuente</label>
                                  <select
                                    value={vs.fontWeight ?? ''}
                                    onChange={(e) =>
                                      updateElementVisualStyle(selectedCustomEl.id, {
                                        fontWeight: e.target.value
                                          ? Number(e.target.value)
                                          : undefined,
                                      })
                                    }
                                    className={inputCls}
                                  >
                                    <option value="">Auto</option>
                                    <option value="400">400</option>
                                    <option value="500">500</option>
                                    <option value="600">600</option>
                                    <option value="700">700</option>
                                    <option value="800">800</option>
                                  </select>
                                </div>
                                <div>
                                  <label className={labelCls}>Tracking</label>
                                  <input
                                    type="text"
                                    value={vs.letterSpacing ?? ''}
                                    onKeyDown={stopKeys}
                                    onChange={(e) =>
                                      updateElementVisualStyle(selectedCustomEl.id, {
                                        letterSpacing: e.target.value,
                                      })
                                    }
                                    placeholder="-0.02em"
                                    className={inputCls}
                                  />
                                </div>
                                <div>
                                  <label className={labelCls}>Padding</label>
                                  <NumericScrubInput
                                    compact
                                    min={0}
                                    max={80}
                                    suffix="px"
                                    value={
                                      typeof vs.padding === 'number'
                                        ? vs.padding
                                        : parseInt(String(vs.padding ?? '0'), 10) || 0
                                    }
                                    onChange={(v) =>
                                      updateElementVisualStyle(selectedCustomEl.id, {
                                        padding:
                                          v <= 0 ? undefined : Math.max(0, Math.min(80, Math.round(v))),
                                      })
                                    }
                                    ariaLabel="Padding interno"
                                  />
                                </div>
                              </div>

                              <div>
                                <label className={labelCls}>Acento override</label>
                                <input
                                  type="text"
                                  value={vs.accentOverride ?? ''}
                                  onKeyDown={stopKeys}
                                  onChange={(e) =>
                                    updateElementVisualStyle(selectedCustomEl.id, {
                                      accentOverride: e.target.value,
                                    })
                                  }
                                  placeholder="#3B82F6 o vacío"
                                  className={inputCls}
                                />
                              </div>

                              {hasVs && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateCustomElement(selectedCustomEl.id, {
                                      visualStyle: undefined,
                                    })
                                  }
                                  className="w-full py-1 text-[10px] font-medium rounded border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                                >
                                  Restablecer estilo visual
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* TYPE-SPECIFIC: IMAGE (IndexedDB upload + URL + Crop + Mask + Zoom) */}
                {selectedCustomEl.type === 'image' && (
                  <div className="space-y-2.5 pt-2.5 border-t border-neutral-200 dark:border-neutral-800">
                    <div className="grid grid-cols-2 gap-1.5">
                      <label className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-[11px] font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:opacity-90 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{imageUploading ? 'Guardando…' : 'Subir imagen'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleImageFileUpload(selectedCustomEl.id, e)}
                          className="hidden"
                        />
                      </label>
                      {onToggleCropElement && (
                        <button
                          type="button"
                          onClick={() =>
                            onToggleCropElement(
                              croppingElementId === selectedCustomEl.id
                                ? null
                                : selectedCustomEl.id
                            )
                          }
                          className={
                            croppingElementId === selectedCustomEl.id
                              ? 'inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-[11px] font-semibold rounded-md bg-amber-400 text-neutral-950 cursor-pointer'
                              : 'inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-[11px] font-medium rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer'
                          }
                        >
                          <Crop className="w-3.5 h-3.5" />
                          <span>
                            {croppingElementId === selectedCustomEl.id ? 'Terminar recorte' : 'Recortar'}
                          </span>
                        </button>
                      )}
                    </div>

                    {imageUploadError && (
                      <p className="text-[10px] text-rose-500">{imageUploadError}</p>
                    )}

                    <div>
                      <label className={labelCls}>URL de imagen (o pega con Ctrl+V)</label>
                      <input
                        type="url"
                        value={selectedCustomEl.imageSrc ?? ''}
                        onKeyDown={stopKeys}
                        onChange={(e) =>
                          updateCustomElement(selectedCustomEl.id, {
                            imageSrc: e.target.value,
                            assetId: e.target.value ? undefined : selectedCustomEl.assetId,
                          })
                        }
                        placeholder={
                          selectedCustomEl.assetId
                            ? `Activo IndexedDB (${selectedCustomEl.assetId.slice(0, 14)}…)`
                            : 'https://…'
                        }
                        className={inputCls}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className={labelCls}>Ajuste</label>
                        <div className="grid grid-cols-2 gap-1">
                          {(['cover', 'contain'] as ImageFit[]).map((fit) => (
                            <button
                              key={fit}
                              type="button"
                              onClick={() =>
                                updateCustomElement(selectedCustomEl.id, { imageFit: fit })
                              }
                              className={
                                (selectedCustomEl.imageFit ?? 'cover') === fit
                                  ? 'py-1 text-[10px] font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer'
                                  : 'py-1 text-[10px] rounded border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 cursor-pointer'
                              }
                            >
                              {fit === 'cover' ? 'Rellenar' : 'Ajustar'}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <label className={labelCls}>Máscara</label>
                        <div className="grid grid-cols-3 gap-0.5">
                          {(
                            [
                              { id: 'rounded', label: 'Red.' },
                              { id: 'rect', label: 'Rect' },
                              { id: 'circle', label: 'Círc' },
                            ] as { id: ImageMask; label: string }[]
                          ).map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() =>
                                updateCustomElement(selectedCustomEl.id, { imageMask: m.id })
                              }
                              className={
                                (selectedCustomEl.imageMask ?? 'rounded') === m.id
                                  ? 'py-1 text-[10px] font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer'
                                  : 'py-1 text-[10px] rounded border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 cursor-pointer'
                              }
                            >
                              {m.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <div>
                        <label className={labelCls}>Zoom</label>
                        <NumericScrubInput
                          compact
                          min={1}
                          max={3}
                          step={0.1}
                          precision={1}
                          suffix="x"
                          value={selectedCustomEl.imageZoom ?? 1}
                          onChange={(v) =>
                            updateCustomElement(selectedCustomEl.id, {
                              imageZoom: Math.max(1, Math.min(3, v)),
                            })
                          }
                          ariaLabel="Zoom de imagen"
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Foco X</label>
                        <NumericScrubInput
                          compact
                          min={0}
                          max={100}
                          suffix="%"
                          value={selectedCustomEl.imageOffsetX ?? 50}
                          onChange={(v) =>
                            updateCustomElement(selectedCustomEl.id, {
                              imageOffsetX: Math.max(0, Math.min(100, Math.round(v))),
                            })
                          }
                          ariaLabel="Foco X"
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Foco Y</label>
                        <NumericScrubInput
                          compact
                          min={0}
                          max={100}
                          suffix="%"
                          value={selectedCustomEl.imageOffsetY ?? 50}
                          onChange={(v) =>
                            updateCustomElement(selectedCustomEl.id, {
                              imageOffsetY: Math.max(0, Math.min(100, Math.round(v))),
                            })
                          }
                          ariaLabel="Foco Y"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-neutral-500">
                        Recorte (%) · Doble clic en la imagen para ajustar bordes
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateCustomElement(selectedCustomEl.id, {
                            crop: { top: 0, right: 0, bottom: 0, left: 0 },
                            imageZoom: 1,
                            imageOffsetX: 50,
                            imageOffsetY: 50,
                          })
                        }
                        className="text-[10px] font-medium text-neutral-500 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                      >
                        Restablecer
                      </button>
                    </div>
                  </div>
                )}

                {/* TYPE-SPECIFIC: VIDEO / MANIM */}
                {selectedCustomEl.type === 'video' && (
                  <div className="pt-2.5 border-t border-neutral-200 dark:border-neutral-800">
                    <ManimEditorSection
                      sourceType={selectedCustomEl.videoSourceType ?? 'manim'}
                      src={selectedCustomEl.videoSrc}
                      assetId={selectedCustomEl.assetId}
                      filename={selectedCustomEl.videoFilename}
                      fps={selectedCustomEl.videoFps ?? 30}
                      manimCode={selectedCustomEl.manimCode}
                      manimQuality={selectedCustomEl.manimQuality ?? 'low'}
                      manimClipName={selectedCustomEl.manimClipName}
                      onUpdate={(patch) =>
                        updateCustomElement(selectedCustomEl.id, {
                          ...(patch.sourceType !== undefined
                            ? { videoSourceType: patch.sourceType }
                            : {}),
                          ...(patch.src !== undefined ? { videoSrc: patch.src } : {}),
                          ...('assetId' in patch ? { assetId: patch.assetId } : {}),
                          ...(patch.filename !== undefined
                            ? { videoFilename: patch.filename }
                            : {}),
                          ...(patch.fps !== undefined ? { videoFps: patch.fps } : {}),
                          ...(patch.manimCode !== undefined
                            ? { manimCode: patch.manimCode }
                            : {}),
                          ...(patch.manimQuality !== undefined
                            ? { manimQuality: patch.manimQuality }
                            : {}),
                          ...(patch.manimClipName !== undefined
                            ? { manimClipName: patch.manimClipName }
                            : {}),
                        })
                      }
                      onSaveToManimLibrary={onSaveManimClip}
                    />
                  </div>
                )}

                {/* TYPE-SPECIFIC: SVG GRAPHIC */}
                {selectedCustomEl.type === 'svg-graphic' && (
                  <div className="space-y-2 pt-2.5 border-t border-neutral-200 dark:border-neutral-800">
                    <div>
                      <label className={labelCls}>Marco del gráfico SVG</label>
                      <div className="grid grid-cols-3 gap-1">
                        {SVG_CONTAINER_STYLES.map((cs) => (
                          <button
                            key={cs.id}
                            type="button"
                            onClick={() =>
                              updateCustomElement(selectedCustomEl.id, { containerStyle: cs.id })
                            }
                            className={
                              (selectedCustomEl.containerStyle ?? 'open') === cs.id
                                ? 'py-1 px-1 text-[10px] font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer truncate'
                                : 'py-1 px-1 text-[10px] rounded border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 cursor-pointer truncate'
                            }
                          >
                            {cs.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className={labelCls}>
                        Código SVG (soporta &lt;defs&gt;, gradientes y filtros)
                      </label>
                      <textarea
                        rows={8}
                        spellCheck={false}
                        value={selectedCustomEl.svg ?? ''}
                        onKeyDown={stopKeys}
                        onChange={(e) =>
                          updateCustomElement(selectedCustomEl.id, { svg: e.target.value })
                        }
                        className="w-full px-2 py-1.5 text-[11px] font-mono rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-950 text-neutral-100"
                      />
                    </div>
                  </div>
                )}

                {/* TYPE-SPECIFIC: SCENE 3D */}
                {selectedCustomEl.type === 'scene-3d' && (
                  <div className="space-y-1.5 pt-2.5 border-t border-neutral-200 dark:border-neutral-800">
                    <label className={labelCls}>Configuración JSON Escena 3D</label>
                    <textarea
                      rows={8}
                      spellCheck={false}
                      value={scene3dDraft}
                      onKeyDown={stopKeys}
                      onChange={(e) => setScene3dDraft(e.target.value)}
                      className="w-full px-2 py-1.5 text-[11px] font-mono rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-950 text-neutral-100"
                    />
                    {scene3dError && <p className="text-[10px] text-rose-500">{scene3dError}</p>}
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          const parsed = JSON.parse(scene3dDraft) as Scene3DConfig;
                          updateCustomElement(selectedCustomEl.id, { scene3d: parsed });
                          setScene3dError(null);
                          flashSavedNotice('Escena 3D actualizada');
                        } catch (err) {
                          setScene3dError(
                            err instanceof Error ? err.message : 'JSON 3D inválido'
                          );
                        }
                      }}
                      className="w-full py-1.5 text-[11px] font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer"
                    >
                      Aplicar Escena 3D
                    </button>
                  </div>
                )}

                {/* TYPE-SPECIFIC: CODE STEPPER */}
                {selectedCustomEl.type === 'code-stepper' && (
                  <div className="space-y-2 pt-2.5 border-t border-neutral-200 dark:border-neutral-800">
                    <div>
                      <label className={labelCls}>Archivo</label>
                      <input
                        type="text"
                        value={selectedCustomEl.filename ?? ''}
                        onKeyDown={stopKeys}
                        onChange={(e) =>
                          updateCustomElement(selectedCustomEl.id, { filename: e.target.value })
                        }
                        className={inputCls}
                      />
                    </div>
                    <div className="space-y-1.5">
                      {(selectedCustomEl.steps ?? []).map((st, idx) => (
                        <div
                          key={idx}
                          className="p-2 rounded border border-neutral-200 dark:border-neutral-800 space-y-1"
                        >
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={st.line}
                              onKeyDown={stopKeys}
                              onChange={(e) => {
                                const next = [...(selectedCustomEl.steps ?? [])];
                                next[idx] = { ...next[idx], line: e.target.value };
                                updateCustomElement(selectedCustomEl.id, { steps: next });
                              }}
                              placeholder={`Línea ${idx + 1}`}
                              className="flex-1 px-2 py-1 text-[11px] font-mono rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const next = (selectedCustomEl.steps ?? []).filter(
                                  (_, i) => i !== idx
                                );
                                updateCustomElement(selectedCustomEl.id, { steps: next });
                              }}
                              className="p-1 text-neutral-400 hover:text-rose-500 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                          <input
                            type="text"
                            value={st.annotation ?? ''}
                            onKeyDown={stopKeys}
                            onChange={(e) => {
                              const next = [...(selectedCustomEl.steps ?? [])];
                              next[idx] = { ...next[idx], annotation: e.target.value };
                              updateCustomElement(selectedCustomEl.id, { steps: next });
                            }}
                            placeholder="Explicación del paso"
                            className="w-full px-2 py-1 text-[10px] rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121214]"
                          />
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          updateCustomElement(selectedCustomEl.id, {
                            steps: [
                              ...(selectedCustomEl.steps ?? []),
                              { line: '// nuevo paso', annotation: '' },
                            ],
                          })
                        }
                        className="w-full inline-flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium rounded border border-dashed border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Agregar paso de código</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : activeLegacyElement ? (
              /* CASE B: LEGACY STRUCTURED ELEMENT SELECTED */
              <div className="space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-neutral-200 dark:border-neutral-800">
                  <button
                    type="button"
                    onClick={() => onSelectElement(null)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white cursor-pointer"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    <span>Slide</span>
                  </button>
                  <span className="text-[11px] font-semibold text-neutral-800 dark:text-neutral-100 truncate">
                    {activeLegacyElement.label}
                  </span>
                </div>

                {onUnlockToFreeScene && (
                  <button
                    type="button"
                    onClick={onUnlockToFreeScene}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:opacity-90 cursor-pointer"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Convertir slide a escena libre (Canva)</span>
                  </button>
                )}

                {(() => {
                  const st = slide.elementStyles?.[activeLegacyElement.id];
                  const isHi = resolveHighlight(st, false);
                  return (
                    <div className="space-y-2.5">
                      <div>
                        <label className={labelCls}>Superficie / Contenedor</label>
                        <div className="grid grid-cols-2 gap-1">
                          {CONTAINER_STYLES.map((cs) => (
                            <button
                              key={cs.id}
                              type="button"
                              onClick={() =>
                                updateLegacyElementStyle(activeLegacyElement.id, {
                                  containerStyle: cs.id,
                                })
                              }
                              className={
                                (st?.containerStyle ?? 'default') === cs.id
                                  ? 'py-1 px-1.5 text-[10px] font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer truncate'
                                  : 'py-1 px-1.5 text-[10px] rounded border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 cursor-pointer truncate'
                              }
                            >
                              {cs.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <label className="inline-flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isHi}
                          onChange={(e) =>
                            updateLegacyElementStyle(activeLegacyElement.id, {
                              highlighted: e.target.checked,
                            })
                          }
                        />
                        <span>Resaltar con acento</span>
                      </label>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {ELEMENT_ACCENT_SWATCHES.map((sw) => (
                          <button
                            key={sw.label}
                            type="button"
                            title={sw.label}
                            onClick={() =>
                              updateLegacyElementStyle(activeLegacyElement.id, {
                                accentColor: sw.value || undefined,
                              })
                            }
                            className={`w-5 h-5 rounded-full border cursor-pointer ${
                              (st?.accentColor ?? '') === sw.value
                                ? 'ring-2 ring-offset-1 ring-neutral-900 dark:ring-white'
                                : 'border-neutral-300 dark:border-neutral-700'
                            }`}
                            style={{ backgroundColor: sw.value || 'var(--accent)' }}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </div>
            ) : (
              /* CASE C: NO ELEMENT SELECTED -> SLIDE PROPERTIES ONLY */
              <div className="space-y-3.5">
                {slide.layout !== 'custom-scene' && onUnlockToFreeScene && (
                  <button
                    type="button"
                    onClick={onUnlockToFreeScene}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:opacity-90 cursor-pointer"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Convertir a escena libre</span>
                  </button>
                )}

                {/* Title & Subtitle */}
                <div className="space-y-2">
                  <div>
                    <label className={labelCls}>Título del slide</label>
                    <input
                      type="text"
                      value={slide.title}
                      onKeyDown={stopKeys}
                      onChange={(e) =>
                        onUpdateSlide((prev) => ({ ...prev, title: e.target.value }))
                      }
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Subtítulo</label>
                    <textarea
                      rows={2}
                      value={slide.subtitle}
                      onKeyDown={stopKeys}
                      onChange={(e) =>
                        onUpdateSlide((prev) => ({ ...prev, subtitle: e.target.value }))
                      }
                      className={inputCls}
                    />
                  </div>
                </div>

                {/* Collapsible Backdrop & Atmosphere (slide.backdrop) */}
                {(() => {
                  const bd = slide.backdrop ?? {};
                  const hasBackdrop =
                    (bd.pattern && bd.pattern !== 'inherit') ||
                    (bd.glow && bd.glow !== 'none') ||
                    Boolean(bd.splitPanel);
                  return (
                    <div className="pt-2.5 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
                      <button
                        type="button"
                        onClick={() => setBackdropOpen((v) => !v)}
                        className="w-full flex items-center justify-between gap-2 text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 hover:text-neutral-950 dark:hover:text-white cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          {backdropOpen ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                          <span>Fondo y atmósfera</span>
                          {hasBackdrop && (
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          )}
                        </span>
                        <span className="text-[10px] font-mono font-normal text-neutral-400">
                          backdrop
                        </span>
                      </button>

                      {backdropOpen && (
                        <div className="space-y-2.5 pl-1">
                          <div>
                            <label className={labelCls}>Patrón geométrico</label>
                            <div className="grid grid-cols-3 gap-1">
                              {BACKDROP_PATTERNS.map((p) => (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={() => updateSlideBackdrop({ pattern: p.id })}
                                  className={
                                    (bd.pattern ?? 'inherit') === p.id
                                      ? 'py-1 px-1 text-[10px] font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer truncate'
                                      : 'py-1 px-1 text-[10px] rounded border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 cursor-pointer truncate'
                                  }
                                >
                                  {p.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div>
                            <label className={labelCls}>Halo ambiental (glow)</label>
                            <div className="grid grid-cols-3 gap-1">
                              {BACKDROP_GLOWS.map((g) => (
                                <button
                                  key={g.id}
                                  type="button"
                                  onClick={() => updateSlideBackdrop({ glow: g.id })}
                                  className={
                                    (bd.glow ?? 'none') === g.id
                                      ? 'py-1 px-1 text-[10px] font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer truncate'
                                      : 'py-1 px-1 text-[10px] rounded border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 cursor-pointer truncate'
                                  }
                                >
                                  {g.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <label className="inline-flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-200 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(bd.splitPanel)}
                                onChange={(e) =>
                                  updateSlideBackdrop({
                                    splitPanel: e.target.checked
                                      ? { side: 'right', ratio: 0.42, tone: 'contrast' }
                                      : undefined,
                                  })
                                }
                              />
                              <span>Panel dividido (splitPanel)</span>
                            </label>

                            {bd.splitPanel && (
                              <div className="space-y-1.5 p-2 rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a]">
                                <div className="grid grid-cols-3 gap-1">
                                  {(
                                    [
                                      { id: 'left', label: 'Izq.' },
                                      { id: 'right', label: 'Der.' },
                                      { id: 'top', label: 'Sup.' },
                                    ] as const
                                  ).map((s) => (
                                    <button
                                      key={s.id}
                                      type="button"
                                      onClick={() =>
                                        updateSlideBackdrop({
                                          splitPanel: { ...bd.splitPanel!, side: s.id },
                                        })
                                      }
                                      className={
                                        bd.splitPanel?.side === s.id
                                          ? 'py-1 text-[10px] font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer'
                                          : 'py-1 text-[10px] rounded border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 cursor-pointer'
                                      }
                                    >
                                      {s.label}
                                    </button>
                                  ))}
                                </div>

                                <div className="grid grid-cols-3 gap-1">
                                  {(
                                    [
                                      { id: 'surface', label: 'Superficie' },
                                      { id: 'accent', label: 'Acento' },
                                      { id: 'contrast', label: 'Contraste' },
                                    ] as const
                                  ).map((t) => (
                                    <button
                                      key={t.id}
                                      type="button"
                                      onClick={() =>
                                        updateSlideBackdrop({
                                          splitPanel: { ...bd.splitPanel!, tone: t.id },
                                        })
                                      }
                                      className={
                                        bd.splitPanel?.tone === t.id
                                          ? 'py-1 text-[10px] font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer'
                                          : 'py-1 text-[10px] rounded border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 cursor-pointer'
                                      }
                                    >
                                      {t.label}
                                    </button>
                                  ))}
                                </div>

                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10px] text-neutral-500">
                                    Proporción ({Math.round((bd.splitPanel.ratio ?? 0.42) * 100)}%)
                                  </span>
                                  <input
                                    type="range"
                                    min={20}
                                    max={65}
                                    value={Math.round((bd.splitPanel.ratio ?? 0.42) * 100)}
                                    onChange={(e) =>
                                      updateSlideBackdrop({
                                        splitPanel: {
                                          ...bd.splitPanel!,
                                          ratio: Number(e.target.value) / 100,
                                        },
                                      })
                                    }
                                    className="flex-1 accent-neutral-900 dark:accent-neutral-100 cursor-pointer"
                                  />
                                </div>
                              </div>
                            )}
                          </div>

                          {hasBackdrop && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSlide((prev) => ({ ...prev, backdrop: undefined }))
                              }
                              className="w-full py-1 text-[10px] font-medium rounded border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                            >
                              Restablecer fondo
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Collapsible Slide Custom Tokens (slide.customTokens) */}
                {(() => {
                  const ct = slide.customTokens ?? {};
                  const hasTokens = Object.keys(ct).length > 0;
                  const tokenFields: { key: keyof CustomTokens; label: string; placeholder: string }[] = [
                    { key: 'bgCanvas', label: 'Fondo lienzo', placeholder: '#0B0F19' },
                    { key: 'bgSurface', label: 'Superficie', placeholder: '#141A29' },
                    { key: 'textPrimary', label: 'Texto principal', placeholder: '#F8FAFC' },
                    { key: 'accent', label: 'Acento principal', placeholder: '#6366F1' },
                    { key: 'accentSecondary', label: 'Acento secundario', placeholder: '#22D3EE' },
                  ];
                  return (
                    <div className="pt-2.5 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
                      <button
                        type="button"
                        onClick={() => setTokensOpen((v) => !v)}
                        className="w-full flex items-center justify-between gap-2 text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 hover:text-neutral-950 dark:hover:text-white cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          {tokensOpen ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                          <Palette className="w-3 h-3 opacity-70" />
                          <span>Tokens del slide</span>
                          {hasTokens && (
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          )}
                        </span>
                        <span className="text-[10px] font-mono font-normal text-neutral-400">
                          customTokens
                        </span>
                      </button>

                      {tokensOpen && (
                        <div className="space-y-1.5 pl-1">
                          {tokenFields.map((tf) => {
                            const val = ct[tf.key] ?? '';
                            const isHex = /^#[0-9a-f]{6}$/i.test(val);
                            return (
                              <div key={tf.key} className="flex items-center gap-1.5">
                                <input
                                  type="color"
                                  value={isHex ? val : tf.placeholder}
                                  onChange={(e) =>
                                    updateSlideCustomTokens({ [tf.key]: e.target.value })
                                  }
                                  aria-label={tf.label}
                                  className="w-6 h-6 rounded border border-neutral-300 dark:border-neutral-700 bg-transparent cursor-pointer shrink-0"
                                />
                                <span className="text-[10px] text-neutral-500 dark:text-neutral-400 w-24 truncate shrink-0">
                                  {tf.label}
                                </span>
                                <input
                                  type="text"
                                  value={val}
                                  onKeyDown={stopKeys}
                                  onChange={(e) =>
                                    updateSlideCustomTokens({ [tf.key]: e.target.value })
                                  }
                                  placeholder="Heredar"
                                  className="flex-1 min-w-0 px-1.5 py-1 text-[10px] font-mono rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] text-neutral-900 dark:text-neutral-100"
                                />
                              </div>
                            );
                          })}
                          {hasTokens && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSlide((prev) => ({ ...prev, customTokens: undefined }))
                              }
                              className="w-full py-1 text-[10px] font-medium rounded border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                            >
                              Restablecer tokens del slide
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Video Stage dedicated Manim/Local/URL panel */}
                {slide.layout === 'video-stage' && (
                  <div className="pt-2.5 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
                    <h4 className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                      Video / Manim del escenario
                    </h4>
                    <ManimEditorSection
                      sourceType={slide.videoData?.sourceType ?? 'manim'}
                      src={slide.videoData?.src}
                      assetId={slide.videoData?.assetId}
                      filename={slide.videoData?.filename}
                      fps={slide.videoData?.fps ?? 30}
                      manimCode={slide.videoData?.manimCode}
                      manimQuality={slide.videoData?.manimQuality ?? 'low'}
                      manimClipName={slide.videoData?.manimClipName}
                      onUpdate={(patch) => updateVideoStageData(patch)}
                      onSaveToManimLibrary={onSaveManimClip}
                    />
                  </div>
                )}

                {/* Animation & PDF Keyframe */}
                <div className="space-y-2 pt-2.5 border-t border-neutral-200 dark:border-neutral-800">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                      Animación y reproducción
                    </h4>
                    <button
                      type="button"
                      onClick={onReplayEntrance}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-neutral-600 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white cursor-pointer"
                    >
                      <Play className="w-3 h-3" />
                      <span>Reproducir</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-1">
                    {PLAYBACK_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onChangePlaybackMode(m.id as PlaybackMode)}
                        className={
                          animConfig.playbackMode === m.id
                            ? 'py-1.5 text-[10px] font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer'
                            : 'py-1.5 text-[10px] font-medium rounded-md border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer'
                        }
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className={labelCls}>Curva</label>
                      <select
                        value={animConfig.curve}
                        onChange={(e) =>
                          updateAnimation({ curve: e.target.value as AnimationCurve })
                        }
                        className={inputCls}
                      >
                        {ANIMATION_CURVES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Duración (s)</label>
                      <NumericScrubInput
                        compact
                        min={0.1}
                        max={120}
                        step={0.5}
                        precision={1}
                        suffix="s"
                        value={animConfig.durationSec}
                        onChange={(v) =>
                          updateAnimation({ durationSec: Math.max(0.1, Math.min(120, v)) })
                        }
                        ariaLabel="Duración de animación"
                      />
                    </div>
                  </div>

                  {/* PDF Keyframe */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-medium text-neutral-500">
                        Fotograma PDF ({Math.round(animConfig.pdfKeyframe)}%)
                      </span>
                      <button
                        type="button"
                        onClick={onTogglePreviewPdfKeyframe}
                        className={
                          isInspectingKeyframe
                            ? 'inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer'
                            : 'inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium rounded border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 cursor-pointer'
                        }
                      >
                        <Eye className="w-3 h-3" />
                        <span>{isInspectingKeyframe ? 'En vivo' : `Ver (${Math.round(currentVisualProgress)}%)`}</span>
                      </button>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(animConfig.pdfKeyframe)}
                      onChange={(e) => onInspectPdfKeyframe(Number(e.target.value))}
                      className="w-full accent-neutral-900 dark:accent-neutral-100 cursor-pointer"
                    />
                  </div>
                </div>

                {/* Slide Actions: Reset Positions, Save Standard, Delete */}
                <div className="space-y-2 pt-2.5 border-t border-neutral-200 dark:border-neutral-800">
                  {hasMovedAnything && (
                    <button
                      type="button"
                      onClick={onResetPositions}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Restablecer posiciones</span>
                    </button>
                  )}

                  {onSaveSlideAsStandard && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setSaveSlideName(slide.title || 'Slide Estándar');
                          setSavingSlideOpen((v) => !v);
                        }}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                        <span>Guardar slide como Estándar</span>
                      </button>

                      {savingSlideOpen && (
                        <div className="p-2 rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] space-y-1.5">
                          <input
                            type="text"
                            value={saveSlideName}
                            onKeyDown={stopKeys}
                            onChange={(e) => setSaveSlideName(e.target.value)}
                            placeholder="Nombre de la plantilla"
                            className={inputCls}
                          />
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={saveSlideCategory}
                              onKeyDown={stopKeys}
                              onChange={(e) => setSaveSlideCategory(e.target.value)}
                              placeholder="Categoría"
                              className={inputCls}
                            />
                            <button
                              type="button"
                              onClick={() => {
                                onSaveSlideAsStandard(
                                  saveSlideName.trim() || 'Slide Estándar',
                                  saveSlideCategory.trim() || 'Mis Estándares'
                                );
                                setSavingSlideOpen(false);
                                flashSavedNotice('Slide guardado en Mis Estándares');
                              }}
                              className="px-2.5 py-1.5 text-[11px] font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 shrink-0 cursor-pointer"
                            >
                              Guardar
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {canDeleteSlide && (
                    confirmingDelete ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={onDeleteCurrentSlide}
                          className="flex-1 py-1.5 text-xs font-semibold rounded-md bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                        >
                          Confirmar eliminación
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmingDelete(false)}
                          className="px-2.5 py-1.5 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmingDelete(true)}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md border border-rose-500/35 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Eliminar diapositiva</span>
                      </button>
                    )
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {/* ================================================================
            TAB 3: IA / JSON + VISUAL QA LINTER
           ================================================================ */}
        {activeTab === 'ai-json' && (
          <>
            {/* 1. AUTOMATIC VISUAL QA LINTER */}
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>QA Visual Automático</span>
                </h3>
                <span className="text-[10px] font-mono text-neutral-500">
                  {visualQaIssues.length === 0
                    ? '0 alertas'
                    : `${qaErrors} err · ${qaWarnings} adv`}
                </span>
              </div>

              {visualQaIssues.length === 0 ? (
                <div className="px-2.5 py-2 rounded-md border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>Sin solapamientos, texto conciso y tipografía legible dentro de 1920×1080.</span>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5 admin-scroll">
                    {visualQaIssues.map((issue) => (
                      <button
                        key={issue.id}
                        type="button"
                        onMouseEnter={() =>
                          onHoverQaElements?.(issue.elementIds, issue.severity)
                        }
                        onMouseLeave={() => onHoverQaElements?.([])}
                        onClick={() => {
                          if (issue.elementIds[0]) {
                            onSelectElement(issue.elementIds[0]);
                            onChangeTab('inspector');
                          }
                        }}
                        className={`w-full text-left p-2 rounded-md border text-[11px] transition-colors cursor-pointer ${
                          issue.severity === 'error'
                            ? 'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200 hover:bg-rose-500/15'
                            : 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200 hover:bg-amber-500/15'
                        }`}
                      >
                        <div className="font-semibold leading-snug">{issue.title}</div>
                        <div className="text-[10px] opacity-85 leading-snug mt-0.5">
                          {issue.detail}
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {onAutoFixQa && (
                      <button
                        type="button"
                        onClick={onAutoFixQa}
                        className="inline-flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:opacity-90 cursor-pointer"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        <span>Auto-ajustar</span>
                      </button>
                    )}
                    {onCopyQaFixPrompt && (
                      <button
                        type="button"
                        onClick={onCopyQaFixPrompt}
                        className="inline-flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-medium rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        {copiedBadge === 'qa-fix' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedBadge === 'qa-fix' ? 'Copiado' : 'Prompt fix IA'}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </section>

            {/* 2. QUICK AI ACTION CHIPS */}
            {onCopyQuickAiPrompt && (
              <section className="space-y-1.5 pt-2.5 border-t border-neutral-200 dark:border-neutral-800">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                  Acciones rápidas para IA externa
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'improve-visual', label: 'Mejorar diseño visual' },
                      { id: 'svg-3d', label: 'Crear gráfico SVG / 3D' },
                      { id: 'deck-from-script', label: 'Generar deck desde guion' },
                    ] as { id: QuickAiActionType; label: string }[]
                  ).map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => onCopyQuickAiPrompt(chip.id)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#17171a] text-neutral-800 dark:text-neutral-100 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3 opacity-70" />
                      <span>{chip.label}</span>
                    </button>
                  ))}
                </div>
                {copiedBadge === 'quick-ai' && (
                  <p className="text-[10px] text-emerald-600 dark:text-emerald-400">
                    Prompt especializado copiado al portapapeles.
                  </p>
                )}
              </section>
            )}

            {/* 3. CLEAR PROMPTS & SLIDE JSON */}
            <section className="space-y-2 pt-2.5 border-t border-neutral-200 dark:border-neutral-800">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                Slide único · Prompt maestro y JSON
              </h3>
              <button
                type="button"
                onClick={onCopyAiContext}
                className="w-full text-left p-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:opacity-95 transition-opacity cursor-pointer"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                  {copiedBadge === 'ai-context' ? (
                    <Check className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>
                    {copiedBadge === 'ai-context'
                      ? 'Prompt de slide único copiado'
                      : 'Copiar prompt: Solo este slide (IA)'}
                  </span>
                </div>
                <p className="text-[10px] opacity-80 leading-snug mt-0.5">
                  Prompt maestro con superficies ricas, backdrop, tokens y SVG &lt;defs&gt; enfocado estrictamente en 1 solo Slide JSON
                </p>
              </button>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={onCopySlideJson}
                  className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-[11px] font-medium rounded-md border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                >
                  {copiedBadge === 'slide' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedBadge === 'slide' ? 'Copiado' : 'Copiar JSON slide'}</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenPasteSlideJson}
                  className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-[11px] font-medium rounded-md border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>Pegar JSON slide</span>
                </button>
              </div>

              {onCopyAiDeckContext && (
                <button
                  type="button"
                  onClick={onCopyAiDeckContext}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-[11px] font-medium rounded-md border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                >
                  {copiedBadge === 'ai-deck-context' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {copiedBadge === 'ai-deck-context'
                      ? 'Contexto presentación copiado'
                      : 'Copiar contexto directo de presentación'}
                  </span>
                </button>
              )}
            </section>

            {/* 4. MASTER AI DECK PROMPTS & REPLACE DECK JSON */}
            <section className="space-y-2 pt-2.5 border-t border-neutral-200 dark:border-neutral-800">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                Presentación completa con IA (Prompt Maestro)
              </h3>
              <div className="space-y-1.5">
                {onCopyMasterNewDeckPrompt && (
                  <button
                    type="button"
                    onClick={onCopyMasterNewDeckPrompt}
                    className="w-full text-left p-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:opacity-95 transition-opacity cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                      <span className="inline-flex items-center gap-1.5">
                        {copiedBadge === 'master-new-deck' ? (
                          <Check className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>
                          {copiedBadge === 'master-new-deck'
                            ? 'Prompt copiado al portapapeles'
                            : 'Copiar prompt: Nueva presentación (IA)'}
                        </span>
                      </span>
                    </div>
                    <p className="text-[10px] opacity-80 leading-snug mt-0.5">
                      Copia todas las reglas de diseño, redacción y formato JSON para crear un deck desde cero sin sesgar con slides actuales
                    </p>
                  </button>
                )}

                {onCopyMasterIterateDeckPrompt && (
                  <button
                    type="button"
                    onClick={onCopyMasterIterateDeckPrompt}
                    className="w-full text-left p-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#17171a] text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                      <span className="inline-flex items-center gap-1.5">
                        {copiedBadge === 'master-iterate-deck' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>
                          {copiedBadge === 'master-iterate-deck'
                            ? 'Prompt + JSON actual copiado'
                            : 'Copiar prompt: Iterar presentación actual (IA)'}
                        </span>
                      </span>
                    </div>
                    <p className="text-[10px] text-neutral-500 dark:text-neutral-400 leading-snug mt-0.5">
                      Copia las reglas completas + el JSON de la presentación activa para rediseñarla o corregirla entera
                    </p>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onOpenImportJson}
                  className="w-full text-left p-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#17171a] text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                    <Upload className="w-3.5 h-3.5 shrink-0" />
                    <span>Pegar / Reemplazar presentación (JSON)</span>
                  </div>
                  <p className="text-[10px] text-neutral-500 dark:text-neutral-400 leading-snug mt-0.5">
                    Aplica el JSON de un Deck completo devuelto por la IA
                  </p>
                </button>
              </div>
            </section>

            {/* 5. DECK EXPORT (.json) WITH INDEXEDDB ASSET TOGGLE */}
            <section className="space-y-2 pt-2.5 border-t border-neutral-200 dark:border-neutral-800">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                Respaldo de presentación (.json)
              </h3>
              <label className="flex items-start gap-2 text-[11px] text-neutral-600 dark:text-neutral-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={embedAssetsExport}
                  onChange={(e) => setEmbedAssetsExport(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  Incrustar imágenes/videos de IndexedDB al exportar (desactiva para JSON ligero).
                </span>
              </label>

              <button
                type="button"
                onClick={() => onExportDeckJson?.(embedAssetsExport)}
                className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-[11px] font-semibold rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              >
                {copiedBadge === 'deck' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>Exportar respaldo (.json)</span>
              </button>
            </section>
          </>
        )}
      </div>
    </div>
  );
};
