import React, { useId, useMemo } from 'react';
import { easeSlowInSlowOut } from './drawingEngine';

const ALLOWED_SVG_TAGS = new Set([
  'svg',
  'g',
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
  'text',
  'tspan',
  'defs',
  'lineargradient',
  'radialgradient',
  'stop',
  'marker',
  'clippath',
  'mask',
  'pattern',
  'filter',
  'fegaussianblur',
  'fedropshadow',
  'fecolormatrix',
  'feoffset',
  'femerge',
  'femergenode',
  'symbol',
  'use',
  'title',
  'desc',
]);

const SVG_TAG_CASE_MAP: Record<string, string> = {
  lineargradient: 'linearGradient',
  radialgradient: 'radialGradient',
  clippath: 'clipPath',
  fegaussianblur: 'feGaussianBlur',
  fedropshadow: 'feDropShadow',
  fecolormatrix: 'feColorMatrix',
  feoffset: 'feOffset',
  femerge: 'feMerge',
  femergenode: 'feMergeNode',
};

const ALLOWED_SVG_ATTRS = new Set([
  'viewbox',
  'preserveaspectratio',
  'width',
  'height',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'fx',
  'fy',
  'fr',
  'd',
  'points',
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-opacity',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'opacity',
  'transform',
  'font-size',
  'font-family',
  'font-weight',
  'font-style',
  'letter-spacing',
  'text-anchor',
  'dominant-baseline',
  'dx',
  'dy',
  'id',
  'offset',
  'stop-color',
  'stop-opacity',
  'gradientunits',
  'gradienttransform',
  'spreadmethod',
  'patternunits',
  'patterncontentunits',
  'patterntransform',
  'clippathunits',
  'maskunits',
  'maskcontentunits',
  'mask',
  'filter',
  'filterunits',
  'stddeviation',
  'flood-color',
  'flood-opacity',
  'in',
  'in2',
  'result',
  'mode',
  'values',
  'type',
  'href',
  'xlink:href',
  'markerwidth',
  'markerheight',
  'markerunits',
  'refx',
  'refy',
  'orient',
  'marker-end',
  'marker-start',
  'marker-mid',
  'clip-path',
  'pathlength',
  'vector-effect',
  'paint-order',
  'shape-rendering',
  'role',
  'aria-label',
  'data-reveal',
  'data-step',
]);

const REACT_ATTR_MAP: Record<string, string> = {
  viewbox: 'viewBox',
  preserveaspectratio: 'preserveAspectRatio',
  'fill-opacity': 'fillOpacity',
  'fill-rule': 'fillRule',
  'stroke-width': 'strokeWidth',
  'stroke-opacity': 'strokeOpacity',
  'stroke-dasharray': 'strokeDasharray',
  'stroke-dashoffset': 'strokeDashoffset',
  'stroke-linecap': 'strokeLinecap',
  'stroke-linejoin': 'strokeLinejoin',
  'stroke-miterlimit': 'strokeMiterlimit',
  'font-size': 'fontSize',
  'font-family': 'fontFamily',
  'font-weight': 'fontWeight',
  'font-style': 'fontStyle',
  'letter-spacing': 'letterSpacing',
  'text-anchor': 'textAnchor',
  'dominant-baseline': 'dominantBaseline',
  'stop-color': 'stopColor',
  'stop-opacity': 'stopOpacity',
  gradientunits: 'gradientUnits',
  gradienttransform: 'gradientTransform',
  spreadmethod: 'spreadMethod',
  patternunits: 'patternUnits',
  patterncontentunits: 'patternContentUnits',
  patterntransform: 'patternTransform',
  clippathunits: 'clipPathUnits',
  maskunits: 'maskUnits',
  maskcontentunits: 'maskContentUnits',
  filterunits: 'filterUnits',
  stddeviation: 'stdDeviation',
  'flood-color': 'floodColor',
  'flood-opacity': 'floodOpacity',
  'xlink:href': 'href',
  markerwidth: 'markerWidth',
  markerheight: 'markerHeight',
  markerunits: 'markerUnits',
  refx: 'refX',
  refy: 'refY',
  'marker-end': 'markerEnd',
  'marker-start': 'markerStart',
  'marker-mid': 'markerMid',
  'clip-path': 'clipPath',
  pathlength: 'pathLength',
  'vector-effect': 'vectorEffect',
  'paint-order': 'paintOrder',
  'shape-rendering': 'shapeRendering',
};

