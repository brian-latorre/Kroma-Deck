import React from 'react';
import {
  CustomTokens,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  SlideBackdrop,
} from '../types/presentation';

const TOKEN_KEY_MAP: Record<string, string[]> = {
  bgCanvas: ['--slide-bg', '--bg-canvas'],
  bgSurface: ['--slide-surface', '--bg-surface'],
  bgSurfaceSubtle: ['--slide-surface-subtle', '--bg-surface-subtle'],
  textPrimary: ['--slide-text-primary', '--text-primary'],
  textSecondary: ['--slide-text-secondary', '--text-secondary'],
  textMuted: ['--slide-text-muted', '--text-muted'],
  accent: ['--accent'],
  accentSecondary: ['--accent-secondary'],
  accentSoft: ['--accent-soft'],
  accentBorder: ['--accent-border'],
  borderSubtle: ['--slide-border', '--border-subtle'],
  borderStrong: ['--slide-border-strong', '--border-strong'],
};

function sanitizeCssValue(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > 160) return null;
  const lower = trimmed.toLowerCase();
  if (
    lower.includes('javascript:') ||
    lower.includes('expression(') ||
    lower.includes('url(') ||
    trimmed.includes(';') ||
    trimmed.includes('{') ||
    trimmed.includes('}')
  ) {
    return null;
  }
  return trimmed;
}

function hexToRgba(hex: string, alpha: number): string | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Merges optional Deck-level and Slide-level `customTokens` into safe inline CSS custom
 * properties so custom palettes propagate cleanly to HTML, SVG graphics, and PDF export.
 */
export function resolveCustomTokenStyle(
  deckTokens?: CustomTokens,
  slideTokens?: CustomTokens
): React.CSSProperties | undefined {
  if (!deckTokens && !slideTokens) return undefined;

  const merged: Record<string, string | undefined> = {
    ...(deckTokens ?? {}),
    ...(slideTokens ?? {}),
  };

  const cssVars: Record<string, string> = {};

  for (const [rawKey, rawValue] of Object.entries(merged)) {
    const safeVal = sanitizeCssValue(rawValue);
    if (!safeVal) continue;

    if (rawKey.startsWith('--')) {
      if (/^--[a-zA-Z0-9-_]+$/.test(rawKey)) {
        cssVars[rawKey] = safeVal;
        if (rawKey === '--bg-canvas') cssVars['--slide-bg'] = safeVal;
        if (rawKey === '--slide-bg') cssVars['--bg-canvas'] = safeVal;
        if (rawKey === '--bg-surface') cssVars['--slide-surface'] = safeVal;
        if (rawKey === '--slide-surface') cssVars['--bg-surface'] = safeVal;
        if (rawKey === '--text-primary') cssVars['--slide-text-primary'] = safeVal;
        if (rawKey === '--slide-text-primary') cssVars['--text-primary'] = safeVal;
        if (rawKey === '--text-secondary') cssVars['--slide-text-secondary'] = safeVal;
        if (rawKey === '--slide-text-secondary') cssVars['--text-secondary'] = safeVal;
      }
      continue;
    }

    const mappedTargets = TOKEN_KEY_MAP[rawKey];
    if (mappedTargets) {
      for (const target of mappedTargets) {
        cssVars[target] = safeVal;
      }
    }
  }

  // Derive soft & border accent tokens automatically if custom accent is provided without explicit soft/border
  if (cssVars['--accent']) {
    if (!cssVars['--accent-soft']) {
      cssVars['--accent-soft'] =
        hexToRgba(cssVars['--accent'], 0.15) ??
        `color-mix(in srgb, ${cssVars['--accent']} 15%, transparent)`;
    }
    if (!cssVars['--accent-border']) {
      cssVars['--accent-border'] =
        hexToRgba(cssVars['--accent'], 0.48) ??
        `color-mix(in srgb, ${cssVars['--accent']} 48%, transparent)`;
    }
    if (!cssVars['--accent-secondary']) {
      cssVars['--accent-secondary'] = cssVars['--accent'];
    }
  }

  if (Object.keys(cssVars).length === 0) return undefined;
  return cssVars as React.CSSProperties;
}

interface SlideBackdropLayerProps {
  backdrop?: SlideBackdrop;
}

/**
 * Pure-CSS + lightweight SVG backdrop layer rendered behind slide content inside 1920x1080.
 * Zero blur filters or expensive repaints; fully resolves CSS tokens for live 60fps and PDF export.
 */
