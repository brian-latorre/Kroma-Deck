import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Circle,
  Copy,
  Crosshair,
  Eraser,
  Hand,
  Highlighter,
  LayoutGrid,
  Minus,
  Monitor,
  PenTool,
  Plus,
  Presentation,
  RotateCcw,
  Save,
  Shapes,
  Slash,
  Square,
  Trash2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CameraState,
  CustomTokens,
  DrawingShape,
  DrawingTool,
  LaserDurationSec,
  LaserPoint,
  LaserStroke,
  MAX_CAMERA_ZOOM,
  MIN_CAMERA_ZOOM,
  ProjectIdentity,
  Slide,
  Stroke,
  StrokeStyle,
  StyleVariant,
  ThemeMode,
  VideoControlHandlers,
} from '../types/presentation';
import { LiveAnnotationBus } from '../utils/liveAnnotationBus';
import { SyncTransportStatus } from '../utils/syncChannel';
import { CameraChangeOptions, CanvasStage } from './CanvasStage';
import { MarkdownNotes } from './MarkdownNotes';

export interface MobileAdminLayoutProps {
  orientation: 'landscape' | 'portrait';
  syncStatus: SyncTransportStatus;
  copiedShareTarget: 'present' | 'admin' | null;
  onCopyShareUrl: (target: 'present' | 'admin') => void;
  onSwitchToDesktop: () => void;
  currentSlideNumber: number;
  totalSlides: number;
  currentSlide: Slide;
  canPrev: boolean;
  canNext: boolean;
  stepIndicator: { current: number; total: number } | null;
  theme: ThemeMode;
  variant: StyleVariant;
  identity: ProjectIdentity;
  deckCustomTokens?: CustomTokens;
  animProgress: number;
  liveLoopPhase: number;
  isInspectingKeyframe: boolean;
  activeTool: DrawingTool;
  penColor: string;
  penWidth: number;
  penOpacity?: number;
  penStyle: StrokeStyle;
  defaultPenStyle: StrokeStyle;
  penSmoothing?: number;
  drawingShape: DrawingShape;
  favoriteColors: string[];
  canUndoDrawing: boolean;
  laserDurationSec: LaserDurationSec;
  strokes: Stroke[];
  liveBus: LiveAnnotationBus;
  camera: CameraState;
  spacePanActive: boolean;
  whiteboardActive: boolean;
  whiteboardPageIndex: number;
  whiteboardPageCount: number;
  whiteboardAutoSave: boolean;
  whiteboardCurrentSheetSaved: boolean;
  videoControls: VideoControlHandlers;
  onPrev: () => void;
  onNext: () => void;
  onJumpSlide: (delta: -1 | 1) => void;
  onOpenQuickIndex: () => void;
  onSelectTool: (tool: DrawingTool) => void;
  onSelectPenColor: (color: string) => void;
  onSelectPenWidth: (width: number) => void;
  onSelectPenOpacity?: (opacity: number) => void;
  onSelectPenStyle: (style: StrokeStyle) => void;
  onSelectDrawingShape: (shape: DrawingShape) => void;
  onUndoDrawing: () => void;
  onClearStrokes: () => void;
  onCommitStroke: (stroke: Stroke) => void;
  onLiveStrokeTick?: (stroke: Stroke | null) => void;
  onEraseAtPoint: (x: number, y: number) => void;
  onLaserHoverTick?: (points: LaserPoint[]) => void;
  onActiveLaserTick?: (stroke: LaserStroke | null) => void;
  onCommitLaserStroke?: (stroke: LaserStroke) => void;
  onCameraChange: (next: CameraState, opts: CameraChangeOptions) => void;
  onZoomStep: (delta: number) => void;
  onResetCamera: () => void;
  onToggleWhiteboard: () => void;
  onPrevWhiteboardPage: () => void;
  onNextWhiteboardPage: () => void;
  onAddWhiteboardPage: () => void;
  onDeleteWhiteboardPage: () => void;
  onToggleWhiteboardAutoSave: () => void;
  onUpdateSlide: (updater: (prev: Slide) => Slide) => void;
  presentViewport?: { width: number; height: number } | null;
}

const QUICK_FALLBACK_COLORS = [
  '#F4F4F6',
  '#111111',
  '#EF4444',
  '#F59E0B',
  '#10B981',
  '#3B82F6',
  '#A855F7',
  '#EC4899',
];

