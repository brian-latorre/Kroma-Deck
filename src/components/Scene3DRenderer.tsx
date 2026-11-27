import React, { useMemo } from 'react';
import {
  Scene3DCamera,
  Scene3DConfig,
  Scene3DKeyframe,
  Scene3DObject,
  Scene3DStyle,
  Vec3,
} from '../types/presentation';

export const DEFAULT_SCENE_3D_CONFIG: Scene3DConfig = {
  camera: {
    distance: 6.2,
    fov: 52,
    pitch: 24,
    yaw: 34,
  },
  autoOrbit: true,
  style: {
    stroke: 'var(--text-primary)',
    accent: 'var(--accent)',
    fill: 'var(--bg-surface)',
    textColor: 'var(--text-primary)',
    strokeWidth: 2,
  },
  objects: [
    {
      id: 'floor',
      type: 'grid-plane',
      position: [0, -1.35, 0],
      size: 4.8,
      divisions: 8,
      opacity: 0.42,
    },
    {
      id: 'basis',
      type: 'axes',
      position: [0, -1.35, 0],
      size: 2.2,
      opacity: 0.88,
    },
    {
      id: 'vector-box',
      type: 'cube',
      label: 'Tensor A',
      position: [-1.05, 0.1, 0],
      rotation: [12, 20, 0],
      scale: 0.95,
      size: 1.25,
      highlighted: true,
      opacity: 1,
    },
    {
      id: 'pyramid',
      type: 'custom-mesh',
      label: 'Proyección',
      position: [1.15, 0.05, 0],
      rotation: [0, -15, 0],
      scale: 1,
      opacity: 0.95,
      vertices: [
        [0, 1.05, 0],
        [-0.78, -0.65, -0.78],
        [0.78, -0.65, -0.78],
        [0.78, -0.65, 0.78],
        [-0.78, -0.65, 0.78],
      ],
      edges: [
        [0, 1],
        [0, 2],
        [0, 3],
        [0, 4],
        [1, 2],
        [2, 3],
        [3, 4],
        [4, 1],
      ],
      labels: [
        { text: 'v₀', pos: [0, 1.25, 0], color: 'var(--accent-secondary)' },
      ],
    },
  ],
  keyframes: [
    {
      progress: 0,
      objects: {
        'vector-box': { position: [-1.15, 0.0, 0], rotation: [0, 0, 0], scale: 0.9, highlighted: true },
        pyramid: { position: [1.15, 0.0, 0], rotation: [0, 0, 0], scale: 0.9, opacity: 0.85 },
      },
    },
    {
      progress: 50,
      objects: {
        'vector-box': { position: [-0.85, 0.45, 0.25], rotation: [35, 180, 15], scale: 1.08, highlighted: true },
        pyramid: { position: [0.95, 0.35, -0.25], rotation: [20, -160, 0], scale: 1.05, highlighted: true, opacity: 1 },
      },
    },
    {
      progress: 100,
      objects: {
        'vector-box': { position: [-1.15, 0.0, 0], rotation: [0, 360, 0], scale: 0.95, highlighted: true },
        pyramid: { position: [1.15, 0.0, 0], rotation: [0, -360, 0], scale: 1.0, opacity: 0.95 },
      },
    },
  ],
};

interface Scene3DRendererProps {
  config?: Scene3DConfig;
  progress: number; // 0 .. 100
  isLoopActive?: boolean;
  accentOverride?: string;
}

const DEG_TO_RAD = Math.PI / 180;

function resolveTokenColor(raw?: string, fallback = 'var(--slide-text-primary)'): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  // Map shorthand tokens used by AI prompts to concrete slide theme vars
  if (trimmed === 'var(--text-primary)') return 'var(--slide-text-primary)';
  if (trimmed === 'var(--text-secondary)') return 'var(--slide-text-secondary)';
  if (trimmed === 'var(--bg-surface)') return 'var(--slide-surface)';
  if (trimmed === 'var(--bg-canvas)') return 'var(--slide-bg)';
  if (trimmed === 'var(--border-strong)') return 'var(--slide-border-strong)';
  return trimmed;
}

