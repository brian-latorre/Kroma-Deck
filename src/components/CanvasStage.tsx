import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CameraState,
  CustomTokens,
  DEFAULT_CAMERA,
  DrawingShape,
  DrawingTool,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  LaserDurationSec,
  LaserPoint,
  LaserStroke,
  ProjectIdentity,
  Slide,
  Stroke,
  StrokeStyle,
  StyleVariant,
  ThemeMode,
  VideoControlHandlers,
} from '../types/presentation';
import { clampCamera, clampZoom, panCameraByScreenDelta, zoomCameraAtClientPoint } from '../utils/camera';
import { LiveAnnotationBus } from '../utils/liveAnnotationBus';
import { AnnotationLayer, AnnotationLayerHandle } from './AnnotationLayer';
import { resolveCustomTokenStyle } from './SlideBackdropLayer';
import { SlideRenderer } from './SlideRenderer';

export interface CameraChangeOptions {
  smooth: boolean;
  immediate?: boolean;
}

interface CanvasStageProps {
  slide: Slide;
  theme: ThemeMode;
  variant: StyleVariant;
  identity: ProjectIdentity;
  deckCustomTokens?: CustomTokens;
  animProgress: number;
  liveLoopPhase?: number;
  isInspectingKeyframe?: boolean;
  whiteboardActive?: boolean;
  camera?: CameraState;
  cameraSmooth?: boolean;
  enableCameraControls?: boolean;
  spacePanActive?: boolean;
  onCameraChange?: (next: CameraState, opts: CameraChangeOptions) => void;
  strokes?: Stroke[];
  liveBus?: LiveAnnotationBus;
  laserDurationSec?: LaserDurationSec;
  activeTool?: DrawingTool;
  penColor?: string;
  penWidth?: number;
  penOpacity?: number;
  penStyle?: StrokeStyle;
  penSmoothing?: number;
  drawingShape?: DrawingShape;
  editable?: boolean;
  canDragBlocks?: boolean;
  selectedElementId?: string | null;
  multiSelectedIds?: string[];
  croppingElementId?: string | null;
  qaHighlightedMap?: Record<string, 'error' | 'warning'>;
  onSelectElement?: (id: string | null) => void;
  onToggleMultiSelect?: (id: string) => void;
  onToggleCropElement?: (id: string | null) => void;
  allowAnnotationInput?: boolean;
  showAnnotations?: boolean;
  /** Renders the real presentation screen frame delimiter & subtle outer matte (Admin views only) */
  showStageBoundary?: boolean;
  /** Actual Presentation window dimensions synced in real time so Admin's delimiter matches exact screen edges */
  boundaryViewport?: { width: number; height: number } | null;
  /** Emits the container's live pixel dimensions (used by Presentation stage to sync its real screen aspect) */
  onViewportResize?: (size: { width: number; height: number }) => void;
  onUpdateSlide?: (updater: (prev: Slide) => Slide) => void;
  onCommitStroke?: (stroke: Stroke) => void;
  onLiveStrokeTick?: (stroke: Stroke | null) => void;
  onEraseAtPoint?: (x: number, y: number) => void;
  onLaserHoverTick?: (points: LaserPoint[]) => void;
  onActiveLaserTick?: (stroke: LaserStroke | null) => void;
  onCommitLaserStroke?: (stroke: LaserStroke) => void;
  onWheelNavigate?: (e: WheelEvent) => void;
  videoControls?: VideoControlHandlers;
  isPrimaryVideoStage?: boolean;
  className?: string;
}

function computeLogicalBoundsForViewport(vp?: { width: number; height: number } | null): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  if (!vp || !Number.isFinite(vp.width) || !Number.isFinite(vp.height) || vp.width <= 0 || vp.height <= 0) {
    return { x: 0, y: 0, width: LOGICAL_WIDTH, height: LOGICAL_HEIGHT };
  }
  const vpScale = Math.min(vp.width / LOGICAL_WIDTH, vp.height / LOGICAL_HEIGHT);
  if (!Number.isFinite(vpScale) || vpScale <= 0) {
    return { x: 0, y: 0, width: LOGICAL_WIDTH, height: LOGICAL_HEIGHT };
  }
  const logicalW = vp.width / vpScale;
  const logicalH = vp.height / vpScale;
  return {
    x: (LOGICAL_WIDTH - logicalW) * 0.5,
    y: (LOGICAL_HEIGHT - logicalH) * 0.5,
    width: logicalW,
    height: logicalH,
  };
}

