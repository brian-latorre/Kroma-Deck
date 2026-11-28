import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import {
  DrawingShape,
  DrawingTool,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  LaserDurationSec,
  LaserPoint,
  LaserStroke,
  Stroke,
  StrokePoint,
  StrokeStyle,
} from '../types/presentation';
import {
  buildArrowheadPoints,
  buildFreehandStrokePath,
  buildTaperedLaserPath,
  computeVelocityPressure,
  isFilledCalligraphicStyle,
} from '../utils/drawingEngine';
import { LiveAnnotationBus } from '../utils/liveAnnotationBus';

const SVG_NS = 'http://www.w3.org/2000/svg';
const HOVER_TAIL_TTL_MS = 480;
const LASER_FADE_MS = 450;
const MIN_LOGICAL_POINT_DIST = 1.8;

export interface AnnotationLayerHandle {
  cancelActiveStroke: () => void;
}

export interface AnnotationViewportBox {
  x: number;
  y: number;
  width: number;
  height: number;
  effScale: number;
}

const DEFAULT_VIEWPORT_BOX: AnnotationViewportBox = {
  x: 0,
  y: 0,
  width: LOGICAL_WIDTH,
  height: LOGICAL_HEIGHT,
  effScale: 1,
};

interface AnnotationLayerProps {
  strokes: Stroke[];
  liveBus: LiveAnnotationBus;
  laserDurationSec: LaserDurationSec;
  activeTool: DrawingTool;
  penColor: string;
  penWidth: number;
  penOpacity?: number;
  penStyle?: StrokeStyle;
  penSmoothing?: number;
  drawingShape?: DrawingShape;
  viewBox?: AnnotationViewportBox;
  allowInput: boolean;
  onCommitStroke: (stroke: Stroke) => void;
  onLiveStrokeTick?: (stroke: Stroke | null) => void;
  onEraseAtPoint: (x: number, y: number) => void;
  onLaserHoverTick?: (points: LaserPoint[]) => void;
  onActiveLaserTick?: (stroke: LaserStroke | null) => void;
  onCommitLaserStroke?: (stroke: LaserStroke) => void;
}

function getDashArray(style: StrokeStyle, effectiveWidth: number): string | undefined {
  if (style !== 'dashed') return undefined;
  return `${Math.max(10, effectiveWidth * 2.1).toFixed(0)} ${Math.max(8, effectiveWidth * 1.5).toFixed(0)}`;
}

function resolveStrokeOpacity(stroke: Stroke): number {
  if (typeof stroke.opacity === 'number' && Number.isFinite(stroke.opacity)) {
    return Math.max(0.05, Math.min(1, stroke.opacity));
  }
  return 1;
}

function getEffectiveCursorDiameter(
  width: number,
  style: StrokeStyle,
  shape: DrawingShape
): number {
  if (style === 'highlighter') return width * 2.6;
  if (shape === 'freehand' && isFilledCalligraphicStyle(style, true)) {
    // Calígrafo 1 & 2 pass `size: baseWidth * 2.0` to perfect-freehand (diameter = baseWidth * 2.0)
    return width * 2.0;
  }
  return width;
}