export const SlideBackdropLayer: React.FC<SlideBackdropLayerProps> = ({ backdrop }) => {
  if (!backdrop) return null;

  const pattern = backdrop.pattern ?? 'inherit';
  const glow = backdrop.glow ?? 'none';
  const splitPanel = backdrop.splitPanel;

  const hasExplicitPattern = pattern !== 'inherit';
  const hasGlow = glow !== 'none';
  const hasSplit = Boolean(splitPanel);

  if (!hasExplicitPattern && !hasGlow && !hasSplit) {
    return null;
  }

  const patternStyle: React.CSSProperties | undefined = (() => {
    if (pattern === 'inherit') return undefined;
    if (pattern === 'none') {
      return {
        backgroundColor: 'var(--slide-bg)',
        backgroundImage: 'none',
      };
    }
    if (pattern === 'dots') {
      return {
        backgroundColor: 'var(--slide-bg)',
        backgroundImage:
          'radial-gradient(circle, var(--slide-border-strong) 1.5px, transparent 1.5px)',
        backgroundSize: '36px 36px',
      };
    }
    if (pattern === 'grid') {
      return {
        backgroundColor: 'var(--slide-bg)',
        backgroundImage:
          'linear-gradient(to right, var(--slide-grid-color-major) 1px, transparent 1px), linear-gradient(to bottom, var(--slide-grid-color-major) 1px, transparent 1px), linear-gradient(to right, var(--slide-grid-color) 1px, transparent 1px), linear-gradient(to bottom, var(--slide-grid-color) 1px, transparent 1px)',
        backgroundSize: '96px 96px, 96px 96px, 24px 24px, 24px 24px',
      };
    }
    if (pattern === 'diagonal') {
      return {
        backgroundColor: 'var(--slide-bg)',
        backgroundImage:
          'repeating-linear-gradient(-45deg, transparent 0px, transparent 22px, var(--slide-grid-color) 22px, var(--slide-grid-color) 23.5px)',
      };
    }
    // isometric handled with crisp inline SVG pattern below
    return {
      backgroundColor: 'var(--slide-bg)',
      backgroundImage: 'none',
    };
  })();

  const splitRectStyle: React.CSSProperties | undefined = (() => {
    if (!splitPanel) return undefined;
    const ratio = Math.max(0.15, Math.min(0.75, Number(splitPanel.ratio) || 0.42));
    const pct = `${Math.round(ratio * 1000) / 10}%`;

    const toneBg =
      splitPanel.tone === 'accent'
        ? 'var(--accent-soft)'
        : splitPanel.tone === 'contrast'
          ? 'var(--slide-surface-subtle)'
          : 'var(--slide-surface)';

    const borderCss =
      splitPanel.tone === 'accent'
        ? '1.5px solid var(--accent-border)'
        : '1.5px solid var(--slide-border-strong)';

    if (splitPanel.side === 'left') {
      return {
        left: 0,
        top: 0,
        width: pct,
        height: '100%',
        backgroundColor: toneBg,
        borderRight: borderCss,
      };
    }
    if (splitPanel.side === 'right') {
      return {
        right: 0,
        top: 0,
        width: pct,
        height: '100%',
        backgroundColor: toneBg,
        borderLeft: borderCss,
      };
    }
    return {
      left: 0,
      top: 0,
      width: '100%',
      height: pct,
      backgroundColor: toneBg,
      borderBottom: borderCss,
    };
  })();

  const glowStyle: React.CSSProperties | undefined = (() => {
    if (glow === 'none') return undefined;
    if (glow === 'top-right') {
      return {
        backgroundImage:
          'radial-gradient(ellipse 980px 680px at 88% 12%, var(--accent-soft) 0%, transparent 70%)',
      };
    }
    if (glow === 'bottom-left') {
      return {
        backgroundImage:
          'radial-gradient(ellipse 980px 680px at 14% 88%, var(--accent-soft) 0%, transparent 70%)',
      };
    }
    if (glow === 'center') {
      return {
        backgroundImage:
          'radial-gradient(ellipse 1080px 620px at 50% 48%, var(--accent-soft) 0%, transparent 72%)',
      };
    }
    // dual
    return {
      backgroundImage:
        'radial-gradient(ellipse 840px 580px at 88% 14%, var(--accent-soft) 0%, transparent 68%), radial-gradient(ellipse 760px 520px at 12% 88%, var(--accent-soft) 0%, transparent 70%)',
    };
  })();

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none overflow-hidden"
      style={{ width: LOGICAL_WIDTH, height: LOGICAL_HEIGHT, zIndex: 0 }}
    >
      {/* 1. Explicit Pattern / Clean Canvas Override */}
      {patternStyle && (
        <div className="absolute inset-0" style={patternStyle} />
      )}

      {/* Isometric crisp vector lattice */}
      {pattern === 'isometric' && (
        <svg
          width={LOGICAL_WIDTH}
          height={LOGICAL_HEIGHT}
          viewBox={`0 0 ${LOGICAL_WIDTH} ${LOGICAL_HEIGHT}`}
          className="absolute inset-0 w-full h-full"
        >
          <defs>
            <pattern
              id="kroma-backdrop-iso"
              width="64"
              height="37"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 0 18.5 L 32 0 L 64 18.5 L 32 37 Z"
                fill="none"
                stroke="var(--slide-grid-color-major)"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect
            x="0"
            y="0"
            width={LOGICAL_WIDTH}
            height={LOGICAL_HEIGHT}
            fill="url(#kroma-backdrop-iso)"
          />
        </svg>
      )}

      {/* 2. Split Editorial Panel */}
      {splitRectStyle && (
        <div className="absolute" style={splitRectStyle} />
      )}

      {/* 3. Atmospheric Radial Glow (zero GPU blur cost) */}
      {glowStyle && (
        <div className="absolute inset-0" style={glowStyle} />
      )}
    </div>
  );
};
