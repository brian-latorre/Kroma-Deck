import { getStroke } from 'perfect-freehand';
import {
  AnimationCurve,
  LaserPoint,
  Stroke,
  StrokePoint,
  StrokeStyle,
} from '../types/presentation';

interface Point2D {
  x: number;
  y: number;
}

interface ResampledStrokePoint {
  x: number;
  y: number;
  pressure: number;
  t: number;
}

interface OutlineSample {
  x: number;
  y: number;
  r: number;
  tx: number;
  ty: number;
}

export interface OneEuroOptions {
  minCutoff: number;
  beta: number;
  dCutoff?: number;
}

const MAX_RESAMPLE_STEP = 3; // Logical px in 1920x1080 space
const LAZY_BRUSH_RADIUS = 11; // Logical px threshold for Calígrafo 2
const POST_FIT_RDP_EPSILON = 2.4; // Logical px tolerance for Calígrafo 5

// ============================================================================
// 1. REAL ONE-EURO FILTER (Casiez et al., CHI 2012) — ISOTROPIC 2D
// ============================================================================
function oneEuroAlpha(cutoff: number, dtSec: number): number {
  const tau = 1.0 / (2.0 * Math.PI * Math.max(1e-4, cutoff));
  return 1.0 / (1.0 + tau / Math.max(1e-4, dtSec));
}

export function applyOneEuroFilter<T extends { x: number; y: number; t: number }>(
  points: T[],
  options: OneEuroOptions
): T[] {
  if (points.length <= 1) return points.map((p) => ({ ...p }));
  const { minCutoff, beta, dCutoff = 1.0 } = options;

  const out: T[] = [{ ...points[0] }];
  let xHat = points[0].x;
  let yHat = points[0].y;
  let dxHat = 0;
  let dyHat = 0;
  let prevT = points[0].t;

  for (let i = 1; i < points.length; i++) {
    const p = points[i];
    const rawDtSec = (p.t - prevT) / 1000;
    const dtSec = rawDtSec > 0.0005 ? Math.min(0.1, rawDtSec) : 1 / 120;
    prevT = p.t;

    const dx = (p.x - xHat) / dtSec;
    const dy = (p.y - yHat) / dtSec;

    const alphaD = oneEuroAlpha(dCutoff, dtSec);
    dxHat = alphaD * dx + (1 - alphaD) * dxHat;
    dyHat = alphaD * dy + (1 - alphaD) * dyHat;

    // Isotropic 2D velocity magnitude avoids axis-aligned distortion on diagonals
    const speed = Math.hypot(dxHat, dyHat);
    const cutoff = minCutoff + beta * speed;
    const alpha = oneEuroAlpha(cutoff, dtSec);

    xHat = alpha * p.x + (1 - alpha) * xHat;
    yHat = alpha * p.y + (1 - alpha) * yHat;

    out.push({ ...p, x: xHat, y: yHat });
  }

  return out;
}

// ============================================================================
// 2. SPATIAL RESAMPLING & STREAMLINING HELPERS
// ============================================================================

/**
 * Subdivides any segment longer than `maxDist` logical pixels.
 */
function resampleStrokePoints(
  points: StrokePoint[],
  maxDist = MAX_RESAMPLE_STEP
): ResampledStrokePoint[] {
  if (points.length === 0) return [];
  if (points.length === 1) {
    return [{ x: points[0].x, y: points[0].y, pressure: points[0].pressure, t: points[0].t }];
  }

  const out: ResampledStrokePoint[] = [
    { x: points[0].x, y: points[0].y, pressure: points[0].pressure, t: points[0].t },
  ];

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const dx = curr.x - prev.x;
    const dy = curr.y - prev.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 0.05) continue;

    if (dist > maxDist) {
      const steps = Math.ceil(dist / maxDist);
      for (let s = 1; s <= steps; s++) {
        const frac = s / steps;
        out.push({
          x: prev.x + dx * frac,
          y: prev.y + dy * frac,
          pressure: prev.pressure + (curr.pressure - prev.pressure) * frac,
          t: prev.t + (curr.t - prev.t) * frac,
        });
      }
    } else {
      out.push({ x: curr.x, y: curr.y, pressure: curr.pressure, t: curr.t });
    }
  }

  return out;
}

/**
 * True arc-length uniform resampling at exact spacing `stepPx` logical pixels.
 * Always preserves the first and last points cleanly.
 */
function resampleUniformArcLength(
  points: StrokePoint[],
  stepPx: number
): ResampledStrokePoint[] {
  if (points.length === 0) return [];
  if (points.length === 1) {
    return [{ x: points[0].x, y: points[0].y, pressure: points[0].pressure, t: points[0].t }];
  }

  const out: ResampledStrokePoint[] = [
    { x: points[0].x, y: points[0].y, pressure: points[0].pressure, t: points[0].t },
  ];

  let accum = 0;
  let prevX = points[0].x;
  let prevY = points[0].y;
  let prevP = points[0].pressure;
  let prevT = points[0].t;

  for (let i = 1; i < points.length; i++) {
    const curr = points[i];
    let dx = curr.x - prevX;
    let dy = curr.y - prevY;
    let segLen = Math.hypot(dx, dy);

    while (accum + segLen >= stepPx && segLen > 1e-4) {
      const remain = stepPx - accum;
      const frac = remain / segLen;
      const nx = prevX + dx * frac;
      const ny = prevY + dy * frac;
      const np = prevP + (curr.pressure - prevP) * frac;
      const nt = prevT + (curr.t - prevT) * frac;
      out.push({ x: nx, y: ny, pressure: np, t: nt });

      prevX = nx;
      prevY = ny;
      prevP = np;
      prevT = nt;
      dx = curr.x - prevX;
      dy = curr.y - prevY;
      segLen = Math.hypot(dx, dy);
      accum = 0;
    }

    accum += segLen;
    prevX = curr.x;
    prevY = curr.y;
    prevP = curr.pressure;
    prevT = curr.t;
  }

  const last = points[points.length - 1];
  const tail = out[out.length - 1];
  if (Math.hypot(last.x - tail.x, last.y - tail.y) > 0.5) {
    out.push({ x: last.x, y: last.y, pressure: last.pressure, t: last.t });
  }
  return out;
}

/**
 * Exponential path & pressure streamlining.
 */