export function renderStrokeElement(stroke: Stroke): React.ReactNode {
  const shape = stroke.shape ?? 'freehand';
  const style = stroke.style ?? 'cal-1-one-euro';
  const isHighlighter = style === 'highlighter';
  const strokeOpacity = resolveStrokeOpacity(stroke);
  const translucentFill = isHighlighter && strokeOpacity < 0.99;
  const effectiveWidth = isHighlighter ? stroke.baseWidth * 2.6 : stroke.baseWidth;
  const dashArray = getDashArray(style, effectiveWidth);

  if (shape !== 'freehand' && stroke.points.length >= 2) {
    const start = stroke.points[0];
    const end = stroke.points[stroke.points.length - 1];

    if (shape === 'line') {
      return (
        <line
          key={stroke.id}
          x1={start.x}
          y1={start.y}
          x2={end.x}
          y2={end.y}
          stroke={stroke.color}
          strokeWidth={effectiveWidth}
          strokeLinecap="round"
          strokeDasharray={dashArray}
          opacity={strokeOpacity}
          shapeRendering="geometricPrecision"
        />
      );
    }

    if (shape === 'arrow') {
      const headPts = buildArrowheadPoints(start.x, start.y, end.x, end.y, effectiveWidth);
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const len = Math.hypot(dx, dy) || 1;
      const pullback = headPts ? Math.min(len * 0.28, effectiveWidth * 1.8) : 0;
      const lineEndX = end.x - (dx / len) * pullback;
      const lineEndY = end.y - (dy / len) * pullback;

      return (
        <g key={stroke.id} opacity={strokeOpacity}>
          <line
            x1={start.x}
            y1={start.y}
            x2={lineEndX}
            y2={lineEndY}
            stroke={stroke.color}
            strokeWidth={effectiveWidth}
            strokeLinecap="round"
            strokeDasharray={dashArray}
            shapeRendering="geometricPrecision"
          />
          {headPts && (
            <polygon points={headPts} fill={stroke.color} shapeRendering="geometricPrecision" />
          )}
        </g>
      );
    }

    if (shape === 'rect') {
      const rx = Math.min(start.x, end.x);
      const ry = Math.min(start.y, end.y);
      const rw = Math.abs(end.x - start.x);
      const rh = Math.abs(end.y - start.y);
      return (
        <rect
          key={stroke.id}
          x={rx}
          y={ry}
          width={Math.max(2, rw)}
          height={Math.max(2, rh)}
          rx={6}
          fill={translucentFill ? stroke.color : 'none'}
          fillOpacity={translucentFill ? 0.14 : 0}
          stroke={stroke.color}
          strokeWidth={effectiveWidth}
          strokeLinejoin="round"
          strokeDasharray={dashArray}
          opacity={strokeOpacity}
          shapeRendering="geometricPrecision"
        />
      );
    }

    if (shape === 'ellipse') {
      const cx = (start.x + end.x) * 0.5;
      const cy = (start.y + end.y) * 0.5;
      const rx = Math.max(2, Math.abs(end.x - start.x) * 0.5);
      const ry = Math.max(2, Math.abs(end.y - start.y) * 0.5);
      return (
        <ellipse
          key={stroke.id}
          cx={cx}
          cy={cy}
          rx={rx}
          ry={ry}
          fill={translucentFill ? stroke.color : 'none'}
          fillOpacity={translucentFill ? 0.14 : 0}
          stroke={stroke.color}
          strokeWidth={effectiveWidth}
          strokeDasharray={dashArray}
          opacity={strokeOpacity}
          shapeRendering="geometricPrecision"
        />
      );
    }
  }

  // Freehand styles (committed)
  const d = buildFreehandStrokePath(
    stroke.points,
    stroke.baseWidth,
    style,
    false,
    stroke.smoothing ?? 65
  );
  if (isFilledCalligraphicStyle(style, false)) {
    return (
      <path
        key={stroke.id}
        d={d}
        fill={stroke.color}
        fillOpacity={strokeOpacity}
        shapeRendering="geometricPrecision"
      />
    );
  }

  return (
    <path
      key={stroke.id}
      d={d}
      fill="none"
      stroke={stroke.color}
      strokeWidth={effectiveWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={dashArray}
      strokeOpacity={strokeOpacity}
      shapeRendering="geometricPrecision"
    />
  );
}

/**
 * Per-stroke memoized item: committing a new stroke only runs perfect-freehand
 * for the newly added stroke (O(1)) instead of recalculating all existing paths.
 */
const MemoizedStrokeItem = React.memo<{ stroke: Stroke }>(
  ({ stroke }) => renderStrokeElement(stroke),
  (prev, next) => prev.stroke === next.stroke
);
MemoizedStrokeItem.displayName = 'MemoizedStrokeItem';

/**
 * Memoized committed strokes layer: never re-renders while drawing a live stroke,
 * hovering the laser, or fading completed laser trails.
 */
const CommittedStrokesLayer = React.memo<{ strokes: Stroke[] }>(({ strokes }) => (
  <g>
    {strokes.map((stroke) => (
      <MemoizedStrokeItem key={stroke.id} stroke={stroke} />
    ))}
  </g>
));
CommittedStrokesLayer.displayName = 'CommittedStrokesLayer';

interface PersistentLaserEntry {
  id: string;
  node: SVGPathElement;
  startedAt: number;
  durationMs: number;
}

export const AnnotationLayer = forwardRef<AnnotationLayerHandle, AnnotationLayerProps>(
  (
    {
      strokes,
      liveBus,
      laserDurationSec,
      activeTool,
      penColor,
      penWidth,
      penOpacity = 1,
      penStyle = 'cal-1-one-euro',
      penSmoothing = 65,
      drawingShape = 'freehand',
      viewBox = DEFAULT_VIEWPORT_BOX,
      allowInput,
      onCommitStroke,
      onLiveStrokeTick,
      onEraseAtPoint,
      onLaserHoverTick,
      onActiveLaserTick,
      onCommitLaserStroke,
    },
    ref
  ) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const viewBoxRef = useRef<AnnotationViewportBox>(viewBox);
  viewBoxRef.current = viewBox;
  const cachedRectRef = useRef<DOMRect | null>(null);

  // Direct-DOM SVG element refs for zero-React-re-render live rendering
  const livePathRef = useRef<SVGPathElement | null>(null);
  const liveLineRef = useRef<SVGLineElement | null>(null);
  const liveArrowGroupRef = useRef<SVGGElement | null>(null);
  const liveArrowLineRef = useRef<SVGLineElement | null>(null);
  const liveArrowHeadRef = useRef<SVGPolygonElement | null>(null);
  const liveRectRef = useRef<SVGRectElement | null>(null);
  const liveEllipseRef = useRef<SVGEllipseElement | null>(null);

  const persistentLasersGroupRef = useRef<SVGGElement | null>(null);
  const activeLaserPathRef = useRef<SVGPathElement | null>(null);
  const activeLaserHeadRef = useRef<SVGCircleElement | null>(null);
  const hoverTrailPathRef = useRef<SVGPathElement | null>(null);
  const hoverHeadRef = useRef<SVGCircleElement | null>(null);

  // GPU-composited HTML cursor refs (translate3d moves never trigger SVG repaints at high zoom)
  const penCursorElRef = useRef<HTMLDivElement | null>(null);
  const penCursorFillElRef = useRef<HTMLSpanElement | null>(null);
  const penCursorScreenPosRef = useRef<{ x: number; y: number } | null>(null);

  // Local input refs (zero setState during pointermove)
  const activePointerIdRef = useRef<number | null>(null);
  const drawingRef = useRef(false);
  const laserDrawingRef = useRef(false);
  const erasingRef = useRef(false);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const activeLaserRef = useRef<LaserStroke | null>(null);
  const lastPointRef = useRef<StrokePoint | undefined>(undefined);
  const lastVelocityRef = useRef<number>(0);
  const lastLaserPtRef = useRef<LaserPoint | undefined>(undefined);
  const localHoverInputRef = useRef<LaserPoint[]>([]);

  // Single pending rAF for pointermove coalesced flushes
  const pendingInputRafRef = useRef<number | null>(null);
  const dirtyKindRef = useRef<'stroke' | 'laser-active' | 'laser-hover' | null>(null);

  // Pure-DOM fading loop refs (ZERO setState in continuous rAF)
  const domHoverPointsRef = useRef<LaserPoint[]>([]);
  const persistentNodesRef = useRef<PersistentLaserEntry[]>([]);
  const fadeRafRef = useRef<number | null>(null);

  // Keep latest callback props in a ref so pointer handlers never close over stale values
  const callbacksRef = useRef({
    onCommitStroke,
    onLiveStrokeTick,
    onEraseAtPoint,
    onLaserHoverTick,
    onActiveLaserTick,
    onCommitLaserStroke,
  });
  callbacksRef.current = {
    onCommitStroke,
    onLiveStrokeTick,
    onEraseAtPoint,
    onLaserHoverTick,
    onActiveLaserTick,
    onCommitLaserStroke,
  };

  // Subscribe to LiveAnnotationBus for direct SVG DOM mutations (zero React re-renders)
  useEffect(() => {
    const clearLiveStrokeDom = () => {
      const pathEl = livePathRef.current;
      if (pathEl) {
        pathEl.setAttribute('d', '');
        pathEl.removeAttribute('stroke-dasharray');
        pathEl.removeAttribute('stroke');
        pathEl.removeAttribute('stroke-width');
        pathEl.removeAttribute('stroke-linecap');
        pathEl.removeAttribute('stroke-linejoin');
        pathEl.removeAttribute('stroke-opacity');
        pathEl.removeAttribute('fill');
        pathEl.removeAttribute('fill-opacity');
        pathEl.style.display = 'none';
      }
      if (liveLineRef.current) liveLineRef.current.style.display = 'none';
      if (liveArrowGroupRef.current) liveArrowGroupRef.current.style.display = 'none';
      if (liveRectRef.current) liveRectRef.current.style.display = 'none';
      if (liveEllipseRef.current) liveEllipseRef.current.style.display = 'none';
    };

    const paintLiveStrokeDom = (stroke: Stroke | null) => {
      clearLiveStrokeDom();
      if (!stroke || stroke.points.length === 0) return;

      const shape = stroke.shape ?? 'freehand';
      const style = stroke.style ?? 'cal-1-one-euro';
      const isHighlighter = style === 'highlighter';
      const strokeOpacity = resolveStrokeOpacity(stroke);
      const translucentFill = isHighlighter && strokeOpacity < 0.99;
      const effectiveWidth = isHighlighter ? stroke.baseWidth * 2.6 : stroke.baseWidth;
      const dashArray = getDashArray(style, effectiveWidth);

      if (shape !== 'freehand' && stroke.points.length >= 2) {
        const start = stroke.points[0];
        const end = stroke.points[stroke.points.length - 1];

        if (shape === 'line' && liveLineRef.current) {
          const el = liveLineRef.current;
          el.setAttribute('x1', String(start.x));
          el.setAttribute('y1', String(start.y));
          el.setAttribute('x2', String(end.x));
          el.setAttribute('y2', String(end.y));
          el.setAttribute('stroke', stroke.color);
          el.setAttribute('stroke-width', String(effectiveWidth));
          el.setAttribute('opacity', String(strokeOpacity));
          if (dashArray) el.setAttribute('stroke-dasharray', dashArray);
          else el.removeAttribute('stroke-dasharray');
          el.style.display = '';
          return;
        }

        if (
          shape === 'arrow' &&
          liveArrowGroupRef.current &&
          liveArrowLineRef.current &&
          liveArrowHeadRef.current
        ) {
          const headPts = buildArrowheadPoints(start.x, start.y, end.x, end.y, effectiveWidth);
          const dx = end.x - start.x;
          const dy = end.y - start.y;
          const len = Math.hypot(dx, dy) || 1;
          const pullback = headPts ? Math.min(len * 0.28, effectiveWidth * 1.8) : 0;
          const lineEndX = end.x - (dx / len) * pullback;
          const lineEndY = end.y - (dy / len) * pullback;

          liveArrowGroupRef.current.setAttribute('opacity', String(strokeOpacity));
          liveArrowLineRef.current.setAttribute('x1', String(start.x));
          liveArrowLineRef.current.setAttribute('y1', String(start.y));
          liveArrowLineRef.current.setAttribute('x2', String(lineEndX));
          liveArrowLineRef.current.setAttribute('y2', String(lineEndY));
          liveArrowLineRef.current.setAttribute('stroke', stroke.color);
          liveArrowLineRef.current.setAttribute('stroke-width', String(effectiveWidth));
          if (dashArray) liveArrowLineRef.current.setAttribute('stroke-dasharray', dashArray);
          else liveArrowLineRef.current.removeAttribute('stroke-dasharray');

          if (headPts) {
            liveArrowHeadRef.current.setAttribute('points', headPts);
            liveArrowHeadRef.current.setAttribute('fill', stroke.color);
            liveArrowHeadRef.current.style.display = '';
          } else {
            liveArrowHeadRef.current.style.display = 'none';
          }
          liveArrowGroupRef.current.style.display = '';
          return;
        }

        if (shape === 'rect' && liveRectRef.current) {
          const el = liveRectRef.current;
          el.setAttribute('x', String(Math.min(start.x, end.x)));
          el.setAttribute('y', String(Math.min(start.y, end.y)));
          el.setAttribute('width', String(Math.max(2, Math.abs(end.x - start.x))));
          el.setAttribute('height', String(Math.max(2, Math.abs(end.y - start.y))));
          el.setAttribute('fill', translucentFill ? stroke.color : 'none');
          el.setAttribute('fill-opacity', translucentFill ? '0.14' : '0');
          el.setAttribute('stroke', stroke.color);
          el.setAttribute('stroke-width', String(effectiveWidth));
          el.setAttribute('opacity', String(strokeOpacity));
          if (dashArray) el.setAttribute('stroke-dasharray', dashArray);
          else el.removeAttribute('stroke-dasharray');
          el.style.display = '';
          return;
        }

        if (shape === 'ellipse' && liveEllipseRef.current) {
          const el = liveEllipseRef.current;
          el.setAttribute('cx', String((start.x + end.x) * 0.5));
          el.setAttribute('cy', String((start.y + end.y) * 0.5));
          el.setAttribute('rx', String(Math.max(2, Math.abs(end.x - start.x) * 0.5)));
          el.setAttribute('ry', String(Math.max(2, Math.abs(end.y - start.y) * 0.5)));
          el.setAttribute('fill', translucentFill ? stroke.color : 'none');
          el.setAttribute('fill-opacity', translucentFill ? '0.14' : '0');
          el.setAttribute('stroke', stroke.color);
          el.setAttribute('stroke-width', String(effectiveWidth));
          el.setAttribute('opacity', String(strokeOpacity));
          if (dashArray) el.setAttribute('stroke-dasharray', dashArray);
          else el.removeAttribute('stroke-dasharray');
          el.style.display = '';
          return;
        }
      }

      const pathEl = livePathRef.current;
      if (!pathEl) return;

      const d = buildFreehandStrokePath(
        stroke.points,
        stroke.baseWidth,
        style,
        true,
        stroke.smoothing ?? 65
      );
      if (isFilledCalligraphicStyle(style, true)) {
        pathEl.setAttribute('d', d);
        pathEl.setAttribute('fill', stroke.color);
        pathEl.setAttribute('fill-opacity', String(strokeOpacity));
        pathEl.style.display = '';
        return;
      }

      pathEl.setAttribute('d', d);
      pathEl.setAttribute('fill', 'none');
      pathEl.setAttribute('stroke', stroke.color);
      pathEl.setAttribute('stroke-width', String(effectiveWidth));
      pathEl.setAttribute('stroke-linecap', 'round');
      pathEl.setAttribute('stroke-linejoin', 'round');
      pathEl.setAttribute('stroke-opacity', String(strokeOpacity));
      if (dashArray) {
        pathEl.setAttribute('stroke-dasharray', dashArray);
      }
      pathEl.style.display = '';
    };

    const paintActiveLaserDom = (laser: LaserStroke | null) => {
      const pathEl = activeLaserPathRef.current;
      const headEl = activeLaserHeadRef.current;
      if (!laser || laser.points.length === 0) {
        if (pathEl) {
          pathEl.setAttribute('d', '');
          pathEl.style.display = 'none';
        }
        if (headEl) headEl.style.display = 'none';
        return;
      }
      const d = buildTaperedLaserPath(laser.points, 4.6, 0.38);
      const head = laser.points[laser.points.length - 1];
      if (pathEl) {
        pathEl.setAttribute('d', d);
        pathEl.style.display = '';
      }
      if (headEl && head) {
        headEl.setAttribute('cx', head.x.toFixed(2));
        headEl.setAttribute('cy', head.y.toFixed(2));
        headEl.style.display = '';
      }
    };

    const paintHoverDom = (now: number) => {
      const fresh = domHoverPointsRef.current.filter((p) => now - p.t <= HOVER_TAIL_TTL_MS);
      domHoverPointsRef.current = fresh;

      const pathEl = hoverTrailPathRef.current;
      const headEl = hoverHeadRef.current;

      if (fresh.length === 0) {
        if (pathEl) {
          pathEl.setAttribute('d', '');
          pathEl.style.display = 'none';
        }
        if (headEl) headEl.style.display = 'none';
        return;
      }

      if (pathEl) {
        if (fresh.length >= 2) {
          pathEl.setAttribute('d', buildTaperedLaserPath(fresh, 4.6, 0.28));
          pathEl.style.display = '';
        } else {
          pathEl.setAttribute('d', '');
          pathEl.style.display = 'none';
        }
      }

      if (headEl) {
        const head = fresh[fresh.length - 1];
        headEl.setAttribute('cx', head.x.toFixed(2));
        headEl.setAttribute('cy', head.y.toFixed(2));
        headEl.style.display = '';
      }
    };

    const ensureFadeLoop = () => {
      if (fadeRafRef.current !== null) return;
      const step = () => {
        const now = performance.now();

        if (domHoverPointsRef.current.length > 0) {
          paintHoverDom(now);
        }

        if (persistentNodesRef.current.length > 0) {
          const nextEntries: PersistentLaserEntry[] = [];
          for (let i = 0; i < persistentNodesRef.current.length; i++) {
            const entry = persistentNodesRef.current[i];
            const elapsed = now - entry.startedAt;
            if (elapsed >= entry.durationMs + LASER_FADE_MS) {
              entry.node.remove();
            } else {
              if (elapsed > entry.durationMs) {
                const opacity = Math.max(0, 1 - (elapsed - entry.durationMs) / LASER_FADE_MS);
                entry.node.setAttribute('opacity', opacity.toFixed(3));
              }
              nextEntries.push(entry);
            }
          }
          persistentNodesRef.current = nextEntries;
          liveBus.prunePersistentLasers(now, LASER_FADE_MS);
        }

        if (domHoverPointsRef.current.length > 0 || persistentNodesRef.current.length > 0) {
          fadeRafRef.current = requestAnimationFrame(step);
        } else {
          fadeRafRef.current = null;
        }
      };
      fadeRafRef.current = requestAnimationFrame(step);
    };

    const addPersistentLaserNode = (ls: LaserStroke) => {
      const group = persistentLasersGroupRef.current;
      if (!group || ls.points.length === 0) return;
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', buildTaperedLaserPath(ls.points, 4.6, 0.36));
      path.setAttribute('fill', '#EF4444');
      path.setAttribute('fill-opacity', '0.86');
      path.setAttribute('opacity', '1');
      path.setAttribute('shape-rendering', 'geometricPrecision');
      group.appendChild(path);

      persistentNodesRef.current.push({
        id: ls.id,
        node: path,
        startedAt: performance.now(),
        durationMs: ls.durationMs,
      });
      ensureFadeLoop();
    };

    const clearAllTransientsDom = () => {
      clearLiveStrokeDom();
      paintActiveLaserDom(null);
      domHoverPointsRef.current = [];
      localHoverInputRef.current = [];
      paintHoverDom(performance.now());
      for (const entry of persistentNodesRef.current) {
        entry.node.remove();
      }
      persistentNodesRef.current = [];
      if (fadeRafRef.current !== null) {
        cancelAnimationFrame(fadeRafRef.current);
        fadeRafRef.current = null;
      }
    };

    const unsubscribe = liveBus.subscribe({
      onLiveStroke: (stroke) => paintLiveStrokeDom(stroke),
      onActiveLaser: (laser) => paintActiveLaserDom(laser),
      onLaserHover: (points) => {
        // Re-stamp received points onto local clock only if needed so cross-window TTL never drifts
        const now = performance.now();
        if (points.length > 0) {
          const latestT = points[points.length - 1].t;
          const offset = now - latestT;
          const needsRebase = Math.abs(offset) > 1200;
          domHoverPointsRef.current = needsRebase
            ? points.map((p) => ({ x: p.x, y: p.y, t: p.t + offset }))
            : points;
        } else {
          domHoverPointsRef.current = [];
        }
        paintHoverDom(now);
        if (domHoverPointsRef.current.length > 0) {
          ensureFadeLoop();
        }
      },
      onPersistentLaserAdded: (ls) => addPersistentLaserNode(ls),
      onClearTransients: () => clearAllTransientsDom(),
    });

    // Hydrate any in-flight live state on mount
    if (liveBus.liveStroke) paintLiveStrokeDom(liveBus.liveStroke);
    if (liveBus.activeLaser) paintActiveLaserDom(liveBus.activeLaser);

    return () => {
      unsubscribe();
      if (fadeRafRef.current !== null) {
        cancelAnimationFrame(fadeRafRef.current);
        fadeRafRef.current = null;
      }
      if (pendingInputRafRef.current !== null) {
        cancelAnimationFrame(pendingInputRafRef.current);
        pendingInputRafRef.current = null;
      }
    };
  }, [liveBus]);

  // Imperative abort handle used by multitouch pinch gestures so touching down a second finger
  // cancels any in-flight stroke/laser cleanly without committing ghost lines.
  useImperativeHandle(
    ref,
    () => ({
      cancelActiveStroke: () => {
        if (pendingInputRafRef.current !== null) {
          cancelAnimationFrame(pendingInputRafRef.current);
          pendingInputRafRef.current = null;
          dirtyKindRef.current = null;
        }

        const capturedId = activePointerIdRef.current;
        activePointerIdRef.current = null;
        const svg = svgRef.current;
        if (svg && capturedId !== null) {
          try {
            if (svg.hasPointerCapture(capturedId)) {
              svg.releasePointerCapture(capturedId);
            }
          } catch {
            // ignore pointer release errors
          }
        }

        if (drawingRef.current || activeStrokeRef.current) {
          drawingRef.current = false;
          activeStrokeRef.current = null;
          lastPointRef.current = undefined;
          lastVelocityRef.current = 0;
          liveBus.setLiveStroke(null);
          callbacksRef.current.onLiveStrokeTick?.(null);
        }

        if (laserDrawingRef.current || activeLaserRef.current) {
          laserDrawingRef.current = false;
          activeLaserRef.current = null;
          lastLaserPtRef.current = undefined;
          liveBus.setActiveLaser(null);
          callbacksRef.current.onActiveLaserTick?.(null);
        }

        if (localHoverInputRef.current.length > 0 || domHoverPointsRef.current.length > 0) {
          localHoverInputRef.current = [];
          domHoverPointsRef.current = [];
          liveBus.setLaserHoverPoints([]);
          callbacksRef.current.onLaserHoverTick?.([]);
        }

        erasingRef.current = false;
      },
    }),
    [liveBus]
  );

  const toLogicalFromRect = (
    clientX: number,
    clientY: number,
    rect: DOMRect
  ): { x: number; y: number } => {
    const vb = viewBoxRef.current;
    const x = vb.x + ((clientX - rect.left) / Math.max(1, rect.width)) * vb.width;
    const y = vb.y + ((clientY - rect.top) / Math.max(1, rect.height)) * vb.height;
    return { x, y };
  };

  const getSvgRect = (forceRefresh = false): DOMRect | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    if (forceRefresh || !cachedRectRef.current) {
      cachedRectRef.current = svg.getBoundingClientRect();
    }
    return cachedRectRef.current;
  };

  useEffect(() => {
    cachedRectRef.current = null;
  }, [viewBox.x, viewBox.y, viewBox.width, viewBox.height, viewBox.effScale]);

  const applyPenCursorAppearance = (
    width: number,
    color: string,
    style: StrokeStyle,
    shape: DrawingShape,
    opacity: number,
    effScale: number
  ) => {
    const effectiveDiameter = getEffectiveCursorDiameter(width, style, shape);
    const screenDiameter = Math.max(3, effectiveDiameter * Math.max(0.05, effScale));
    const half = screenDiameter * 0.5;
    const clampedOpacity = Math.max(0.1, Math.min(1, Number.isFinite(opacity) ? opacity : 1));

    const el = penCursorElRef.current;
    if (el) {
      el.style.width = `${screenDiameter.toFixed(1)}px`;
      el.style.height = `${screenDiameter.toFixed(1)}px`;
      el.style.marginLeft = `${(-half).toFixed(1)}px`;
      el.style.marginTop = `${(-half).toFixed(1)}px`;
    }
    const fillEl = penCursorFillElRef.current;
    if (fillEl) {
      fillEl.style.backgroundColor = color;
      fillEl.style.opacity = clampedOpacity.toFixed(2);
    }
  };

  const updatePenCursorDom = (screenX: number, screenY: number) => {
    penCursorScreenPosRef.current = { x: screenX, y: screenY };
    const el = penCursorElRef.current;
    if (!el) return;
    el.style.transform = `translate3d(${screenX.toFixed(1)}px, ${screenY.toFixed(1)}px, 0)`;
    el.style.display = '';
  };

  const hidePenCursorDom = () => {
    penCursorScreenPosRef.current = null;
    if (penCursorElRef.current) {
      penCursorElRef.current.style.display = 'none';
    }
  };

  // Keep GPU HTML pen cursor size, tint, opacity, zoom scale, and visibility instantly synced
  useEffect(() => {
    applyPenCursorAppearance(
      penWidth,
      penColor,
      penStyle,
      drawingShape,
      penOpacity,
      viewBox.effScale
    );
    if (!allowInput || activeTool !== 'pen') {
      hidePenCursorDom();
      return;
    }
    if (penCursorScreenPosRef.current && penCursorElRef.current) {
      const { x, y } = penCursorScreenPosRef.current;
      penCursorElRef.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      penCursorElRef.current.style.display = '';
    }
  }, [
    allowInput,
    activeTool,
    penWidth,
    penColor,
    penStyle,
    drawingShape,
    penOpacity,
    viewBox.effScale,
  ]);

  // Single pending rAF flush so pointermove never paints inside the coalesced loop
  const scheduleLiveFlush = (kind: 'stroke' | 'laser-active' | 'laser-hover') => {
    dirtyKindRef.current = kind;
    if (pendingInputRafRef.current !== null) return;
    pendingInputRafRef.current = requestAnimationFrame(() => {
      pendingInputRafRef.current = null;
      const dirty = dirtyKindRef.current;
      dirtyKindRef.current = null;

      if (dirty === 'stroke' && activeStrokeRef.current) {
        liveBus.setLiveStroke(activeStrokeRef.current);
        callbacksRef.current.onLiveStrokeTick?.(activeStrokeRef.current);
      } else if (dirty === 'laser-active' && activeLaserRef.current) {
        liveBus.setActiveLaser(activeLaserRef.current);
        callbacksRef.current.onActiveLaserTick?.(activeLaserRef.current);
      } else if (dirty === 'laser-hover') {
        const now = performance.now();
        const pruned = localHoverInputRef.current.filter((p) => now - p.t <= HOVER_TAIL_TTL_MS);
        localHoverInputRef.current = pruned;
        liveBus.setLaserHoverPoints(pruned);
        callbacksRef.current.onLaserHoverTick?.(pruned);
      }
    });
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!allowInput || activeTool === 'none' || activeTool === 'pan') return;
    if (e.button !== 0) return;
    // Ignore secondary touches while a primary stroke/laser/erase pointer is active
    if (activePointerIdRef.current !== null && activePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();

    const rect = getSvgRect(true);
    if (!rect) return;
    const { x, y } = toLogicalFromRect(e.clientX, e.clientY, rect);
    const now = performance.now();

    if (activeTool === 'pen') {
      if (e.pointerType === 'touch') {
        hidePenCursorDom();
      } else {
        applyPenCursorAppearance(
          penWidth,
          penColor,
          penStyle,
          drawingShape,
          penOpacity,
          viewBoxRef.current.effScale
        );
        updatePenCursorDom(e.clientX - rect.left, e.clientY - rect.top);
      }
      activePointerIdRef.current = e.pointerId;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore synthetic events
      }
      drawingRef.current = true;
      lastVelocityRef.current = 0;
      const firstPoint: StrokePoint = {
        x,
        y,
        pressure: e.pressure && e.pressure > 0 && e.pressure < 1 ? e.pressure : 0.72,
        t: now,
        v: 0,
      };
      lastPointRef.current = firstPoint;
      const clampedOpacity = Math.max(0.05, Math.min(1, Number.isFinite(penOpacity) ? penOpacity : 1));
      const nextStroke: Stroke = {
        id: `stroke-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        color: penColor,
        baseWidth: penWidth,
        opacity: clampedOpacity,
        style: penStyle,
        shape: drawingShape,
        ...(penStyle === 'cal-2-lazy-brush' ? { smoothing: penSmoothing } : {}),
        points: drawingShape === 'freehand' ? [firstPoint] : [firstPoint, firstPoint],
      };
      activeStrokeRef.current = nextStroke;
      liveBus.setLiveStroke(nextStroke);
      callbacksRef.current.onLiveStrokeTick?.(nextStroke);
    } else if (activeTool === 'eraser') {
      activePointerIdRef.current = e.pointerId;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore synthetic events
      }
      erasingRef.current = true;
      callbacksRef.current.onEraseAtPoint(x, y);
    } else if (activeTool === 'laser') {
      activePointerIdRef.current = e.pointerId;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore synthetic events
      }
      laserDrawingRef.current = true;
      const pt: LaserPoint = { x, y, t: now };
      lastLaserPtRef.current = pt;

      // Seamless hover-to-click transition: carry over the last 4 recent hover points (< 150ms)
      // so there is zero break or double head when pressing click while moving the laser.
      const hoverSource =
        localHoverInputRef.current.length > 0
          ? localHoverInputRef.current
          : domHoverPointsRef.current;
      let seedPoints: LaserPoint[] = [pt];
      if (hoverSource.length > 0) {
        const latestHover = hoverSource[hoverSource.length - 1];
        if (now - latestHover.t < 150) {
          const carried = hoverSource.slice(-4).map((p) => ({ x: p.x, y: p.y, t: p.t }));
          const lastCarried = carried[carried.length - 1];
          if (!lastCarried || Math.hypot(pt.x - lastCarried.x, pt.y - lastCarried.y) >= 0.8) {
            carried.push(pt);
          }
          seedPoints = carried;
        }
      }

      // Immediately clear hover trail & head locally and across BroadcastChannel so zero orphan red heads remain
      localHoverInputRef.current = [];
      domHoverPointsRef.current = [];
      if (hoverTrailPathRef.current) {
        hoverTrailPathRef.current.setAttribute('d', '');
        hoverTrailPathRef.current.style.display = 'none';
      }
      if (hoverHeadRef.current) {
        hoverHeadRef.current.style.display = 'none';
      }
      liveBus.setLaserHoverPoints([]);
      callbacksRef.current.onLaserHoverTick?.([]);

      const nextLaser: LaserStroke = {
        id: `laser-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        points: seedPoints,
        createdAt: now,
        completedAt: null,
        durationMs: Math.max(100, Math.round(laserDurationSec * 1000)),
      };
      activeLaserRef.current = nextLaser;
      liveBus.setActiveLaser(nextLaser);
      callbacksRef.current.onActiveLaserTick?.(nextLaser);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!allowInput || activeTool === 'none' || activeTool === 'pan') return;
    if (
      (drawingRef.current || laserDrawingRef.current || erasingRef.current) &&
      activePointerIdRef.current !== null &&
      e.pointerId !== activePointerIdRef.current
    ) {
      return;
    }

    // Reuse cached DOMRect during pointermove to avoid per-frame synchronous layout reflow
    const rect = getSvgRect(false);
    if (!rect) return;

    const nativeEvent = e.nativeEvent;
    const coalesced =
      typeof nativeEvent.getCoalescedEvents === 'function'
        ? nativeEvent.getCoalescedEvents()
        : [];
    const events: PointerEvent[] = coalesced.length > 0 ? coalesced : [nativeEvent];

    if (activeTool === 'laser') {
      const now = performance.now();
      const batchLen = events.length;
      if (laserDrawingRef.current && activeLaserRef.current) {
        let added = false;
        for (let i = 0; i < batchLen; i++) {
          const ev = events[i];
          const { x, y } = toLogicalFromRect(ev.clientX, ev.clientY, rect);
          const prev = lastLaserPtRef.current;
          if (prev && Math.hypot(x - prev.x, y - prev.y) < MIN_LOGICAL_POINT_DIST) continue;
          const eventT = now - (batchLen - 1 - i) * 2;
          const pt: LaserPoint = { x, y, t: eventT };
          lastLaserPtRef.current = pt;
          activeLaserRef.current.points.push(pt);
          added = true;
        }
        if (added) scheduleLiveFlush('laser-active');
      } else {
        let added = false;
        for (let i = 0; i < batchLen; i++) {
          const ev = events[i];
          const { x, y } = toLogicalFromRect(ev.clientX, ev.clientY, rect);
          const list = localHoverInputRef.current;
          const prev = list.length > 0 ? list[list.length - 1] : undefined;
          if (prev && Math.hypot(x - prev.x, y - prev.y) < MIN_LOGICAL_POINT_DIST) continue;
          const eventT = now - (batchLen - 1 - i) * 2;
          list.push({ x, y, t: eventT });
          added = true;
        }
        if (added) scheduleLiveFlush('laser-hover');
      }
      return;
    }

    if (activeTool === 'pen') {
      if (e.pointerType === 'touch') {
        hidePenCursorDom();
      } else {
        updatePenCursorDom(e.clientX - rect.left, e.clientY - rect.top);
      }
    }

    if (activeTool === 'pen' && drawingRef.current && activeStrokeRef.current) {
      const stroke = activeStrokeRef.current;
      const now = performance.now();

      if (drawingShape !== 'freehand') {
        const lastEv = events[events.length - 1];
        const { x, y } = toLogicalFromRect(lastEv.clientX, lastEv.clientY, rect);
        const pt: StrokePoint = { x, y, pressure: 0.72, t: now, v: 0 };
        lastPointRef.current = pt;
        stroke.points = [stroke.points[0], pt];
        scheduleLiveFlush('stroke');
        return;
      }

      const batchLen = events.length;
      // Adaptive logical spacing keeps curves smooth at 400% zoom without flooding point counts
      const minPointDist = Math.max(
        0.65,
        Math.min(MIN_LOGICAL_POINT_DIST, 2.2 / Math.max(1, viewBoxRef.current.effScale))
      );
      let added = false;

      for (let i = 0; i < batchLen; i++) {
        const ev = events[i];
        const { x, y } = toLogicalFromRect(ev.clientX, ev.clientY, rect);
        const prev = lastPointRef.current;
        if (prev && Math.hypot(x - prev.x, y - prev.y) < minPointDist) continue;

        const eventT = now - (batchLen - 1 - i) * 2;
        const pressure =
          stroke.style === 'direct'
            ? 0.72
            : ev.pointerType === 'pen' && ev.pressure > 0
              ? Math.max(0.25, Math.min(1, ev.pressure))
              : computeVelocityPressure(prev, x, y, eventT, lastVelocityRef);

        const pt: StrokePoint = {
          x,
          y,
          pressure,
          t: eventT,
          v: lastVelocityRef.current,
        };
        lastPointRef.current = pt;
        stroke.points.push(pt);
        added = true;
      }

      if (added) {
        scheduleLiveFlush('stroke');
      }
      return;
    }

    if (activeTool === 'eraser' && erasingRef.current) {
      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        const { x, y } = toLogicalFromRect(ev.clientX, ev.clientY, rect);
        callbacksRef.current.onEraseAtPoint(x, y);
      }
    }
  };

  const handlePointerEnter = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = getSvgRect(true);
    if (!allowInput || activeTool !== 'pen' || !rect) return;
    if (e.pointerType === 'touch') {
      hidePenCursorDom();
      return;
    }
    applyPenCursorAppearance(
      penWidth,
      penColor,
      penStyle,
      drawingShape,
      penOpacity,
      viewBoxRef.current.effScale
    );
    updatePenCursorDom(e.clientX - rect.left, e.clientY - rect.top);
  };

  const handlePointerLeave = () => {
    hidePenCursorDom();
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<SVGSVGElement>) => {
    if (activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) {
      return;
    }
    activePointerIdRef.current = null;

    if (pendingInputRafRef.current !== null) {
      cancelAnimationFrame(pendingInputRafRef.current);
      pendingInputRafRef.current = null;
      dirtyKindRef.current = null;
    }

    if (drawingRef.current) {
      drawingRef.current = false;
      lastPointRef.current = undefined;
      lastVelocityRef.current = 0;
      const finished = activeStrokeRef.current;
      activeStrokeRef.current = null;

      liveBus.setLiveStroke(null);
      callbacksRef.current.onLiveStrokeTick?.(null);

      if (finished && finished.points.length > 0) {
        callbacksRef.current.onCommitStroke({
          ...finished,
          points: [...finished.points],
        });
      }

      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }

    if (laserDrawingRef.current) {
      laserDrawingRef.current = false;
      lastLaserPtRef.current = undefined;
      const finishedLaser = activeLaserRef.current;
      activeLaserRef.current = null;

      liveBus.setActiveLaser(null);
      callbacksRef.current.onActiveLaserTick?.(null);

      if (finishedLaser && finishedLaser.points.length > 0) {
        const committed: LaserStroke = {
          ...finishedLaser,
          points: [...finishedLaser.points],
          completedAt: performance.now(),
        };
        liveBus.addPersistentLaser(committed);
        callbacksRef.current.onCommitLaserStroke?.(committed);
      }

      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }

    if (erasingRef.current) {
      erasingRef.current = false;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const isInteractive = allowInput && activeTool !== 'none' && activeTool !== 'pan';
  const cursorClass = !isInteractive
    ? 'pointer-events-none'
    : activeTool === 'laser' || activeTool === 'pen'
      ? 'cursor-none pointer-events-auto'
      : activeTool === 'eraser'
        ? 'cursor-cell pointer-events-auto'
        : 'cursor-crosshair pointer-events-auto';

  const viewBoxStr = `${viewBox.x.toFixed(2)} ${viewBox.y.toFixed(2)} ${viewBox.width.toFixed(2)} ${viewBox.height.toFixed(2)}`;

  return (
    <>
      {/* Isolated static vector layer for committed strokes — viewport-sized O(1) raster cost at any zoom */}
      <svg
        viewBox={viewBoxStr}
        preserveAspectRatio="none"
        shapeRendering="geometricPrecision"
        style={{ contain: 'layout style paint' }}
        className="absolute inset-0 w-full h-full pointer-events-none select-none z-30"
        aria-hidden="true"
      >
        <CommittedStrokesLayer strokes={strokes} />
      </svg>

      {/* Isolated interactive live stroke & laser SVG layer — viewport-sized so 400% zoom stays 60-120fps */}
      <svg
        ref={svgRef}
        viewBox={viewBoxStr}
        preserveAspectRatio="none"
        shapeRendering="auto"
        style={{ contain: 'layout style paint' }}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUpOrCancel}
        onPointerCancel={handlePointerUpOrCancel}
        className={`absolute inset-0 w-full h-full touch-none select-none z-30 ${cursorClass}`}
        aria-label="Capa de anotaciones vectoriales"
      >
        {/* Direct-DOM live freehand stroke & geometric shape previews (zero setState during pointermove) */}
        <path ref={livePathRef} style={{ display: 'none' }} />
        <line
          ref={liveLineRef}
          strokeLinecap="round"
          style={{ display: 'none' }}
        />
        <g ref={liveArrowGroupRef} style={{ display: 'none' }}>
          <line ref={liveArrowLineRef} strokeLinecap="round" />
          <polygon ref={liveArrowHeadRef} />
        </g>
        <rect
          ref={liveRectRef}
          rx={6}
          strokeLinejoin="round"
          style={{ display: 'none' }}
        />
        <ellipse ref={liveEllipseRef} style={{ display: 'none' }} />

        {/* Direct-DOM persistent fading laser strokes (mutated via SVG opacity in rAF, zero setState) */}
        <g ref={persistentLasersGroupRef} />

        {/* Direct-DOM active click-drag laser ribbon + tip */}
        <path
          ref={activeLaserPathRef}
          fill="#EF4444"
          fillOpacity={0.86}
          style={{ display: 'none' }}
        />
        <circle
          ref={activeLaserHeadRef}
          r="5.5"
          fill="#EF4444"
          fillOpacity={0.95}
          style={{ display: 'none' }}
        />

        {/* Direct-DOM hover laser trail + tip */}
        <path
          ref={hoverTrailPathRef}
          fill="#EF4444"
          fillOpacity={0.86}
          style={{ display: 'none' }}
        />
        <circle
          ref={hoverHeadRef}
          r="5.5"
          fill="#EF4444"
          fillOpacity={0.95}
          style={{ display: 'none' }}
        />
      </svg>

      {/* GPU-composited HTML pen cursor preview (zero SVG repaints during hover or zoomed drawing) */}
      <div
        ref={penCursorElRef}
        aria-hidden="true"
        className="pointer-events-none select-none absolute top-0 left-0 z-40 rounded-full overflow-hidden"
        style={{
          display: 'none',
          width: '7px',
          height: '7px',
          marginLeft: '-3.5px',
          marginTop: '-3.5px',
          willChange: 'transform',
          boxShadow: '0 0 0 1px rgba(255,255,255,0.95), 0 0 0 2.2px rgba(0,0,0,0.78)',
        }}
      >
        <span
          ref={penCursorFillElRef}
          className="block w-full h-full rounded-full"
          style={{
            backgroundColor: penColor,
            opacity: penOpacity,
          }}
        />
      </div>
    </>
  );
  }
);
AnnotationLayer.displayName = 'AnnotationLayer';