function isSafeSvgValue(attrName: string, rawValue: string): boolean {
  const lowered = rawValue.trim().toLowerCase();
  if (
    lowered.includes('javascript:') ||
    lowered.includes('vbscript:') ||
    lowered.includes('data:') ||
    lowered.includes('expression(')
  ) {
    return false;
  }
  // Only allow local fragment references for href / xlink:href (e.g. <use href="#icon">)
  if (attrName === 'href' || attrName === 'xlink:href') {
    return lowered.startsWith('#');
  }
  // Allow only local fragment url(#id) references for marker/clip/mask/filter/fill/stroke
  if (lowered.includes('url(')) {
    const matches = lowered.match(/url\(([^)]+)\)/g) ?? [];
    for (const m of matches) {
      const inner = m.slice(4, -1).trim().replace(/^['"]|['"]$/g, '');
      if (!inner.startsWith('#')) return false;
    }
  }
  if (attrName.startsWith('on')) return false;
  return true;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function computeRevealFactor(
  el: Element,
  progress: number,
  totalSteps: number
): number | null {
  const revealRange = el.getAttribute('data-reveal');
  if (revealRange) {
    const parts = revealRange.split(',').map((s) => Number(s.trim()));
    if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
      const [start, end] = parts;
      if (end <= start) return progress >= end ? 1 : 0;
      return easeSlowInSlowOut(clamp01((progress - start) / (end - start)));
    }
  }

  const stepAttr = el.getAttribute('data-step');
  if (stepAttr) {
    const stepNum = Number(stepAttr);
    if (Number.isFinite(stepNum) && stepNum >= 1) {
      const stepSpan = 100 / Math.max(1, totalSteps);
      const start = (stepNum - 1) * stepSpan;
      const end = stepNum * stepSpan;
      return easeSlowInSlowOut(clamp01((progress - start) / Math.max(1, end - start)));
    }
  }

  return null;
}

function collectDeclaredIds(root: Element): Set<string> {
  const ids = new Set<string>();
  const walk = (el: Element) => {
    const id = el.getAttribute('id');
    if (id && id.trim()) ids.add(id.trim());
    for (let i = 0; i < el.children.length; i++) {
      walk(el.children[i]);
    }
  };
  walk(root);
  return ids;
}

function rewriteScopedSvgValue(
  attrName: string,
  rawValue: string,
  idScope: string,
  declaredIds: Set<string>
): string {
  if (!idScope || declaredIds.size === 0) return rawValue;

  if (attrName === 'id') {
    const trimmed = rawValue.trim();
    return declaredIds.has(trimmed) ? `${idScope}-${trimmed}` : rawValue;
  }

  if (attrName === 'href' || attrName === 'xlink:href') {
    const trimmed = rawValue.trim();
    if (trimmed.startsWith('#')) {
      const refId = trimmed.slice(1);
      if (declaredIds.has(refId)) {
        return `#${idScope}-${refId}`;
      }
    }
    return rawValue;
  }

  if (rawValue.includes('url(')) {
    return rawValue.replace(/url\(\s*(['"]?)#([^)'"\s]+)\1\s*\)/g, (match, _q, refId: string) => {
      if (declaredIds.has(refId)) {
        return `url(#${idScope}-${refId})`;
      }
      return match;
    });
  }

  return rawValue;
}

function domNodeToReact(
  node: ChildNode,
  key: string,
  progress: number,
  totalSteps: number,
  idScope: string,
  declaredIds: Set<string>
): React.ReactNode {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const el = node as Element;
  const rawTag = el.tagName.toLowerCase();
  if (!ALLOWED_SVG_TAGS.has(rawTag)) {
    return null;
  }

  const reactTag = SVG_TAG_CASE_MAP[rawTag] ?? rawTag;
  const props: Record<string, unknown> = { key };

  for (let i = 0; i < el.attributes.length; i++) {
    const attr = el.attributes[i];
    const name = attr.name.toLowerCase();
    if (!ALLOWED_SVG_ATTRS.has(name)) continue;
    if (!isSafeSvgValue(name, attr.value)) continue;
    const propName = REACT_ATTR_MAP[name] ?? name;
    props[propName] = rewriteScopedSvgValue(name, attr.value, idScope, declaredIds);
  }

  const reveal = computeRevealFactor(el, progress, totalSteps);
  if (reveal !== null) {
    const baseOpacity = props.opacity !== undefined ? Number(props.opacity) : 1;
    props.opacity = Number.isFinite(baseOpacity) ? baseOpacity * reveal : reveal;
  }

  if (reactTag === 'svg') {
    props.width = '100%';
    props.height = '100%';
    if (!props.preserveAspectRatio) {
      props.preserveAspectRatio = 'xMidYMid meet';
    }
    props.style = {
      display: 'block',
      overflow: 'visible',
      ['--progress' as string]: String(clamp01(progress / 100)),
    };
  }

  const children: React.ReactNode[] = [];
  for (let i = 0; i < el.childNodes.length; i++) {
    const childReact = domNodeToReact(
      el.childNodes[i],
      `${key}-${i}`,
      progress,
      totalSteps,
      idScope,
      declaredIds
    );
    if (childReact !== null && childReact !== undefined) {
      children.push(childReact);
    }
  }

  return React.createElement(reactTag, props, ...children);
}

interface SafeSvgGraphicProps {
  svgMarkup: string;
  progress: number;
  totalSteps?: number;
}

/**
 * Parses and renders an SVG string into safe React elements using DOMParser
 * and a rich geometric + <defs> allowlist (linearGradient, radialGradient, pattern,
 * clipPath, mask, filters, markers — zero dangerouslySetInnerHTML).
 * Scopes internal IDs per instance so thumbnails, PrintView, and multi-SVG slides
 * never suffer <defs> ID collisions.
 */
export const SafeSvgGraphic: React.FC<SafeSvgGraphicProps> = ({
  svgMarkup,
  progress,
  totalSteps = 4,
}) => {
  const reactId = useId();
  const idScope = useMemo(() => `ksvg${reactId.replace(/[^a-zA-Z0-9]/g, '')}`, [reactId]);

  const parsed = useMemo(() => {
    const trimmed = (svgMarkup ?? '').trim();
    if (!trimmed) return null;
    try {
      const wrapped = trimmed.toLowerCase().startsWith('<svg')
        ? trimmed
        : `<svg viewBox="0 0 600 360" xmlns="http://www.w3.org/2000/svg">${trimmed}</svg>`;
      const doc = new DOMParser().parseFromString(wrapped, 'image/svg+xml');
      if (doc.querySelector('parsererror')) return null;
      const root = doc.documentElement;
      if (!root || root.tagName.toLowerCase() !== 'svg') return null;
      return {
        root,
        declaredIds: collectDeclaredIds(root),
      };
    } catch {
      return null;
    }
  }, [svgMarkup]);

  if (!parsed) {
    return (
      <div
        className="w-full h-full flex items-center justify-center text-[20px] slide-mono"
        style={{ color: 'var(--slide-text-muted)' }}
      >
        SVG vacío o inválido
      </div>
    );
  }

  return (
    <>
      {domNodeToReact(
        parsed.root,
        'safe-svg-root',
        progress,
        totalSteps,
        idScope,
        parsed.declaredIds
      )}
    </>
  );
};