function normalizeVec3(v: Vec3 | undefined, fallback: Vec3): Vec3 {
  if (!Array.isArray(v) || v.length < 3) return fallback;
  return [
    Number.isFinite(v[0]) ? v[0] : fallback[0],
    Number.isFinite(v[1]) ? v[1] : fallback[1],
    Number.isFinite(v[2]) ? v[2] : fallback[2],
  ];
}

function normalizeScale(s: Vec3 | number | undefined): Vec3 {
  if (typeof s === 'number' && Number.isFinite(s)) return [s, s, s];
  if (Array.isArray(s) && s.length >= 3) return normalizeVec3(s, [1, 1, 1]);
  return [1, 1, 1];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function rotateXYZ([x, y, z]: Vec3, rxDeg: number, ryDeg: number, rzDeg: number): Vec3 {
  const rx = rxDeg * DEG_TO_RAD;
  const ry = ryDeg * DEG_TO_RAD;
  const rz = rzDeg * DEG_TO_RAD;

  // X
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const y1 = y * cx - z * sx;
  const z1 = y * sx + z * cx;

  // Y
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const x2 = x * cy + z1 * sy;
  const z2 = -x * sy + z1 * cy;

  // Z
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  const x3 = x2 * cz - y1 * sz;
  const y3 = x2 * sz + y1 * cz;

  return [x3, y3, z2];
}

interface RawGeometry {
  vertices: Vec3[];
  edges: [number, number][];
  labels: { text: string; pos: Vec3; color?: string }[];
  edgeColors?: (string | undefined)[];
}

function buildPrimitiveGeometry(obj: Scene3DObject): RawGeometry {
  switch (obj.type) {
    case 'cube': {
      const h = (obj.size ?? 1.3) * 0.5;
      return {
        vertices: [
          [-h, -h, -h],
          [h, -h, -h],
          [h, h, -h],
          [-h, h, -h],
          [-h, -h, h],
          [h, -h, h],
          [h, h, h],
          [-h, h, h],
        ],
        edges: [
          [0, 1],
          [1, 2],
          [2, 3],
          [3, 0],
          [4, 5],
          [5, 6],
          [6, 7],
          [7, 4],
          [0, 4],
          [1, 5],
          [2, 6],
          [3, 7],
        ],
        labels: obj.labels ?? [],
      };
    }

    case 'sphere': {
      const r = obj.radius ?? (obj.size ? obj.size * 0.5 : 0.9);
      const segs = Math.max(6, Math.min(20, obj.segments ?? 12));
      const rings = Math.max(4, Math.min(12, Math.floor(segs / 2)));
      const vertices: Vec3[] = [];
      const edges: [number, number][] = [];

      // Latitude rings
      for (let lat = 1; lat < rings; lat++) {
        const phi = (lat / rings) * Math.PI - Math.PI / 2;
        const y = Math.sin(phi) * r;
        const ringR = Math.cos(phi) * r;
        const baseIdx = vertices.length;
        for (let lon = 0; lon < segs; lon++) {
          const theta = (lon / segs) * Math.PI * 2;
          vertices.push([Math.cos(theta) * ringR, y, Math.sin(theta) * ringR]);
        }
        for (let lon = 0; lon < segs; lon++) {
          edges.push([baseIdx + lon, baseIdx + ((lon + 1) % segs)]);
        }
      }

      // Poles + meridians
      const southIdx = vertices.length;
      vertices.push([0, -r, 0]);
      const northIdx = vertices.length;
      vertices.push([0, r, 0]);

      const meridianStep = Math.max(1, Math.floor(segs / 6));
      for (let lon = 0; lon < segs; lon += meridianStep) {
        if (rings > 1) {
          edges.push([southIdx, lon]);
          for (let lat = 0; lat < rings - 2; lat++) {
            edges.push([lat * segs + lon, (lat + 1) * segs + lon]);
          }
          edges.push([(rings - 2) * segs + lon, northIdx]);
        }
      }

      return { vertices, edges, labels: obj.labels ?? [] };
    }

    case 'cylinder': {
      const r = obj.radius ?? 0.68;
      const halfH = (obj.height ?? obj.size ?? 1.5) * 0.5;
      const segs = Math.max(6, Math.min(24, obj.segments ?? 12));
      const vertices: Vec3[] = [];
      const edges: [number, number][] = [];

      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        vertices.push([Math.cos(a) * r, -halfH, Math.sin(a) * r]);
      }
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        vertices.push([Math.cos(a) * r, halfH, Math.sin(a) * r]);
      }
      for (let i = 0; i < segs; i++) {
        const next = (i + 1) % segs;
        edges.push([i, next]); // bottom ring
        edges.push([segs + i, segs + next]); // top ring
        if (i % Math.max(1, Math.floor(segs / 6)) === 0) {
          edges.push([i, segs + i]); // vertical rib
        }
      }

      return { vertices, edges, labels: obj.labels ?? [] };
    }

    case 'axes': {
      const s = obj.size ?? 2.0;
      return {
        vertices: [
          [0, 0, 0],
          [s, 0, 0],
          [0, s, 0],
          [0, 0, s],
        ],
        edges: [
          [0, 1],
          [0, 2],
          [0, 3],
        ],
        edgeColors: ['var(--accent)', 'var(--accent-secondary)', 'var(--slide-text-primary)'],
        labels: [
          { text: 'X', pos: [s * 1.12, 0, 0], color: 'var(--accent)' },
          { text: 'Y', pos: [0, s * 1.12, 0], color: 'var(--accent-secondary)' },
          { text: 'Z', pos: [0, 0, s * 1.12], color: 'var(--slide-text-primary)' },
          ...(obj.labels ?? []),
        ],
      };
    }

    case 'grid-plane': {
      const s = obj.size ?? 4.4;
      const divs = Math.max(2, Math.min(20, obj.divisions ?? 8));
      const half = s * 0.5;
      const vertices: Vec3[] = [];
      const edges: [number, number][] = [];

      for (let i = 0; i <= divs; i++) {
        const t = -half + (i / divs) * s;
        const a = vertices.length;
        vertices.push([t, 0, -half], [t, 0, half]);
        edges.push([a, a + 1]);

        const b = vertices.length;
        vertices.push([-half, 0, t], [half, 0, t]);
        edges.push([b, b + 1]);
      }

      return { vertices, edges, labels: obj.labels ?? [] };
    }

    case 'custom-mesh': {
      const vertices = Array.isArray(obj.vertices)
        ? obj.vertices.map((v) => normalizeVec3(v, [0, 0, 0]))
        : [];
      const edges: [number, number][] = Array.isArray(obj.edges)
        ? obj.edges.filter(
            (e): e is [number, number] =>
              Array.isArray(e) &&
              e.length >= 2 &&
              e[0] >= 0 &&
              e[1] >= 0 &&
              e[0] < vertices.length &&
              e[1] < vertices.length
          )
        : [];
      return {
        vertices,
        edges,
        labels: Array.isArray(obj.labels) ? obj.labels : [],
      };
    }
  }
}

