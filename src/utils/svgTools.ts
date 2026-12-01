export interface SvgValidationResult {
  valid: boolean;
  error?: string;
}

const COLOR_ATTRIBUTES = ['fill', 'stroke', 'stop-color'] as const;
const EXPORT_COLOR_ATTRIBUTES = [
  'fill',
  'stroke',
  'stop-color',
  'flood-color',
  'lighting-color',
  'color',
] as const;

const COLOR_TO_OPACITY_ATTR: Record<string, string> = {
  fill: 'fill-opacity',
  stroke: 'stroke-opacity',
  'stop-color': 'stop-opacity',
  'flood-color': 'flood-opacity',
};

const IGNORED_COLOR_VALUES = new Set([
  'none',
  'transparent',
  'inherit',
  'initial',
  'unset',
  'context-fill',
  'context-stroke',
]);

const INTERNAL_ANIMATION_ATTRS = new Set([
  'data-step',
  'data-reveal',
  'data-anim',
  'data-anim-delay',
  'data-anim-duration',
]);

const INLINE_TEXT_TAGS = new Set(['text', 'tspan', 'title', 'desc']);

function extractParserErrorMessage(doc: Document): string {
  const errNode =
    doc.querySelector('parsererror') ?? doc.getElementsByTagName('parsererror')[0];
  const raw = errNode?.textContent?.trim() ?? '';
  if (!raw) return 'Error de sintaxis XML en el SVG.';

  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(
      (line) =>
        line.length > 0 &&
        !line.toLowerCase().startsWith('this page contains the following errors') &&
        !line.toLowerCase().startsWith('below is a rendering of the page')
    );

  return (lines[0] || raw).slice(0, 180);
}

function parseSvgDocument(markup: string): { doc: Document | null; error?: string } {
  const trimmed = markup.trim();
  if (!trimmed) {
    return { doc: null, error: 'El código SVG está vacío.' };
  }

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(trimmed, 'image/svg+xml');
    const hasParserError =
      Boolean(doc.querySelector('parsererror')) ||
      doc.getElementsByTagName('parsererror').length > 0;

    if (hasParserError) {
      return { doc: null, error: extractParserErrorMessage(doc) };
    }

    const root = doc.documentElement;
    if (!root || root.localName.toLowerCase() !== 'svg') {
      return { doc: null, error: 'El nodo raíz debe ser una etiqueta <svg>.' };
    }

    return { doc };
  } catch (err) {
    return {
      doc: null,
      error: err instanceof Error ? err.message : 'No se pudo parsear el código SVG.',
    };
  }
}

export function validateSvgMarkup(markup: string): SvgValidationResult {
  const { doc, error } = parseSvgDocument(markup);
  if (!doc) {
    return { valid: false, error: error ?? 'Código SVG inválido.' };
  }
  return { valid: true };
}

function isTrackableColorValue(rawValue: string | null): rawValue is string {
  if (!rawValue) return false;
  const trimmed = rawValue.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (IGNORED_COLOR_VALUES.has(lower)) return false;
  if (lower.startsWith('url(')) return false;
  return true;
}

function collectAllElements(root: Element): Element[] {
  const result: Element[] = [root];
  const stack: Element[] = [root];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (let i = current.children.length - 1; i >= 0; i--) {
      const child = current.children[i];
      result.push(child);
      stack.push(child);
    }
  }
  return result;
}

export function extractSvgColors(markup: string): string[] {
  const { doc } = parseSvgDocument(markup);
  if (!doc) return [];

  const seen = new Set<string>();
  const colors: string[] = [];
  const elements = collectAllElements(doc.documentElement);

  for (const el of elements) {
    for (const attr of COLOR_ATTRIBUTES) {
      const raw = el.getAttribute(attr);
      if (!isTrackableColorValue(raw)) continue;
      const trimmed = raw.trim();
      if (!seen.has(trimmed)) {
        seen.add(trimmed);
        colors.push(trimmed);
      }
    }
  }

  return colors;
}

