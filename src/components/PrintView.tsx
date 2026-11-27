import React, { useMemo } from 'react';
import {
  Deck,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  ProjectIdentity,
  StyleVariant,
  ThemeMode,
  WhiteboardSheet,
} from '../types/presentation';
import { buildExportPages } from '../utils/pdfExportHelper';
import { renderStrokeElement } from './AnnotationLayer';
import { resolveCustomTokenStyle } from './SlideBackdropLayer';
import { SlideRenderer } from './SlideRenderer';

interface PrintViewProps {
  deck: Deck;
  theme: ThemeMode;
  variant: StyleVariant;
  identity: ProjectIdentity;
  whiteboardsBySlide?: Record<string, WhiteboardSheet[]>;
}

/**
 * Dedicated @media print container rendering each slide of the active deck
 * frozen at its exact configured `pdfKeyframe` (default 100) at 1:1 1920×1080,
 * interleaving any saved non-empty whiteboard sheets right after their anchor slide.
 */
export const PrintView: React.FC<PrintViewProps> = ({
  deck,
  theme,
  variant,
  identity,
  whiteboardsBySlide,
}) => {
  const pages = useMemo(
    () => buildExportPages(deck, whiteboardsBySlide),
    [deck, whiteboardsBySlide]
  );

  return (
    <div className="hidden print-only">
      {pages.map((page) => {
        if (page.kind === 'whiteboard') {
          return (
            <div
              key={page.id}
              data-theme={theme}
              data-variant={variant}
              data-identity={identity}
              className="print-slide-page slide-theme-root slide-bg-layer"
              style={{ width: LOGICAL_WIDTH, height: LOGICAL_HEIGHT }}
            >
              <svg
                viewBox={`0 0 ${LOGICAL_WIDTH} ${LOGICAL_HEIGHT}`}
                width={LOGICAL_WIDTH}
                height={LOGICAL_HEIGHT}
                shapeRendering="geometricPrecision"
                className="w-full h-full block"
              >
                {page.sheet.strokes.map((stroke) => renderStrokeElement(stroke))}
              </svg>
            </div>
          );
        }

        const slideTheme = page.slide.theme ?? deck.defaultTheme ?? theme;
        const slideVariant = page.slide.variant ?? deck.defaultVariant ?? variant;
        const slideIdentity = page.slide.identity ?? deck.defaultIdentity ?? identity;
        const customTokenStyle = resolveCustomTokenStyle(
          deck.customTokens,
          page.slide.customTokens
        );

        return (
          <div
            key={page.id}
            data-theme={slideTheme}
            data-variant={slideVariant}
            data-identity={slideIdentity}
            className="print-slide-page slide-theme-root slide-bg-layer"
            style={{
              ...customTokenStyle,
              width: LOGICAL_WIDTH,
              height: LOGICAL_HEIGHT,
            }}
          >
            <SlideRenderer
              slide={page.slide}
              animProgress={page.keyframe}
              liveLoopPhase={page.keyframe}
              isInspectingKeyframe={true}
              editable={false}
              canDragBlocks={false}
              selectedElementId={null}
              isPrint={true}
            />
          </div>
        );
      })}
    </div>
  );
};