const QUICK_WIDTHS = [2, 3.5, 6, 12];
const QUICK_OPACITIES = [0.35, 0.6, 0.85, 1];

const SHAPE_OPTIONS: { id: DrawingShape; label: string; icon: React.ReactNode }[] = [
  { id: 'line', label: 'Línea', icon: <Slash className="w-4 h-4" /> },
  { id: 'arrow', label: 'Flecha', icon: <ArrowUpRight className="w-4 h-4" /> },
  { id: 'rect', label: 'Rectángulo', icon: <Square className="w-4 h-4" /> },
  { id: 'ellipse', label: 'Elipse', icon: <Circle className="w-4 h-4" /> },
];

type MobilePopoverKind = 'shapes' | 'style' | null;

export const MobileAdminLayout: React.FC<MobileAdminLayoutProps> = ({
  orientation,
  syncStatus,
  copiedShareTarget,
  onCopyShareUrl,
  onSwitchToDesktop,
  currentSlideNumber,
  totalSlides,
  currentSlide,
  canPrev,
  canNext,
  stepIndicator,
  theme,
  variant,
  identity,
  deckCustomTokens,
  animProgress,
  liveLoopPhase,
  isInspectingKeyframe,
  activeTool,
  penColor,
  penWidth,
  penOpacity = 1,
  penStyle,
  defaultPenStyle,
  penSmoothing = 65,
  drawingShape,
  favoriteColors,
  canUndoDrawing,
  laserDurationSec,
  strokes,
  liveBus,
  camera,
  spacePanActive,
  whiteboardActive,
  whiteboardPageIndex,
  whiteboardPageCount,
  whiteboardAutoSave,
  whiteboardCurrentSheetSaved,
  videoControls,
  onPrev,
  onNext,
  onJumpSlide,
  onOpenQuickIndex,
  onSelectTool,
  onSelectPenColor,
  onSelectPenWidth,
  onSelectPenOpacity,
  onSelectPenStyle,
  onSelectDrawingShape,
  onUndoDrawing,
  onClearStrokes,
  onCommitStroke,
  onLiveStrokeTick,
  onEraseAtPoint,
  onLaserHoverTick,
  onActiveLaserTick,
  onCommitLaserStroke,
  onCameraChange,
  onZoomStep,
  onResetCamera,
  onToggleWhiteboard,
  onPrevWhiteboardPage,
  onNextWhiteboardPage,
  onAddWhiteboardPage,
  onDeleteWhiteboardPage,
  onToggleWhiteboardAutoSave,
  onUpdateSlide,
  presentViewport = null,
}) => {
  const [openPopover, setOpenPopover] = useState<MobilePopoverKind>(null);
  const [notesDrawerOpen, setNotesDrawerOpen] = useState(false);

  // Remember the last non-pan drawing tool so toggling "Dibujar / Mover cámara" restores it seamlessly
  const lastDrawToolRef = useRef<DrawingTool>('pen');
  const lastPenStyleRef = useRef<StrokeStyle>(
    penStyle === 'highlighter'
      ? defaultPenStyle === 'highlighter'
        ? 'cal-1-one-euro'
        : defaultPenStyle
      : penStyle
  );

  useEffect(() => {
    if (activeTool === 'pen' || activeTool === 'laser' || activeTool === 'eraser') {
      lastDrawToolRef.current = activeTool;
    }
  }, [activeTool]);

  useEffect(() => {
    if (penStyle !== 'highlighter') {
      lastPenStyleRef.current = penStyle;
    }
  }, [penStyle]);

  const isPenActive = activeTool === 'pen' && penStyle !== 'highlighter' && drawingShape === 'freehand';
  const isHighlighterActive = activeTool === 'pen' && penStyle === 'highlighter' && drawingShape === 'freehand';
  const isShapeActive = activeTool === 'pen' && drawingShape !== 'freehand';
  const isLaserActive = activeTool === 'laser';
  const isEraserActive = activeTool === 'eraser';
  const isPanActive = activeTool === 'pan';
  const isZoomed = camera.zoom > 1.0005;
  const zoomPercent = Math.round(camera.zoom * 100);

  const paletteColors = favoriteColors.length > 0 ? favoriteColors : QUICK_FALLBACK_COLORS;

  const activatePen = () => {
    setOpenPopover(null);
    onSelectDrawingShape('freehand');
    if (penStyle === 'highlighter') {
      onSelectPenStyle(lastPenStyleRef.current);
    }
    onSelectTool('pen');
  };

  const activateHighlighter = () => {
    setOpenPopover(null);
    onSelectDrawingShape('freehand');
    onSelectPenStyle('highlighter');
    onSelectTool('pen');
  };

  const activateShape = (shape: DrawingShape) => {
    setOpenPopover(null);
    if (penStyle === 'highlighter') {
      onSelectPenStyle(lastPenStyleRef.current);
    }
    onSelectDrawingShape(shape);
    onSelectTool('pen');
  };

  const togglePanMode = () => {
    setOpenPopover(null);
    if (isPanActive) {
      onSelectTool(lastDrawToolRef.current || 'pen');
    } else {
      onSelectTool('pan');
    }
  };

  const railBtnBase =
    'w-10 h-10 shrink-0 rounded-lg border flex items-center justify-center transition-colors cursor-pointer select-none';
  const railBtnIdle =
    'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#17171a] text-neutral-700 dark:text-neutral-200 active:bg-neutral-200 dark:active:bg-neutral-800';
  const railBtnActive =
    'border-neutral-900 dark:border-neutral-100 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950';

  const statusBadge = (
    <span
      title={
        syncStatus === 'network'
          ? 'Conectado por red local (WebSocket /ws-sync)'
          : 'Sincronización local (BroadcastChannel)'
      }
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-semibold uppercase tracking-wide ${
        syncStatus === 'network'
          ? 'border-emerald-600/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
          : 'border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          syncStatus === 'network' ? 'bg-emerald-500' : 'bg-neutral-400 dark:bg-neutral-500'
        }`}
      />
      <span>{syncStatus === 'network' ? 'Red' : 'Local'}</span>
    </span>
  );

  const renderShapesPopover = (positionClass: string) =>
    openPopover === 'shapes' ? (
      <div
        className={`fixed z-50 ${positionClass} rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#161619] p-2 w-44`}
      >
        <div className="flex items-center justify-between mb-1.5 px-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
            Formas
          </span>
          <button
            type="button"
            onClick={() => setOpenPopover(null)}
            className="w-6 h-6 inline-flex items-center justify-center rounded text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {SHAPE_OPTIONS.map((item) => {
            const active = activeTool === 'pen' && drawingShape === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => activateShape(item.id)}
                className={`h-10 px-2 rounded-lg border flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer ${
                  active ? railBtnActive : railBtnIdle
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    ) : null;

  const renderStylePopover = (positionClass: string) =>
    openPopover === 'style' ? (
      <div
        className={`fixed z-50 ${positionClass} rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#161619] p-2.5 w-56 space-y-2.5`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
            Color y grosor
          </span>
          <button
            type="button"
            onClick={() => setOpenPopover(null)}
            className="w-6 h-6 inline-flex items-center justify-center rounded text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Color swatches */}
        <div className="grid grid-cols-5 gap-1.5">
          {paletteColors.slice(0, 10).map((col, idx) => {
            const selected = penColor.toLowerCase() === col.toLowerCase();
            return (
              <button
                key={`${col}-${idx}`}
                type="button"
                onClick={() => {
                  onSelectPenColor(col);
                  if (activeTool !== 'pen') onSelectTool('pen');
                }}
                aria-label={`Color ${col}`}
                className={`w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer ${
                  selected
                    ? 'border-neutral-900 dark:border-white ring-2 ring-neutral-900/40 dark:ring-white/40'
                    : 'border-neutral-300 dark:border-neutral-700'
                }`}
                style={{ backgroundColor: col }}
              >
                {selected && (
                  <Check
                    className="w-4 h-4"
                    style={{ color: col.toLowerCase() === '#f4f4f6' || col.toLowerCase() === '#ffffff' ? '#111' : '#fff' }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Width quick buttons + range */}
        <div className="space-y-1.5 pt-1 border-t border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center justify-between text-[11px] font-mono text-neutral-600 dark:text-neutral-300">
            <span>Grosor</span>
            <span>{penWidth.toFixed(1)} px</span>
          </div>
          <input
            type="range"
            min={2}
            max={24}
            step={0.5}
            value={penWidth}
            onChange={(e) => onSelectPenWidth(Number(e.target.value))}
            className="w-full accent-neutral-900 dark:accent-neutral-100 h-6 cursor-pointer"
          />
          <div className="grid grid-cols-4 gap-1">
            {QUICK_WIDTHS.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => onSelectPenWidth(w)}
                className={`h-8 rounded-md border text-[11px] font-mono cursor-pointer ${
                  Math.abs(penWidth - w) < 0.6 ? railBtnActive : railBtnIdle
                }`}
              >
                {w}px
              </button>
            ))}
          </div>
        </div>

        {/* Opacity / tonality quick buttons + range */}
        {onSelectPenOpacity && (
          <div className="space-y-1.5 pt-1 border-t border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center justify-between text-[11px] font-mono text-neutral-600 dark:text-neutral-300">
              <span>Tonalidad / Opacidad</span>
              <span>{Math.round(penOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              step={5}
              value={Math.round(penOpacity * 100)}
              onChange={(e) => onSelectPenOpacity(Number(e.target.value) / 100)}
              className="w-full accent-neutral-900 dark:accent-neutral-100 h-6 cursor-pointer"
            />
            <div className="grid grid-cols-4 gap-1">
              {QUICK_OPACITIES.map((op) => {
                const pct = Math.round(op * 100);
                return (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => onSelectPenOpacity(op)}
                    className={`h-8 rounded-md border text-[11px] font-mono cursor-pointer ${
                      Math.abs(penOpacity - op) < 0.03 ? railBtnActive : railBtnIdle
                    }`}
                  >
                    {pct}%
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Clear all strokes */}
        <div className="pt-1 border-t border-neutral-200 dark:border-neutral-800">
          <button
            type="button"
            onClick={() => {
              onClearStrokes();
              setOpenPopover(null);
            }}
            disabled={strokes.length === 0}
            className="w-full h-9 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-35 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Limpiar trazos ({strokes.length})</span>
          </button>
        </div>
      </div>
    ) : null;

  const renderWhiteboardMicroBar = () =>
    whiteboardActive ? (
      <div className="flex items-center gap-1 px-2 py-1 rounded-lg border border-neutral-700 bg-neutral-900 text-neutral-100 text-[11px] font-mono">
        <span className="font-semibold text-amber-300 mr-0.5">Pizarra</span>
        <button
          type="button"
          onClick={onPrevWhiteboardPage}
          disabled={whiteboardPageIndex <= 0}
          className="w-7 h-7 rounded border border-neutral-700 flex items-center justify-center disabled:opacity-35 cursor-pointer"
          title="Hoja anterior"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        <span className="px-1 tabular-nums">
          {whiteboardPageIndex + 1}/{whiteboardPageCount}
        </span>
        <button
          type="button"
          onClick={onNextWhiteboardPage}
          disabled={whiteboardPageIndex >= whiteboardPageCount - 1}
          className="w-7 h-7 rounded border border-neutral-700 flex items-center justify-center disabled:opacity-35 cursor-pointer"
          title="Hoja siguiente"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onAddWhiteboardPage}
          className="w-7 h-7 rounded border border-neutral-700 flex items-center justify-center cursor-pointer"
          title="Nueva hoja"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        {whiteboardPageCount > 1 && (
          <button
            type="button"
            onClick={onDeleteWhiteboardPage}
            className="w-7 h-7 rounded border border-neutral-700 text-rose-300 flex items-center justify-center cursor-pointer"
            title="Eliminar hoja"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={onToggleWhiteboardAutoSave}
          className={`h-7 px-1.5 rounded border text-[10px] inline-flex items-center gap-1 cursor-pointer ${
            whiteboardAutoSave
              ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200'
              : 'border-neutral-700 text-neutral-300'
          }`}
          title="Guardar pizarra al salir"
        >
          <Save className="w-3 h-3" />
          {whiteboardCurrentSheetSaved ? 'OK' : 'Auto'}
        </button>
      </div>
    ) : null;

  const canvasStageNode = (
    <CanvasStage
      slide={currentSlide}
      theme={theme}
      variant={variant}
      identity={identity}
      deckCustomTokens={deckCustomTokens}
      animProgress={animProgress}
      liveLoopPhase={liveLoopPhase}
      isInspectingKeyframe={isInspectingKeyframe}
      whiteboardActive={whiteboardActive}
      camera={camera}
      cameraSmooth={false}
      enableCameraControls={true}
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
      editable={false}
      canDragBlocks={false}
      allowAnnotationInput={true}
      showAnnotations={true}
      showStageBoundary={true}
      boundaryViewport={presentViewport}
      videoControls={videoControls}
      onCommitStroke={onCommitStroke}
      onLiveStrokeTick={onLiveStrokeTick}
      onEraseAtPoint={onEraseAtPoint}
      onLaserHoverTick={onLaserHoverTick}
      onActiveLaserTick={onActiveLaserTick}
      onCommitLaserStroke={onCommitLaserStroke}
    />
  );

  // ============================================================================
  // LANDSCAPE: TABLETA DE DIBUJO (e.g. 851x393 CSS px)
  // ============================================================================
  if (orientation === 'landscape') {
    return (
      <div className="h-[100dvh] w-[100vw] overflow-hidden flex bg-neutral-100 dark:bg-[#0b0b0c] text-neutral-900 dark:text-neutral-100 select-none">
        {/* LEFT RAIL (46px): Drawing & Whiteboard Tools */}
        <aside
          aria-label="Herramientas de dibujo"
          className="w-[48px] shrink-0 h-full border-r border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#111113] flex flex-col items-center justify-between py-1.5 px-1 overflow-y-auto"
        >
          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={activatePen}
              title="Lápiz"
              aria-label="Lápiz"
              className={`${railBtnBase} ${isPenActive ? railBtnActive : railBtnIdle}`}
            >
              <PenTool className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={activateHighlighter}
              title="Resaltador"
              aria-label="Resaltador"
              className={`${railBtnBase} ${isHighlighterActive ? railBtnActive : railBtnIdle}`}
            >
              <Highlighter className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenPopover(null);
                onSelectTool(isLaserActive ? 'pen' : 'laser');
              }}
              title="Láser (K)"
              aria-label="Láser"
              className={`${railBtnBase} ${
                isLaserActive
                  ? 'border-rose-600 bg-rose-600 text-white'
                  : railBtnIdle
              }`}
            >
              <Crosshair className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setOpenPopover((p) => (p === 'shapes' ? null : 'shapes'))}
              title="Formas (Línea, Flecha, Rectángulo, Elipse)"
              aria-label="Formas"
              className={`${railBtnBase} ${
                isShapeActive || openPopover === 'shapes' ? railBtnActive : railBtnIdle
              }`}
            >
              <Shapes className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenPopover(null);
                onSelectTool(isEraserActive ? 'pen' : 'eraser');
              }}
              title="Borrador (E)"
              aria-label="Borrador"
              className={`${railBtnBase} ${isEraserActive ? railBtnActive : railBtnIdle}`}
            >
              <Eraser className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenPopover(null);
                onUndoDrawing();
              }}
              disabled={!canUndoDrawing}
              title="Deshacer trazo"
              aria-label="Deshacer trazo"
              className={`${railBtnBase} ${railBtnIdle} disabled:opacity-35`}
            >
              <Undo2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenPopover(null);
                onToggleWhiteboard();
              }}
              title="Pizarra temporal (W)"
              aria-label="Pizarra"
              className={`${railBtnBase} ${
                whiteboardActive
                  ? 'border-amber-500 bg-amber-500 text-neutral-950'
                  : railBtnIdle
              }`}
            >
              <Presentation className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setOpenPopover((p) => (p === 'style' ? null : 'style'))}
              title="Color y grosor"
              aria-label="Color y grosor"
              className={`${railBtnBase} ${
                openPopover === 'style' ? railBtnActive : railBtnIdle
              }`}
            >
              <span
                className="w-5 h-5 rounded-full border border-neutral-400 dark:border-neutral-600"
                style={{ backgroundColor: penColor }}
              />
            </button>
          </div>
        </aside>

        {/* CENTER: Maximized 16:9 Interactive Canvas */}
        <main className="flex-1 min-w-0 h-full relative bg-black flex items-center justify-center overflow-hidden">
          {canvasStageNode}

          {/* Discreet top-left slide & sync micro-indicator (does not block drawing) */}
          <div className="pointer-events-none absolute top-1.5 left-1.5 z-40 flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenQuickIndex}
              className="pointer-events-auto h-7 px-2 rounded-md border border-neutral-700 bg-neutral-900/90 text-neutral-100 text-[11px] font-mono font-semibold inline-flex items-center gap-1 cursor-pointer"
              title="Abrir índice de diapositivas"
            >
              <LayoutGrid className="w-3 h-3 opacity-80" />
              <span>
                {String(currentSlideNumber).padStart(2, '0')}/{String(totalSlides).padStart(2, '0')}
              </span>
              {stepIndicator && (
                <span className="text-amber-300">
                  ·{stepIndicator.current}/{stepIndicator.total}
                </span>
              )}
            </button>
            <div className="pointer-events-auto">{statusBadge}</div>
          </div>

          {/* Whiteboard sheet bar if active */}
          {whiteboardActive && (
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-40">
              {renderWhiteboardMicroBar()}
            </div>
          )}
        </main>

        {/* RIGHT RAIL (48px): Navigation, Zoom, Pan Toggle, Notes Drawer & Desktop Toggle */}
        <aside
          aria-label="Navegación y cámara"
          className="w-[48px] shrink-0 h-full border-l border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#111113] flex flex-col items-center justify-between py-1.5 px-1 overflow-y-auto"
        >
          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={onNext}
              disabled={!canNext}
              title="Siguiente paso / diapositiva"
              aria-label="Siguiente"
              className={`${railBtnBase} ${railBtnActive} disabled:opacity-35`}
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={onPrev}
              disabled={!canPrev}
              title="Anterior paso / diapositiva"
              aria-label="Anterior"
              className={`${railBtnBase} ${railBtnIdle} disabled:opacity-35`}
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => onZoomStep(0.5)}
              disabled={camera.zoom >= MAX_CAMERA_ZOOM - 0.01}
              title="Acercar (+)"
              aria-label="Acercar"
              className={`${railBtnBase} ${railBtnIdle} disabled:opacity-35`}
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onZoomStep(-0.5)}
              disabled={camera.zoom <= MIN_CAMERA_ZOOM + 0.01}
              title="Alejar (-)"
              aria-label="Alejar"
              className={`${railBtnBase} ${railBtnIdle} disabled:opacity-35`}
            >
              <ZoomOut className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onResetCamera}
              disabled={!isZoomed}
              title="Restablecer zoom 100%"
              aria-label="Restablecer zoom"
              className={`${railBtnBase} text-[10px] font-mono font-bold ${
                isZoomed
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : `${railBtnIdle} opacity-60`
              }`}
            >
              {isZoomed ? `${zoomPercent}%` : <RotateCcw className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={togglePanMode}
              title={isPanActive ? 'Volver a dibujar' : 'Mover cámara con 1 dedo'}
              aria-label={isPanActive ? 'Modo dibujar' : 'Mover cámara'}
              className={`${railBtnBase} ${
                isPanActive
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : railBtnIdle
              }`}
            >
              <Hand className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenPopover(null);
                setNotesDrawerOpen((v) => !v);
              }}
              title="Notas del presentador"
              aria-label="Notas"
              className={`${railBtnBase} ${notesDrawerOpen ? railBtnActive : railBtnIdle}`}
            >
              <BookOpen className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onSwitchToDesktop}
              title="Modo Escritorio / Editar"
              aria-label="Modo Escritorio"
              className={`${railBtnBase} ${railBtnIdle}`}
            >
              <Monitor className="w-4 h-4" />
            </button>
          </div>
        </aside>

        {/* Popovers anchored next to left rail */}
        {openPopover && (
          <div
            className="fixed inset-0 z-40"
            onPointerDown={() => setOpenPopover(null)}
            aria-hidden="true"
          />
        )}
        {renderShapesPopover('left-[54px] top-12')}
        {renderStylePopover('left-[54px] bottom-2')}

        {/* Slide-over Notes Drawer (solid surface, no backdrop-filter) */}
        {notesDrawerOpen && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <div
              className="flex-1 bg-black/45"
              onClick={() => setNotesDrawerOpen(false)}
              aria-hidden="true"
            />
            <div className="w-[340px] max-w-[84vw] h-full bg-white dark:bg-[#121214] border-l border-neutral-200 dark:border-neutral-800 flex flex-col">
              <div className="h-11 px-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-semibold truncate">Notas</span>
                  {statusBadge}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onCopyShareUrl('present')}
                    className="h-8 px-2 rounded-md border border-neutral-200 dark:border-neutral-700 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                    title="Copiar enlace de proyección"
                  >
                    {copiedShareTarget === 'present' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>Enlace</span>
                  </button>
                  <button
                    type="button"
                    onClick={onSwitchToDesktop}
                    className="h-8 px-2 rounded-md border border-neutral-200 dark:border-neutral-700 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>Editar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotesDrawerOpen(false)}
                    aria-label="Cerrar notas"
                    className="w-8 h-8 rounded-md border border-neutral-200 dark:border-neutral-700 inline-flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="flex-1 min-h-0 p-2 overflow-hidden flex flex-col">
                <MarkdownNotes
                  slideId={currentSlide.id}
                  value={currentSlide.notes}
                  onChange={(nextNotes) =>
                    onUpdateSlide((prev) => ({ ...prev, notes: nextNotes }))
                  }
                />
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ============================================================================
  // PORTRAIT: CONSOLA DE ORADOR (e.g. 393x851 CSS px)
  // ============================================================================
  return (
    <div className="h-[100dvh] w-[100vw] overflow-hidden flex flex-col bg-neutral-100 dark:bg-[#0b0b0c] text-neutral-900 dark:text-neutral-100">
      {/* Compact Header */}
      <header className="h-11 shrink-0 px-2 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#111113] flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={onOpenQuickIndex}
            className="h-8 px-2 rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] text-xs font-mono font-semibold inline-flex items-center gap-1 cursor-pointer"
            title="Índice de diapositivas"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>
              {String(currentSlideNumber).padStart(2, '0')}/{String(totalSlides).padStart(2, '0')}
            </span>
          </button>
          {stepIndicator && (
            <span className="px-1.5 py-0.5 rounded bg-neutral-200 dark:bg-neutral-800 text-[10px] font-mono font-semibold tabular-nums">
              {stepIndicator.current}/{stepIndicator.total}
            </span>
          )}
          {statusBadge}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onCopyShareUrl('present')}
            className="h-8 px-2 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#17171a] text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
            title="Copiar URL de proyección (?view=present)"
          >
            {copiedShareTarget === 'present' ? (
              <Check className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>Proyectar</span>
          </button>

          <button
            type="button"
            onClick={onSwitchToDesktop}
            className="h-8 px-2 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#17171a] text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
            title="Cambiar a Modo Escritorio / Editar"
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>Escritorio</span>
          </button>
        </div>
      </header>

      {/* Top Interactive 16:9 Preview */}
      <section className="shrink-0 w-full bg-black relative">
        <div className="w-full aspect-video max-h-[34dvh] mx-auto relative overflow-hidden">
          {canvasStageNode}
          {whiteboardActive && (
            <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 z-40">
              {renderWhiteboardMicroBar()}
            </div>
          )}
        </div>
      </section>

      {/* Compact Horizontal Drawing + Zoom Strip */}
      <div className="shrink-0 border-y border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#111113] px-1.5 py-1 flex items-center gap-1 overflow-x-auto">
        <button
          type="button"
          onClick={activatePen}
          title="Lápiz"
          aria-label="Lápiz"
          className={`${railBtnBase} ${isPenActive ? railBtnActive : railBtnIdle}`}
        >
          <PenTool className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={activateHighlighter}
          title="Resaltador"
          aria-label="Resaltador"
          className={`${railBtnBase} ${isHighlighterActive ? railBtnActive : railBtnIdle}`}
        >
          <Highlighter className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => {
            setOpenPopover(null);
            onSelectTool(isLaserActive ? 'pen' : 'laser');
          }}
          title="Láser"
          aria-label="Láser"
          className={`${railBtnBase} ${
            isLaserActive ? 'border-rose-600 bg-rose-600 text-white' : railBtnIdle
          }`}
        >
          <Crosshair className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setOpenPopover((p) => (p === 'shapes' ? null : 'shapes'))}
          title="Formas"
          aria-label="Formas"
          className={`${railBtnBase} ${
            isShapeActive || openPopover === 'shapes' ? railBtnActive : railBtnIdle
          }`}
        >
          <Shapes className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => {
            setOpenPopover(null);
            onSelectTool(isEraserActive ? 'pen' : 'eraser');
          }}
          title="Borrador"
          aria-label="Borrador"
          className={`${railBtnBase} ${isEraserActive ? railBtnActive : railBtnIdle}`}
        >
          <Eraser className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setOpenPopover((p) => (p === 'style' ? null : 'style'))}
          title="Color y grosor"
          aria-label="Color y grosor"
          className={`${railBtnBase} ${openPopover === 'style' ? railBtnActive : railBtnIdle}`}
        >
          <span
            className="w-5 h-5 rounded-full border border-neutral-400 dark:border-neutral-600"
            style={{ backgroundColor: penColor }}
          />
        </button>

        <button
          type="button"
          onClick={onUndoDrawing}
          disabled={!canUndoDrawing}
          title="Deshacer trazo"
          aria-label="Deshacer"
          className={`${railBtnBase} ${railBtnIdle} disabled:opacity-35`}
        >
          <Undo2 className="w-4 h-4" />
        </button>

        <div className="w-px h-6 bg-neutral-200 dark:bg-neutral-800 shrink-0 mx-0.5" />

        <button
          type="button"
          onClick={togglePanMode}
          title={isPanActive ? 'Volver a dibujar' : 'Mover cámara'}
          aria-label="Mover cámara"
          className={`${railBtnBase} ${
            isPanActive ? 'border-blue-600 bg-blue-600 text-white' : railBtnIdle
          }`}
        >
          <Hand className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => onZoomStep(-0.5)}
          disabled={camera.zoom <= MIN_CAMERA_ZOOM + 0.01}
          title="Alejar"
          aria-label="Alejar"
          className={`${railBtnBase} ${railBtnIdle} disabled:opacity-35`}
        >
          <ZoomOut className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onResetCamera}
          disabled={!isZoomed}
          title="Restablecer zoom 100%"
          aria-label="Restablecer zoom"
          className={`h-10 px-2 shrink-0 rounded-lg border text-[11px] font-mono font-bold cursor-pointer ${
            isZoomed
              ? 'border-blue-600 bg-blue-600 text-white'
              : `${railBtnIdle} opacity-60`
          }`}
        >
          {zoomPercent}%
        </button>

        <button
          type="button"
          onClick={() => onZoomStep(0.5)}
          disabled={camera.zoom >= MAX_CAMERA_ZOOM - 0.01}
          title="Acercar"
          aria-label="Acercar"
          className={`${railBtnBase} ${railBtnIdle} disabled:opacity-35`}
        >
          <ZoomIn className="w-4 h-4" />
        </button>
      </div>

      {/* Middle: Fluid Scrolling Speaker Notes with A-/A+ */}
      <main className="flex-1 min-h-0 p-2 overflow-hidden flex flex-col">
        <MarkdownNotes
          slideId={currentSlide.id}
          value={currentSlide.notes}
          onChange={(nextNotes) =>
            onUpdateSlide((prev) => ({ ...prev, notes: nextNotes }))
          }
        />
      </main>

      {/* Bottom Fixed Thumb Navigation Bar */}
      <footer className="shrink-0 border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#111113] px-2 py-2 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onJumpSlide(-1)}
          disabled={currentSlideNumber <= 1}
          title="Diapositiva anterior"
          aria-label="Diapositiva anterior"
          className="h-12 w-11 shrink-0 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] flex items-center justify-center disabled:opacity-30 cursor-pointer"
        >
          <ChevronsLeft className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onPrev}
          disabled={!canPrev}
          className="h-12 flex-1 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-[#1a1a1e] font-semibold text-sm flex items-center justify-center gap-1 disabled:opacity-35 active:bg-neutral-200 dark:active:bg-neutral-800 cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
          <span>Anterior</span>
        </button>

        <button
          type="button"
          onClick={onToggleWhiteboard}
          title="Pizarra temporal (W)"
          aria-label="Pizarra"
          className={`h-12 w-12 shrink-0 rounded-xl border flex items-center justify-center cursor-pointer ${
            whiteboardActive
              ? 'border-amber-500 bg-amber-500 text-neutral-950'
              : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] text-neutral-700 dark:text-neutral-200'
          }`}
        >
          <Presentation className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onNext}
          disabled={!canNext}
          className="h-12 flex-1 rounded-xl border border-neutral-900 dark:border-neutral-100 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 font-semibold text-sm flex items-center justify-center gap-1 disabled:opacity-35 cursor-pointer"
        >
          <span>Siguiente</span>
          <ChevronRight className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => onJumpSlide(1)}
          disabled={currentSlideNumber >= totalSlides}
          title="Diapositiva siguiente"
          aria-label="Diapositiva siguiente"
          className="h-12 w-11 shrink-0 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] flex items-center justify-center disabled:opacity-30 cursor-pointer"
        >
          <ChevronsRight className="w-5 h-5" />
        </button>
      </footer>

      {/* Popovers in portrait */}
      {openPopover && (
        <div
          className="fixed inset-0 z-40"
          onPointerDown={() => setOpenPopover(null)}
          aria-hidden="true"
        />
      )}
      {renderShapesPopover('left-2 top-[44dvh]')}
      {renderStylePopover('left-2 top-[44dvh]')}
    </div>
  );
};