export function replaceSvgColor(
  markup: string,
  oldColor: string,
  newColor: string
): string {
  const { doc } = parseSvgDocument(markup);
  if (!doc) return markup;

  const target = oldColor.trim();
  const replacement = newColor.trim();
  if (!target || !replacement || target === replacement) return markup;

  const elements = collectAllElements(doc.documentElement);
  let changed = false;

  for (const el of elements) {
    for (const attr of COLOR_ATTRIBUTES) {
      const current = el.getAttribute(attr);
      if (current !== null && current.trim() === target) {
        el.setAttribute(attr, replacement);
        changed = true;
      }
    }
  }

  if (!changed) return markup;
  return new XMLSerializer().serializeToString(doc.documentElement);
}

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeXmlText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function serializeInlineNode(node: ChildNode): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return escapeXmlText(node.nodeValue ?? '');
  }
  if (node.nodeType === Node.CDATA_SECTION_NODE) {
    return `<![CDATA[${node.nodeValue ?? ''}]]>`;
  }
  if (node.nodeType === Node.COMMENT_NODE) {
    return `<!--${node.nodeValue ?? ''}-->`;
  }
  if (node.nodeType === Node.ELEMENT_NODE) {
    const el = node as Element;
    const attrs = Array.from(el.attributes)
      .map((a) => ` ${a.name}="${escapeXmlAttr(a.value)}"`)
      .join('');
    if (el.childNodes.length === 0) {
      return `<${el.tagName}${attrs} />`;
    }
    const inner = Array.from(el.childNodes).map(serializeInlineNode).join('');
    return `<${el.tagName}${attrs}>${inner}</${el.tagName}>`;
  }
  return '';
}

function formatXmlNode(node: ChildNode, depth: number): string | null {
  const indent = '  '.repeat(depth);

  if (node.nodeType === Node.COMMENT_NODE) {
    return `${indent}<!--${(node.nodeValue ?? '').trim()}-->`;
  }

  if (node.nodeType === Node.CDATA_SECTION_NODE) {
    return `${indent}<![CDATA[${node.nodeValue ?? ''}]]>`;
  }

  if (node.nodeType === Node.TEXT_NODE) {
    const text = (node.nodeValue ?? '').trim();
    if (!text) return null;
    return `${indent}${escapeXmlText(text)}`;
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const el = node as Element;
  const tagName = el.tagName;
  const attrs = Array.from(el.attributes)
    .map((a) => ` ${a.name}="${escapeXmlAttr(a.value)}"`)
    .join('');

  const meaningfulChildren = Array.from(el.childNodes).filter((child) => {
    if (child.nodeType === Node.TEXT_NODE) {
      return (child.nodeValue ?? '').trim().length > 0;
    }
    return (
      child.nodeType === Node.ELEMENT_NODE ||
      child.nodeType === Node.COMMENT_NODE ||
      child.nodeType === Node.CDATA_SECTION_NODE
    );
  });

  if (meaningfulChildren.length === 0) {
    return `${indent}<${tagName}${attrs} />`;
  }

  const isInlineTextContainer =
    INLINE_TEXT_TAGS.has(el.localName.toLowerCase()) ||
    meaningfulChildren.every((child) => child.nodeType === Node.TEXT_NODE);

  if (isInlineTextContainer) {
    const inner = Array.from(el.childNodes)
      .map(serializeInlineNode)
      .join('')
      .trim();
    return `${indent}<${tagName}${attrs}>${inner}</${tagName}>`;
  }

  const formattedChildren = meaningfulChildren
    .map((child) => formatXmlNode(child, depth + 1))
    .filter((line): line is string => line !== null);

  return `${indent}<${tagName}${attrs}>\n${formattedChildren.join('\n')}\n${indent}</${tagName}>`;
}

export function formatSvgMarkup(markup: string): string {
  const { doc } = parseSvgDocument(markup);
  if (!doc) return markup;
  return formatXmlNode(doc.documentElement, 0) ?? markup;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) => clampByte(v).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

interface ParsedRgba {
  hex: string;
  alpha: number;
}

function parseHexColor(value: string): ParsedRgba | null {
  const hex = value.trim().toLowerCase();
  if (!hex.startsWith('#')) return null;

  if (/^#[0-9a-f]{3}$/.test(hex)) {
    const r = parseInt(hex[1] + hex[1], 16);
    const g = parseInt(hex[2] + hex[2], 16);
    const b = parseInt(hex[3] + hex[3], 16);
    return { hex: rgbToHex(r, g, b), alpha: 1 };
  }

  if (/^#[0-9a-f]{4}$/.test(hex)) {
    const r = parseInt(hex[1] + hex[1], 16);
    const g = parseInt(hex[2] + hex[2], 16);
    const b = parseInt(hex[3] + hex[3], 16);
    const a = parseInt(hex[4] + hex[4], 16) / 255;
    return { hex: rgbToHex(r, g, b), alpha: a };
  }

  if (/^#[0-9a-f]{6}$/.test(hex)) {
    return { hex, alpha: 1 };
  }

  if (/^#[0-9a-f]{8}$/.test(hex)) {
    const a = parseInt(hex.slice(7, 9), 16) / 255;
    return { hex: hex.slice(0, 7), alpha: a };
  }

  return null;
}

function parseRgbString(value: string): ParsedRgba | null {
  const match = value
    .trim()
    .match(
      /^rgba?\(\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i
    );
  if (!match) return null;

  const parseChannel = (token: string) =>
    token.endsWith('%') ? (parseFloat(token) / 100) * 255 : parseFloat(token);

  const r = parseChannel(match[1]);
  const g = parseChannel(match[2]);
  const b = parseChannel(match[3]);
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) return null;

  let alpha = 1;
  if (match[4] !== undefined) {
    alpha = match[4].endsWith('%')
      ? parseFloat(match[4]) / 100
      : parseFloat(match[4]);
    if (!Number.isFinite(alpha)) alpha = 1;
  }

  return {
    hex: rgbToHex(r, g, b),
    alpha: Math.max(0, Math.min(1, alpha)),
  };
}

function getThemeResolutionRoot(themeRoot?: HTMLElement | null): HTMLElement | null {
  if (themeRoot) return themeRoot;
  if (typeof document === 'undefined') return null;
  return (
    (document.querySelector('.slide-theme-root') as HTMLElement | null) ??
    document.documentElement
  );
}

function expandCssVariables(
  rawValue: string,
  computed: CSSStyleDeclaration | null
): string {
  if (!computed || !rawValue.includes('var(')) return rawValue;

  let result = rawValue;
  const varPattern = /var\(\s*(--[a-zA-Z0-9_-]+)\s*(?:,\s*([^)]+))?\)/g;

  for (let pass = 0; pass < 6; pass++) {
    if (!result.includes('var(')) break;
    const next = result.replace(
      varPattern,
      (fullMatch, varName: string, fallback?: string) => {
        const resolved = computed.getPropertyValue(varName).trim();
        if (resolved) return resolved;
        if (fallback !== undefined) return fallback.trim();
        return fullMatch;
      }
    );
    if (next === result) break;
    result = next;
  }

  return result.trim();
}

