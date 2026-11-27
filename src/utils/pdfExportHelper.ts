import { Deck, Slide, WhiteboardSheet } from '../types/presentation';

export type ExportPage =
  | {
      kind: 'slide';
      id: string;
      slide: Slide;
      slideIndex: number;
      keyframe: number;
      label: string;
    }
  | {
      kind: 'whiteboard';
      id: string;
      slideId: string;
      slideIndex: number;
      sheetIndex: number;
      sheet: WhiteboardSheet;
      label: string;
    };

/**
 * Builds the sequential PDF / Print page list, interleaving any saved non-empty
 * whiteboard sheets immediately after the slide where they were created.
 */
export function buildExportPages(
  deck: Deck,
  whiteboardsBySlide?: Record<string, WhiteboardSheet[]>
): ExportPage[] {
  const pages: ExportPage[] = [];

  deck.slides.forEach((slide, slideIdx) => {
    const keyframe = slide.animation?.pdfKeyframe ?? 100;
    pages.push({
      kind: 'slide',
      id: `slide-${slide.id}`,
      slide,
      slideIndex: slideIdx,
      keyframe,
      label: slide.title || slide.layout,
    });

    const anchoredSheets = whiteboardsBySlide?.[slide.id] ?? [];
    let savedCounter = 0;
    for (let sIdx = 0; sIdx < anchoredSheets.length; sIdx++) {
      const sheet = anchoredSheets[sIdx];
      if (!sheet.saved || sheet.strokes.length === 0) continue;
      savedCounter += 1;
      pages.push({
        kind: 'whiteboard',
        id: `wb-${slide.id}-${sheet.id}`,
        slideId: slide.id,
        slideIndex: slideIdx,
        sheetIndex: savedCounter,
        sheet,
        label: `Pizarra (tras slide ${String(slideIdx + 1).padStart(2, '0')} · Hoja ${savedCounter})`,
      });
    }
  });

  return pages;
}

const KNOWN_CSS_VARS = [
  '--bg-canvas',
  '--bg-surface',
  '--bg-surface-subtle',
  '--text-primary',
  '--text-secondary',
  '--text-muted',
  '--border-subtle',
  '--border-strong',
  '--slide-bg',
  '--slide-surface',
  '--slide-surface-subtle',
  '--slide-border',
  '--slide-border-strong',
  '--slide-text-primary',
  '--slide-text-secondary',
  '--slide-text-muted',
  '--slide-grid-color',
  '--accent',
  '--accent-secondary',
  '--accent-soft',
  '--accent-border',
  '--accent-contrast',
  '--font-display',
  '--font-body',
  '--font-mono',
  '--slide-radius',
  '--slide-radius-sm',
];

function collectActiveCssVariables(sourceRoot: HTMLElement): Map<string, string> {
  const varNames = new Set<string>(KNOWN_CSS_VARS);

  // Discover any additional CSS custom properties declared in loaded stylesheets
  try {
    for (let i = 0; i < document.styleSheets.length; i++) {
      const sheet = document.styleSheets[i];
      let rules: CSSRuleList | undefined;
      try {
        rules = sheet.cssRules;
      } catch {
        continue;
      }
      if (!rules) continue;
      for (let r = 0; r < rules.length; r++) {
        const rule = rules[r];
        if ('style' in rule && rule.style) {
          const styleObj = rule.style as CSSStyleDeclaration;
          for (let p = 0; p < styleObj.length; p++) {
            const prop = styleObj[p];
            if (prop.startsWith('--')) {
              varNames.add(prop);
            }
          }
        }
      }
    }
  } catch {
    // Ignore cross-origin stylesheet restrictions
  }

  const rootStyle = window.getComputedStyle(document.documentElement);
  const containerStyle = window.getComputedStyle(sourceRoot);
  const resolved = new Map<string, string>();

  // Also capture any custom inline CSS variables declared directly on sourceRoot (customTokens)
  for (let p = 0; p < sourceRoot.style.length; p++) {
    const prop = sourceRoot.style[p];
    if (prop.startsWith('--')) {
      varNames.add(prop);
    }
  }

  varNames.forEach((name) => {
    const fromContainer = containerStyle.getPropertyValue(name).trim();
    const fromRoot = rootStyle.getPropertyValue(name).trim();
    const val = fromContainer || fromRoot;
    if (val) {
      resolved.set(name, val);
    }
  });

  // Resolve nested var(...) references up to 3 passes
  const varCallRegex = /var\(\s*(--[a-zA-Z0-9-_]+)\s*(?:,\s*([^)]+))?\)/g;
  for (let pass = 0; pass < 3; pass++) {
    let changed = false;
    resolved.forEach((val, key) => {
      if (val.includes('var(')) {
        const next = val.replace(varCallRegex, (_, refName: string, fallback?: string) => {
          const hit = resolved.get(refName);
          if (hit) return hit;
          return fallback ? fallback.trim() : '';
        });
        if (next !== val) {
          resolved.set(key, next);
          changed = true;
        }
      }
    });
    if (!changed) break;
  }

  return resolved;
}

