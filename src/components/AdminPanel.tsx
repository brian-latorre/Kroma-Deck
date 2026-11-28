import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Crosshair,
  Eraser,
  ExternalLink,
  FileDown,
  Film,
  FlaskConical,
  Hand,
  Keyboard,
  LayoutGrid,
  Link2,
  Lock,
  Maximize2,
  Minus,
  Moon,
  MoreHorizontal,
  MousePointer2,
  Pause,
  PenTool,
  Play,
  Plus,
  Presentation,
  Printer,
  Redo2,
  RotateCcw,
  Save,
  SkipBack,
  SkipForward,
  Star,
  Sun,
  Tablet,
  Trash2,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { VisualizationTemplate } from '../data/visualizationLibrary';
import {
  ActiveStrokeStyle,
  CameraState,
  CustomElementType,
  CustomLibraryItem,
  CustomSceneElement,
  CustomTokens,
  DrawingShape,
  DrawingTool,
  LASER_DURATIONS,
  LaserDurationSec,
  LaserPoint,
  LaserStroke,
  MAX_CAMERA_ZOOM,
  MIN_CAMERA_ZOOM,
  ManimClipItem,
  PROJECT_IDENTITIES,
  PlaybackMode,
  ProjectIdentity,
  STYLE_VARIANTS,
  Slide,
  SlideLayout,
  Stroke,
  StrokeStyle,
  StyleVariant,
  ThemeMode,
  VideoControlHandlers,
} from '../types/presentation';
import { LiveAnnotationBus } from '../utils/liveAnnotationBus';
import { DEFAULT_SHORTCUTS, ShortcutConfig, formatShortcutKey } from '../utils/shortcuts';
import { QuickAiActionType, slideHasVideo } from '../utils/slideSteps';
import { AppViewMode, SyncTransportStatus } from '../utils/syncChannel';
import { VisualQaIssue } from '../utils/visualQaLinter';
import { CameraChangeOptions, CanvasStage } from './CanvasStage';
import { DrawingPopover } from './DrawingPopover';
import { CopiedBadgeType, EditDrawerTab, EditModeDrawer } from './EditModeDrawer';
import { MarkdownNotes } from './MarkdownNotes';
import { NumericScrubInput } from './NumericScrubInput';

interface AdminPanelProps {
  deckTitle: string;
  currentSlideNumber: number;
  totalSlides: number;
  currentSlide: Slide;
  nextSlide: Slide | null;
  canPrev: boolean;
  canNext: boolean;
  canDeleteSlide: boolean;
  theme: ThemeMode;
  variant: StyleVariant;
  identity: ProjectIdentity;
  deckDefaultTheme?: ThemeMode;
  deckDefaultVariant?: StyleVariant;
  deckDefaultIdentity?: ProjectIdentity;
  deckCustomTokens?: CustomTokens;
  themeApplyScope: 'deck' | 'slide';
  onChangeThemeApplyScope: (scope: 'deck' | 'slide') => void;
  hasSlideThemeOverride?: boolean;
  onClearSlideThemeOverride?: () => void;
  animProgress: number;
  targetProgress: number;
  liveLoopPhase: number;
  isInspectingKeyframe: boolean;
  stepIndicator: { current: number; total: number } | null;
  editModeOpen: boolean;
  activeEditTab: EditDrawerTab;
  onChangeEditTab: (tab: EditDrawerTab) => void;
  fullscreenEditMode: boolean;
  selectedElementId: string | null;
  multiSelectedIds?: string[];
  croppingElementId?: string | null;
  visualQaIssues?: VisualQaIssue[];
  qaHighlightedMap?: Record<string, 'error' | 'warning'>;
  onHoverQaElements?: (ids: string[], severity?: 'error' | 'warning') => void;
  onAutoFixQa?: () => void;
  onCopyQaFixPrompt?: () => void;
  onCopyQuickAiPrompt?: (kind: QuickAiActionType) => void;
  pendingExperimentsCount: number;
  activeTool: DrawingTool;
  defaultDrawingTool: 'pen' | 'laser' | null;
  penColor: string;
  penWidth: number;
  penOpacity: number;
  penStyle: StrokeStyle;
  favoritePenPrimary: ActiveStrokeStyle;
  favoritePenSecondary: ActiveStrokeStyle;
  penSmoothing: number;
  defaultToast: string | null;
  drawingShape: DrawingShape;
  favoriteColors: string[];
  shortcuts?: ShortcutConfig;
  onOpenShortcuts?: () => void;
  canUndoDrawing: boolean;
  canRedoDrawing: boolean;
  canUndoEdit: boolean;
  canRedoEdit: boolean;
  laserDurationSec: LaserDurationSec;
  strokes: Stroke[];
  liveBus: LiveAnnotationBus;
  camera: CameraState;
  spacePanActive: boolean;
  onCameraChange: (next: CameraState, opts: CameraChangeOptions) => void;
  onZoomStep: (delta: number) => void;
  onResetCamera: () => void;
  whiteboardActive: boolean;
  whiteboardPageIndex: number;
  whiteboardPageCount: number;
  whiteboardAutoSave: boolean;
  whiteboardCurrentSheetSaved: boolean;
  onToggleWhiteboard: () => void;
  onPrevWhiteboardPage: () => void;
  onNextWhiteboardPage: () => void;
  onAddWhiteboardPage: () => void;
  onDeleteWhiteboardPage: () => void;
  onToggleWhiteboardAutoSave: () => void;
  copiedBadge: CopiedBadgeType;
  videoControls: VideoControlHandlers;
  onToggleVideoPlay: () => void;
  onSeekVideo: (timeSec: number) => void;
  onStepVideoFrame: (deltaFrames: number) => void;
  onChangeVideoFps: (fps: number) => void;
  onChangeVideoVolume: (volume: number) => void;
  onToggleVideoMute: () => void;
  onChangeVideoRate: (rate: number) => void;
  onToggleVideoFullscreen: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleTheme: () => void;
  onOpenQuickIndex: () => void;
  onOpenLibrary: () => void;
  onOpenExperiments: () => void;
  onOpenExportPdf: () => void;
  onOpenExportVideo: () => void;
  viewMode: AppViewMode;
  popupNotice: { message: string; presentUrl: string } | null;
  onDismissPopupNotice: () => void;
  onOpenPresentWindow: () => void;
  onSetEditMode: (open: boolean) => void;
  onToggleFullscreenEdit: () => void;
  onExpandPresentation: () => void;
  onSelectElement: (id: string | null) => void;
  onToggleMultiSelect?: (id: string) => void;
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
  onApplyUniversalTemplate?: (template: VisualizationTemplate) => void;
  onChangeVariant: (variant: StyleVariant) => void;
  onChangeIdentity: (identity: ProjectIdentity) => void;
  onChangeLayout: (layout: SlideLayout) => void;
  onChangeTargetProgress: (value: number) => void;
  onScrubProgressDelta: (delta: number) => void;
  onReplayEntrance: () => void;
  onChangePlaybackMode: (mode: PlaybackMode) => void;
  onInspectPdfKeyframe: (keyframe: number) => void;
  onTogglePreviewPdfKeyframe: () => void;
  onUpdateSlide: (updater: (prev: Slide) => Slide) => void;
  onResetPositions: () => void;
  onDeleteCurrentSlide: () => void;
  onCopyAiContext: () => void;
  onCopyAiDeckContext?: () => void;
  onCopyMasterNewDeckPrompt?: () => void;
  onCopyMasterIterateDeckPrompt?: () => void;
  onCopySlideJson: () => void;
  onOpenPasteSlideJson: () => void;
  onExportDeckJson?: (embedAssets: boolean) => void;
  onOpenImportJson: () => void;
  onSelectTool: (tool: DrawingTool) => void;
  onSetDefaultDrawingTool: (tool: 'pen' | 'laser') => void;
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
  onUndoDrawing: () => void;
  onRedoDrawing: () => void;
  onUndoEdit: () => void;
  onRedoEdit: () => void;
  onSelectLaserDuration: (sec: LaserDurationSec) => void;
  onClearStrokes: () => void;
  onCommitStroke: (stroke: Stroke) => void;
  onLiveStrokeTick?: (stroke: Stroke | null) => void;
  onEraseAtPoint: (x: number, y: number) => void;
  onLaserHoverTick?: (points: LaserPoint[]) => void;
  onActiveLaserTick?: (stroke: LaserStroke | null) => void;
  onCommitLaserStroke?: (stroke: LaserStroke) => void;
  syncStatus?: SyncTransportStatus;
  copiedShareTarget?: 'present' | 'admin' | null;
  onCopyShareUrl?: (target: 'present' | 'admin') => void;
  adminPin?: string;
  onConfigurePin?: (pin: string) => void;
  canSwitchToTabletMode?: boolean;
  onSwitchToTabletMode?: () => void;
  presentViewport?: { width: number; height: number } | null;
}

