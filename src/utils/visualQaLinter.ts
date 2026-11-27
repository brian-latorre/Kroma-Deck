import {
  CustomSceneElement,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  ProjectIdentity,
  Slide,
  StyleVariant,
} from '../types/presentation';
import { serializeSlideSchema } from './slideSteps';

export type QaIssueSeverity = 'error' | 'warning';
export type QaRuleId =
  | 'excess-text'
  | 'overlap'
  | 'out-of-bounds'
  | 'small-typography'
  | 'excess-accent';

export interface VisualQaIssue {
  id: string;
  rule: QaRuleId;
  severity: QaIssueSeverity;
  title: string;
  detail: string;
  elementIds: string[];
}

function countWords(text?: string): number {
  if (!text) return 0;
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

function isBoxContainedInside(inner: CustomSceneElement, outer: CustomSceneElement): boolean {
  const margin = 12;
  return (
    inner.x >= outer.x - margin &&
    inner.y >= outer.y - margin &&
    inner.x + inner.w <= outer.x + outer.w + margin &&
    inner.y + inner.h <= outer.y + outer.h + margin
  );
}

function computeOverlapArea(a: CustomSceneElement, b: CustomSceneElement): number {
  const xOverlap = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const yOverlap = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return xOverlap * yOverlap;
}

/**
 * Reactive Visual QA Linter auditing a slide in real time against 5 production design rules:
 * 1. Excess text (>45 words in a single block or >90 visible words total)
 * 2. Bounding-box overlap between siblings on the same revealStep (ignoring background/parent containers)
 * 3. Out-of-bounds elements outside 1920x1080
 * 4. Illegible typography (<18px for 1080p projection)
 * 5. Excess accent usage (>30% highlighted elements)
 */
export function auditSlideVisualQuality(slide: Slide): VisualQaIssue[] {
  const issues: VisualQaIssue[] = [];

  if (slide.layout === 'custom-scene') {
    const elements = slide.elements ?? [];
    let totalWords = 0;

    // 1. Word density, out-of-bounds & typography checks per element
    for (const el of elements) {
      const elWords = countWords(el.title) + countWords(el.content);
      totalWords += elWords;

      if ((el.type === 'text' || el.type === 'container') && elWords > 45) {
        issues.push({
          id: `qa-words-${el.id}`,
          rule: 'excess-text',
          severity: 'warning',
          title: `Bloque denso (${elWords} palabras)`,
          detail: `"${el.label || el.title || el.id}" supera las 45 palabras. Sintetiza en viñetas cortas.`,
          elementIds: [el.id],
        });
      }

      if (
        el.x < 0 ||
        el.y < 0 ||
        el.x + el.w > LOGICAL_WIDTH ||
        el.y + el.h > LOGICAL_HEIGHT
      ) {
        issues.push({
          id: `qa-oob-${el.id}`,
          rule: 'out-of-bounds',
          severity: 'error',
          title: 'Elemento fuera del lienzo',
          detail: `"${el.label || el.id}" se sale de 1920×1080 (x:${Math.round(el.x)}, y:${Math.round(el.y)}, w:${Math.round(el.w)}, h:${Math.round(el.h)}).`,
          elementIds: [el.id],
        });
      }

      if (
        (el.type === 'text' || el.type === 'container') &&
        typeof el.fontSize === 'number' &&
        el.fontSize < 18
      ) {
        issues.push({
          id: `qa-font-${el.id}`,
          rule: 'small-typography',
          severity: 'error',
          title: `Tipografía ilegible (${el.fontSize}px)`,
          detail: `"${el.label || el.id}" usa menos de 18px; aumenta el tamaño para proyección 1080p.`,
          elementIds: [el.id],
        });
      }
    }

    if (totalWords > 90) {
      issues.push({
        id: 'qa-total-words',
        rule: 'excess-text',
        severity: 'warning',
        title: `Exceso de texto total (${totalWords} palabras)`,
        detail: 'El slide supera las 90 palabras visibles. Considera dividirlo en dos diapositivas o usar un gráfico.',
        elementIds: elements
          .filter((e) => e.type === 'text' || e.type === 'container')
          .map((e) => e.id),
      });
    }

    // 2. Pairwise bounding-box overlap check
    for (let i = 0; i < elements.length; i++) {
      const a = elements[i];
      if (a.isBackground || a.locked) continue;
      for (let j = i + 1; j < elements.length; j++) {
        const b = elements[j];
        if (b.isBackground || b.locked) continue;

        // Only flag elements visible at the same reveal step (or both always visible)
        const stepA = a.revealStep ?? 0;
        const stepB = b.revealStep ?? 0;
        if (stepA !== stepB && stepA > 0 && stepB > 0) continue;

        // Ignore intentional parent-child container nesting
        if (
          (a.type === 'container' && isBoxContainedInside(b, a)) ||
          (b.type === 'container' && isBoxContainedInside(a, b))
        ) {
          continue;
        }

        const area = computeOverlapArea(a, b);
        const minArea = Math.min(a.w * a.h, b.w * b.h);
        if (area > 400 && minArea > 0 && area / minArea > 0.04) {
          issues.push({
            id: `qa-overlap-${a.id}-${b.id}`,
            rule: 'overlap',
            severity: 'error',
            title: 'Solapamiento detectado',
            detail: `"${a.label || a.id}" y "${b.label || b.id}" se superponen en el lienzo.`,
            elementIds: [a.id, b.id],
          });
        }
      }
    }

    // 5. Accent budget (>30% highlighted)
    if (elements.length >= 2) {
      const highlighted = elements.filter(
        (el) => Boolean(slide.elementStyles?.[el.id]?.highlighted ?? el.highlighted)
      );
      if (highlighted.length / elements.length > 0.3) {
        issues.push({
          id: 'qa-accent-budget',
          rule: 'excess-accent',
          severity: 'warning',
          title: `Exceso de acento (${highlighted.length}/${elements.length})`,
          detail: 'Más del 30% de los elementos están resaltados. Reserva el acento para 1 foco principal.',
          elementIds: highlighted.map((e) => e.id),
        });
      }
    }
  } else {
    // Structured legacy slide audit: word count + accent budget
    let totalWords = countWords(slide.title) + countWords(slide.subtitle) + countWords(slide.badge);
    if (slide.layers) {
      for (const l of slide.layers) {
        totalWords += countWords(l.title) + countWords(l.description);
      }
    }
    if (slide.stages) {
      for (const st of slide.stages) {
        totalWords += countWords(st.title) + countWords(st.description);
      }
    }
    if (slide.closingData) {
      totalWords +=
        countWords(slide.closingData.statement) +
        slide.closingData.takeaways.reduce((acc, t) => acc + countWords(t), 0);
    }
    if (totalWords > 90) {
      issues.push({
        id: 'qa-structured-words',
        rule: 'excess-text',
        severity: 'warning',
        title: `Exceso de texto (${totalWords} palabras)`,
        detail: 'Esta diapositiva supera las 90 palabras. Sintetiza las ideas clave o divídela en dos slides.',
        elementIds: [],
      });
    }
  }

  return issues;
}

/**
 * Automatically clamps out-of-bounds elements into [32..1888] x [32..1048],
 * raises illegible font sizes (<18px) to 20px, and gently separates overlapping siblings.
 */
export function autoFixSlideVisualIssues(slide: Slide): Slide {
  if (slide.layout !== 'custom-scene' || !slide.elements?.length) {
    return slide;
  }

  const MARGIN = 32;
  const GAP = 20;
  const fixed: CustomSceneElement[] = slide.elements.map((orig) => {
    const el = { ...orig };
    if (el.locked) return el;

    // 1. Clamp dimensions & coordinates within 1920x1080
    el.w = Math.min(LOGICAL_WIDTH - MARGIN * 2, Math.max(44, Math.round(el.w)));
    el.h = Math.min(LOGICAL_HEIGHT - MARGIN * 2, Math.max(44, Math.round(el.h)));
    el.x = Math.max(MARGIN, Math.min(LOGICAL_WIDTH - MARGIN - el.w, Math.round(el.x)));
    el.y = Math.max(MARGIN, Math.min(LOGICAL_HEIGHT - MARGIN - el.h, Math.round(el.y)));

    // 2. Fix illegible font sizes
    if ((el.type === 'text' || el.type === 'container') && typeof el.fontSize === 'number' && el.fontSize < 18) {
      el.fontSize = 20;
    }
    return el;
  });

  // 3. Separate overlapping non-background, non-parent pairs iteratively (up to 3 passes)
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < fixed.length; i++) {
      const a = fixed[i];
      if (a.isBackground || a.locked) continue;
      for (let j = i + 1; j < fixed.length; j++) {
        const b = fixed[j];
        if (b.isBackground || b.locked) continue;
        if (
          (a.type === 'container' && isBoxContainedInside(b, a)) ||
          (b.type === 'container' && isBoxContainedInside(a, b))
        ) {
          continue;
        }
        const area = computeOverlapArea(a, b);
        if (area <= 400) continue;

        const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);

        // Push along axis of least penetration
        if (overlapY <= overlapX) {
          const push = Math.round(overlapY + GAP);
          if (b.y >= a.y) {
            b.y = Math.min(LOGICAL_HEIGHT - MARGIN - b.h, b.y + push);
          } else {
            a.y = Math.min(LOGICAL_HEIGHT - MARGIN - a.h, a.y + push);
          }
        } else {
          const push = Math.round(overlapX + GAP);
          if (b.x >= a.x) {
            b.x = Math.min(LOGICAL_WIDTH - MARGIN - b.w, b.x + push);
          } else {
            a.x = Math.min(LOGICAL_WIDTH - MARGIN - a.w, a.x + push);
          }
        }
      }
    }
  }

  return {
    ...slide,
    elements: fixed,
  };
}