interface EvaluatedObjectState {
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
  opacity: number;
  highlighted: boolean;
}

function evaluateObjectAtProgress(
  obj: Scene3DObject,
  keyframes: Scene3DKeyframe[],
  progress: number
): EvaluatedObjectState {
  const base: EvaluatedObjectState = {
    position: normalizeVec3(obj.position, [0, 0, 0]),
    rotation: normalizeVec3(obj.rotation, [0, 0, 0]),
    scale: normalizeScale(obj.scale),
    opacity: typeof obj.opacity === 'number' && Number.isFinite(obj.opacity) ? obj.opacity : 1,
    highlighted: Boolean(obj.highlighted),
  };

  const relevant = keyframes
    .filter((kf) => kf.objects && kf.objects[obj.id] !== undefined)
    .sort((a, b) => a.progress - b.progress);

  if (relevant.length === 0) return base;

  const toState = (kf: Scene3DKeyframe): EvaluatedObjectState => {
    const patch = kf.objects[obj.id];
    return {
      position: patch.position ? normalizeVec3(patch.position, base.position) : base.position,
      rotation: patch.rotation ? normalizeVec3(patch.rotation, base.rotation) : base.rotation,
      scale: patch.scale !== undefined ? normalizeScale(patch.scale) : base.scale,
      opacity:
        typeof patch.opacity === 'number' && Number.isFinite(patch.opacity)
          ? patch.opacity
          : base.opacity,
      highlighted:
        patch.highlighted !== undefined ? Boolean(patch.highlighted) : base.highlighted,
    };
  };

  if (progress <= relevant[0].progress) return toState(relevant[0]);
  if (progress >= relevant[relevant.length - 1].progress) {
    return toState(relevant[relevant.length - 1]);
  }

  for (let i = 0; i < relevant.length - 1; i++) {
    const kA = relevant[i];
    const kB = relevant[i + 1];
    if (progress >= kA.progress && progress <= kB.progress) {
      const span = Math.max(0.0001, kB.progress - kA.progress);
      const t = (progress - kA.progress) / span;
      const sA = toState(kA);
      const sB = toState(kB);
      return {
        position: lerpVec3(sA.position, sB.position, t),
        rotation: lerpVec3(sA.rotation, sB.rotation, t),
        scale: lerpVec3(sA.scale, sB.scale, t),
        opacity: lerp(sA.opacity, sB.opacity, t),
        highlighted: t < 0.5 ? sA.highlighted : sB.highlighted,
      };
    }
  }

  return base;
}

