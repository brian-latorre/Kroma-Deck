import React from 'react';
import { ElementStyleOverride, Slide } from '../types/presentation';

export interface SelectableElementDescriptor {
  id: string;
  label: string;
  kind: 'block' | 'connector' | 'custom';
  defaultHighlighted?: boolean;
}

/**
 * Returns the canonical list of selectable elements & SVG connectors for a given slide
 * so canvas clicks and the EditModeDrawer Element Inspector stay 100% synchronized.
 */
export function getSelectableElementsForSlide(slide: Slide): SelectableElementDescriptor[] {
  switch (slide.layout) {
    case 'cover-centered':
      return [
        { id: 'cover-main', label: 'Bloque Portada', kind: 'block', defaultHighlighted: false },
        { id: 'cover-badge', label: 'Identificador inferior', kind: 'block', defaultHighlighted: false },
      ];

    case 'layered-architecture': {
      const layers = (slide.layers ?? []).slice(0, 3);
      return [
        { id: 'header', label: 'Encabezado', kind: 'block', defaultHighlighted: false },
        ...layers.map((l, idx) => ({
          id: `layer-card-${idx}`,
          label: `${l.tag || `Capa 0${idx + 1}`} · ${l.title}`,
          kind: 'block' as const,
          defaultHighlighted: Boolean(l.highlighted),
        })),
        ...layers.map((_, idx) => ({
          id: `conn-layer-${idx}`,
          label: `Conector Capa 0${idx + 1}`,
          kind: 'connector' as const,
          defaultHighlighted: Boolean(layers[idx]?.highlighted),
        })),
        { id: 'layers-descriptions', label: 'Descripciones', kind: 'block', defaultHighlighted: false },
      ];
    }

    case 'code-memory':
      return [
        { id: 'header', label: 'Encabezado', kind: 'block', defaultHighlighted: false },
        { id: 'code-terminal', label: 'Terminal de Código', kind: 'block', defaultHighlighted: false },
        { id: 'heap-diagram', label: 'Diagrama Heap PyObject', kind: 'block', defaultHighlighted: false },
        { id: 'conn-ptr-a', label: 'Flecha Puntero A → Heap', kind: 'connector', defaultHighlighted: true },
        { id: 'conn-ptr-b', label: 'Flecha Puntero B → Heap', kind: 'connector', defaultHighlighted: false },
      ];

    case 'git-topology':
      return [
        { id: 'header', label: 'Encabezado', kind: 'block', defaultHighlighted: false },
        { id: 'git-graph', label: 'Grafo Git SVG', kind: 'block', defaultHighlighted: false },
      ];

    case 'open-flow': {
      const stages = (slide.stages ?? []).slice(0, 4);
      return [
        { id: 'header', label: 'Encabezado', kind: 'block', defaultHighlighted: false },
        ...stages.map((st, idx) => ({
          id: `flow-stage-${idx}`,
          label: `Etapa ${st.number} · ${st.title}`,
          kind: 'block' as const,
          defaultHighlighted: Boolean(st.highlighted),
        })),
        ...stages.slice(0, 3).map((st, idx) => ({
          id: `conn-flow-${idx}`,
          label: `Flecha ${st.number} → 0${idx + 2}`,
          kind: 'connector' as const,
          defaultHighlighted: Boolean(st.highlighted),
        })),
      ];
    }

    case 'geometry-3d':
      return [
        { id: 'geo-info', label: 'Texto y Métricas', kind: 'block', defaultHighlighted: false },
        { id: 'geo-visual', label: 'Proyección 3D SVG', kind: 'block', defaultHighlighted: true },
      ];

    case 'closing-statement':
      return [
        { id: 'closing-main', label: 'Mensaje de Cierre', kind: 'block', defaultHighlighted: false },
        { id: 'closing-points', label: 'Claves Finales', kind: 'block', defaultHighlighted: false },
      ];

    case 'video-stage':
      return [
        { id: 'header', label: 'Encabezado', kind: 'block', defaultHighlighted: false },
        { id: 'video-frame', label: 'Marco de Video', kind: 'block', defaultHighlighted: false },
      ];

    case 'custom-scene':
      return (slide.elements ?? []).map((el, idx) => ({
        id: el.id,
        label: el.label || `${el.type} #${idx + 1}`,
        kind: 'custom' as const,
        defaultHighlighted: Boolean(el.highlighted),
      }));
  }
}