function streamlineStrokePoints(
  points: ResampledStrokePoint[],
  streamline: number,
  pressureSmooth = 0.25
): ResampledStrokePoint[] {
  if (points.length <= 2) return points;
  const alpha = Math.max(0.08, Math.min(1, 1 - streamline));
  const out: ResampledStrokePoint[] = [{ ...points[0] }];

  let sx = points[0].x;
  let sy = points[0].y;
  let sp = points[0].pressure;

  for (let i = 1; i < points.length; i++) {
    const p = points[i];
    sx = sx + (p.x - sx) * alpha;
    sy = sy + (p.y - sy) * alpha;
    sp = sp + (p.pressure - sp) * pressureSmooth;
    out.push({ x: sx, y: sy, pressure: sp, t: p.t });
  }

  const last = points[points.length - 1];
  const prevOut = out[out.length - 1];
  if (Math.hypot(last.x - prevOut.x, last.y - prevOut.y) > 0.4) {
    out.push({
      x: prevOut.x + (last.x - prevOut.x) * 0.72,
      y: prevOut.y + (last.y - prevOut.y) * 0.72,
      pressure: prevOut.pressure,
      t: last.t,
    });
  }

  return out;
}

// ============================================================================
// 3. SVG PATH CONVERTERS (PURE `Q` AND CUBIC `C`, NEVER STRAIGHT `L`)
// ============================================================================

/**
 * Builds a closed quadratic Bézier (`Q ... Z`) SVG path from a Point2D outline polygon.
 * Never emits straight `L` segments.
 */
export function getSvgPathFromStroke(outline: Point2D[]): string {
  const len = outline.length;
  if (len === 0) return '';
  if (len < 3) {
    const p = outline[0];
    return `M ${p.x.toFixed(2)} ${p.y.toFixed(2)} Z`;
  }

  const first = outline[0];
  const second = outline[1];
  const startMidX = (first.x + second.x) * 0.5;
  const startMidY = (first.y + second.y) * 0.5;

  const parts: string[] = [`M ${startMidX.toFixed(2)} ${startMidY.toFixed(2)}`];

  for (let i = 1; i < len; i++) {
    const curr = outline[i];
    const next = outline[(i + 1) % len];
    const midX = (curr.x + next.x) * 0.5;
    const midY = (curr.y + next.y) * 0.5;
    parts.push(`Q ${curr.x.toFixed(2)} ${curr.y.toFixed(2)} ${midX.toFixed(2)} ${midY.toFixed(2)}`);
  }

  parts.push(
    `Q ${first.x.toFixed(2)} ${first.y.toFixed(2)} ${startMidX.toFixed(2)} ${startMidY.toFixed(2)}`
  );
  parts.push('Z');
  return parts.join(' ');
}

/**
 * Converts `perfect-freehand` tuple output (`number[][]`) into a closed quadratic Bézier (`Q ... Z`) path.
 */
export function getSvgPathFromFreehandOutline(outline: number[][]): string {
  const len = outline.length;
  if (len === 0) return '';
  if (len < 3) {
    const [x, y] = outline[0];
    return `M ${x.toFixed(2)} ${y.toFixed(2)} Z`;
  }

  const first = outline[0];
  const second = outline[1];
  const startMidX = (first[0] + second[0]) * 0.5;
  const startMidY = (first[1] + second[1]) * 0.5;

  const parts: string[] = [`M ${startMidX.toFixed(2)} ${startMidY.toFixed(2)}`];

  for (let i = 1; i < len; i++) {
    const curr = outline[i];
    const next = outline[(i + 1) % len];
    const midX = (curr[0] + next[0]) * 0.5;
    const midY = (curr[1] + next[1]) * 0.5;
    parts.push(
      `Q ${curr[0].toFixed(2)} ${curr[1].toFixed(2)} ${midX.toFixed(2)} ${midY.toFixed(2)}`
    );
  }

  parts.push(
    `Q ${first[0].toFixed(2)} ${first[1].toFixed(2)} ${startMidX.toFixed(2)} ${startMidY.toFixed(2)}`
  );
  parts.push('Z');
  return parts.join(' ');
}

/**
 * Converts a closed polygon into a smooth closed SVG path using Centripetal Catmull-Rom
 * (`alpha = 0.5`) converted directly to exact Cubic Bézier (`C`) commands.
 * Eliminates cusps and self-intersections on tight 180° turns.
 */
function buildClosedCentripetalCatmullRomCubicPath(outline: Point2D[], alpha = 0.5): string {
  // Deduplicate near-identical consecutive points to keep knot intervals strictly positive
  const pts: Point2D[] = [];
  for (let i = 0; i < outline.length; i++) {
    const p = outline[i];
    const prev = pts.length > 0 ? pts[pts.length - 1] : null;
    if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) >= 0.35) {
      pts.push(p);
    }
  }
  if (pts.length > 1) {
    const first = pts[0];
    const last = pts[pts.length - 1];
    if (Math.hypot(first.x - last.x, first.y - last.y) < 0.35) {
      pts.pop();
    }
  }

  const n = pts.length;
  if (n === 0) return '';
  if (n < 3) return getSvgPathFromStroke(pts);

  const parts: string[] = [`M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`];

  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];

    const d01 = Math.max(1e-3, Math.hypot(p1.x - p0.x, p1.y - p0.y));
    const d12 = Math.max(1e-3, Math.hypot(p2.x - p1.x, p2.y - p1.y));
    const d23 = Math.max(1e-3, Math.hypot(p3.x - p2.x, p3.y - p2.y));

    const t01 = Math.pow(d01, alpha);
    const t12 = Math.pow(d12, alpha);
    const t23 = Math.pow(d23, alpha);

    // Non-uniform centripetal Catmull-Rom tangents scaled to [0, 1] parameter interval
    const m1x =
      t12 *
      ((p1.x - p0.x) / t01 - (p2.x - p0.x) / (t01 + t12) + (p2.x - p1.x) / t12);
    const m1y =
      t12 *
      ((p1.y - p0.y) / t01 - (p2.y - p0.y) / (t01 + t12) + (p2.y - p1.y) / t12);

    const m2x =
      t12 *
      ((p2.x - p1.x) / t12 - (p3.x - p1.x) / (t12 + t23) + (p3.x - p2.x) / t23);
    const m2y =
      t12 *
      ((p2.y - p1.y) / t12 - (p3.y - p1.y) / (t12 + t23) + (p3.y - p2.y) / t23);

    // Clamp handle length <= 0.45 * segment length so sharp cap transitions never overshoot
    const maxHandle = d12 * 0.45;
    let h1x = m1x / 3;
    let h1y = m1y / 3;
    const h1Len = Math.hypot(h1x, h1y);
    if (h1Len > maxHandle && h1Len > 1e-6) {
      const s = maxHandle / h1Len;
      h1x *= s;
      h1y *= s;
    }

    let h2x = m2x / 3;
    let h2y = m2y / 3;
    const h2Len = Math.hypot(h2x, h2y);
    if (h2Len > maxHandle && h2Len > 1e-6) {
      const s = maxHandle / h2Len;
      h2x *= s;
      h2y *= s;
    }

    const c1x = p1.x + h1x;
    const c1y = p1.y + h1y;
    const c2x = p2.x - h2x;
    const c2y = p2.y - h2y;

    parts.push(
      `C ${c1x.toFixed(2)} ${c1y.toFixed(2)} ${c2x.toFixed(2)} ${c2y.toFixed(2)} ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`
    );
  }

  parts.push('Z');
  return parts.join(' ');
}