function evaluateCameraAtProgress(
  baseCam: Scene3DCamera | undefined,
  keyframes: Scene3DKeyframe[],
  progress: number,
  autoOrbit: boolean
): Required<Scene3DCamera> {
  const base: Required<Scene3DCamera> = {
    distance: Math.max(1.8, baseCam?.distance ?? 6.2),
    fov: Math.max(20, Math.min(120, baseCam?.fov ?? 52)),
    pitch: baseCam?.pitch ?? 24,
    yaw: baseCam?.yaw ?? 34,
  };

  const camKfs = keyframes
    .filter((kf) => kf.camera !== undefined)
    .sort((a, b) => a.progress - b.progress);

  let resolved = { ...base };
  if (camKfs.length === 1) {
    resolved = { ...resolved, ...camKfs[0].camera };
  } else if (camKfs.length > 1) {
    if (progress <= camKfs[0].progress) {
      resolved = { ...resolved, ...camKfs[0].camera };
    } else if (progress >= camKfs[camKfs.length - 1].progress) {
      resolved = { ...resolved, ...camKfs[camKfs.length - 1].camera };
    } else {
      for (let i = 0; i < camKfs.length - 1; i++) {
        const a = camKfs[i];
        const b = camKfs[i + 1];
        if (progress >= a.progress && progress <= b.progress) {
          const t = (progress - a.progress) / Math.max(0.0001, b.progress - a.progress);
          resolved = {
            distance: lerp(a.camera?.distance ?? base.distance, b.camera?.distance ?? base.distance, t),
            fov: lerp(a.camera?.fov ?? base.fov, b.camera?.fov ?? base.fov, t),
            pitch: lerp(a.camera?.pitch ?? base.pitch, b.camera?.pitch ?? base.pitch, t),
            yaw: lerp(a.camera?.yaw ?? base.yaw, b.camera?.yaw ?? base.yaw, t),
          };
          break;
        }
      }
    }
  }

  if (autoOrbit && camKfs.length === 0) {
    resolved.yaw += (progress / 100) * 360;
  }

  return resolved;
}

interface ProjectedSegment {
  key: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  depth: number;
  stroke: string;
  strokeWidth: number;
  opacity: number;
  dashed?: boolean;
}

interface ProjectedNode {
  key: string;
  x: number;
  y: number;
  depth: number;
  r: number;
  fill: string;
  stroke: string;
  opacity: number;
}

interface ProjectedText {
  key: string;
  x: number;
  y: number;
  depth: number;
  text: string;
  color: string;
  opacity: number;
  bold: boolean;
}

/**
 * Deterministic declarative 3D scene renderer projecting primitives and custom meshes to crisp SVG.
 * Responds identically to loop mode, Shift + Wheel scrubbing, step-by-step keyframes, and exact pdfKeyframe print.
 */