export function resolveHighlight(
  styleOverride: ElementStyleOverride | undefined,
  defaultHighlighted: boolean
): boolean {
  if (styleOverride?.highlighted !== undefined) {
    return styleOverride.highlighted;
  }
  return defaultHighlighted;
}

export function resolveAccent(styleOverride: ElementStyleOverride | undefined): string {
  return (
    styleOverride?.visualStyle?.accentOverride ||
    styleOverride?.accentColor ||
    'var(--accent)'
  );
}

function resolveShadowCss(
  shadow: ElementStyleOverride['visualStyle'] extends infer V
    ? V extends { shadow?: infer S }
      ? S
      : never
    : never,
  accent: string
): string | undefined {
  if (!shadow || shadow === 'none') return 'none';
  if (shadow === 'soft') {
    return '0 10px 28px -8px rgba(0, 0, 0, 0.22), 0 2px 6px rgba(0, 0, 0, 0.1)';
  }
  if (shadow === 'deep') {
    return '0 22px 54px -12px rgba(0, 0, 0, 0.38), 0 6px 16px -4px rgba(0, 0, 0, 0.2)';
  }
  if (shadow === 'glow') {
    return `0 0 0 1px ${accent}, 0 16px 42px -10px color-mix(in srgb, ${accent} 42%, transparent)`;
  }
  return undefined;
}

export function getContainerSurfaceClass(
  containerStyle: ElementStyleOverride['containerStyle']
): string {
  if (containerStyle === 'glass') return 'slide-surface-glass';
  return '';
}

/**
 * Resolves container background, border, shadow, and optional visualStyle overrides
 * across all 10 supported `containerStyle` presets while preserving 100% compatibility
 * with legacy ('default' | 'solid' | 'outline' | 'open') elements.
 */
