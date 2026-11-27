import React, { useMemo } from 'react';

interface Wireframe3DProjectionProps {
  /** 0 .. 100 maps deterministically to 0° .. 360° full rotation */
  angleProgress: number;
  solidType?: 'icosahedron' | 'octa-cube';
  accentColor?: string;
}

type Vec3 = [number, number, number];

// Unit Icosahedron vertices & edges
const PHI = (1 + Math.sqrt(5)) / 2;
const RAW_ICO_VERTS: Vec3[] = [
  [-1, PHI, 0],
  [1, PHI, 0],
  [-1, -PHI, 0],
  [1, -PHI, 0],
  [0, -1, PHI],
  [0, 1, PHI],
  [0, -1, -PHI],
  [0, 1, -PHI],
  [PHI, 0, -1],
  [PHI, 0, 1],
  [-PHI, 0, -1],
  [-PHI, 0, 1],
];

const ICO_VERTS: Vec3[] = RAW_ICO_VERTS.map(([x, y, z]) => {
  const len = Math.hypot(x, y, z);
  return [x / len, y / len, z / len];
});

const ICO_EDGES: [number, number][] = [];
for (let i = 0; i < ICO_VERTS.length; i++) {
  for (let j = i + 1; j < ICO_VERTS.length; j++) {
    const d = Math.hypot(
      ICO_VERTS[i][0] - ICO_VERTS[j][0],
      ICO_VERTS[i][1] - ICO_VERTS[j][1],
      ICO_VERTS[i][2] - ICO_VERTS[j][2]
    );
    if (d < 1.12) {
      ICO_EDGES.push([i, j]);
    }
  }
}

// Inner octahedron for dual-shell architectural depth
const OCTA_VERTS: Vec3[] = [
  [0.54, 0, 0],
  [-0.54, 0, 0],
  [0, 0.54, 0],
  [0, -0.54, 0],
  [0, 0, 0.54],
  [0, 0, -0.54],
];

const OCTA_EDGES: [number, number][] = [
  [0, 2],
  [0, 3],
  [0, 4],
  [0, 5],
  [1, 2],
  [1, 3],
  [1, 4],
  [1, 5],
  [2, 4],
  [4, 3],
  [3, 5],
  [5, 2],
];

// Cube vertices & edges for octa-cube variant
const CUBE_VERTS: Vec3[] = [
  [-0.78, -0.78, -0.78],
  [0.78, -0.78, -0.78],
  [0.78, 0.78, -0.78],
  [-0.78, 0.78, -0.78],
  [-0.78, -0.78, 0.78],
  [0.78, -0.78, 0.78],
  [0.78, 0.78, 0.78],
  [-0.78, 0.78, 0.78],
];

const CUBE_EDGES: [number, number][] = [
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
];

function rotatePoint([x, y, z]: Vec3, rx: number, ry: number, rz: number): Vec3 {
  // Rotate Y
  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);
  const x1 = x * cosY + z * sinY;
  const z1 = -x * sinY + z * cosY;

  // Rotate X
  const cosX = Math.cos(rx);
  const sinX = Math.sin(rx);
  const y2 = y * cosX - z1 * sinX;
  const z2 = y * sinX + z1 * cosX;

  // Rotate Z
  const cosZ = Math.cos(rz);
  const sinZ = Math.sin(rz);
  const x3 = x1 * cosZ - y2 * sinZ;
  const y3 = x1 * sinZ + y2 * cosZ;

  return [x3, y3, z2];
}

function projectPoint([x, y, z]: Vec3, cx: number, cy: number, scale: number) {
  const fov = 3.6;
  const perspective = fov / (fov - z);
  return {
    px: cx + x * scale * perspective,
    py: cy - y * scale * perspective,
    depth: (z + 1.2) / 2.4, // 0 (back) .. 1 (front)
  };
}

/**
 * Deterministic 3D Wireframe Geometric Object rendered in pure SVG as a function of angleProgress (0..100).
 * Crisp at any zoom level and freezes cleanly at exact pdfKeyframe in @media print.
 */