export const Scene3DRenderer: React.FC<Scene3DRendererProps> = ({
  config,
  progress,
  isLoopActive = false,
  accentOverride,
}) => {
  const safeConfig = config && Array.isArray(config.objects) ? config : DEFAULT_SCENE_3D_CONFIG;
  const normProgress = Math.max(0, Math.min(100, Number.isFinite(progress) ? progress : 0));

  const viewW = 900;
  const viewH = 560;
  const cx = viewW / 2;
  const cy = viewH / 2;

  const { segments, nodes, labels, cameraSummary } = useMemo(() => {
    const keyframes = Array.isArray(safeConfig.keyframes) ? safeConfig.keyframes : [];
    const shouldOrbit =
      safeConfig.autoOrbit !== undefined ? safeConfig.autoOrbit : keyframes.length === 0 || isLoopActive;
    const cam = evaluateCameraAtProgress(safeConfig.camera, keyframes, normProgress, shouldOrbit);

    const focal = (viewH * 0.5) / Math.tan((cam.fov * DEG_TO_RAD) * 0.5);
    const camPitchRad = cam.pitch * DEG_TO_RAD;
    const camYawRad = cam.yaw * DEG_TO_RAD;
    const cosY = Math.cos(camYawRad);
    const sinY = Math.sin(camYawRad);
    const cosP = Math.cos(camPitchRad);
    const sinP = Math.sin(camPitchRad);

    const projectWorld = ([wx, wy, wz]: Vec3) => {
      // Camera orbit transform (world -> view space)
      const x1 = wx * cosY - wz * sinY;
      const z1 = wx * sinY + wz * cosY;

      const y2 = wy * cosP - z1 * sinP;
      const z2 = wy * sinP + z1 * cosP;

      const camZ = cam.distance - z2;
      const safeZ = Math.max(0.35, camZ);
      const px = cx + (x1 * focal) / safeZ;
      const py = cy - (y2 * focal) / safeZ;
      const depth = Math.max(0, Math.min(1, (z2 + 3.5) / 7));

      return { px, py, z2, depth };
    };

    const sceneStyle: Scene3DStyle = safeConfig.style ?? {};
    const defaultStroke = resolveTokenColor(sceneStyle.stroke, 'var(--slide-text-primary)');
    const defaultAccent = resolveTokenColor(
      accentOverride || sceneStyle.accent,
      'var(--accent)'
    );
    const defaultFill = resolveTokenColor(sceneStyle.fill, 'var(--slide-surface)');
    const defaultText = resolveTokenColor(sceneStyle.textColor, 'var(--slide-text-primary)');
    const defaultStrokeWidth = sceneStyle.strokeWidth ?? 2;

    const allSegments: ProjectedSegment[] = [];
    const allNodes: ProjectedNode[] = [];
    const allLabels: ProjectedText[] = [];

    for (const obj of safeConfig.objects) {
      const geom = buildPrimitiveGeometry(obj);
      const st = evaluateObjectAtProgress(obj, keyframes, normProgress);
      if (st.opacity <= 0.01) continue;

      const objStyle = obj.style ?? {};
      const objStroke = st.highlighted
        ? resolveTokenColor(objStyle.accent, defaultAccent)
        : resolveTokenColor(objStyle.stroke, defaultStroke);
      const objFill = resolveTokenColor(objStyle.fill, defaultFill);
      const objTextColor = resolveTokenColor(objStyle.textColor, defaultText);
      const baseW = objStyle.strokeWidth ?? defaultStrokeWidth;

      const transformPoint = (local: Vec3): Vec3 => {
        const scaled: Vec3 = [
          local[0] * st.scale[0],
          local[1] * st.scale[1],
          local[2] * st.scale[2],
        ];
        const rot = rotateXYZ(scaled, st.rotation[0], st.rotation[1], st.rotation[2]);
        return [rot[0] + st.position[0], rot[1] + st.position[1], rot[2] + st.position[2]];
      };

      const projectedVerts = geom.vertices.map((v) => projectWorld(transformPoint(v)));

      geom.edges.forEach(([iA, iB], eIdx) => {
        const pA = projectedVerts[iA];
        const pB = projectedVerts[iB];
        if (!pA || !pB) return;
        const depth = (pA.depth + pB.depth) * 0.5;
        const edgeCol = geom.edgeColors?.[eIdx]
          ? resolveTokenColor(geom.edgeColors[eIdx], objStroke)
          : objStroke;

        allSegments.push({
          key: `${obj.id}-e-${eIdx}`,
          x1: pA.px,
          y1: pA.py,
          x2: pB.px,
          y2: pB.py,
          depth,
          stroke: edgeCol,
          strokeWidth:
            obj.type === 'grid-plane'
              ? 1.15
              : baseW * (st.highlighted ? 1.25 : 0.85) * (0.65 + depth * 0.6),
          opacity: st.opacity * (obj.type === 'grid-plane' ? 0.55 : 0.35 + depth * 0.65),
          dashed: obj.type === 'grid-plane',
        });
      });

      // Render crisp vertex dots for cubes and custom meshes
      if (obj.type === 'cube' || obj.type === 'custom-mesh') {
        projectedVerts.forEach((p, vIdx) => {
          allNodes.push({
            key: `${obj.id}-v-${vIdx}`,
            x: p.px,
            y: p.py,
            depth: p.depth,
            r: (st.highlighted ? 3.4 : 2.6) + p.depth * 2.2,
            fill: st.highlighted && p.depth > 0.5 ? objStroke : objFill,
            stroke: objStroke,
            opacity: st.opacity * (0.45 + p.depth * 0.55),
          });
        });
      }

      // Per-vertex or custom labels
      geom.labels.forEach((lbl, lIdx) => {
        const pt = projectWorld(transformPoint(normalizeVec3(lbl.pos, [0, 0, 0])));
        allLabels.push({
          key: `${obj.id}-lbl-${lIdx}`,
          x: pt.px,
          y: pt.py,
          depth: pt.depth,
          text: lbl.text,
          color: resolveTokenColor(lbl.color, st.highlighted ? objStroke : objTextColor),
          opacity: st.opacity * Math.max(0.45, pt.depth),
          bold: obj.type === 'axes' || st.highlighted,
        });
      });

      // Optional object-level floating caption above center
      if (obj.label) {
        const anchor = projectWorld([st.position[0], st.position[1] + 1.15, st.position[2]]);
        allLabels.push({
          key: `${obj.id}-objlabel`,
          x: anchor.px,
          y: anchor.py,
          depth: anchor.depth + 0.05,
          text: obj.label,
          color: st.highlighted ? objStroke : objTextColor,
          opacity: st.opacity,
          bold: st.highlighted,
        });
      }
    }

    allSegments.sort((a, b) => a.depth - b.depth);
    allNodes.sort((a, b) => a.depth - b.depth);
    allLabels.sort((a, b) => a.depth - b.depth);

    const yawDeg = ((Math.round(cam.yaw) % 360) + 360) % 360;
    return {
      segments: allSegments,
      nodes: allNodes,
      labels: allLabels,
      cameraSummary: `yaw ${String(yawDeg).padStart(3, '0')}° · pitch ${Math.round(cam.pitch)}° · fov ${Math.round(cam.fov)}°`,
    };
  }, [safeConfig, normProgress, isLoopActive, accentOverride, cx, cy]);

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      className="w-full h-full block"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`Escena 3D declarativa (${cameraSummary})`}
    >
      {segments.map((seg) => (
        <line
          key={seg.key}
          x1={seg.x1}
          y1={seg.y1}
          x2={seg.x2}
          y2={seg.y2}
          stroke={seg.stroke}
          strokeWidth={seg.strokeWidth}
          strokeOpacity={seg.opacity}
          strokeDasharray={seg.dashed ? '4 5' : undefined}
          strokeLinecap="round"
        />
      ))}

      {nodes.map((n) => (
        <circle
          key={n.key}
          cx={n.x}
          cy={n.y}
          r={n.r}
          fill={n.fill}
          stroke={n.stroke}
          strokeWidth="1.5"
          opacity={n.opacity}
        />
      ))}

      {labels.map((lbl) => (
        <text
          key={lbl.key}
          x={lbl.x}
          y={lbl.y}
          textAnchor="middle"
          fill={lbl.color}
          opacity={lbl.opacity}
          fontSize={lbl.bold ? 20 : 18}
          fontFamily="var(--font-mono)"
          fontWeight={lbl.bold ? 700 : 500}
        >
          {lbl.text}
        </text>
      ))}
    </svg>
  );
};