export function resolveContainerStyles(
  styleOverride: ElementStyleOverride | undefined,
  isHighlighted: boolean,
  defaultBorder: string,
  defaultBg: string
): React.CSSProperties {
  const accent = resolveAccent(styleOverride);
  const explicitAccent = styleOverride?.visualStyle?.accentOverride || styleOverride?.accentColor;
  const mode = styleOverride?.containerStyle ?? 'default';
  const vs = styleOverride?.visualStyle;

  let base: React.CSSProperties;

  if (mode === 'open') {
    base = {
      backgroundColor: 'transparent',
      border: '1.5px solid transparent',
    };
  } else if (mode === 'outline') {
    base = {
      backgroundColor: 'transparent',
      border: isHighlighted
        ? `2.5px solid ${accent}`
        : `1.5px solid ${explicitAccent || 'var(--slide-border-strong)'}`,
    };
  } else if (mode === 'solid') {
    base = {
      backgroundColor: isHighlighted
        ? explicitAccent
          ? `${explicitAccent}24`
          : 'var(--accent-soft)'
        : 'var(--slide-surface-subtle)',
      border: isHighlighted
        ? `2.5px solid ${accent}`
        : `1.5px solid ${explicitAccent || 'var(--slide-border-strong)'}`,
    };
  } else if (mode === 'elevated') {
    base = {
      backgroundColor: isHighlighted
        ? `color-mix(in srgb, ${accent} 10%, var(--slide-surface))`
        : 'var(--slide-surface)',
      border: isHighlighted
        ? `2px solid ${accent}`
        : `1px solid ${explicitAccent || 'var(--slide-border-strong)'}`,
      boxShadow:
        '0 14px 36px -10px rgba(0, 0, 0, 0.24), 0 3px 10px -2px rgba(0, 0, 0, 0.12)',
    };
  } else if (mode === 'glass') {
    base = {
      border: isHighlighted
        ? `2px solid ${accent}`
        : `1px solid ${explicitAccent || 'var(--slide-border-strong)'}`,
      boxShadow: '0 10px 28px -10px rgba(0, 0, 0, 0.18)',
    };
  } else if (mode === 'gradient') {
    base = {
      backgroundImage: `linear-gradient(135deg, color-mix(in srgb, ${accent} ${
        isHighlighted ? '24%' : '15%'
      }, var(--slide-surface)) 0%, var(--slide-surface) 58%, var(--slide-surface-subtle) 100%)`,
      backgroundColor: 'var(--slide-surface)',
      border: isHighlighted
        ? `2px solid ${accent}`
        : `1.5px solid color-mix(in srgb, ${accent} 40%, var(--slide-border))`,
      boxShadow: '0 12px 32px -10px rgba(0, 0, 0, 0.2)',
    };
  } else if (mode === 'accent-bar') {
    base = {
      backgroundColor: isHighlighted
        ? `color-mix(in srgb, ${accent} 12%, var(--slide-surface))`
        : 'var(--slide-surface)',
      borderTop: '1px solid var(--slide-border)',
      borderRight: '1px solid var(--slide-border)',
      borderBottom: '1px solid var(--slide-border)',
      borderLeft: `6px solid ${accent}`,
      boxShadow: '0 8px 24px -10px rgba(0, 0, 0, 0.16)',
    };
  } else if (mode === 'technical-frame') {
    base = {
      backgroundColor: isHighlighted
        ? `color-mix(in srgb, ${accent} 9%, var(--slide-surface))`
        : 'color-mix(in srgb, var(--slide-surface) 88%, var(--slide-bg))',
      border: `1.5px dashed ${isHighlighted ? accent : explicitAccent || 'var(--slide-border-strong)'}`,
    };
  } else if (mode === 'pill') {
    base = {
      backgroundColor: isHighlighted
        ? `color-mix(in srgb, ${accent} 18%, var(--slide-surface))`
        : 'var(--accent-soft)',
      border: `1.5px solid ${isHighlighted ? accent : explicitAccent || 'var(--accent-border)'}`,
      borderRadius: '9999px',
    };
  } else {
    // 'default'
    base = {
      backgroundColor: isHighlighted
        ? explicitAccent
          ? `${explicitAccent}22`
          : 'var(--accent-soft)'
        : defaultBg,
      border: isHighlighted
        ? `2.5px solid ${accent}`
        : explicitAccent
          ? `2px solid ${explicitAccent}`
          : defaultBorder,
    };
  }

  // Merge fine-grained optional ElementVisualStyle overrides cleanly
  if (vs) {
    if (vs.background) {
      base.backgroundColor = vs.background;
      if (!vs.gradient) base.backgroundImage = 'none';
    }
    if (vs.gradient) {
      base.backgroundImage = vs.gradient;
    }
    if (vs.borderColor || typeof vs.borderWidth === 'number') {
      const bw = typeof vs.borderWidth === 'number' ? Math.max(0, vs.borderWidth) : 1.5;
      const bc = vs.borderColor || accent;
      if (mode === 'accent-bar') {
        base.borderTop = `${bw}px solid ${bc}`;
        base.borderRight = `${bw}px solid ${bc}`;
        base.borderBottom = `${bw}px solid ${bc}`;
        base.borderLeft = `${Math.max(4, bw + 4)}px solid ${accent}`;
      } else {
        base.border = bw === 0 ? 'none' : `${bw}px solid ${bc}`;
      }
    }
    if (vs.shadow !== undefined) {
      base.boxShadow = resolveShadowCss(vs.shadow, accent);
    }
  }

  return base;
}

export function resolveTextOffsetStyle(
  styleOverride: ElementStyleOverride | undefined
): React.CSSProperties | undefined {
  const off = styleOverride?.textOffset;
  if (!off || (off.x === 0 && off.y === 0)) return undefined;
  return {
    transform: `translate3d(${off.x}px, ${off.y}px, 0)`,
  };
}