/**
 * Generates a direct AI correction prompt listing exact QA violations on the current slide.
 */
export function buildQaCorrectionPrompt(
  slide: Slide,
  issues: VisualQaIssue[],
  variant: StyleVariant,
  identity: ProjectIdentity
): string {
  const issueLines = issues.map((iss, i) => `${i + 1}. [${iss.rule}] ${iss.title}: ${iss.detail}`);
  return [
    '# Corrección Visual Automática — Kroma Deck (1920×1080)',
    `Contexto: variante="${variant}", identidad="${identity}".`,
    '',
    '## Problemas detectados por el Visual QA Linter que debes corregir:',
    ...issueLines,
    '',
    '## Reglas obligatorias para tu respuesta:',
    '- Corrige TODOS los fallos listados arriba sin perder el mensaje principal del slide.',
    '- Ningún elemento debe salir de `[0..1920] × [0..1080]` ni solaparse con otro.',
    '- Tipografía mínima `>= 18px`, máximo 45 palabras por bloque y 90 palabras en total.',
    '- Reserva `highlighted: true` para máximo 1 elemento focal (<=30%).',
    '- Devuelve ÚNICAMENTE un bloque JSON válido del objeto `Slide` corregido.',
    '',
    '```json',
    serializeSlideSchema(slide),
    '```',
  ].join('\n');
}