/**
 * Emits a pure quadratic midpoint centerline (`M ... Q ...`) with zero `L` commands.
 */
function buildMidpointQuadraticCenterline(pts: Point2D[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) {
    const { x, y } = pts[0];
    return `M ${x.toFixed(2)} ${y.toFixed(2)} Q ${(x + 0.05).toFixed(2)} ${y.toFixed(2)} ${(x + 0.1).toFixed(2)} ${y.toFixed(2)}`;
  }
  if (pts.length === 2) {
    const [a, b] = pts;
    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5;
    return `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} Q ${mx.toFixed(2)} ${my.toFixed(2)} ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
  }

  const parts: string[] = [`M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`];
  for (let i = 1; i < pts.length - 1; i++) {
    const curr = pts[i];
    const next = pts[i + 1];
    const mx = (curr.x + next.x) * 0.5;
    const my = (curr.y + next.y) * 0.5;
    parts.push(`Q ${curr.x.toFixed(2)} ${curr.y.toFixed(2)} ${mx.toFixed(2)} ${my.toFixed(2)}`);
  }

  const penult = pts[pts.length - 2];
  const last = pts[pts.length - 1];
  parts.push(
    `Q ${penult.x.toFixed(2)} ${penult.y.toFixed(2)} ${last.x.toFixed(2)} ${last.y.toFixed(2)}`
  );
  return parts.join(' ');
}

/**
 * Computes averaged unit tangent vectors along a sampled path and constructs left/right
 * envelopes with semicircular endcaps, preventing normal inversions/spikes on sharp turns.
 */
function buildOutlinePolygonFromSamples(
  samples: { x: number; y: number; r: number }[],
  capSteps = 6
): Point2D[] {
  const n = samples.length;
  if (n === 0) return [];

  const clean: { x: number; y: number; r: number }[] = [samples[0]];
  for (let i = 1; i < n; i++) {
    const prev = clean[clean.length - 1];
    if (Math.hypot(samples[i].x - prev.x, samples[i].y - prev.y) >= 0.45) {
      clean.push(samples[i]);
    }
  }

  if (clean.length === 1) {
    const c = clean[0];
    const pts: Point2D[] = [];
    const circleSteps = 12;
    for (let i = 0; i < circleSteps; i++) {
      const a = (i / circleSteps) * Math.PI * 2;
      pts.push({ x: c.x + Math.cos(a) * c.r, y: c.y + Math.sin(a) * c.r });
    }
    return pts;
  }

  const m = clean.length;
  const segTx: number[] = new Array(m - 1);
  const segTy: number[] = new Array(m - 1);
  for (let i = 0; i < m - 1; i++) {
    const dx = clean[i + 1].x - clean[i].x;
    const dy = clean[i + 1].y - clean[i].y;
    const d = Math.hypot(dx, dy) || 1;
    segTx[i] = dx / d;
    segTy[i] = dy / d;
  }

  const nodes: OutlineSample[] = [];
  let prevTx = segTx[0];
  let prevTy = segTy[0];

  for (let i = 0; i < m; i++) {
    let tx: number;
    let ty: number;
    if (i === 0) {
      tx = segTx[0];
      ty = segTy[0];
    } else if (i === m - 1) {
      tx = segTx[m - 2];
      ty = segTy[m - 2];
    } else {
      tx = segTx[i - 1] + segTx[i];
      ty = segTy[i - 1] + segTy[i];
      const mag = Math.hypot(tx, ty);
      if (mag < 0.12) {
        tx = prevTx;
        ty = prevTy;
      } else {
        tx /= mag;
        ty /= mag;
      }
    }

    if (i > 0) {
      const bx = prevTx * 0.25 + tx * 0.75;
      const by = prevTy * 0.25 + ty * 0.75;
      const bMag = Math.hypot(bx, by);
      if (bMag > 0.05) {
        tx = bx / bMag;
        ty = by / bMag;
      }
    }
    prevTx = tx;
    prevTy = ty;

    nodes.push({
      x: clean[i].x,
      y: clean[i].y,
      r: clean[i].r,
      tx,
      ty,
    });
  }

  const left: Point2D[] = [];
  const right: Point2D[] = [];

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    const nx = -node.ty;
    const ny = node.tx;
    const lp = { x: node.x + nx * node.r, y: node.y + ny * node.r };
    const rp = { x: node.x - nx * node.r, y: node.y - ny * node.r };

    if (i > 0) {
      const prevNode = nodes[i - 1];
      const stepDist = Math.hypot(node.x - prevNode.x, node.y - prevNode.y);
      const prevLeft = left[left.length - 1];
      const prevRight = right[right.length - 1];
      const dotL = (lp.x - prevLeft.x) * node.tx + (lp.y - prevLeft.y) * node.ty;
      const dotR = (rp.x - prevRight.x) * node.tx + (rp.y - prevRight.y) * node.ty;

      if (dotL >= -stepDist * 0.25 || left.length === 0) {
        left.push(lp);
      }
      if (dotR >= -stepDist * 0.25 || right.length === 0) {
        right.push(rp);
      }
    } else {
      left.push(lp);
      right.push(rp);
    }
  }

  const endNode = nodes[nodes.length - 1];
  const endLeftAngle = Math.atan2(endNode.tx, -endNode.ty);
  const endCap: Point2D[] = [];
  for (let s = 1; s < capSteps; s++) {
    const frac = s / capSteps;
    const angle = endLeftAngle - Math.PI * frac;
    endCap.push({
      x: endNode.x + Math.cos(angle) * endNode.r,
      y: endNode.y + Math.sin(angle) * endNode.r,
    });
  }

  const startNode = nodes[0];
  const startRightAngle = Math.atan2(-startNode.tx, startNode.ty);
  const startCap: Point2D[] = [];
  for (let s = 1; s < capSteps; s++) {
    const frac = s / capSteps;
    const angle = startRightAngle - Math.PI * frac;
    startCap.push({
      x: startNode.x + Math.cos(angle) * startNode.r,
      y: startNode.y + Math.sin(angle) * startNode.r,
    });
  }

  return [...left, ...endCap, ...right.reverse(), ...startCap];
}

// ============================================================================
// 4. CALLIGRAPHY TEST ALGORITHMS (1 .. 5) + BASELINE `fluid`
// ============================================================================

/**
 * Baseline Caligráfico (`fluid`) preserved for direct side-by-side comparison.
 */
export function buildVariableWidthStrokePath(points: StrokePoint[], baseWidth: number): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const { x, y } = points[0];
    const r = Math.max(1.8, baseWidth * 0.5);
    const circle = buildOutlinePolygonFromSamples([{ x, y, r }], 6);
    return getSvgPathFromStroke(circle);
  }

  const resampled = resampleStrokePoints(points, MAX_RESAMPLE_STEP);
  const streamlined = streamlineStrokePoints(resampled, 0.45, 0.22);
  if (streamlined.length === 0) return '';

  const cumLen: number[] = [0];
  for (let i = 1; i < streamlined.length; i++) {
    const d = Math.hypot(
      streamlined[i].x - streamlined[i - 1].x,
      streamlined[i].y - streamlined[i - 1].y
    );
    cumLen.push(cumLen[i - 1] + d);
  }
  const totalLen = cumLen[cumLen.length - 1] || 1;
  const taperStartLen = Math.min(28, totalLen * 0.25);
  const taperEndLen = Math.min(34, totalLen * 0.28);

  const samples: { x: number; y: number; r: number }[] = [];
  let smoothedR = Math.max(1.3, baseWidth * 0.5 * (0.48 + streamlined[0].pressure * 0.56));

  for (let i = 0; i < streamlined.length; i++) {
    const p = streamlined[i];
    const targetR = Math.max(1.25, baseWidth * 0.5 * (0.46 + p.pressure * 0.6));
    smoothedR = smoothedR * 0.72 + targetR * 0.28;

    const distFromStart = cumLen[i];
    const distFromEnd = totalLen - cumLen[i];
    const startTaper = taperStartLen > 0.5 ? Math.min(1, distFromStart / taperStartLen) : 1;
    const endTaper = taperEndLen > 0.5 ? Math.min(1, distFromEnd / taperEndLen) : 1;
    const taperMul = 0.52 + 0.48 * Math.min(startTaper, endTaper);

    samples.push({
      x: p.x,
      y: p.y,
      r: Math.max(1.1, smoothedR * taperMul),
    });
  }

  const outline = buildOutlinePolygonFromSamples(samples, 6);
  return getSvgPathFromStroke(outline);
}

/**
 * Calígrafo 1 (`cal-1-one-euro`):
 * Real One-Euro Filter (minCutoff: 1.2, beta: 0.007, dCutoff: 1.0) + real `perfect-freehand` `getStroke`
 * converted exclusively with closed quadratic Bézier curves (`Q ... Z`).
 */
export function buildCal1OneEuroPath(
  points: StrokePoint[],
  baseWidth: number,
  isFinal = true
): string {
  if (points.length === 0) return '';
  const filtered = applyOneEuroFilter(points, {
    minCutoff: 1.2,
    beta: 0.007,
    dCutoff: 1.0,
  });

  const input: [number, number, number][] = filtered.map((p) => [p.x, p.y, p.pressure]);
  const outline = getStroke(input, {
    size: baseWidth * 2.0,
    thinning: 0.38,
    smoothing: 0.72,
    streamline: 0.55,
    simulatePressure: true,
    start: { taper: 0, cap: true },
    end: { taper: 0, cap: true },
    last: isFinal,
  });

  return getSvgPathFromFreehandOutline(outline);
}

/**
 * Calígrafo 2 (`cal-2-lazy-brush` · Precisión / Perfeccionista):
 * Configurable smoothing level (`0..100`, default `65`) combining light One-Euro pre-filtering,
 * adaptive Lazy Brush leash radius (`8..28px` logical, smoothly catching up on pointerup),
 * and tuned `perfect-freehand` smoothing/streamline for clean, regular curves on mouse & touch.
 */
export function buildCal2LazyBrushPath(
  points: StrokePoint[],
  baseWidth: number,
  isFinal = true,
  smoothingLevel = 65
): string {
  if (points.length === 0) return '';

  const clampedLevel = Math.max(0, Math.min(100, Number.isFinite(smoothingLevel) ? smoothingLevel : 65));
  const t = clampedLevel / 100;

  // Light pre-filter to remove high-frequency mouse/touch quantization jitter before the leash pulls
  const preFiltered =
    points.length > 2
      ? applyOneEuroFilter(points, {
          minCutoff: 1.75 - t * 0.85,
          beta: 0.008 - t * 0.004,
          dCutoff: 1.0,
        })
      : points;

  const dragRadius = 8 + t * 20; // 8px .. 28px logical

  let brushX = preFiltered[0].x;
  let brushY = preFiltered[0].y;
  const lazyPts: [number, number, number][] = [[brushX, brushY, preFiltered[0].pressure]];

  for (let i = 1; i < preFiltered.length; i++) {
    const p = preFiltered[i];
    const dx = p.x - brushX;
    const dy = p.y - brushY;
    const dist = Math.hypot(dx, dy);

    if (dist > dragRadius) {
      const advance = dist - dragRadius;
      brushX += (dx / dist) * advance;
      brushY += (dy / dist) * advance;
      lazyPts.push([brushX, brushY, p.pressure]);
    }
  }

  // On pointerup (`isFinal`), smoothly catch up from the trailing leash toward the final cursor point
  if (isFinal && preFiltered.length > 1) {
    const lastCursor = preFiltered[preFiltered.length - 1];
    const remDx = lastCursor.x - brushX;
    const remDy = lastCursor.y - brushY;
    const remDist = Math.hypot(remDx, remDy);
    if (remDist > 0.6) {
      const catchupSteps = Math.max(4, Math.min(10, Math.ceil(remDist / 2.8)));
      for (let s = 1; s <= catchupSteps; s++) {
        const u = s / catchupSteps;
        const eased = 1 - Math.pow(1 - u, 2.2);
        lazyPts.push([
          brushX + remDx * eased,
          brushY + remDy * eased,
          lastCursor.pressure,
        ]);
      }
    }
  }

  const outline = getStroke(lazyPts, {
    size: baseWidth * 2.0,
    thinning: 0.36,
    smoothing: 0.74 + t * 0.2,
    streamline: 0.58 + t * 0.26,
    simulatePressure: true,
    start: { taper: 0, cap: true },
    end: { taper: 0, cap: true },
    last: isFinal,
  });

  return getSvgPathFromFreehandOutline(outline);
}

/**
 * Performs `passes` rounds of Chaikin corner-cutting subdivision (25% / 75%),
 * preserving start and end anchors.
 */
function applyChaikinSubdivision(
  points: ResampledStrokePoint[],
  passes: number
): ResampledStrokePoint[] {
  let curr = points;
  for (let pass = 0; pass < passes; pass++) {
    if (curr.length < 3) break;
    const next: ResampledStrokePoint[] = [{ ...curr[0] }];
    for (let i = 0; i < curr.length - 1; i++) {
      const a = curr[i];
      const b = curr[i + 1];
      next.push({
        x: a.x * 0.75 + b.x * 0.25,
        y: a.y * 0.75 + b.y * 0.25,
        pressure: a.pressure * 0.75 + b.pressure * 0.25,
        t: a.t * 0.75 + b.t * 0.25,
      });
      next.push({
        x: a.x * 0.25 + b.x * 0.75,
        y: a.y * 0.25 + b.y * 0.75,
        pressure: a.pressure * 0.25 + b.pressure * 0.75,
        t: a.t * 0.25 + b.t * 0.75,
      });
    }
    next.push({ ...curr[curr.length - 1] });
    curr = next;
  }
  return curr;
}

/**
 * Calígrafo 3 (`cal-3-catmull`):
 * Uniform 8px arc-length resampling -> 2 Chaikin subdivision passes (25%/75%) ->
 * averaged unit-normal envelope bounded to [0.72, 1.22] * baseWidth ->
 * Centripetal Catmull-Rom Spline (`alpha = 0.5`) converted to Cubic SVG Bézier commands (`C`).
 */
export function buildCal3CatmullPath(points: StrokePoint[], baseWidth: number): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const r = Math.max(1.2, baseWidth * 0.5);
    return buildClosedCentripetalCatmullRomCubicPath(
      buildOutlinePolygonFromSamples([{ x: points[0].x, y: points[0].y, r }], 6),
      0.5
    );
  }

  const resampled = resampleUniformArcLength(points, 8);
  const chaikin = applyChaikinSubdivision(resampled, 2);

  const minW = baseWidth * 0.72;
  const maxW = baseWidth * 1.22;
  let smoothedW = Math.max(minW, Math.min(maxW, minW + (maxW - minW) * chaikin[0].pressure));

  const samples: { x: number; y: number; r: number }[] = [];
  for (let i = 0; i < chaikin.length; i++) {
    const p = chaikin[i];
    const normP = Math.max(0, Math.min(1, (p.pressure - 0.3) / 0.7));
    const targetW = minW + (maxW - minW) * normP;
    smoothedW = smoothedW * 0.75 + targetW * 0.25;
    samples.push({
      x: p.x,
      y: p.y,
      r: Math.max(0.8, smoothedW * 0.5),
    });
  }

  const outline = buildOutlinePolygonFromSamples(samples, 6);
  return buildClosedCentripetalCatmullRomCubicPath(outline, 0.5);
}

/**
 * Evaluates a Clamped Uniform Cubic B-Spline (4 sub-segments per span).
 */
function evaluateUniformCubicBSpline(
  points: ResampledStrokePoint[],
  subdivisionsPerSpan = 4
): ResampledStrokePoint[] {
  const n = points.length;
  if (n <= 2) return points;

  // Duplicate start and end control points twice so curve clamps cleanly to endpoints
  const ctrl: ResampledStrokePoint[] = [points[0], points[0], ...points, points[n - 1], points[n - 1]];
  const out: ResampledStrokePoint[] = [];
  const totalSpans = ctrl.length - 3;

  for (let i = 0; i < totalSpans; i++) {
    const p0 = ctrl[i];
    const p1 = ctrl[i + 1];
    const p2 = ctrl[i + 2];
    const p3 = ctrl[i + 3];

    const steps = i === totalSpans - 1 ? subdivisionsPerSpan : subdivisionsPerSpan - 1;
    for (let s = 0; s <= steps; s++) {
      const u = s / subdivisionsPerSpan;
      const u2 = u * u;
      const u3 = u2 * u;
      const inv = 1 - u;

      const b0 = (inv * inv * inv) / 6;
      const b1 = (3 * u3 - 6 * u2 + 4) / 6;
      const b2 = (-3 * u3 + 3 * u2 + 3 * u + 1) / 6;
      const b3 = u3 / 6;

      out.push({
        x: b0 * p0.x + b1 * p1.x + b2 * p2.x + b3 * p3.x,
        y: b0 * p0.y + b1 * p1.y + b2 * p2.y + b3 * p3.y,
        pressure: b0 * p0.pressure + b1 * p1.pressure + b2 * p2.pressure + b3 * p3.pressure,
        t: b0 * p0.t + b1 * p1.t + b2 * p2.t + b3 * p3.t,
      });
    }
  }

  return out;
}

/**
 * Calígrafo 4 (`cal-4-bspline`):
 * Uniform 10px resampling -> Uniform Cubic B-Spline (4 segments per span) ->
 * tightly controlled technical ink width [0.78, 1.15] * baseWidth + smooth rounded endcaps.
 */
export function buildCal4BSplinePath(points: StrokePoint[], baseWidth: number): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const r = Math.max(1.2, baseWidth * 0.5);
    return getSvgPathFromStroke(buildOutlinePolygonFromSamples([{ x: points[0].x, y: points[0].y, r }], 8));
  }

  const resampled = resampleUniformArcLength(points, 10);
  const splinePts = evaluateUniformCubicBSpline(resampled, 4);

  const minW = baseWidth * 0.78;
  const maxW = baseWidth * 1.15;
  let smoothedW = minW + (maxW - minW) * 0.6;

  const samples: { x: number; y: number; r: number }[] = [];
  for (let i = 0; i < splinePts.length; i++) {
    const p = splinePts[i];
    const normP = Math.max(0, Math.min(1, (p.pressure - 0.3) / 0.7));
    const targetW = minW + (maxW - minW) * normP;
    smoothedW = smoothedW * 0.8 + targetW * 0.2;
    samples.push({
      x: p.x,
      y: p.y,
      r: Math.max(0.8, smoothedW * 0.5),
    });
  }

  const outline = buildOutlinePolygonFromSamples(samples, 8);
  return getSvgPathFromStroke(outline);
}

// ============================================================================
// 5. CALÍGRAFO 5 (`cal-5-post-fit`): LIVE MIDPOINT + RDP & 3-PASS POST-FIT
// ============================================================================

function simplifyRamerDouglasPeucker(points: StrokePoint[], epsilon: number): StrokePoint[] {
  if (points.length <= 2) return points.map((p) => ({ ...p }));

  let maxDist = -1;
  let splitIdx = 0;
  const first = points[0];
  const last = points[points.length - 1];

  for (let i = 1; i < points.length - 1; i++) {
    const d = pointToSegmentDistance(
      points[i].x,
      points[i].y,
      first.x,
      first.y,
      last.x,
      last.y
    );
    if (d > maxDist) {
      maxDist = d;
      splitIdx = i;
    }
  }

  if (maxDist > epsilon) {
    const left = simplifyRamerDouglasPeucker(points.slice(0, splitIdx + 1), epsilon);
    const right = simplifyRamerDouglasPeucker(points.slice(splitIdx), epsilon);
    return [...left.slice(0, -1), ...right];
  }

  return [{ ...first }, { ...last }];
}

function smoothPressurePasses(points: StrokePoint[], passes = 3): StrokePoint[] {
  if (points.length <= 2) return points.map((p) => ({ ...p }));
  let curr = points.map((p) => ({ ...p }));

  for (let pass = 0; pass < passes; pass++) {
    const next = curr.map((p) => ({ ...p }));
    for (let i = 1; i < curr.length - 1; i++) {
      next[i].pressure =
        curr[i - 1].pressure * 0.25 +
        curr[i].pressure * 0.5 +
        curr[i + 1].pressure * 0.25;
    }
    curr = next;
  }
  return curr;
}

/**
 * Post-stroke optimization invoked on `pointerup` for `cal-5-post-fit`:
 * Ramer-Douglas-Peucker simplification (`epsilon = 2.4px` logical) + 3-pass pressure smoothing.
 */
export function finalizePostFitStrokePoints(points: StrokePoint[]): StrokePoint[] {
  if (points.length <= 2) return points.map((p) => ({ ...p }));
  const simplified = simplifyRamerDouglasPeucker(points, POST_FIT_RDP_EPSILON);
  return smoothPressurePasses(simplified, 3);
}

/**
 * Evaluates smooth cubic Bézier segments through an open sequence of control knots
 * (Centripetal Catmull-Rom cubic fitting) and densely samples points for clean calligraphic envelopes.
 */
function sampleFittedCubicCurve(points: StrokePoint[], samplesPerSeg = 6): ResampledStrokePoint[] {
  const n = points.length;
  if (n === 0) return [];
  if (n === 1) {
    return [{ x: points[0].x, y: points[0].y, pressure: points[0].pressure, t: points[0].t }];
  }
  if (n === 2) {
    return resampleUniformArcLength(points, 4);
  }

  const out: ResampledStrokePoint[] = [];

  for (let i = 0; i < n - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(n - 1, i + 2)];

    const d01 = Math.max(1e-3, Math.hypot(p1.x - p0.x, p1.y - p0.y));
    const d12 = Math.max(1e-3, Math.hypot(p2.x - p1.x, p2.y - p1.y));
    const d23 = Math.max(1e-3, Math.hypot(p3.x - p2.x, p3.y - p2.y));

    const t01 = i === 0 ? Math.pow(d12, 0.5) : Math.pow(d01, 0.5);
    const t12 = Math.pow(d12, 0.5);
    const t23 = i === n - 2 ? Math.pow(d12, 0.5) : Math.pow(d23, 0.5);

    const m1x =
      i === 0
        ? (p2.x - p1.x) * 0.75
        : t12 * ((p1.x - p0.x) / t01 - (p2.x - p0.x) / (t01 + t12) + (p2.x - p1.x) / t12);
    const m1y =
      i === 0
        ? (p2.y - p1.y) * 0.75
        : t12 * ((p1.y - p0.y) / t01 - (p2.y - p0.y) / (t01 + t12) + (p2.y - p1.y) / t12);

    const m2x =
      i === n - 2
        ? (p2.x - p1.x) * 0.75
        : t12 * ((p2.x - p1.x) / t12 - (p3.x - p1.x) / (t12 + t23) + (p3.x - p2.x) / t23);
    const m2y =
      i === n - 2
        ? (p2.y - p1.y) * 0.75
        : t12 * ((p2.y - p1.y) / t12 - (p3.y - p1.y) / (t12 + t23) + (p3.y - p2.y) / t23);

    const c1x = p1.x + m1x / 3;
    const c1y = p1.y + m1y / 3;
    const c2x = p2.x - m2x / 3;
    const c2y = p2.y - m2y / 3;

    const steps = Math.max(samplesPerSeg, Math.ceil(d12 / 6));
    const endStep = i === n - 2 ? steps : steps - 1;
    for (let s = 0; s <= endStep; s++) {
      const u = s / steps;
      const inv = 1 - u;
      const b0 = inv * inv * inv;
      const b1 = 3 * inv * inv * u;
      const b2 = 3 * inv * u * u;
      const b3 = u * u * u;

      out.push({
        x: b0 * p1.x + b1 * c1x + b2 * c2x + b3 * p2.x,
        y: b0 * p1.y + b1 * c1y + b2 * c2y + b3 * p2.y,
        pressure: p1.pressure + (p2.pressure - p1.pressure) * u,
        t: p1.t + (p2.t - p1.t) * u,
      });
    }
  }

  return out;
}

/**
 * Zero-latency quadratic midpoint path used during live `pointermove` for `cal-5-post-fit`.
 */
export function buildCal5LiveMidpointPath(points: StrokePoint[]): string {
  return buildMidpointQuadraticCenterline(points);
}

/**
 * Finalized `cal-5-post-fit` path after RDP (`epsilon = 2.4px`) + 3-pass pressure smoothing:
 * renders a smooth cubic Bézier (`C`) calligraphic envelope.
 */
export function buildCal5PostFitPath(points: StrokePoint[], baseWidth: number): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const r = Math.max(1.2, baseWidth * 0.5);
    return buildClosedCentripetalCatmullRomCubicPath(
      buildOutlinePolygonFromSamples([{ x: points[0].x, y: points[0].y, r }], 6),
      0.5
    );
  }

  const sampled = sampleFittedCubicCurve(points, 6);
  const minW = baseWidth * 0.68;
  const maxW = baseWidth * 1.24;

  const samples: { x: number; y: number; r: number }[] = sampled.map((p) => {
    const normP = Math.max(0, Math.min(1, (p.pressure - 0.3) / 0.7));
    const w = minW + (maxW - minW) * normP;
    return { x: p.x, y: p.y, r: Math.max(0.8, w * 0.5) };
  });

  const outline = buildOutlinePolygonFromSamples(samples, 6);
  return buildClosedCentripetalCatmullRomCubicPath(outline, 0.5);
}

/**
 * Helper to determine whether a StrokeStyle renders as a filled calligraphic outline.
 */
export function isFilledCalligraphicStyle(style: StrokeStyle, _isLive = false): boolean {
  return (
    style === 'cal-1-one-euro' ||
    style === 'cal-2-lazy-brush' ||
    // Legacy calligraphic styles transparently route to Calígrafo 1 filled outlines
    style === 'fluid' ||
    style === 'cal-3-catmull' ||
    style === 'cal-4-bspline' ||
    style === 'cal-5-post-fit'
  );
}

/**
 * Unified dispatcher for building any freehand stroke SVG path (live or committed).
 */
export function buildFreehandStrokePath(
  points: StrokePoint[],
  baseWidth: number,
  style: StrokeStyle,
  isLive = false,
  lazySmoothing = 65
): string {
  switch (style) {
    case 'cal-2-lazy-brush':
      return buildCal2LazyBrushPath(points, baseWidth, !isLive, lazySmoothing);
    case 'cal-1-one-euro':
    case 'fluid':
    case 'cal-3-catmull':
    case 'cal-4-bspline':
    case 'cal-5-post-fit':
      return buildCal1OneEuroPath(points, baseWidth, !isLive);
    case 'direct':
    case 'thin':
    case 'highlighter':
    case 'dashed':
    default:
      return buildSmoothCenterlinePath(points);
  }
}

// ============================================================================
// 6. CENTERLINE PENS (`Directo Fluido`, `Uniforme`, `Resaltador`, `Discontinuo`)
// ============================================================================

/**
 * Pure Quadratic Midpoint Centerline ("Directo Fluido"):
 * Resampling + light streamline (0.15) -> pure quadratic Bézier (`Q`) curves.
 */
export function buildDirectMidpointPath(points: StrokePoint[]): string {
  if (points.length === 0) return '';
  const resampled = resampleStrokePoints(points, MAX_RESAMPLE_STEP);
  const pts = streamlineStrokePoints(resampled, 0.15, 0.35);
  return buildMidpointQuadraticCenterline(pts);
}

/**
 * One-Euro Filtered Quadratic Midpoint Centerline (`Uniforme`, `Resaltador`, `Discontinuo`):
 * Applies One-Euro Filter (`minCutoff: 1.5`, `beta: 0.01`, `dCutoff: 1.0`) and emits
 * pure quadratic midpoint Bézier (`Q`) curves (never straight `L` polylines).
 */
export function buildSmoothCenterlinePath(points: StrokePoint[]): string {
  if (points.length === 0) return '';
  const filtered = applyOneEuroFilter(points, {
    minCutoff: 1.5,
    beta: 0.01,
    dCutoff: 1.0,
  });
  const resampled = resampleStrokePoints(filtered, MAX_RESAMPLE_STEP);
  return buildMidpointQuadraticCenterline(resampled);
}

/**
 * Builds arrowhead polygon points for a straight vector arrow from p1 to p2.
 */
export function buildArrowheadPoints(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  strokeWidth: number
): string | null {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 4) return null;

  const ux = dx / len;
  const uy = dy / len;
  const headLen = Math.min(len * 0.45, Math.max(18, strokeWidth * 3.1));
  const headHalfW = headLen * 0.56;

  const bx = x2 - ux * headLen;
  const by = y2 - uy * headLen;
  const px = -uy;
  const py = ux;

  const pLeftX = bx + px * headHalfW;
  const pLeftY = by + py * headHalfW;
  const pRightX = bx - px * headHalfW;
  const pRightY = by - py * headHalfW;

  return `${x2.toFixed(1)},${y2.toFixed(1)} ${pLeftX.toFixed(1)},${pLeftY.toFixed(1)} ${pRightX.toFixed(1)},${pRightY.toFixed(1)}`;
}

// ============================================================================
// 7. STRICTLY DAMPED VELOCITY PRESSURE & ONE-EURO TAPERED LASER
// ============================================================================

/**
 * Computes normalized pressure (0.3 .. 1.0) with strict velocity damping:
 * - Strong exponential moving average on velocity: `smoothV = prevV * 0.8 + instantV * 0.2`
 * - Maximum pressure change per sample clamped to `±0.06` to prevent sudden thinning spikes.
 */
export function computeVelocityPressure(
  prev: StrokePoint | undefined,
  x: number,
  y: number,
  t: number,
  velocityRef?: { current: number }
): number {
  if (!prev) {
    if (velocityRef) velocityRef.current = 0;
    return 0.72;
  }
  const dt = Math.max(4, t - prev.t);
  const dist = Math.hypot(x - prev.x, y - prev.y);
  const instantV = dist / dt; // logical px per ms

  const prevV =
    typeof prev.v === 'number'
      ? prev.v
      : velocityRef
        ? velocityRef.current
        : instantV;
  const smoothV = prevV * 0.8 + instantV * 0.2;
  if (velocityRef) velocityRef.current = smoothV;

  const raw = 1 - Math.min(1, smoothV / 3.4) * 0.62;
  const targetPressure = Math.max(0.3, Math.min(1, raw));

  const blended = prev.pressure * 0.75 + targetPressure * 0.25;
  const delta = Math.max(-0.06, Math.min(0.06, blended - prev.pressure));
  return Math.max(0.3, Math.min(1, prev.pressure + delta));
}

/**
 * Builds a smooth tapered SVG ribbon path for laser trails (hover or click-drag):
 * - Applies One-Euro Filter (`minCutoff: 1.5`, `beta: 0.01`)
 * - Limits per-sample radius variation so tail tapering stays progressive with zero kinks on fast turns
 * - Emits pure closed `Q ... Z` quadratic Bézier contour.
 */
export function buildTaperedLaserPath(
  points: LaserPoint[],
  maxRadius = 4.6,
  minStartRatio = 0.28
): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const p = points[0];
    const circle = buildOutlinePolygonFromSamples([{ x: p.x, y: p.y, r: maxRadius }], 6);
    return getSvgPathFromStroke(circle);
  }

  const filtered = applyOneEuroFilter(points, {
    minCutoff: 1.5,
    beta: 0.01,
    dCutoff: 1.0,
  });

  const asStroke: StrokePoint[] = filtered.map((p) => ({
    x: p.x,
    y: p.y,
    pressure: 0.75,
    t: p.t,
  }));

  const resampled = resampleStrokePoints(asStroke, MAX_RESAMPLE_STEP);
  const streamlined = streamlineStrokePoints(resampled, 0.24, 0.5);
  const n = streamlined.length;
  if (n === 0) return '';

  // Bounded progressive tail tapering with strict max radius delta per step
  const safeMinRatio = Math.max(0.28, Math.min(0.85, minStartRatio));
  const samples: { x: number; y: number; r: number }[] = [];
  const maxStepDeltaR = Math.max(0.18, maxRadius * 0.08);
  let prevR = Math.max(1.1, maxRadius * safeMinRatio);

  for (let i = 0; i < n; i++) {
    const frac = n <= 1 ? 1 : i / (n - 1);
    // Smoothstep S-curve progression avoids abrupt width changes along the tail
    const smoothFrac = frac * frac * (3 - 2 * frac);
    const targetR = Math.max(1.1, maxRadius * (safeMinRatio + (1 - safeMinRatio) * smoothFrac));
    const deltaR = Math.max(-maxStepDeltaR, Math.min(maxStepDeltaR, targetR - prevR));
    prevR = i === 0 ? targetR : prevR + deltaR;
    samples.push({
      x: streamlined[i].x,
      y: streamlined[i].y,
      r: prevR,
    });
  }

  const outline = buildOutlinePolygonFromSamples(samples, 6);
  return getSvgPathFromStroke(outline);
}

// ============================================================================
// 8. HIT-TESTING & SLIDE ANIMATION CURVES
// ============================================================================

function pointToSegmentDistance(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/**
 * Hit-tests whether a logical eraser coordinate touches any point/edge of a stroke or shape.
 */
export function hitTestStroke(stroke: Stroke, x: number, y: number, radius = 26): boolean {
  const pts = stroke.points;
  if (pts.length === 0) return false;
  const effectiveWidth =
    stroke.style === 'highlighter' ? stroke.baseWidth * 2.4 : stroke.baseWidth;
  const threshold = radius + effectiveWidth * 0.6;
  const shape = stroke.shape ?? 'freehand';

  if (shape !== 'freehand' && pts.length >= 2) {
    const a = pts[0];
    const b = pts[pts.length - 1];

    if (shape === 'line' || shape === 'arrow') {
      return pointToSegmentDistance(x, y, a.x, a.y, b.x, b.y) <= threshold;
    }

    if (shape === 'rect') {
      const minX = Math.min(a.x, b.x);
      const maxX = Math.max(a.x, b.x);
      const minY = Math.min(a.y, b.y);
      const maxY = Math.max(a.y, b.y);
      return (
        pointToSegmentDistance(x, y, minX, minY, maxX, minY) <= threshold ||
        pointToSegmentDistance(x, y, maxX, minY, maxX, maxY) <= threshold ||
        pointToSegmentDistance(x, y, maxX, maxY, minX, maxY) <= threshold ||
        pointToSegmentDistance(x, y, minX, maxY, minX, minY) <= threshold
      );
    }

    if (shape === 'ellipse') {
      const cx = (a.x + b.x) * 0.5;
      const cy = (a.y + b.y) * 0.5;
      const rx = Math.max(4, Math.abs(b.x - a.x) * 0.5);
      const ry = Math.max(4, Math.abs(b.y - a.y) * 0.5);
      const nx = (x - cx) / rx;
      const ny = (y - cy) / ry;
      const normDist = Math.hypot(nx, ny);
      const avgR = (rx + ry) * 0.5;
      return Math.abs(normDist - 1) * avgR <= threshold;
    }
  }

  for (let i = 0; i < pts.length; i++) {
    if (Math.hypot(pts[i].x - x, pts[i].y - y) <= threshold) {
      return true;
    }
    if (i > 0) {
      if (
        pointToSegmentDistance(x, y, pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y) <= threshold
      ) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Evaluates a cubic-bezier(0.22, 1, 0.36, 1) Slow In / Slow Out curve for t in [0, 1].
 */
export function easeSlowInSlowOut(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped === 0 || clamped === 1) return clamped;

  const p1x = 0.22;
  const p1y = 1.0;
  const p2x = 0.36;
  const p2y = 1.0;

  let u = clamped;
  for (let i = 0; i < 6; i++) {
    const inv = 1 - u;
    const x = 3 * inv * inv * u * p1x + 3 * inv * u * u * p2x + u * u * u;
    const dx =
      3 * inv * inv * p1x +
      6 * inv * u * (p2x - p1x) +
      3 * u * u * (1 - p2x);
    if (Math.abs(dx) < 1e-6) break;
    u = Math.max(0, Math.min(1, u - (x - clamped) / dx));
  }

  const inv = 1 - u;
  return 3 * inv * inv * u * p1y + 3 * inv * u * u * p2y + u * u * u;
}

/**
 * Critically-damped spring curve with subtle organic settle for 'spring' animation mode.
 */
export function easeSpring(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped === 0 || clamped === 1) return clamped;
  return 1 - Math.exp(-6.5 * clamped) * Math.cos(8.2 * clamped);
}

/**
 * Evaluates the chosen per-slide animation curve.
 */
export function evaluateAnimationCurve(t: number, curve: AnimationCurve): number {
  const clamped = Math.max(0, Math.min(1, t));
  switch (curve) {
    case 'none':
      return 1;
    case 'linear':
      return clamped;
    case 'spring':
      return easeSpring(clamped);
    case 'smooth':
    default:
      return easeSlowInSlowOut(clamped);
  }
}