const VIDEO_RATES = [0.5, 1, 1.25, 1.5, 2];
const PREVIEW_HEIGHT_STORAGE_KEY = 'kroma_deck_admin_preview_height_v1';
const NOTES_HEIGHT_STORAGE_KEY = 'kroma_deck_admin_notes_height_v1';
const MIN_PREVIEW_HEIGHT = 72;
const MAX_PREVIEW_HEIGHT = 640;
const DEFAULT_PREVIEW_HEIGHT = 210;
const MIN_NOTES_HEIGHT = 84;
const MAX_NOTES_HEIGHT = 1200;

function loadStoredPreviewHeight(): number {
  try {
    const raw = window.localStorage.getItem(PREVIEW_HEIGHT_STORAGE_KEY);
    const parsed = raw ? Number(raw) : NaN;
    if (Number.isFinite(parsed)) {
      return Math.max(MIN_PREVIEW_HEIGHT, Math.min(MAX_PREVIEW_HEIGHT, Math.round(parsed)));
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_PREVIEW_HEIGHT;
}

function loadStoredNotesHeight(): number | null {
  try {
    const raw = window.localStorage.getItem(NOTES_HEIGHT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      return Math.max(MIN_NOTES_HEIGHT, Math.min(MAX_NOTES_HEIGHT, Math.round(parsed)));
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function formatTimeSec(sec: number): string {
  const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  deckTitle,
  currentSlideNumber,
  totalSlides,
  currentSlide,
  nextSlide,
  canPrev,
  canNext,
  canDeleteSlide,
  theme,
  variant,
  identity,
  deckDefaultTheme,
  deckDefaultVariant,
  deckDefaultIdentity,
  deckCustomTokens,
  themeApplyScope,
  onChangeThemeApplyScope,
  hasSlideThemeOverride = false,
  onClearSlideThemeOverride,
  animProgress,
  targetProgress,
  liveLoopPhase,
  isInspectingKeyframe,
  stepIndicator,
  editModeOpen,
  activeEditTab,
  onChangeEditTab,
  fullscreenEditMode,
  selectedElementId,
  multiSelectedIds = [],
  croppingElementId = null,
  visualQaIssues = [],
  qaHighlightedMap,
  onHoverQaElements,
  onAutoFixQa,
  onCopyQaFixPrompt,
  onCopyQuickAiPrompt,
  pendingExperimentsCount,
  activeTool,
  defaultDrawingTool,
  penColor,
  penWidth,
  penOpacity,
  penStyle,
  favoritePenPrimary,
  favoritePenSecondary,
  penSmoothing,
  defaultToast,
  drawingShape,
  favoriteColors,
  shortcuts = DEFAULT_SHORTCUTS,
  onOpenShortcuts,
  canUndoDrawing,
  canRedoDrawing,
  canUndoEdit,
  canRedoEdit,
  laserDurationSec,
  strokes,
  liveBus,
  camera,
  spacePanActive,
  onCameraChange,
  onZoomStep,
  onResetCamera,
  whiteboardActive,
  whiteboardPageIndex,
  whiteboardPageCount,
  whiteboardAutoSave,
  whiteboardCurrentSheetSaved,
  onToggleWhiteboard,
  onPrevWhiteboardPage,
  onNextWhiteboardPage,
  onAddWhiteboardPage,
  onDeleteWhiteboardPage,
  onToggleWhiteboardAutoSave,
  copiedBadge,
  videoControls,
  onToggleVideoPlay,
  onSeekVideo,
  onStepVideoFrame,
  onChangeVideoFps,
  onChangeVideoVolume,
  onToggleVideoMute,
  onChangeVideoRate,
  onToggleVideoFullscreen,
  onPrev,
  onNext,
  onToggleTheme,
  onOpenQuickIndex,
  onOpenLibrary,
  onOpenExperiments,
  onOpenExportPdf,
  onOpenExportVideo,
  viewMode,
  popupNotice,
  onDismissPopupNotice,
  onOpenPresentWindow,
  onSetEditMode,
  onToggleFullscreenEdit,
  onExpandPresentation,
  onSelectElement,
  onToggleMultiSelect,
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
  onApplyUniversalTemplate,
  onChangeVariant,
  onChangeIdentity,
  onChangeLayout,
  onChangeTargetProgress,
  onScrubProgressDelta,
  onReplayEntrance,
  onChangePlaybackMode,
  onInspectPdfKeyframe,
  onTogglePreviewPdfKeyframe,
  onUpdateSlide,
  onResetPositions,
  onDeleteCurrentSlide,
  onCopyAiContext,
  onCopyAiDeckContext,
  onCopyMasterNewDeckPrompt,
  onCopyMasterIterateDeckPrompt,
  onCopySlideJson,
  onOpenPasteSlideJson,
  onExportDeckJson,
  onOpenImportJson,
  onSelectTool,
  onSetDefaultDrawingTool,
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
  onUndoDrawing,
  onRedoDrawing,
  onUndoEdit,
  onRedoEdit,
  onSelectLaserDuration,
  onClearStrokes,
  onCommitStroke,
  onLiveStrokeTick,
  onEraseAtPoint,
  onLaserHoverTick,
  onActiveLaserTick,
  onCommitLaserStroke,
  syncStatus = 'local',
  copiedShareTarget = null,
  onCopyShareUrl,
  adminPin = '',
  onConfigurePin,
  canSwitchToTabletMode = false,
  onSwitchToTabletMode,
  presentViewport = null,
}) => {
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [penDetailsExpanded, setPenDetailsExpanded] = useState(false);
  const [previewCollapsed, setPreviewCollapsed] = useState(false);
  const [notesExpanded, setNotesExpanded] = useState(false);
  const [previewHeight, setPreviewHeight] = useState<number>(loadStoredPreviewHeight);
  const [notesHeight, setNotesHeight] = useState<number | null>(loadStoredNotesHeight);
  const [resizingNotesEdge, setResizingNotesEdge] = useState<'top' | 'bottom' | null>(null);
  const [copiedPresentUrl, setCopiedPresentUrl] = useState(false);
  const [pinDraft, setPinDraft] = useState(adminPin);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const asideRef = useRef<HTMLElement | null>(null);
  const notesSectionRef = useRef<HTMLElement | null>(null);
  const isSplittingRef = useRef<boolean>(false);
  const scrubDeltaRef = useRef(onScrubProgressDelta);
  scrubDeltaRef.current = onScrubProgressDelta;

  useEffect(() => {
    setPinDraft(adminPin);
  }, [adminPin]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PREVIEW_HEIGHT_STORAGE_KEY, String(previewHeight));
    } catch {
      // ignore storage errors
    }
  }, [previewHeight]);

  useEffect(() => {
    try {
      if (notesHeight === null) {
        window.localStorage.removeItem(NOTES_HEIGHT_STORAGE_KEY);
      } else {
        window.localStorage.setItem(NOTES_HEIGHT_STORAGE_KEY, String(notesHeight));
      }
    } catch {
      // ignore storage errors
    }
  }, [notesHeight]);

  // Allow Shift + Mouse Wheel over the Admin Panel to scrub animation progress by ±1%
  // while keeping plain mouse wheel dedicated to normal vertical scrolling (never switching slides).
  useEffect(() => {
    const aside = asideRef.current;
    if (!aside) return;
    const onAsideWheel = (e: WheelEvent) => {
      if (e.defaultPrevented) return;
      if (e.shiftKey && !e.ctrlKey && !e.metaKey) {
        const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
        if (Math.abs(delta) < 0.5) return;
        e.preventDefault();
        e.stopPropagation();
        scrubDeltaRef.current(delta > 0 ? 1 : -1);
      }
    };
    aside.addEventListener('wheel', onAsideWheel, { passive: false });
    return () => aside.removeEventListener('wheel', onAsideWheel);
  }, []);

  const handlePreviewSplitterDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    isSplittingRef.current = true;
    const startY = e.clientY;
    const startHeight = previewHeight;
    document.body.style.cursor = 'row-resize';
    document.body.style.userSelect = 'none';

    const onMove = (ev: PointerEvent) => {
      if (!isSplittingRef.current) return;
      const dy = ev.clientY - startY;
      const next = Math.max(MIN_PREVIEW_HEIGHT, Math.min(MAX_PREVIEW_HEIGHT, Math.round(startHeight + dy)));
      setPreviewHeight(next);
    };

    const onUp = () => {
      isSplittingRef.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleNotesTopResizeDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    isSplittingRef.current = true;
    setResizingNotesEdge('top');
    const startY = e.clientY;
    const measuredNotes =
      notesHeight ??
      Math.round(notesSectionRef.current?.getBoundingClientRect().height ?? 220);
    const startPreview = previewHeight;
    const previewIsVisible = !previewCollapsed && !notesExpanded && !editModeOpen;
    document.body.style.cursor = 'ns-resize';
    document.body.style.userSelect = 'none';

    const onMove = (ev: PointerEvent) => {
      if (!isSplittingRef.current) return;
      const dy = ev.clientY - startY;
      // Dragging UP (dy < 0) extends Notes upward and compresses preview above it
      const nextNotes = Math.max(
        MIN_NOTES_HEIGHT,
        Math.min(MAX_NOTES_HEIGHT, Math.round(measuredNotes - dy))
      );
      setNotesHeight(nextNotes);
      if (previewIsVisible) {
        const nextPreview = Math.max(
          MIN_PREVIEW_HEIGHT,
          Math.min(MAX_PREVIEW_HEIGHT, Math.round(startPreview + dy))
        );
        setPreviewHeight(nextPreview);
      }
    };

    const onUp = () => {
      isSplittingRef.current = false;
      setResizingNotesEdge(null);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleNotesBottomResizeDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    isSplittingRef.current = true;
    setResizingNotesEdge('bottom');
    const startY = e.clientY;
    const measuredNotes =
      notesHeight ??
      Math.round(notesSectionRef.current?.getBoundingClientRect().height ?? 220);
    document.body.style.cursor = 'ns-resize';
    document.body.style.userSelect = 'none';

    const onMove = (ev: PointerEvent) => {
      if (!isSplittingRef.current) return;
      const dy = ev.clientY - startY;
      // Dragging DOWN (dy > 0) extends Notes downward; dragging UP shrinks Notes cleanly
      const nextNotes = Math.max(
        MIN_NOTES_HEIGHT,
        Math.min(MAX_NOTES_HEIGHT, Math.round(measuredNotes + dy))
      );
      setNotesHeight(nextNotes);
    };

    const onUp = () => {
      isSplittingRef.current = false;
      setResizingNotesEdge(null);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  useEffect(() => {
    if (!moreMenuOpen) return;
    const onDocDown = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocDown);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      document.removeEventListener('keydown', onEsc);
    };
  }, [moreMenuOpen]);

  const hasAnnotations = strokes.length > 0;
  const hasVideo = slideHasVideo(currentSlide);
  const isLoopSlide =
    currentSlide.animation?.playbackMode === 'loop' ||
    Boolean(currentSlide.animation?.loopActive);
  const currentVisualProgress =
    isLoopSlide && !isInspectingKeyframe ? liveLoopPhase : targetProgress;

  const qaErrors = visualQaIssues.filter((i) => i.severity === 'error').length;
  const effectivePreviewCollapsed = previewCollapsed || (!editModeOpen && notesExpanded);

  const iconBtnBase =
    'inline-flex items-center justify-center h-7 w-7 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#17171a] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-950 dark:hover:text-white transition-colors shrink-0 cursor-pointer';

  return (
    <aside
      ref={asideRef}
      aria-label="Panel de Administrador"
      className="h-full w-full flex flex-col bg-[#f5f5f5] dark:bg-[#0b0b0c] border-r border-neutral-200 dark:border-neutral-800 overflow-hidden select-none"
    >
      {/* 1. COMPACT 1-ROW TOP BAR */}
      <header className="px-2.5 py-2 bg-white dark:bg-[#121214] border-b border-neutral-200 dark:border-neutral-800 space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-1.5">
          {/* LEFT: Nav ← 01/08 → + Índice */}
          <div className="flex items-center gap-1 shrink-0">
            <div className="inline-flex items-center rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] p-0.5">
              <button
                type="button"
                onClick={onPrev}
                disabled={!canPrev}
                title="Anterior (←) · Salto directo: Ctrl+←"
                className="h-6 w-6 inline-flex items-center justify-center rounded text-neutral-800 dark:text-neutral-100 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 disabled:opacity-30 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span
                aria-label={`Diapositiva ${currentSlideNumber} de ${totalSlides}`}
                className="px-1.5 text-[11px] font-mono font-semibold tabular-nums text-neutral-900 dark:text-neutral-100 border-x border-neutral-200 dark:border-neutral-800 leading-none"
              >
                {String(currentSlideNumber).padStart(2, '0')}/
                <span className="text-neutral-400 dark:text-neutral-500 font-normal">
                  {String(totalSlides).padStart(2, '0')}
                </span>
              </span>
              <button
                type="button"
                onClick={onNext}
                disabled={!canNext}
                title="Siguiente (→) · Salto directo: Ctrl+→"
                className="h-6 w-6 inline-flex items-center justify-center rounded text-neutral-800 dark:text-neutral-100 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 disabled:opacity-30 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenQuickIndex}
              title="Índice de cursos y diapositivas"
              className="inline-flex items-center gap-1 h-7 px-2 text-xs font-medium rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#17171a] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Índice</span>
            </button>
          </div>

          {/* CENTER: 2-State Segmented Mode Switch Presentar | Editar + Discreet QA Alert Badge */}
          <div className="flex items-center gap-1">
            <div
              role="tablist"
              aria-label="Modo de trabajo"
              className="inline-flex items-center p-0.5 rounded-md bg-neutral-100 dark:bg-[#1a1a1e] border border-neutral-200 dark:border-neutral-800"
            >
              <button
                type="button"
                role="tab"
                aria-selected={!editModeOpen}
                onClick={() => onSetEditMode(false)}
                className={
                  !editModeOpen
                    ? 'h-6 px-2.5 text-[11px] font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 transition-colors cursor-pointer'
                    : 'h-6 px-2.5 text-[11px] font-medium rounded text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors cursor-pointer'
                }
              >
                Presentar
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={editModeOpen}
                onClick={() => onSetEditMode(true)}
                className={
                  editModeOpen
                    ? 'h-6 px-2.5 text-[11px] font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 transition-colors cursor-pointer'
                    : 'h-6 px-2.5 text-[11px] font-medium rounded text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors cursor-pointer'
                }
              >
                Editar
              </button>
            </div>

            {visualQaIssues.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onSetEditMode(true);
                  onChangeEditTab('ai-json');
                }}
                title={`${visualQaIssues.length} alerta(s) de QA Visual — clic para revisar`}
                className={`inline-flex items-center gap-0.5 h-7 px-1.5 rounded-md text-[10px] font-mono font-bold border cursor-pointer transition-colors ${
                  qaErrors > 0
                    ? 'border-rose-500/40 bg-rose-500/15 text-rose-600 dark:text-rose-300 hover:bg-rose-500/25'
                    : 'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25'
                }`}
              >
                <AlertTriangle className="w-3 h-3" />
                <span>{visualQaIssues.length}</span>
              </button>
            )}
          </div>

          {/* RIGHT: Local/Red badge, Tablet switch, Proyectar, Copy Link, PDF, Tema, Más (...) */}
          <div className="flex items-center gap-1 shrink-0">
            <span
              title={
                syncStatus === 'network'
                  ? 'Sincronización en red activa (/ws-sync + BroadcastChannel)'
                  : 'Sincronización local (BroadcastChannel)'
              }
              className={`inline-flex items-center gap-1 h-7 px-1.5 rounded-md border text-[10px] font-semibold uppercase tracking-wide select-none ${
                syncStatus === 'network'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-neutral-200 dark:border-neutral-800 bg-neutral-100/70 dark:bg-[#17171a] text-neutral-500 dark:text-neutral-400'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  syncStatus === 'network' ? 'bg-emerald-500' : 'bg-neutral-400 dark:bg-neutral-500'
                }`}
              />
              <span>{syncStatus === 'network' ? 'Red' : 'Local'}</span>
            </span>

            {canSwitchToTabletMode && onSwitchToTabletMode && (
              <button
                type="button"
                onClick={onSwitchToTabletMode}
                title="Volver al Modo Tableta táctil"
                className="inline-flex items-center gap-1 h-7 px-2 text-xs font-medium rounded-md border border-neutral-900 dark:border-neutral-100 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer"
              >
                <Tablet className="w-3.5 h-3.5" />
                <span>Tableta</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenPresentWindow}
              title="Proyectar en ventana limpia (?view=present)"
              className="inline-flex items-center gap-1 h-7 px-2 text-xs font-medium rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#17171a] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Proyectar</span>
            </button>

            {onCopyShareUrl && (
              <button
                type="button"
                onClick={() => onCopyShareUrl('present')}
                title="Copiar enlace de proyección (?view=present)"
                className={iconBtnBase}
              >
                {copiedShareTarget === 'present' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Link2 className="w-3.5 h-3.5" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onOpenExportPdf}
              title="Exportar PDF (16:9)"
              className={iconBtnBase}
            >
              <FileDown className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
              className={iconBtnBase}
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>

            {/* Compact "Más" Menu: Variante, Identidad, Export PDF/MP4, Pruebas, Expandir */}
            <div ref={moreMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setMoreMenuOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={moreMenuOpen}
                title="Más opciones (Variante, Identidad, Exportar, Pruebas)"
                className={iconBtnBase}
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>

              {moreMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-64 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#17171a] shadow-2xl p-2.5 space-y-2.5 z-50"
                >
                  {/* Scope Toggle: Apply Theme/Variant/Identity to Presentation or Single Slide */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                        Aplicar estilo a
                      </span>
                      {hasSlideThemeOverride && onClearSlideThemeOverride && (
                        <button
                          type="button"
                          onClick={onClearSlideThemeOverride}
                          title="Quitar tema propio de esta diapositiva y heredar el de la presentación"
                          className="text-[10px] font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                        >
                          Heredar
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-1 p-0.5 rounded-md bg-neutral-100 dark:bg-[#111114] border border-neutral-200 dark:border-neutral-800">
                      <button
                        type="button"
                        onClick={() => onChangeThemeApplyScope('deck')}
                        className={`h-6 px-2 text-[11px] rounded font-medium transition-colors cursor-pointer ${
                          themeApplyScope === 'deck'
                            ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 font-semibold'
                            : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
                        }`}
                      >
                        Presentación
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeThemeApplyScope('slide')}
                        className={`h-6 px-2 text-[11px] rounded font-medium transition-colors cursor-pointer ${
                          themeApplyScope === 'slide'
                            ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 font-semibold'
                            : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
                        }`}
                      >
                        Esta diapo
                      </button>
                    </div>
                  </div>

                  {/* Layer 2: Variant */}
                  <div className="space-y-1 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 px-1">
                      Capa 2 · Variante visual
                    </div>
                    <div className="grid grid-cols-1 gap-0.5">
                      {STYLE_VARIANTS.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => onChangeVariant(v.id)}
                          className={`w-full px-2 py-1 text-left text-xs rounded-md flex items-center justify-between cursor-pointer ${
                            v.id === variant
                              ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 font-semibold'
                              : 'text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                          }`}
                        >
                          <span className="truncate">{v.label}</span>
                          {v.id === variant && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Layer 3: Identity Swatches */}
                  <div className="space-y-1 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 px-1">
                      Capa 3 · Identidad (acento 10%)
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {PROJECT_IDENTITIES.map((idItem) => (
                        <button
                          key={idItem.id}
                          type="button"
                          onClick={() => onChangeIdentity(idItem.id)}
                          className={`px-2 py-1 text-[11px] rounded-md flex items-center gap-1.5 cursor-pointer ${
                            idItem.id === identity
                              ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 font-semibold'
                              : 'text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-[2px] border border-black/15 shrink-0"
                            style={{ backgroundColor: idItem.swatch }}
                          />
                          <span className="truncate">{idItem.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Secondary Actions: Export PDF/MP4, Pruebas, Expandir */}
                  <div className="space-y-0.5 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                    <button
                      type="button"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        onOpenExportPdf();
                      }}
                      className="w-full flex items-center gap-2 px-2 py-1.5 text-xs rounded-md text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5 opacity-70" />
                      <span>Exportar PDF (16:9)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        onOpenExportVideo();
                      }}
                      className="w-full flex items-center gap-2 px-2 py-1.5 text-xs rounded-md text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                    >
                      <Film className="w-3.5 h-3.5 opacity-70" />
                      <span>Exportar Video (.mp4)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        onOpenExperiments();
                      }}
                      className="w-full flex items-center justify-between gap-2 px-2 py-1.5 text-xs rounded-md text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <FlaskConical className="w-3.5 h-3.5 opacity-70" />
                        <span>Bandeja de Pruebas IA</span>
                      </span>
                      {pendingExperimentsCount > 0 && (
                        <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold rounded bg-neutral-200 dark:bg-neutral-700">
                          {pendingExperimentsCount}
                        </span>
                      )}
                    </button>
                    {onOpenShortcuts && (
                      <button
                        type="button"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          onOpenShortcuts();
                        }}
                        className="w-full flex items-center gap-2 px-2 py-1.5 text-xs rounded-md text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        <Keyboard className="w-3.5 h-3.5 opacity-70" />
                        <span>Atajos de teclado</span>
                      </button>
                    )}
                    {onCopyShareUrl && (
                      <div className="pt-2 mt-1 border-t border-neutral-200 dark:border-neutral-800 space-y-1">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 px-1">
                          Sincronización y móvil
                        </div>
                        <button
                          type="button"
                          onClick={() => onCopyShareUrl('present')}
                          className="w-full flex items-center justify-between gap-2 px-2 py-1.5 text-xs rounded-md text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-2">
                            <Link2 className="w-3.5 h-3.5 opacity-70" />
                            <span>Copiar enlace Proyección</span>
                          </span>
                          {copiedShareTarget === 'present' && (
                            <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onCopyShareUrl('admin')}
                          className="w-full flex items-center justify-between gap-2 px-2 py-1.5 text-xs rounded-md text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-2">
                            <Tablet className="w-3.5 h-3.5 opacity-70" />
                            <span>Copiar enlace Control Móvil</span>
                          </span>
                          {copiedShareTarget === 'admin' && (
                            <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          )}
                        </button>
                        {onConfigurePin && (
                          <div className="px-1 pt-1 space-y-1">
                            <label className="flex items-center gap-1.5 text-[10px] text-neutral-500 dark:text-neutral-400">
                              <Lock className="w-3 h-3" />
                              <span>PIN remoto opcional (4-6 dígitos)</span>
                            </label>
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={6}
                                value={pinDraft}
                                onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                placeholder="Sin PIN"
                                className="flex-1 min-w-0 h-7 px-2 text-xs font-mono rounded-md border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100"
                              />
                              <button
                                type="button"
                                onClick={() => onConfigurePin(pinDraft)}
                                className="h-7 px-2 text-[11px] font-medium rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 cursor-pointer"
                              >
                                Guardar
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                    {viewMode !== 'admin' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          onExpandPresentation();
                        }}
                        className="w-full flex items-center gap-2 px-2 py-1.5 text-xs rounded-md text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        <Maximize2 className="w-3.5 h-3.5 opacity-70" />
                        <span>Expandir presentación</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Non-blocking popup notice when browser blocks window.open */}
        {popupNotice && (
          <div className="flex items-start justify-between gap-2 px-2.5 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-900 text-[11px] text-neutral-700 dark:text-neutral-300">
            <div className="min-w-0 flex-1 space-y-1">
              <p className="leading-snug">{popupNotice.message}</p>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(popupNotice.presentUrl).catch(() => {});
                  setCopiedPresentUrl(true);
                  window.setTimeout(() => setCopiedPresentUrl(false), 2000);
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 cursor-pointer"
              >
                {copiedPresentUrl ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedPresentUrl ? 'Enlace copiado' : 'Copiar ?view=present'}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onDismissPopupNotice}
              aria-label="Cerrar aviso"
              className="p-0.5 rounded hover:bg-neutral-200 dark:hover:bg-neutral-800 shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </header>

      {/* 2. BODY CONTENT (STRICTLY SEPARATED BY MODE: PRESENTAR vs EDITAR) */}
      <div className="flex-1 min-h-0 flex flex-col p-2.5 gap-2 overflow-y-auto overflow-x-hidden admin-scroll">
        {/* COLLAPSIBLE & RESIZABLE SLIDE PREVIEW (Interactive both in Presentar & Editar) */}
        <section className="shrink-0 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-300 truncate">
                {deckTitle}
              </span>
              {whiteboardActive && (
                <span className="shrink-0 px-1.5 py-0.5 text-[10px] font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 leading-none">
                  Pizarra
                </span>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (notesExpanded) {
                    setNotesExpanded(false);
                    setPreviewCollapsed(false);
                  } else {
                    setPreviewCollapsed((v) => !v);
                  }
                }}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#17171a] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              >
                {effectivePreviewCollapsed ? (
                  <>
                    <ChevronDown className="w-3 h-3" />
                    <span>Mostrar vista previa</span>
                  </>
                ) : (
                  <>
                    <ChevronUp className="w-3 h-3" />
                    <span>Plegar</span>
                  </>
                )}
              </button>
              {editModeOpen && (
                <button
                  type="button"
                  onClick={onToggleFullscreenEdit}
                  title="Expandir lienzo de edición"
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#17171a] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                >
                  <Maximize2 className="w-3 h-3" />
                  <span>Expandir</span>
                </button>
              )}
            </div>
          </div>

          {!effectivePreviewCollapsed && (
            <div
              className="w-full rounded-lg overflow-hidden border border-neutral-300 dark:border-neutral-800 bg-neutral-950"
              style={{ height: editModeOpen ? '172px' : `${previewHeight}px` }}
            >
              {/* Admin preview intentionally omits onWheelNavigate to block plain wheel slide switching on Admin panel,
                  while Shift+Wheel is intercepted by AdminPanel for 1% progress scrubbing and Ctrl+Wheel zooms to cursor. */}
              <CanvasStage
                slide={currentSlide}
                theme={theme}
                variant={variant}
                identity={identity}
                deckCustomTokens={deckCustomTokens}
                animProgress={animProgress}
                liveLoopPhase={liveLoopPhase}
                isInspectingKeyframe={isInspectingKeyframe}
                whiteboardActive={whiteboardActive && !editModeOpen}
                camera={editModeOpen ? undefined : camera}
                cameraSmooth={false}
                enableCameraControls={!editModeOpen}
                spacePanActive={spacePanActive}
                onCameraChange={onCameraChange}
                strokes={strokes}
                liveBus={liveBus}
                laserDurationSec={laserDurationSec}
                activeTool={activeTool}
                penColor={penColor}
                penWidth={penWidth}
                penOpacity={penOpacity}
                penStyle={penStyle}
                penSmoothing={penSmoothing}
                drawingShape={drawingShape}
                editable={true}
                canDragBlocks={editModeOpen}
                selectedElementId={editModeOpen ? selectedElementId : null}
                multiSelectedIds={editModeOpen ? multiSelectedIds : []}
                croppingElementId={editModeOpen ? croppingElementId : null}
                qaHighlightedMap={editModeOpen ? qaHighlightedMap : undefined}
                onSelectElement={(id) => {
                  onSelectElement(id);
                  if (id && editModeOpen) {
                    onChangeEditTab('inspector');
                  }
                }}
                onToggleMultiSelect={onToggleMultiSelect}
                onToggleCropElement={onToggleCropElement}
                allowAnnotationInput={!editModeOpen}
                showAnnotations={true}
                showStageBoundary={true}
                boundaryViewport={presentViewport}
                videoControls={videoControls}
                isPrimaryVideoStage={viewMode === 'admin'}
                onUpdateSlide={onUpdateSlide}
                onCommitStroke={onCommitStroke}
                onLiveStrokeTick={onLiveStrokeTick}
                onEraseAtPoint={onEraseAtPoint}
                onLaserHoverTick={onLaserHoverTick}
                onActiveLaserTick={onActiveLaserTick}
                onCommitLaserStroke={onCommitLaserStroke}
              />
            </div>
          )}

          {/* Draggable Horizontal Resizable Splitter between Preview and Controls/Notas */}
          {!editModeOpen && !effectivePreviewCollapsed && (
            <div
              role="separator"
              aria-orientation="horizontal"
              aria-label="Arrastrar para ajustar altura de la vista previa y Notas"
              title="Arrastra verticalmente para ajustar · Doble clic para restablecer altura por defecto"
              onPointerDown={handlePreviewSplitterDown}
              onDoubleClick={() => setPreviewHeight(DEFAULT_PREVIEW_HEIGHT)}
              className="group h-2.5 -my-0.5 flex items-center justify-center cursor-row-resize select-none"
            >
              <div className="w-12 h-1 rounded-full bg-neutral-300 dark:bg-neutral-700 group-hover:bg-neutral-500 dark:group-hover:bg-neutral-400 transition-colors" />
            </div>
          )}
        </section>

        {/* ================================================================
            VIEW A: PRESENTAR (Progreso + Video + Anotación + Notas + Siguiente)
           ================================================================ */}
        {!editModeOpen ? (
          <>
            {/* Compact Shift · Progreso Bar */}
            <div className="shrink-0 rounded-md bg-white dark:bg-[#121214] border border-neutral-200 dark:border-neutral-800 px-2.5 py-2 space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-neutral-600 dark:text-neutral-400">
                  Shift · Progreso
                  {stepIndicator && (
                    <span className="ml-1.5 font-mono text-neutral-900 dark:text-neutral-100">
                      ({stepIndicator.current}/{stepIndicator.total})
                    </span>
                  )}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                    {Math.round(currentVisualProgress)}%
                  </span>
                  <button
                    type="button"
                    onClick={onReplayEntrance}
                    title="Repetir animación"
                    className="p-0.5 rounded text-neutral-500 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(currentVisualProgress)}
                onChange={(e) => onChangeTargetProgress(Number(e.target.value))}
                aria-label="Progreso de animación del slide"
                className="w-full h-1.5 accent-neutral-900 dark:accent-neutral-100 cursor-pointer"
              />
            </div>

            {/* Decoupled Video Control Bar (ONLY when slide has video) */}
            {hasVideo && (
              <div
                data-video-controls="true"
                className="shrink-0 rounded-md bg-white dark:bg-[#121214] border border-neutral-200 dark:border-neutral-800 p-2 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={onToggleVideoPlay}
                      title={videoControls.state.isPlaying ? 'Pausar (Espacio)' : 'Reproducir (Espacio)'}
                      className="h-7 px-2 inline-flex items-center gap-1 rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 text-xs font-semibold cursor-pointer"
                    >
                      {videoControls.state.isPlaying ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onStepVideoFrame(-1)}
                      title="Retroceder 1 frame circular (,)"
                      className="h-7 px-1.5 inline-flex items-center gap-0.5 rounded border border-neutral-200 dark:border-neutral-800 text-[10px] font-mono text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                    >
                      <SkipBack className="w-3 h-3" />
                      <span>-1f</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onStepVideoFrame(1)}
                      title="Avanzar 1 frame circular (.)"
                      className="h-7 px-1.5 inline-flex items-center gap-0.5 rounded border border-neutral-200 dark:border-neutral-800 text-[10px] font-mono text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                    >
                      <span>+1f</span>
                      <SkipForward className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeVideoFps(videoControls.state.fps === 60 ? 30 : 60)
                      }
                      title="Alternar cadencia de pasos frame-by-frame (30 / 60 fps)"
                      className="h-6 px-1.5 text-[10px] font-mono font-semibold rounded border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                    >
                      {videoControls.state.fps || 30}fps
                    </button>
                    <select
                      aria-label="Velocidad de video"
                      value={videoControls.state.playbackRate}
                      onChange={(e) => onChangeVideoRate(Number(e.target.value))}
                      className="h-6 px-1 text-[10px] font-mono rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] text-neutral-700 dark:text-neutral-200"
                    >
                      {VIDEO_RATES.map((r) => (
                        <option key={r} value={r}>
                          {r}x
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={onToggleVideoMute}
                      title="Silenciar / Activar audio"
                      className="h-6 w-6 inline-flex items-center justify-center rounded border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 cursor-pointer"
                    >
                      {videoControls.state.muted || videoControls.state.volume <= 0.01 ? (
                        <VolumeX className="w-3.5 h-3.5" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={onToggleVideoFullscreen}
                      title="Pantalla completa solo video (F)"
                      className="h-6 w-6 inline-flex items-center justify-center rounded border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 cursor-pointer"
                    >
                      <Maximize2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono tabular-nums text-neutral-500">
                    {formatTimeSec(videoControls.state.currentTime)}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0.1, videoControls.state.duration)}
                    step={0.01}
                    value={Math.min(
                      Math.max(0.1, videoControls.state.duration),
                      videoControls.state.currentTime
                    )}
                    onChange={(e) => onSeekVideo(Number(e.target.value))}
                    aria-label="Línea de tiempo de video"
                    className="flex-1 h-1.5 accent-neutral-900 dark:accent-neutral-100 cursor-pointer"
                  />
                  <span className="text-[10px] font-mono tabular-nums text-neutral-500">
                    {formatTimeSec(videoControls.state.duration)}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={videoControls.state.muted ? 0 : videoControls.state.volume}
                    onChange={(e) => onChangeVideoVolume(Number(e.target.value))}
                    aria-label="Volumen"
                    className="w-12 h-1.5 accent-neutral-900 dark:accent-neutral-100 cursor-pointer"
                  />
                </div>
              </div>
            )}

            {/* Single Minimalist Live Annotation, Zoom & Whiteboard Toolbar */}
            <div className="shrink-0 flex flex-col gap-1.5 px-2 py-1.5 rounded-md bg-white dark:bg-[#121214] border border-neutral-200 dark:border-neutral-800">
              <div className="flex flex-wrap items-center justify-between gap-1">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onSelectTool('none');
                  }}
                  title={`Cursor (${formatShortcutKey(shortcuts.cursor)} / Esc)`}
                  className={
                    activeTool === 'none'
                      ? 'h-7 w-7 inline-flex items-center justify-center rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer'
                      : 'h-7 w-7 inline-flex items-center justify-center rounded-md text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer'
                  }
                >
                  <MousePointer2 className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSelectTool(activeTool === 'pan' ? 'none' : 'pan');
                  }}
                  title="Mano / Mover vista (Espacio + clic con zoom)"
                  className={
                    activeTool === 'pan'
                      ? 'h-7 w-7 inline-flex items-center justify-center rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer'
                      : 'h-7 w-7 inline-flex items-center justify-center rounded-md text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer'
                  }
                >
                  <Hand className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (activeTool === 'pen') {
                      setPenDetailsExpanded((v) => !v);
                    } else {
                      onSelectTool('pen');
                    }
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    onSetDefaultDrawingTool('pen');
                  }}
                  title={`Lápiz vectorial (${formatShortcutKey(shortcuts.toggleDraw)})`}
                  className={
                    activeTool === 'pen'
                      ? 'relative inline-flex items-center gap-1 h-7 px-2 text-xs font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer'
                      : 'relative inline-flex items-center gap-1 h-7 px-2 text-xs font-medium rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#17171a] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer'
                  }
                >
                  <PenTool className="w-3.5 h-3.5" />
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-black/25 dark:border-white/35"
                    style={{ backgroundColor: penColor }}
                  />
                  <span className="text-[10px] font-mono tabular-nums opacity-85">
                    {drawingShape !== 'freehand'
                      ? drawingShape === 'line'
                        ? formatShortcutKey(shortcuts.line)
                        : drawingShape === 'arrow'
                          ? formatShortcutKey(shortcuts.arrow)
                          : drawingShape === 'rect'
                            ? formatShortcutKey(shortcuts.rect)
                            : formatShortcutKey(shortcuts.ellipse)
                      : penStyle === 'highlighter'
                        ? 'Res'
                        : ''}
                    {drawingShape !== 'freehand' || penStyle === 'highlighter' ? '·' : ''}
                    {penWidth.toFixed(1)}
                  </span>
                  {defaultDrawingTool === 'pen' && (
                    <Star
                      aria-label="Herramienta predeterminada"
                      className={`w-2.5 h-2.5 fill-current ${
                        activeTool === 'pen'
                          ? 'text-amber-400 dark:text-amber-600'
                          : 'text-amber-500 dark:text-amber-400'
                      }`}
                    />
                  )}
                </button>

                {/* Laser + Duration */}
                <div className="inline-flex items-center gap-0.5 rounded-md bg-neutral-100 dark:bg-[#1a1a1e] border border-neutral-200 dark:border-neutral-800 p-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTool(activeTool === 'laser' ? 'none' : 'laser');
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      onSetDefaultDrawingTool('laser');
                    }}
                    title={`Puntero láser (${formatShortcutKey(shortcuts.laser)})`}
                    className={
                      activeTool === 'laser'
                        ? 'inline-flex items-center gap-1 h-6 px-1.5 text-[11px] font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer'
                        : 'inline-flex items-center gap-1 h-6 px-1.5 text-[11px] font-medium rounded text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 cursor-pointer'
                    }
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    <span>Láser</span>
                    {defaultDrawingTool === 'laser' && (
                      <Star
                        aria-label="Herramienta predeterminada"
                        className={`w-2.5 h-2.5 fill-current ${
                          activeTool === 'laser'
                            ? 'text-amber-400 dark:text-amber-600'
                            : 'text-amber-500 dark:text-amber-400'
                        }`}
                      />
                    )}
                  </button>
                  {LASER_DURATIONS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => onSelectLaserDuration(sec)}
                      className={
                        Math.abs(laserDurationSec - sec) < 0.01
                          ? 'px-1 py-0.5 text-[10px] font-mono font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer'
                          : 'px-1 py-0.5 text-[10px] font-mono text-neutral-500 hover:text-neutral-900 dark:hover:text-white cursor-pointer'
                      }
                    >
                      {sec}s
                    </button>
                  ))}
                  <div className="pl-0.5 border-l border-neutral-300/70 dark:border-neutral-700">
                    <NumericScrubInput
                      compact
                      min={0.1}
                      step={0.5}
                      precision={1}
                      suffix="s"
                      value={laserDurationSec}
                      onChange={onSelectLaserDuration}
                      ariaLabel="Duración láser"
                      className="w-[46px] h-5"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onSelectTool(activeTool === 'eraser' ? 'none' : 'eraser');
                  }}
                  title={`Borrador (${formatShortcutKey(shortcuts.eraser)})`}
                  className={
                    activeTool === 'eraser'
                      ? 'h-7 w-7 inline-flex items-center justify-center rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer'
                      : 'h-7 w-7 inline-flex items-center justify-center rounded-md text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer'
                  }
                >
                  <Eraser className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="inline-flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={onUndoDrawing}
                  disabled={!canUndoDrawing}
                  title={whiteboardActive ? 'Deshacer en pizarra (Ctrl+Z)' : 'Deshacer trazo (Ctrl+Z)'}
                  className="h-7 w-7 inline-flex items-center justify-center rounded-md text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-30 cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onRedoDrawing}
                  disabled={!canRedoDrawing}
                  title={whiteboardActive ? 'Rehacer en pizarra (Ctrl+Y)' : 'Rehacer trazo (Ctrl+Y)'}
                  className="h-7 w-7 inline-flex items-center justify-center rounded-md text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-30 cursor-pointer"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onClearStrokes}
                  disabled={!hasAnnotations}
                  title={
                    whiteboardActive
                      ? `Limpiar pizarra (${formatShortcutKey(shortcuts.clearStrokes)})`
                      : `Limpiar anotaciones (${formatShortcutKey(shortcuts.clearStrokes)})`
                  }
                  className="h-7 w-7 inline-flex items-center justify-center rounded-md text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              </div>

              {/* Direct Inline Pen Controls (Shapes, Favorite Colors, Add/Edit/Reset, Style & Width) */}
              <DrawingPopover
                expanded={penDetailsExpanded}
                onToggleExpanded={() => setPenDetailsExpanded((v) => !v)}
                isPenActive={activeTool === 'pen'}
                onActivatePen={() => onSelectTool('pen')}
                penColor={penColor}
                penWidth={penWidth}
                penOpacity={penOpacity}
                penStyle={penStyle}
                favoritePenPrimary={favoritePenPrimary}
                favoritePenSecondary={favoritePenSecondary}
                penSmoothing={penSmoothing}
                drawingShape={drawingShape}
                favoriteColors={favoriteColors}
                shortcuts={shortcuts}
                onSelectPenColor={onSelectPenColor}
                onSelectPenWidth={onSelectPenWidth}
                onSelectPenOpacity={onSelectPenOpacity}
                onSelectPenStyle={onSelectPenStyle}
                onSetFavoritePenPrimary={onSetFavoritePenPrimary}
                onSetFavoritePenSecondary={onSetFavoritePenSecondary}
                onChangePenSmoothing={onChangePenSmoothing}
                onSelectDrawingShape={onSelectDrawingShape}
                onAddFavoriteColor={onAddFavoriteColor}
                onUpdateFavoriteColor={onUpdateFavoriteColor}
                onRemoveFavoriteColor={onRemoveFavoriteColor}
                onResetFavoriteColors={onResetFavoriteColors}
              />

              {/* Row 3: Adaptable Whiteboard Overlay & Compact Synchronized Zoom Controls */}
              <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1.5 border-t border-neutral-100 dark:border-neutral-800/80">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onToggleWhiteboard();
                    }}
                    aria-pressed={whiteboardActive}
                    title={`Pizarra temporal (${formatShortcutKey(shortcuts.whiteboard)})`}
                    className={
                      whiteboardActive
                        ? 'inline-flex items-center gap-1.5 h-6 px-2 text-[11px] font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer'
                        : 'inline-flex items-center gap-1.5 h-6 px-2 text-[11px] font-medium rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer'
                    }
                  >
                    <Presentation className="w-3.5 h-3.5" />
                    <span>Pizarra</span>
                    {whiteboardActive && (
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-full bg-emerald-400 dark:bg-emerald-600"
                      />
                    )}
                  </button>

                  {whiteboardActive && (
                    <div className="inline-flex flex-wrap items-center gap-0.5 rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] p-0.5">
                      {whiteboardPageCount > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={onPrevWhiteboardPage}
                            disabled={whiteboardPageIndex <= 0}
                            title="Hoja anterior de pizarra"
                            className="h-5 w-5 inline-flex items-center justify-center rounded text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 disabled:opacity-30 cursor-pointer"
                          >
                            <ChevronLeft className="w-3 h-3" />
                          </button>
                          <span className="px-1 text-[10px] font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                            {whiteboardPageIndex + 1}/{whiteboardPageCount}
                          </span>
                          <button
                            type="button"
                            onClick={onNextWhiteboardPage}
                            disabled={whiteboardPageIndex >= whiteboardPageCount - 1}
                            title="Hoja siguiente de pizarra"
                            className="h-5 w-5 inline-flex items-center justify-center rounded text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 disabled:opacity-30 cursor-pointer"
                          >
                            <ChevronRight className="w-3 h-3" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={onAddWhiteboardPage}
                        title="Nueva hoja de pizarra anclada a esta diapositiva"
                        className="h-5 px-1.5 inline-flex items-center gap-0.5 text-[10px] font-medium rounded text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Nueva hoja</span>
                      </button>
                      <button
                        type="button"
                        onClick={onDeleteWhiteboardPage}
                        title="Borrar hoja actual de pizarra"
                        className="h-5 px-1.5 inline-flex items-center gap-0.5 text-[10px] font-medium rounded text-neutral-600 dark:text-neutral-300 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Borrar hoja</span>
                      </button>
                      <button
                        type="button"
                        onClick={onToggleWhiteboardAutoSave}
                        aria-pressed={whiteboardAutoSave}
                        title={
                          whiteboardAutoSave
                            ? 'Modo Guardar en PDF activo (preferencia guardada): esta hoja y las nuevas se intercalarán tras esta diapositiva al exportar PDF'
                            : 'Modo Efímera activo (preferencia guardada): la pizarra no se incluirá en el PDF. Clic para cambiar a Guardar en PDF'
                        }
                        className={
                          whiteboardCurrentSheetSaved
                            ? 'h-5 px-1.5 inline-flex items-center gap-1 text-[10px] font-semibold rounded bg-emerald-600 text-white hover:bg-emerald-500 transition-colors cursor-pointer'
                            : 'h-5 px-1.5 inline-flex items-center gap-1 text-[10px] font-medium rounded border border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 transition-colors cursor-pointer'
                        }
                      >
                        <Save className="w-2.5 h-2.5" />
                        <span>{whiteboardCurrentSheetSaved ? 'Guardar PDF' : 'Efímera'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Compact Zoom Selector: - | 100% | + */}
                <div
                  className="inline-flex items-center rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] p-0.5"
                  title="Zoom sincronizado (Ctrl+Rueda) · Restablecer: 0 o Ctrl+0"
                >
                  <button
                    type="button"
                    onClick={() => onZoomStep(-0.25)}
                    disabled={camera.zoom <= MIN_CAMERA_ZOOM + 0.001}
                    aria-label="Alejar zoom"
                    title="Alejar (-25%)"
                    className="h-5 w-5 inline-flex items-center justify-center rounded text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 disabled:opacity-30 cursor-pointer"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={onResetCamera}
                    title={`Restablecer zoom al 100% (${formatShortcutKey(shortcuts.resetZoom)})`}
                    className={`h-5 px-1.5 text-[10px] font-mono font-semibold tabular-nums rounded transition-colors cursor-pointer ${
                      camera.zoom > 1.001
                        ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950'
                        : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800'
                    }`}
                  >
                    {Math.round(camera.zoom * 100)}%
                  </button>
                  <button
                    type="button"
                    onClick={() => onZoomStep(0.25)}
                    disabled={camera.zoom >= MAX_CAMERA_ZOOM - 0.001}
                    aria-label="Acercar zoom"
                    title="Acercar (+25%)"
                    className="h-5 w-5 inline-flex items-center justify-center rounded text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 disabled:opacity-30 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>

            {defaultToast && (
              <div
                role="status"
                aria-live="polite"
                className="shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 text-[11px] font-medium shadow-sm"
              >
                <Star className="w-3 h-3 fill-current text-amber-400 dark:text-amber-600 shrink-0" />
                <span>{defaultToast}</span>
              </div>
            )}

            {/* Speaker Notes (Vertically Resizable Up & Down via Top & Bottom Window Handles + Auto-Fit + Expandir) */}
            <div
              className={
                notesExpanded
                  ? 'flex-1 min-h-[240px] flex flex-col'
                  : notesHeight !== null
                    ? 'shrink-0 flex flex-col'
                    : 'flex-1 min-h-[150px] flex flex-col'
              }
            >
              {/* Top Vertical Resize Handle — drag UP to extend Notes upward, drag DOWN to shrink */}
              {!notesExpanded && (
                <div
                  role="separator"
                  aria-orientation="horizontal"
                  aria-label="Redimensionar ventana de Notas hacia arriba o abajo"
                  title="Arrastra arriba o abajo para redimensionar Notas · Doble clic para ajuste automático"
                  onPointerDown={handleNotesTopResizeDown}
                  onDoubleClick={() => {
                    setNotesHeight(null);
                    setPreviewHeight(DEFAULT_PREVIEW_HEIGHT);
                  }}
                  className="group h-2.5 -mb-0.5 flex items-center justify-center cursor-ns-resize touch-none select-none shrink-0"
                >
                  <div
                    className={`h-1 rounded-full transition-all ${
                      resizingNotesEdge === 'top'
                        ? 'w-16 bg-blue-500 dark:bg-blue-400'
                        : 'w-12 bg-neutral-300 dark:bg-neutral-700 group-hover:w-16 group-hover:bg-neutral-500 dark:group-hover:bg-neutral-400'
                    }`}
                  />
                </div>
              )}

              <section
                ref={notesSectionRef}
                style={
                  !notesExpanded && notesHeight !== null
                    ? { height: `${notesHeight}px` }
                    : undefined
                }
                className={
                  notesExpanded
                    ? 'flex-1 min-h-0 flex flex-col rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121214] overflow-hidden'
                    : notesHeight !== null
                      ? 'shrink-0 flex flex-col rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121214] overflow-hidden'
                      : 'flex-1 min-h-0 flex flex-col rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121214] overflow-hidden'
                }
              >
                <MarkdownNotes
                  slideId={currentSlide.id}
                  value={currentSlide.notes}
                  onChange={(nextNotes) =>
                    onUpdateSlide((prev) => ({ ...prev, notes: nextNotes }))
                  }
                  expanded={notesExpanded}
                  onToggleExpanded={() => setNotesExpanded((v) => !v)}
                />
              </section>

              {/* Bottom Vertical Resize Handle — drag DOWN to extend Notes freely downward, drag UP to shrink */}
              {!notesExpanded && (
                <div
                  role="separator"
                  aria-orientation="horizontal"
                  aria-label="Extender o achicar altura inferior de Notas"
                  title="Arrastra abajo para extender Notas o arriba para achicar · Doble clic para ajuste automático"
                  onPointerDown={handleNotesBottomResizeDown}
                  onDoubleClick={() => setNotesHeight(null)}
                  className="group h-2.5 -mt-0.5 flex items-center justify-center cursor-ns-resize touch-none select-none shrink-0"
                >
                  <div
                    className={`h-1 rounded-full transition-all ${
                      resizingNotesEdge === 'bottom'
                        ? 'w-16 bg-blue-500 dark:bg-blue-400'
                        : 'w-12 bg-neutral-300 dark:bg-neutral-700 group-hover:w-16 group-hover:bg-neutral-500 dark:group-hover:bg-neutral-400'
                    }`}
                  />
                </div>
              )}
            </div>

            {/* Non-clickable Next Slide Preview (hidden while Notes is expanded for >80% reading space) */}
            {!notesExpanded && (
              <section className="shrink-0 space-y-1">
                <div className="flex items-center justify-between px-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                  <span className="font-medium">Siguiente diapositiva</span>
                  <span className="truncate max-w-[65%] font-mono text-[10px]">
                    {nextSlide ? nextSlide.title : 'Fin de la presentación'}
                  </span>
                </div>
                {nextSlide ? (
                  <div className="w-full h-[108px] rounded-lg overflow-hidden border border-neutral-200 dark:border-neutral-800 bg-neutral-950 pointer-events-none select-none opacity-85">
                    <CanvasStage
                      slide={nextSlide}
                      theme={nextSlide.theme ?? deckDefaultTheme ?? theme}
                      variant={nextSlide.variant ?? deckDefaultVariant ?? variant}
                      identity={nextSlide.identity ?? deckDefaultIdentity ?? identity}
                      deckCustomTokens={deckCustomTokens}
                      animProgress={100}
                      showAnnotations={false}
                    />
                  </div>
                ) : (
                  <div className="w-full h-[56px] rounded-lg border border-dashed border-neutral-300 dark:border-neutral-800 flex items-center justify-center text-[11px] text-neutral-400">
                    Última diapositiva alcanzada
                  </div>
                )}
              </section>
            )}
          </>
        ) : (
          /* ================================================================
             VIEW B: EDITAR (Clean 3-Tab EditModeDrawer)
             ================================================================ */
          <EditModeDrawer
            slide={currentSlide}
            theme={theme}
            variant={variant}
            identity={identity}
            deckCustomTokens={deckCustomTokens}
            canDeleteSlide={canDeleteSlide}
            activeTab={activeEditTab}
            onChangeTab={onChangeEditTab}
            selectedElementId={selectedElementId}
            multiSelectedIds={multiSelectedIds}
            croppingElementId={croppingElementId}
            currentVisualProgress={currentVisualProgress}
            isInspectingKeyframe={isInspectingKeyframe}
            visualQaIssues={visualQaIssues}
            onHoverQaElements={onHoverQaElements}
            onAutoFixQa={onAutoFixQa}
            onCopyQaFixPrompt={onCopyQaFixPrompt}
            onCopyQuickAiPrompt={onCopyQuickAiPrompt}
            onSelectElement={onSelectElement}
            onToggleCropElement={onToggleCropElement}
            onUnlockToFreeScene={onUnlockToFreeScene}
            onQuickAddElement={onQuickAddElement}
            onDuplicateSelectedElement={onDuplicateSelectedElement}
            onGroupSelected={onGroupSelected}
            onUngroupSelected={onUngroupSelected}
            onReorderElementLayer={onReorderElementLayer}
            onSaveElementToLibrary={onSaveElementToLibrary}
            onSaveSlideAsStandard={onSaveSlideAsStandard}
            onImportCustomItems={onImportCustomItems}
            onSaveManimClip={onSaveManimClip}
            onOpenLibrary={onOpenLibrary}
            onApplyUniversalTemplate={onApplyUniversalTemplate}
            onChangeLayout={onChangeLayout}
            onUpdateSlide={onUpdateSlide}
            onResetPositions={onResetPositions}
            onReplayEntrance={onReplayEntrance}
            onChangePlaybackMode={onChangePlaybackMode}
            onInspectPdfKeyframe={onInspectPdfKeyframe}
            onTogglePreviewPdfKeyframe={onTogglePreviewPdfKeyframe}
            onDeleteCurrentSlide={onDeleteCurrentSlide}
            onCopyAiContext={onCopyAiContext}
            onCopyAiDeckContext={onCopyAiDeckContext}
            onCopyMasterNewDeckPrompt={onCopyMasterNewDeckPrompt}
            onCopyMasterIterateDeckPrompt={onCopyMasterIterateDeckPrompt}
            onCopySlideJson={onCopySlideJson}
            onOpenPasteSlideJson={onOpenPasteSlideJson}
            onExportDeckJson={onExportDeckJson}
            onOpenImportJson={onOpenImportJson}
            copiedBadge={copiedBadge}
            canUndoEdit={canUndoEdit}
            canRedoEdit={canRedoEdit}
            onUndoEdit={onUndoEdit}
            onRedoEdit={onRedoEdit}
            fullscreenEditMode={fullscreenEditMode}
            onToggleFullscreenEdit={onToggleFullscreenEdit}
          />
        )}
      </div>
    </aside>
  );
};