export const CanvasStage: React.FC<CanvasStageProps> = ({
  slide,
  theme,
  variant,
  identity,
  deckCustomTokens,
  animProgress,
  liveLoopPhase = 0,
  isInspectingKeyframe = false,
  whiteboardActive = false,
  camera = DEFAULT_CAMERA,
  cameraSmooth = false,
  enableCameraControls = false,
  spacePanActive = false,
  onCameraChange,
  strokes = [],
  liveBus,
  laserDurationSec = 2,
  activeTool = 'none',
  penColor = '#F4F4F6',
  penWidth = 3.5,
  penOpacity = 1,
  penStyle = 'cal-1-one-euro',
  penSmoothing = 65,
  drawingShape = 'freehand',
  editable = false,
  canDragBlocks = false,
  selectedElementId = null,
  multiSelectedIds = [],
  croppingElementId = null,
  qaHighlightedMap,
  onSelectElement,
  onToggleMultiSelect,
  onToggleCropElement,
  allowAnnotationInput = false,
  showAnnotations = true,
  showStageBoundary = false,
  boundaryViewport = null,
  onViewportResize,
  onUpdateSlide,
  onCommitStroke,
  onLiveStrokeTick,
  onEraseAtPoint,
  onLaserHoverTick,
  onActiveLaserTick,
  onCommitLaserStroke,
  onWheelNavigate,
  videoControls,
  isPrimaryVideoStage = false,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const annotationLayerRef = useRef<AnnotationLayerHandle | null>(null);
  const onWheelNavigateRef = useRef(onWheelNavigate);
  onWheelNavigateRef.current = onWheelNavigate;
  const onCameraChangeRef = useRef(onCameraChange);
  onCameraChangeRef.current = onCameraChange;
  const onViewportResizeRef = useRef(onViewportResize);
  onViewportResizeRef.current = onViewportResize;

  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>({
    width: 960,
    height: 540,
  });

  const stageLogicalBounds = useMemo(
    () => computeLogicalBoundsForViewport(boundaryViewport),
    [boundaryViewport?.width, boundaryViewport?.height]
  );

  const fitLogicalWidth = showStageBoundary ? stageLogicalBounds.width : LOGICAL_WIDTH;
  const fitLogicalHeight = showStageBoundary ? stageLogicalBounds.height : LOGICAL_HEIGHT;

  const scale = useMemo(() => {
    if (viewportSize.width <= 0 || viewportSize.height <= 0) return 0.5;
    return Math.min(viewportSize.width / fitLogicalWidth, viewportSize.height / fitLogicalHeight);
  }, [viewportSize.width, viewportSize.height, fitLogicalWidth, fitLogicalHeight]);

  const scaleRef = useRef(scale);
  scaleRef.current = scale;

  const cameraRef = useRef<CameraState>(camera);
  cameraRef.current = camera;

  const [isPanning, setIsPanning] = useState(false);
  const panSessionRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startCamera: CameraState;
    lastCamera: CameraState;
  } | null>(null);

  // Multitouch Pointer Events state stored strictly in refs (zero setState during pointermove)
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const suppressDrawUntilAllUpRef = useRef(false);
  const pinchSessionRef = useRef<{
    p1Id: number;
    p2Id: number;
    startDist: number;
    startZoom: number;
    anchorLogicalX: number;
    anchorLogicalY: number;
    centerX: number;
    centerY: number;
    baseScale: number;
    lastCamera: CameraState;
  } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateViewport = () => {
      const { width, height } = el.getBoundingClientRect();
      if (width <= 0 || height <= 0) return;
      const roundedW = Math.round(width);
      const roundedH = Math.round(height);
      onViewportResizeRef.current?.({ width: roundedW, height: roundedH });
      setViewportSize((prev) =>
        Math.abs(prev.width - width) < 0.5 && Math.abs(prev.height - height) < 0.5
          ? prev
          : { width, height }
      );
    };

    updateViewport();
    const observer = new ResizeObserver(updateViewport);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const hasWheelHandler = Boolean(onWheelNavigate) || (enableCameraControls && Boolean(onCameraChange));

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !hasWheelHandler) return;

    const handleNativeWheel = (e: WheelEvent) => {
      if (enableCameraControls && onCameraChangeRef.current && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        e.stopPropagation();

        const rawDelta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
        if (Math.abs(rawDelta) < 0.5) return;

        const currentCam = cameraRef.current;
        const factor = Math.exp(-rawDelta * 0.0022);
        let targetZoom = currentCam.zoom * factor;
        if (rawDelta > 0 && targetZoom < 1.04) {
          targetZoom = 1;
        }
        const nextZoom = clampZoom(targetZoom);
        const rect = el.getBoundingClientRect();
        const nextCam = zoomCameraAtClientPoint(
          currentCam,
          nextZoom,
          e.clientX,
          e.clientY,
          rect,
          scaleRef.current
        );
        cameraRef.current = nextCam;
        onCameraChangeRef.current(nextCam, { smooth: true, immediate: true });
        return;
      }

      onWheelNavigateRef.current?.(e);
    };

    el.addEventListener('wheel', handleNativeWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleNativeWheel);
  }, [hasWheelHandler, enableCameraControls]);

  // Safety cleanup if a touch/pointer ends outside the stage or the window loses focus
  useEffect(() => {
    if (!enableCameraControls) return;
    const handleGlobalPointerEnd = (ev: PointerEvent) => {
      if (!activePointersRef.current.has(ev.pointerId)) return;
      activePointersRef.current.delete(ev.pointerId);
      const pinch = pinchSessionRef.current;
      if (
        pinch &&
        (ev.pointerId === pinch.p1Id ||
          ev.pointerId === pinch.p2Id ||
          activePointersRef.current.size < 2)
      ) {
        const finalCam = pinch.lastCamera;
        pinchSessionRef.current = null;
        setIsPanning(false);
        onCameraChangeRef.current?.(finalCam, { smooth: false, immediate: true });
      }
      if (activePointersRef.current.size === 0) {
        suppressDrawUntilAllUpRef.current = false;
      }
    };
    const handleWindowBlur = () => {
      activePointersRef.current.clear();
      suppressDrawUntilAllUpRef.current = false;
      if (pinchSessionRef.current) {
        const finalCam = pinchSessionRef.current.lastCamera;
        pinchSessionRef.current = null;
        setIsPanning(false);
        onCameraChangeRef.current?.(finalCam, { smooth: false, immediate: true });
      }
    };
    window.addEventListener('pointerup', handleGlobalPointerEnd);
    window.addEventListener('pointercancel', handleGlobalPointerEnd);
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      window.removeEventListener('pointerup', handleGlobalPointerEnd);
      window.removeEventListener('pointercancel', handleGlobalPointerEnd);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [enableCameraControls]);

  const isZoomed = camera.zoom > 1.0005;
  const isPanModeActive = enableCameraControls && (activeTool === 'pan' || (isZoomed && spacePanActive));

  const handleStageMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    // Prevent native Windows/Chrome middle-click auto-scroll indicator while zoomed
    if (e.button === 1 && enableCameraControls && isZoomed) {
      e.preventDefault();
    }
  };

  // Capture-phase multitouch coordinator:
  // - 1 pointer: passes cleanly to AnnotationLayer (or 1-finger pan when activeTool === 'pan')
  // - 2 pointers: immediately cancels any active stroke/laser without committing, then runs
  //   pinch-to-zoom (1.0..4.0) + two-finger pan at throttled CAMERA_SYNC cadence.
  const handleStagePointerDownCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!enableCameraControls || !onCameraChangeRef.current) return;

    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size >= 2) {
      // Cancel any in-flight freehand stroke/laser before finger 2 can create a ghost line
      annotationLayerRef.current?.cancelActiveStroke();
      if (panSessionRef.current) {
        panSessionRef.current = null;
      }
      suppressDrawUntilAllUpRef.current = true;
      e.preventDefault();
      e.stopPropagation();

      if (!pinchSessionRef.current && containerRef.current) {
        const entries = Array.from(activePointersRef.current.entries());
        const [p1Id, p1] = entries[0];
        const [p2Id, p2] = entries[1];
        const rect = containerRef.current.getBoundingClientRect();
        const centerX = rect.left + rect.width * 0.5;
        const centerY = rect.top + rect.height * 0.5;
        const baseScale = Math.max(0.01, scaleRef.current);
        const startMidX = (p1.x + p2.x) * 0.5;
        const startMidY = (p1.y + p2.y) * 0.5;
        const startDist = Math.max(12, Math.hypot(p2.x - p1.x, p2.y - p1.y));
        const startCam = cameraRef.current;
        const v0x = (startMidX - centerX) / baseScale;
        const v0y = (startMidY - centerY) / baseScale;
        const prevZoom = Math.max(1, startCam.zoom);

        pinchSessionRef.current = {
          p1Id,
          p2Id,
          startDist,
          startZoom: prevZoom,
          anchorLogicalX: (v0x - startCam.panX) / prevZoom,
          anchorLogicalY: (v0y - startCam.panY) / prevZoom,
          centerX,
          centerY,
          baseScale,
          lastCamera: startCam,
        };
        setIsPanning(true);
      }
      return;
    }

    if (suppressDrawUntilAllUpRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const handleStagePointerMoveCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!enableCameraControls) return;
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    const pinch = pinchSessionRef.current;
    if (pinch) {
      e.preventDefault();
      e.stopPropagation();
      const p1 = activePointersRef.current.get(pinch.p1Id);
      const p2 = activePointersRef.current.get(pinch.p2Id);
      if (!p1 || !p2) return;

      const currMidX = (p1.x + p2.x) * 0.5;
      const currMidY = (p1.y + p2.y) * 0.5;
      const currDist = Math.max(12, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      const rawZoom = pinch.startZoom * (currDist / pinch.startDist);
      const nextZoom = clampZoom(rawZoom < 1.03 ? 1 : rawZoom);

      const v1x = (currMidX - pinch.centerX) / pinch.baseScale;
      const v1y = (currMidY - pinch.centerY) / pinch.baseScale;
      const nextPanX = v1x - pinch.anchorLogicalX * nextZoom;
      const nextPanY = v1y - pinch.anchorLogicalY * nextZoom;

      const nextCam = clampCamera({
        zoom: nextZoom,
        panX: nextPanX,
        panY: nextPanY,
      });
      pinch.lastCamera = nextCam;
      cameraRef.current = nextCam;
      onCameraChangeRef.current?.(nextCam, { smooth: false, immediate: false });
      return;
    }

    if (suppressDrawUntilAllUpRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const handleStagePointerUpOrCancelCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!enableCameraControls) return;
    activePointersRef.current.delete(e.pointerId);

    const pinch = pinchSessionRef.current;
    if (
      pinch &&
      (e.pointerId === pinch.p1Id ||
        e.pointerId === pinch.p2Id ||
        activePointersRef.current.size < 2)
    ) {
      const finalCam = pinch.lastCamera;
      pinchSessionRef.current = null;
      setIsPanning(false);
      onCameraChangeRef.current?.(finalCam, { smooth: false, immediate: true });
      e.stopPropagation();
    }

    if (activePointersRef.current.size === 0) {
      suppressDrawUntilAllUpRef.current = false;
    }
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!enableCameraControls || !onCameraChangeRef.current) return;
    if (pinchSessionRef.current || activePointersRef.current.size >= 2) return;

    const isMiddleClick = e.button === 1 && isZoomed;
    const isSpaceDrag = e.button === 0 && spacePanActive && isZoomed;
    const isHandToolDrag = e.button === 0 && activeTool === 'pan';

    if (!isMiddleClick && !isSpaceDrag && !isHandToolDrag) return;

    e.preventDefault();
    e.stopPropagation();

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without pointer capture support
    }

    const startCam = cameraRef.current;
    panSessionRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startCamera: startCam,
      lastCamera: startCam,
    };
    setIsPanning(true);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const session = panSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;

    e.preventDefault();
    const nextCam = panCameraByScreenDelta(
      session.startCamera,
      e.clientX - session.startClientX,
      e.clientY - session.startClientY,
      scaleRef.current
    );
    session.lastCamera = nextCam;
    cameraRef.current = nextCam;
    onCameraChangeRef.current?.(nextCam, { smooth: false, immediate: false });
  };

  const finishPanSession = (e: React.PointerEvent<HTMLDivElement>) => {
    const session = panSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;

    const finalCam = session.lastCamera;
    panSessionRef.current = null;
    setIsPanning(false);

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    onCameraChangeRef.current?.(finalCam, { smooth: false, immediate: true });
  };

  const noop = () => {};

  // While Edit Mode (canDragBlocks) or Space/Hand panning is active, disable annotation capture
  // so mouse interactions pass cleanly to block dragging or viewport panning.
  const effectiveAnnotationInput =
    allowAnnotationInput && !canDragBlocks && !isPanModeActive && !isPanning;
  const effectiveEditable = whiteboardActive
    ? false
    : canDragBlocks
      ? editable
      : editable && activeTool === 'none';

  const panCursorClass = isPanning
    ? 'cursor-grabbing'
    : enableCameraControls && (activeTool === 'pan' || (spacePanActive && isZoomed))
      ? 'cursor-grab'
      : '';

  // Pure 2D transform without will-change: transform or translate3d so the browser
  // re-rasterizes vector text & SVG paths cleanly at native resolution when zoom > 1.
  const cameraTransform = isZoomed
    ? `translate(${camera.panX}px, ${camera.panY}px) scale(${camera.zoom})`
    : 'none';

  const touchLockClass =
    enableCameraControls || allowAnnotationInput ? 'touch-none select-none' : '';

  const customTokenStyle = resolveCustomTokenStyle(deckCustomTokens, slide.customTokens);

  // Exact logical viewBox matching the visible container viewport at any aspect ratio, zoom, and pan.
  // Keeps AnnotationLayer permanently viewport-sized (O(1) raster cost at 400% zoom) and allows
  // seamless edge-to-edge drawing across the entire presentation screen without horizontal cut-offs.
  const annotationViewBox = useMemo(() => {
    const effScale = Math.max(0.01, scale * camera.zoom);
    const vbW = viewportSize.width / effScale;
    const vbH = viewportSize.height / effScale;
    const vbX = LOGICAL_WIDTH * 0.5 - camera.panX / camera.zoom - vbW * 0.5;
    const vbY = LOGICAL_HEIGHT * 0.5 - camera.panY / camera.zoom - vbH * 0.5;
    return { x: vbX, y: vbY, width: vbW, height: vbH, effScale };
  }, [viewportSize.width, viewportSize.height, scale, camera.zoom, camera.panX, camera.panY]);

  const boundaryViewBoxStr = `${annotationViewBox.x.toFixed(2)} ${annotationViewBox.y.toFixed(2)} ${annotationViewBox.width.toFixed(2)} ${annotationViewBox.height.toFixed(2)}`;

  // Keep slide transform strictly frame-locked with the dynamic SVG viewBox (zero desync during zoom)
  const slideTransition = cameraSmooth && !isPanning && !showAnnotations
    ? 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1)'
    : 'none';

  return (
    <div
      ref={containerRef}
      data-theme={theme}
      data-variant={variant}
      data-identity={identity}
      data-zoomed={isZoomed ? 'true' : undefined}
      style={customTokenStyle}
      onMouseDown={handleStageMouseDown}
      onPointerDownCapture={handleStagePointerDownCapture}
      onPointerMoveCapture={handleStagePointerMoveCapture}
      onPointerUpCapture={handleStagePointerUpOrCancelCapture}
      onPointerCancelCapture={handleStagePointerUpOrCancelCapture}
      onPointerDown={handleStagePointerDown}
      onPointerMove={handleStagePointerMove}
      onPointerUp={finishPanSession}
      onPointerCancel={finishPanSession}
      className={`slide-theme-root relative w-full h-full overflow-hidden flex items-center justify-center ${touchLockClass} ${panCursorClass} ${className}`}
    >
      <div
        className="relative shrink-0 origin-center"
        style={{
          width: LOGICAL_WIDTH,
          height: LOGICAL_HEIGHT,
          transform: `scale(${scale})`,
        }}
      >
        <div
          className="relative w-full h-full origin-center"
          style={{
            width: LOGICAL_WIDTH,
            height: LOGICAL_HEIGHT,
            transform: cameraTransform,
            transition: slideTransition,
          }}
        >
          {!whiteboardActive && (
            <SlideRenderer
              slide={slide}
              animProgress={animProgress}
              liveLoopPhase={liveLoopPhase}
              isInspectingKeyframe={isInspectingKeyframe}
              editable={effectiveEditable}
              canDragBlocks={canDragBlocks}
              selectedElementId={selectedElementId}
              multiSelectedIds={canDragBlocks ? multiSelectedIds : []}
              croppingElementId={canDragBlocks ? croppingElementId : null}
              qaHighlightedMap={canDragBlocks ? qaHighlightedMap : undefined}
              onSelectElement={onSelectElement}
              onToggleMultiSelect={canDragBlocks ? onToggleMultiSelect : undefined}
              onToggleCropElement={canDragBlocks ? onToggleCropElement : undefined}
              canvasScale={scale * camera.zoom}
              videoControls={videoControls}
              isPrimaryVideoStage={isPrimaryVideoStage}
              onUpdateSlide={onUpdateSlide}
            />
          )}
        </div>
      </div>

      {/* Admin-only real presentation screen boundary delimiter + subtle outer matte */}
      {showStageBoundary && (() => {
        const visibleW = stageLogicalBounds.width / camera.zoom;
        const visibleH = stageLogicalBounds.height / camera.zoom;
        const visibleX = LOGICAL_WIDTH * 0.5 - camera.panX / camera.zoom - visibleW * 0.5;
        const visibleY = LOGICAL_HEIGHT * 0.5 - camera.panY / camera.zoom - visibleH * 0.5;
        const inset = 0.75 / Math.max(0.01, annotationViewBox.effScale);
        const outerLeft = (annotationViewBox.x - 4000).toFixed(0);
        const outerTop = (annotationViewBox.y - 4000).toFixed(0);
        const outerRight = (annotationViewBox.x + annotationViewBox.width + 4000).toFixed(0);
        const outerBottom = (annotationViewBox.y + annotationViewBox.height + 4000).toFixed(0);
        const holeLeft = visibleX.toFixed(2);
        const holeTop = visibleY.toFixed(2);
        const holeRight = (visibleX + visibleW).toFixed(2);
        const holeBottom = (visibleY + visibleH).toFixed(2);
        return (
          <svg
            viewBox={boundaryViewBoxStr}
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full pointer-events-none select-none z-20"
          >
            <path
              d={`M ${outerLeft} ${outerTop} H ${outerRight} V ${outerBottom} H ${outerLeft} Z M ${holeLeft} ${holeTop} V ${holeBottom} H ${holeRight} V ${holeTop} Z`}
              fill={theme === 'dark' ? 'rgba(0, 0, 0, 0.42)' : 'rgba(15, 23, 42, 0.16)'}
              fillRule="evenodd"
            />
            <rect
              x={visibleX + inset}
              y={visibleY + inset}
              width={Math.max(1, visibleW - inset * 2)}
              height={Math.max(1, visibleH - inset * 2)}
              fill="none"
              stroke={theme === 'dark' ? 'rgba(148, 163, 184, 0.82)' : 'rgba(51, 65, 85, 0.68)'}
              strokeWidth={1.5}
              strokeDasharray="6 4"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        );
      })()}

      {/* Viewport-space isolated annotation layer (full-area drawing + O(1) zoom rasterization) */}
      {showAnnotations && liveBus && (
        <AnnotationLayer
          ref={annotationLayerRef}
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
          viewBox={annotationViewBox}
          allowInput={effectiveAnnotationInput}
          onCommitStroke={onCommitStroke ?? noop}
          onLiveStrokeTick={onLiveStrokeTick}
          onEraseAtPoint={onEraseAtPoint ?? noop}
          onLaserHoverTick={onLaserHoverTick}
          onActiveLaserTick={onActiveLaserTick}
          onCommitLaserStroke={onCommitLaserStroke}
        />
      )}
    </div>
  );
};