let cachedCanvasCtx: CanvasRenderingContext2D | null | undefined;

function getColorCanvasContext(): CanvasRenderingContext2D | null {
  if (cachedCanvasCtx !== undefined) return cachedCanvasCtx;
  if (typeof document === 'undefined') {
    cachedCanvasCtx = null;
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  cachedCanvasCtx = canvas.getContext('2d', { willReadFrequently: true });
  return cachedCanvasCtx;
}

function resolveAnyCssColor(
  rawColor: string,
  themeRoot?: HTMLElement | null
): ParsedRgba | null {
  const trimmed = rawColor.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (IGNORED_COLOR_VALUES.has(lower) || lower.startsWith('url(')) {
    return null;
  }

  const root = getThemeResolutionRoot(themeRoot);
  const computed =
    root && typeof window !== 'undefined' ? window.getComputedStyle(root) : null;

  let resolved = expandCssVariables(trimmed, computed);
  if (resolved.toLowerCase() === 'currentcolor') {
    const computedColor =
      computed?.color?.trim() ||
      computed?.getPropertyValue('--slide-text').trim() ||
      '#111111';
    resolved = expandCssVariables(computedColor, computed);
  }

  const directHex = parseHexColor(resolved);
  if (directHex) return directHex;

  const directRgb = parseRgbString(resolved);
  if (directRgb) return directRgb;

  // Resolve arbitrary CSS color syntax (named colors, hsl, oklch, color-mix, etc.)
  if (typeof document !== 'undefined' && typeof window !== 'undefined') {
    const probe = document.createElement('span');
    probe.style.display = 'none';
    probe.style.color = '';
    probe.style.color = resolved;

    if (probe.style.color) {
      const mountTarget = root ?? document.body ?? document.documentElement;
      mountTarget.appendChild(probe);
      const probeComputed = window.getComputedStyle(probe).color;
      mountTarget.removeChild(probe);

      const probeRgb = parseRgbString(probeComputed);
      if (probeRgb) return probeRgb;

      const ctx = getColorCanvasContext();
      if (ctx) {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = probeComputed;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
        return { hex: rgbToHex(r, g, b), alpha: a / 255 };
      }
    }
  }

  return null;
}

export function resolveColorToHex(
  color: string,
  themeRoot?: HTMLElement | null
): string | null {
  const parsed = resolveAnyCssColor(color, themeRoot);
  return parsed ? parsed.hex : null;
}

function parsePositiveDimension(raw: string | null): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.endsWith('%')) return null;
  const numeric = parseFloat(trimmed.replace(/px$/i, ''));
  return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
}

function parseValidViewBox(raw: string | null): [number, number, number, number] | null {
  if (!raw) return null;
  const parts = raw
    .trim()
    .split(/[\s,]+/)
    .map((p) => Number(p));
  if (
    parts.length === 4 &&
    parts.every((n) => Number.isFinite(n)) &&
    parts[2] > 0 &&
    parts[3] > 0
  ) {
    return [parts[0], parts[1], parts[2], parts[3]];
  }
  return null;
}