export const Wireframe3DProjection: React.FC<Wireframe3DProjectionProps> = ({
  angleProgress,
  solidType = 'icosahedron',
  accentColor,
}) => {
  const norm = ((angleProgress % 100) + 100) % 100;
  const theta = (norm / 100) * Math.PI * 2;
  const rx = 0.42 + Math.sin(theta) * 0.28;
  const ry = theta;
  const rz = Math.cos(theta) * 0.14;

  const { outerEdges, outerNodes, innerEdges, orbitalRing } = useMemo(() => {
    const cx = 320;
    const cy = 280;
    const scale = 195;

    const verts = solidType === 'octa-cube' ? CUBE_VERTS : ICO_VERTS;
    const edges = solidType === 'octa-cube' ? CUBE_EDGES : ICO_EDGES;

    const projOuter = verts.map((v) => projectPoint(rotatePoint(v, rx, ry, rz), cx, cy, scale));
    const projInner = OCTA_VERTS.map((v) =>
      projectPoint(rotatePoint(v, -rx * 1.1, -ry * 1.5, rz), cx, cy, scale)
    );

    const oEdges = edges
      .map(([a, b]) => {
        const p1 = projOuter[a];
        const p2 = projOuter[b];
        return {
          x1: p1.px,
          y1: p1.py,
          x2: p2.px,
          y2: p2.py,
          depth: (p1.depth + p2.depth) * 0.5,
        };
      })
      .sort((a, b) => a.depth - b.depth);

    const iEdges = OCTA_EDGES.map(([a, b]) => {
      const p1 = projInner[a];
      const p2 = projInner[b];
      return {
        x1: p1.px,
        y1: p1.py,
        x2: p2.px,
        y2: p2.py,
        depth: (p1.depth + p2.depth) * 0.5,
      };
    }).sort((a, b) => a.depth - b.depth);

    // Subtle equatorial orbital ring rotating with the polyhedron
    const ringPts: string[] = [];
    const ringSteps = 48;
    for (let i = 0; i <= ringSteps; i++) {
      const a = (i / ringSteps) * Math.PI * 2;
      const pt = projectPoint(
        rotatePoint([Math.cos(a) * 1.24, 0, Math.sin(a) * 1.24], rx, ry * 0.5, rz),
        cx,
        cy,
        scale
      );
      ringPts.push(`${i === 0 ? 'M' : 'L'} ${pt.px.toFixed(1)} ${pt.py.toFixed(1)}`);
    }

    return {
      outerEdges: oEdges,
      outerNodes: projOuter,
      innerEdges: iEdges,
      orbitalRing: ringPts.join(' ') + ' Z',
    };
  }, [rx, ry, rz, solidType]);

  const accent = accentColor || 'var(--accent)';
  const deg = Math.round((norm / 100) * 360) % 360;

  return (
    <svg
      viewBox="0 0 640 560"
      className="w-full h-full"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`Proyección geométrica 3D en ángulo ${deg} grados`}
    >
      {/* Subtle architectural reference crosshair */}
      <line
        x1="44"
        y1="280"
        x2="596"
        y2="280"
        stroke="var(--slide-border)"
        strokeWidth="1.2"
        strokeDasharray="6 8"
      />
      <line
        x1="320"
        y1="36"
        x2="320"
        y2="524"
        stroke="var(--slide-border)"
        strokeWidth="1.2"
        strokeDasharray="6 8"
      />

      {/* Orbital equatorial ring */}
      <path
        d={orbitalRing}
        fill="none"
        stroke={accent}
        strokeWidth="1.6"
        strokeOpacity="0.34"
        strokeDasharray="8 6"
      />

      {/* Inner core octahedron (accent) */}
      {innerEdges.map((e, idx) => (
        <line
          key={`in-${idx}`}
          x1={e.x1}
          y1={e.y1}
          x2={e.x2}
          y2={e.y2}
          stroke={accent}
          strokeWidth={1.6 + e.depth * 1.4}
          strokeOpacity={0.28 + e.depth * 0.65}
          strokeLinecap="round"
        />
      ))}

      {/* Outer polyhedron wireframe edges */}
      {outerEdges.map((e, idx) => (
        <line
          key={`out-${idx}`}
          x1={e.x1}
          y1={e.y1}
          x2={e.x2}
          y2={e.y2}
          stroke="var(--slide-text-primary)"
          strokeWidth={1.5 + e.depth * 2.2}
          strokeOpacity={0.22 + e.depth * 0.72}
          strokeLinecap="round"
        />
      ))}

      {/* Vertex nodes */}
      {outerNodes.map((n, idx) => (
        <circle
          key={`v-${idx}`}
          cx={n.px}
          cy={n.py}
          r={3.2 + n.depth * 3.4}
          fill={n.depth > 0.56 ? accent : 'var(--slide-surface)'}
          stroke="var(--slide-text-primary)"
          strokeWidth="1.5"
          opacity={0.45 + n.depth * 0.55}
        />
      ))}

      {/* Minimal angle readout anchored cleanly inside lower frame */}
      <text
        x="320"
        y="542"
        textAnchor="middle"
        fill="var(--slide-text-muted)"
        fontSize="17"
        fontFamily="var(--font-mono)"
      >
        θ = {String(deg).padStart(3, '0')}° · proyección determinista
      </text>
    </svg>
  );
};