function replaceVarTokens(input: string, varMap: Map<string, string>): string {
  if (!input || !input.includes('var(')) return input;
  let current = input;
  const varCallRegex = /var\(\s*(--[a-zA-Z0-9-_]+)\s*(?:,\s*([^)]+))?\)/g;

  for (let pass = 0; pass < 3; pass++) {
    const next = current.replace(varCallRegex, (match, name: string, fallback?: string) => {
      const val = varMap.get(name);
      if (val && !val.includes(`var(${name}`)) return val;
      if (fallback) return fallback.trim();
      return match;
    });
    if (next === current || !next.includes('var(')) {
      current = next;
      break;
    }
    current = next;
  }
  return current;
}

const SVG_COLOR_ATTRS = [
  'fill',
  'stroke',
  'color',
  'stop-color',
  'flood-color',
  'lighting-color',
  'font-family',
];

/**
 * Clones the offscreen 1920×1080 capture node, explicitly inlines all active CSS variables
 * across HTML & SVG attributes/styles (including <defs> linearGradient/radialGradient stops,
 * patterns, customTokens, and rich surfaces) so html-to-image (`toPng`) never falls back to black,
 * and guarantees `[data-step]` groups match the frozen `pdfKeyframe`.
 */
export function cloneAndInlineCssForExport(
  sourceNode: HTMLElement,
  keyframe: number
): { clone: HTMLElement; cleanup: () => void } {
  const varMap = collectActiveCssVariables(sourceNode);

  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.position = 'fixed';
  host.style.left = '-99999px';
  host.style.top = '0';
  host.style.width = '1920px';
  host.style.height = '1080px';
  host.style.overflow = 'hidden';
  host.style.pointerEvents = 'none';
  host.style.zIndex = '-2';

  const clone = sourceNode.cloneNode(true) as HTMLElement;
  host.appendChild(clone);
  document.body.appendChild(host);

  // Explicitly stamp resolved background & base text color on the root clone
  const sourceComputed = window.getComputedStyle(sourceNode);
  if (sourceComputed.backgroundColor) {
    clone.style.backgroundColor = sourceComputed.backgroundColor;
  }
  if (sourceComputed.backgroundImage && sourceComputed.backgroundImage !== 'none') {
    clone.style.backgroundImage = replaceVarTokens(sourceComputed.backgroundImage, varMap);
  }
  if (sourceComputed.color) {
    clone.style.color = sourceComputed.color;
  }

  // Pair source and clone descendants in tree order to read true computed styles when needed
  const sourceEls = [sourceNode, ...Array.from(sourceNode.querySelectorAll('*'))];
  const cloneEls = [clone, ...Array.from(clone.querySelectorAll('*'))];

  const fallbackTextColor =
    varMap.get('--slide-text-primary') ||
    varMap.get('--text-primary') ||
    sourceComputed.color ||
    '#ffffff';

  for (let i = 0; i < cloneEls.length; i++) {
    const el = cloneEls[i];
    const srcEl = sourceEls[i];

    // Disable transitions/animations so capture is crisp and deterministic
    if (el instanceof HTMLElement || el instanceof SVGElement) {
      el.style.transition = 'none';
      el.style.animation = 'none';
    }

    // 1. Inline var(--...) in inline style attribute
    const rawStyle = el.getAttribute('style');
    if (rawStyle && rawStyle.includes('var(')) {
      el.setAttribute('style', replaceVarTokens(rawStyle, varMap));
    }

    // 1b. Resolve glass surface computed background and strip backdrop-filter for deterministic toPng capture
    if (el instanceof HTMLElement && el.classList.contains('slide-surface-glass') && srcEl) {
      const srcStyle = window.getComputedStyle(srcEl);
      if (srcStyle.backgroundColor) {
        el.style.backgroundColor = srcStyle.backgroundColor;
      }
      el.style.backdropFilter = 'none';
      (el.style as CSSStyleDeclaration & { webkitBackdropFilter?: string }).webkitBackdropFilter = 'none';
    }

    // 2. Inline var(--...) in <style> elements embedded inside SVGs
    if (el.tagName.toLowerCase() === 'style' && el.textContent && el.textContent.includes('var(')) {
      el.textContent = replaceVarTokens(el.textContent, varMap);
    }

    // 3. Inline var(--...) in SVG presentation attributes (fill, stroke, color, stop-color, flood-color, font-family)
    if (el instanceof SVGElement) {
      for (const attr of SVG_COLOR_ATTRS) {
        const val = el.getAttribute(attr);
        if (val && val.includes('var(')) {
          const resolved = replaceVarTokens(val, varMap);
          el.setAttribute(attr, resolved);
        } else if (val === 'currentColor' && srcEl) {
          const computedColor = window.getComputedStyle(srcEl).color || fallbackTextColor;
          el.setAttribute(attr, computedColor);
        }
      }

      // Guard against unresolved CSS variables in computed SVG fill/stroke/stop-color
      if (srcEl) {
        const srcStyle = window.getComputedStyle(srcEl);
        const attrFill = el.getAttribute('fill');
        if (attrFill && attrFill.includes('var(')) {
          el.setAttribute('fill', srcStyle.fill || fallbackTextColor);
        }
        const attrStroke = el.getAttribute('stroke');
        if (attrStroke && attrStroke.includes('var(')) {
          el.setAttribute('stroke', srcStyle.stroke || fallbackTextColor);
        }
        const attrStop = el.getAttribute('stop-color');
        if (attrStop && attrStop.includes('var(')) {
          const computedStop = srcStyle.getPropertyValue('stop-color').trim();
          el.setAttribute('stop-color', computedStop || fallbackTextColor);
        }

        // KaTeX stretchy SVGs (radicals, braces, tall delimiters) use fill: currentColor via CSS
        if (el.closest('.katex')) {
          const tag = el.tagName.toLowerCase();
          if (tag === 'svg') {
            el.style.color = srcStyle.color || fallbackTextColor;
          } else if (tag === 'path' || tag === 'line' || tag === 'rect' || tag === 'polygon') {
            if (srcStyle.fill && srcStyle.fill !== 'none') {
              el.setAttribute('fill', srcStyle.fill);
            }
            if (srcStyle.stroke && srcStyle.stroke !== 'none') {
              el.setAttribute('stroke', srcStyle.stroke);
            }
          }
        }
      }
    }

    // 3b. Stamp resolved computed colors on KaTeX formula roots and rule bars (.frac-line, .sqrt-line, etc.)
    if (el instanceof HTMLElement && srcEl) {
      if (el.classList.contains('katex')) {
        const srcStyle = window.getComputedStyle(srcEl);
        el.style.color = srcStyle.color || fallbackTextColor;
      } else if (
        el.classList.contains('frac-line') ||
        el.classList.contains('overline-line') ||
        el.classList.contains('underline-line') ||
        el.classList.contains('hline') ||
        el.classList.contains('rule')
      ) {
        const srcStyle = window.getComputedStyle(srcEl);
        if (srcStyle.borderBottomColor) {
          el.style.borderBottomColor = srcStyle.borderBottomColor;
        }
        if (srcStyle.borderTopColor) {
          el.style.borderTopColor = srcStyle.borderTopColor;
        }
        if (srcStyle.borderColor) {
          el.style.borderColor = srcStyle.borderColor;
        }
      }
    }

    // 4. Enforce [data-step] visibility at frozen pdfKeyframe (default 100 -> full opacity: 1)
    if (el.hasAttribute('data-step') && keyframe >= 99.5) {
      if (el instanceof HTMLElement || el instanceof SVGElement) {
        el.style.opacity = '1';
        if (el.style.visibility === 'hidden') {
          el.style.visibility = 'visible';
        }
      }
      el.removeAttribute('opacity');
    }
  }

  return {
    clone,
    cleanup: () => {
      if (host.parentNode) {
        host.parentNode.removeChild(host);
      }
    },
  };
}