function resolveStyleDeclarations(
  styleText: string,
  themeRoot?: HTMLElement | null
): string {
  return styleText
    .split(';')
    .map((decl) => {
      const colonIdx = decl.indexOf(':');
      if (colonIdx === -1) return decl;
      const prop = decl.slice(0, colonIdx).trim();
      const val = decl.slice(colonIdx + 1).trim();
      if (!prop || !val) return decl;

      const propLower = prop.toLowerCase();
      if (
        (EXPORT_COLOR_ATTRIBUTES as readonly string[]).includes(propLower) ||
        val.includes('var(') ||
        val.toLowerCase() === 'currentcolor'
      ) {
        const resolved = resolveAnyCssColor(val, themeRoot);
        if (resolved) {
          return `${prop}: ${resolved.hex}`;
        }
      }
      return `${prop}: ${val}`;
    })
    .filter((part) => part.trim().length > 0)
    .join('; ');
}

export function prepareSvgForCanva(
  markup: string,
  themeRoot?: HTMLElement | null
): string {
  const { doc } = parseSvgDocument(markup);
  if (!doc) return markup;

  const root = doc.documentElement;
  const resolvedRoot = getThemeResolutionRoot(themeRoot);

  // 1. Ensure standard SVG XML namespace
  if (!root.getAttribute('xmlns')) {
    root.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  }

  // 2. Ensure valid viewBox (normalize lowercase viewbox if present)
  const existingViewBoxAttr =
    root.getAttribute('viewBox') ?? root.getAttribute('viewbox');
  if (root.hasAttribute('viewbox') && !root.hasAttribute('viewBox')) {
    root.removeAttribute('viewbox');
  }

  let viewBoxTuple = parseValidViewBox(existingViewBoxAttr);
  if (!viewBoxTuple) {
    const derivedW = parsePositiveDimension(root.getAttribute('width')) ?? 800;
    const derivedH = parsePositiveDimension(root.getAttribute('height')) ?? 600;
    viewBoxTuple = [0, 0, derivedW, derivedH];
  }
  root.setAttribute(
    'viewBox',
    `${viewBoxTuple[0]} ${viewBoxTuple[1]} ${viewBoxTuple[2]} ${viewBoxTuple[3]}`
  );

  // Ensure explicit pixel dimensions so Canva imports at native proportions
  if (!parsePositiveDimension(root.getAttribute('width'))) {
    root.setAttribute('width', String(viewBoxTuple[2]));
  }
  if (!parsePositiveDimension(root.getAttribute('height'))) {
    root.setAttribute('height', String(viewBoxTuple[3]));
  }

  const elements = collectAllElements(root);
  let usesXlink = false;

  for (const el of elements) {
    // 3. Remove internal animation/step attributes only on exported clone
    const attrNames = Array.from(el.attributes).map((a) => a.name);
    for (const name of attrNames) {
      const lower = name.toLowerCase();
      if (INTERNAL_ANIMATION_ATTRS.has(lower) || lower.startsWith('data-kroma-')) {
        el.removeAttribute(name);
      } else if (lower === 'xlink:href') {
        usesXlink = true;
      }
    }

    // 4. Resolve CSS variables, currentColor, and RGB/RGBA colors to explicit HEX
    for (const colorAttr of EXPORT_COLOR_ATTRIBUTES) {
      const rawVal = el.getAttribute(colorAttr);
      if (!rawVal) continue;
      const parsed = resolveAnyCssColor(rawVal, resolvedRoot);
      if (!parsed) continue;

      el.setAttribute(colorAttr, parsed.hex);

      if (parsed.alpha < 0.999) {
        const opacityAttr = COLOR_TO_OPACITY_ATTR[colorAttr];
        if (opacityAttr) {
          const existingOpacity = Number(el.getAttribute(opacityAttr));
          const combined = Number.isFinite(existingOpacity)
            ? existingOpacity * parsed.alpha
            : parsed.alpha;
          el.setAttribute(opacityAttr, String(Number(combined.toFixed(3))));
        }
      }
    }

    const inlineStyle = el.getAttribute('style');
    if (inlineStyle) {
      el.setAttribute('style', resolveStyleDeclarations(inlineStyle, resolvedRoot));
    }
  }

  if (usesXlink && !root.getAttribute('xmlns:xlink')) {
    root.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
  }

  return formatXmlNode(root, 0) ?? new XMLSerializer().serializeToString(root);
}

export function downloadSvgFile(svgMarkup: string, filename: string): void {
  const base = filename
    .trim()
    .replace(/\.svg$/i, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const safeFilename = `${base || 'kroma-graphic'}.svg`;

  const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeFilename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
