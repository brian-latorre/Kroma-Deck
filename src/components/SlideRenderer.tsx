import React from 'react';
import {
  DEFAULT_CODE_DIAGRAM,
  DEFAULT_GEOMETRY_3D,
  DEFAULT_GIT_DATA,
  DEFAULT_VIDEO_STAGE,
} from '../data/demoDecks';
import {
  BlockOffset,
  CodeDiagramMeta,
  ConnectorOverride,
  ElementStyleOverride,
  Geometry3DData,
  GitTopologyData,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  Slide,
  VideoControlHandlers,
  VideoStageData,
} from '../types/presentation';
import { easeSlowInSlowOut } from '../utils/drawingEngine';
import {
  resolveAccent,
  resolveContainerStyles,
  resolveHighlight,
  resolveTextOffsetStyle,
} from '../utils/slideElements';
import { CustomSceneRenderer } from './CustomSceneRenderer';
import { DraggableBlock } from './DraggableBlock';
import { EditableSvgConnector } from './EditableSvgConnector';
import { EditableText } from './EditableText';
import { MathText } from './MathText';
import { SlideBackdropLayer } from './SlideBackdropLayer';
import { VideoFramePlayer } from './VideoFramePlayer';
import { Wireframe3DProjection } from './Wireframe3DProjection';

interface SlideRendererProps {
  slide: Slide;
  animProgress: number; // 0 .. 100
  liveLoopPhase?: number; // 0 .. 100 continuous live loop phase when playbackMode === 'loop'
  isInspectingKeyframe?: boolean;
  isPrint?: boolean;
  editable?: boolean;
  canDragBlocks?: boolean;
  selectedElementId?: string | null;
  multiSelectedIds?: string[];
  croppingElementId?: string | null;
  qaHighlightedMap?: Record<string, 'error' | 'warning'>;
  onSelectElement?: (id: string | null) => void;
  onToggleMultiSelect?: (id: string) => void;
  onToggleCropElement?: (id: string | null) => void;
  canvasScale?: number;
  videoControls?: VideoControlHandlers;
  isPrimaryVideoStage?: boolean;
  onUpdateSlide?: (updater: (prev: Slide) => Slide) => void;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easedRange(progress: number, start: number, end: number): number {
  if (end <= start) return progress >= end ? 1 : 0;
  const raw = clamp01((progress - start) / (end - start));
  return easeSlowInSlowOut(raw);
}

export const SlideRenderer: React.FC<SlideRendererProps> = React.memo(({
  slide,
  animProgress,
  liveLoopPhase = 0,
  isInspectingKeyframe = false,
  isPrint = false,
  editable = false,
  canDragBlocks = false,
  selectedElementId = null,
  multiSelectedIds = [],
  croppingElementId = null,
  qaHighlightedMap,
  onSelectElement,
  onToggleMultiSelect,
  onToggleCropElement,
  canvasScale = 1,
  videoControls,
  isPrimaryVideoStage = false,
  onUpdateSlide,
}) => {
  const handleOffsetChange = (blockId: string, offset: BlockOffset) => {
    if (!onUpdateSlide) return;
    onUpdateSlide((prev) => ({
      ...prev,
      blockOffsets: {
        ...(prev.blockOffsets ?? {}),
        [blockId]: offset,
      },
    }));
  };

  const handleConnectorChange = (connId: string, override: ConnectorOverride) => {
    if (!onUpdateSlide) return;
    onUpdateSlide((prev) => ({
      ...prev,
      connectorOverrides: {
        ...(prev.connectorOverrides ?? {}),
        [connId]: override,
      },
    }));
  };

  const updateField = <K extends keyof Slide>(key: K, value: Slide[K]) => {
    if (!onUpdateSlide) return;
    onUpdateSlide((prev) => ({ ...prev, [key]: value }));
  };

  const offsets = slide.blockOffsets ?? {};
  const elementStyles = slide.elementStyles ?? {};
  const connectorOverrides = slide.connectorOverrides ?? {};

  return (
    <div
      onPointerDown={() => {
        if (canDragBlocks && onSelectElement) {
          onSelectElement(null);
        }
      }}
      className="relative overflow-hidden box-border select-none"
      style={{
        width: LOGICAL_WIDTH,
        height: LOGICAL_HEIGHT,
        padding: slide.layout === 'custom-scene' ? 0 : '88px 116px',
        color: 'var(--slide-text-primary)',
        fontFamily: 'var(--font-body)',
      }}
    >
      <SlideBackdropLayer backdrop={slide.backdrop} />
      <div className="relative z-10 w-full h-full">
      {slide.layout === 'cover-centered' && (
        <CoverCenteredView
          slide={slide}
          animProgress={animProgress}
          offsets={offsets}
          elementStyles={elementStyles}
          editable={editable}
          canDragBlocks={canDragBlocks}
          selectedElementId={selectedElementId}
          onSelectElement={onSelectElement}
          canvasScale={canvasScale}
          onOffsetChange={handleOffsetChange}
          onUpdateField={updateField}
        />
      )}

      {slide.layout === 'layered-architecture' && (
        <LayeredArchitectureView
          slide={slide}
          animProgress={animProgress}
          offsets={offsets}
          elementStyles={elementStyles}
          connectorOverrides={connectorOverrides}
          editable={editable}
          canDragBlocks={canDragBlocks}
          selectedElementId={selectedElementId}
          onSelectElement={onSelectElement}
          canvasScale={canvasScale}
          onOffsetChange={handleOffsetChange}
          onConnectorChange={handleConnectorChange}
          onUpdateSlide={onUpdateSlide}
          onUpdateField={updateField}
        />
      )}

      {slide.layout === 'code-memory' && (
        <CodeMemoryView
          slide={slide}
          animProgress={animProgress}
          offsets={offsets}
          elementStyles={elementStyles}
          connectorOverrides={connectorOverrides}
          editable={editable}
          canDragBlocks={canDragBlocks}
          selectedElementId={selectedElementId}
          onSelectElement={onSelectElement}
          canvasScale={canvasScale}
          onOffsetChange={handleOffsetChange}
          onConnectorChange={handleConnectorChange}
          onUpdateSlide={onUpdateSlide}
          onUpdateField={updateField}
        />
      )}

      {slide.layout === 'git-topology' && (
        <GitTopologyView
          slide={slide}
          animProgress={animProgress}
          offsets={offsets}
          elementStyles={elementStyles}
          editable={editable}
          canDragBlocks={canDragBlocks}
          selectedElementId={selectedElementId}
          onSelectElement={onSelectElement}
          canvasScale={canvasScale}
          onOffsetChange={handleOffsetChange}
          onUpdateField={updateField}
        />
      )}

      {slide.layout === 'open-flow' && (
        <OpenFlowView
          slide={slide}
          animProgress={animProgress}
          offsets={offsets}
          elementStyles={elementStyles}
          connectorOverrides={connectorOverrides}
          editable={editable}
          canDragBlocks={canDragBlocks}
          selectedElementId={selectedElementId}
          onSelectElement={onSelectElement}
          canvasScale={canvasScale}
          onOffsetChange={handleOffsetChange}
          onConnectorChange={handleConnectorChange}
          onUpdateSlide={onUpdateSlide}
          onUpdateField={updateField}
        />
      )}

      {slide.layout === 'geometry-3d' && (
        <Geometry3DView
          slide={slide}
          animProgress={animProgress}
          liveLoopPhase={liveLoopPhase}
          isInspectingKeyframe={isInspectingKeyframe}
          isPrint={isPrint}
          offsets={offsets}
          elementStyles={elementStyles}
          editable={editable}
          canDragBlocks={canDragBlocks}
          selectedElementId={selectedElementId}
          onSelectElement={onSelectElement}
          canvasScale={canvasScale}
          onOffsetChange={handleOffsetChange}
          onUpdateSlide={onUpdateSlide}
          onUpdateField={updateField}
        />
      )}

      {slide.layout === 'closing-statement' && (
        <ClosingStatementView
          slide={slide}
          animProgress={animProgress}
          offsets={offsets}
          elementStyles={elementStyles}
          editable={editable}
          canDragBlocks={canDragBlocks}
          selectedElementId={selectedElementId}
          onSelectElement={onSelectElement}
          canvasScale={canvasScale}
          onOffsetChange={handleOffsetChange}
          onUpdateSlide={onUpdateSlide}
        />
      )}

      {slide.layout === 'video-stage' && (
        <VideoStageView
          slide={slide}
          isPrint={isPrint}
          offsets={offsets}
          elementStyles={elementStyles}
          editable={editable}
          canDragBlocks={canDragBlocks}
          selectedElementId={selectedElementId}
          onSelectElement={onSelectElement}
          canvasScale={canvasScale}
          videoControls={videoControls}
          isPrimaryVideoStage={isPrimaryVideoStage}
          onOffsetChange={handleOffsetChange}
          onUpdateField={updateField}
        />
      )}

      {slide.layout === 'custom-scene' && (
        <CustomSceneRenderer
          slide={slide}
          animProgress={animProgress}
          liveLoopPhase={liveLoopPhase}
          isInspectingKeyframe={isInspectingKeyframe}
          isPrint={isPrint}
          elementStyles={elementStyles}
          editable={editable}
          canDragBlocks={canDragBlocks}
          selectedElementId={selectedElementId}
          multiSelectedIds={canDragBlocks ? multiSelectedIds : []}
          croppingElementId={canDragBlocks ? croppingElementId : null}
          qaHighlightedMap={canDragBlocks ? qaHighlightedMap : undefined}
          onSelectElement={onSelectElement}
          onToggleMultiSelect={canDragBlocks ? onToggleMultiSelect : undefined}
          onToggleCropElement={canDragBlocks ? onToggleCropElement : undefined}
          canvasScale={canvasScale}
          videoControls={videoControls}
          isPrimaryVideoStage={isPrimaryVideoStage}
          onUpdateSlide={onUpdateSlide}
        />
      )}
      </div>
    </div>
  );
});
SlideRenderer.displayName = 'SlideRenderer';

/* ============================================================================
   1. PORTADA CENTRADA LIMPIA
   ============================================================================ */
interface CoverProps {
  slide: Slide;
  animProgress: number;
  offsets: Record<string, BlockOffset>;
  elementStyles: Record<string, ElementStyleOverride>;
  editable: boolean;
  canDragBlocks: boolean;
  selectedElementId: string | null;
  onSelectElement?: (id: string | null) => void;
  canvasScale: number;
  onOffsetChange: (blockId: string, offset: BlockOffset) => void;
  onUpdateField: <K extends keyof Slide>(key: K, value: Slide[K]) => void;
}

const CoverCenteredView: React.FC<CoverProps> = ({
  slide,
  animProgress,
  offsets,
  elementStyles,
  editable,
  canDragBlocks,
  selectedElementId,
  onSelectElement,
  canvasScale,
  onOffsetChange,
  onUpdateField,
}) => {
  const pEmblem = easedRange(animProgress, 0, 32);
  const pTitle = easedRange(animProgress, 14, 58);
  const pSubtitle = easedRange(animProgress, 38, 80);
  const pBadge = easedRange(animProgress, 62, 100);

  const mainStyle = elementStyles['cover-main'];
  const mainHighlighted = resolveHighlight(mainStyle, false);
  const mainAccent = resolveAccent(mainStyle);

  const badgeStyle = elementStyles['cover-badge'];
  const badgeHighlighted = resolveHighlight(badgeStyle, false);
  const badgeAccent = resolveAccent(badgeStyle);

  return (
    <div className="w-full h-full flex flex-col items-center justify-between text-center">
      <div className="h-[48px]" aria-hidden="true" />

      <DraggableBlock
        blockId="cover-main"
        label="Bloque Portada"
        offset={offsets['cover-main']}
        canDrag={canDragBlocks}
        selected={selectedElementId === 'cover-main'}
        onSelect={(id) => onSelectElement?.(id)}
        canvasScale={canvasScale}
        onChangeOffset={onOffsetChange}
        className="flex flex-col items-center max-w-[1440px] w-full p-6 box-border"
        style={{
          borderRadius: 'var(--slide-radius)',
          ...resolveContainerStyles(mainStyle, mainHighlighted, 'none', 'transparent'),
        }}
        maxX={180}
        maxY={120}
      >
        <div
          className="mb-12 flex items-center justify-center"
          style={{
            width: 96,
            height: 96,
            borderRadius: 'var(--slide-radius)',
            border: `2px solid ${mainAccent}`,
            backgroundColor: mainStyle?.accentColor ? `${mainStyle.accentColor}22` : 'var(--accent-soft)',
            opacity: pEmblem,
            transform: `translate3d(0, ${(1 - pEmblem) * 28}px, 0) scale(${0.86 + pEmblem * 0.14})`,
          }}
        >
          <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true">
            <rect
              x="6"
              y="8"
              width="36"
              height="9"
              rx="1.5"
              stroke={mainAccent}
              strokeWidth="2.5"
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - pEmblem}
            />
            <rect
              x="6"
              y="20.5"
              width="36"
              height="9"
              rx="1.5"
              stroke="var(--slide-text-primary)"
              strokeWidth="2"
              strokeOpacity="0.65"
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - easedRange(animProgress, 8, 38)}
            />
            <rect
              x="6"
              y="33"
              width="36"
              height="9"
              rx="1.5"
              stroke="var(--slide-text-primary)"
              strokeWidth="2"
              strokeOpacity="0.35"
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - easedRange(animProgress, 16, 46)}
            />
          </svg>
        </div>

        <div className="w-full" style={resolveTextOffsetStyle(mainStyle)}>
          <div
            className="w-full"
            style={{
              opacity: pTitle,
              transform: `translate3d(0, ${(1 - pTitle) * 34}px, 0)`,
            }}
          >
            <EditableText
              as="h1"
              value={slide.title}
              editable={editable}
              onChange={(v) => onUpdateField('title', v)}
              maxLength={85}
              className="slide-display-title text-center w-full break-words"
              style={{
                fontSize: 'calc(84px * var(--slide-h1-scale))',
                lineHeight: 1.14,
                color: mainHighlighted ? mainAccent : 'var(--slide-text-primary)',
              }}
            />
          </div>

          <div
            className="mt-9 max-w-[1060px] mx-auto w-full"
            style={{
              opacity: pSubtitle,
              transform: `translate3d(0, ${(1 - pSubtitle) * 26}px, 0)`,
            }}
          >
            <EditableText
              as="p"
              value={slide.subtitle}
              editable={editable}
              multiline
              onChange={(v) => onUpdateField('subtitle', v)}
              maxLength={170}
              className="slide-body-text text-center break-words"
              style={{
                fontSize: '31px',
                lineHeight: 1.48,
                color: 'var(--slide-text-secondary)',
              }}
            />
          </div>
        </div>
      </DraggableBlock>

      <DraggableBlock
        blockId="cover-badge"
        label="Identificador"
        offset={offsets['cover-badge']}
        canDrag={canDragBlocks}
        selected={selectedElementId === 'cover-badge'}
        onSelect={(id) => onSelectElement?.(id)}
        canvasScale={canvasScale}
        onChangeOffset={onOffsetChange}
        maxX={260}
        maxY={80}
      >
        <div
          className="inline-flex items-center gap-3 px-6 py-3"
          style={{
            borderRadius: 'var(--slide-radius-sm)',
            ...resolveContainerStyles(
              badgeStyle,
              badgeHighlighted,
              '1.5px solid var(--slide-border-strong)',
              'var(--slide-surface)'
            ),
            opacity: pBadge,
            transform: `translate3d(0, ${(1 - pBadge) * 20}px, 0)`,
          }}
        >
          <span
            className="w-2.5 h-2.5 shrink-0"
            style={{
              backgroundColor: badgeAccent,
              borderRadius: 'var(--slide-radius-sm)',
            }}
            aria-hidden="true"
          />
          <div style={resolveTextOffsetStyle(badgeStyle)}>
            <EditableText
              as="span"
              value={slide.badge ?? 'Core CS · Ingeniería de Sistemas'}
              editable={editable}
              onChange={(v) => onUpdateField('badge', v)}
              maxLength={60}
              className="slide-mono tracking-wide whitespace-nowrap"
              style={{
                fontSize: '21px',
                color: badgeHighlighted ? badgeAccent : 'var(--slide-text-secondary)',
              }}
            />
          </div>
        </div>
      </DraggableBlock>
    </div>
  );
};

/* ============================================================================
   2. ARQUITECTURA EN CAPAS (BLOQUES & CONECTORES SVG GRANULARMENTE EDITABLES)
   ============================================================================ */
interface LayeredProps {
  slide: Slide;
  animProgress: number;
  offsets: Record<string, BlockOffset>;
  elementStyles: Record<string, ElementStyleOverride>;
  connectorOverrides: Record<string, ConnectorOverride>;
  editable: boolean;
  canDragBlocks: boolean;
  selectedElementId: string | null;
  onSelectElement?: (id: string | null) => void;
  canvasScale: number;
  onOffsetChange: (blockId: string, offset: BlockOffset) => void;
  onConnectorChange: (connId: string, next: ConnectorOverride) => void;
  onUpdateSlide?: (updater: (prev: Slide) => Slide) => void;
  onUpdateField: <K extends keyof Slide>(key: K, value: Slide[K]) => void;
}

const LayeredArchitectureView: React.FC<LayeredProps> = ({
  slide,
  animProgress,
  offsets,
  elementStyles,
  connectorOverrides,
  editable,
  canDragBlocks,
  selectedElementId,
  onSelectElement,
  canvasScale,
  onOffsetChange,
  onConnectorChange,
  onUpdateSlide,
  onUpdateField,
}) => {
  const layers = (slide.layers ?? []).slice(0, 3);
  const headerStyle = elementStyles['header'];
  const headerHighlighted = resolveHighlight(headerStyle, false);

  const updateLayer = (
    idx: number,
    patch: { title?: string; description?: string; tag?: string }
  ) => {
    if (!onUpdateSlide) return;
    onUpdateSlide((prev) => {
      const nextLayers = (prev.layers ?? []).map((item, i) =>
        i === idx ? { ...item, ...patch } : item
      );
      return { ...prev, layers: nextLayers };
    });
  };

  const isStepMode = slide.animation?.playbackMode === 'step-by-step';
  const pHeader = isStepMode ? 1 : easedRange(animProgress, 0, 16);
  const layerVis = isStepMode
    ? [
        easedRange(animProgress, 0, 33),
        easedRange(animProgress, 33, 66),
        easedRange(animProgress, 66, 100),
      ]
    : [
        easedRange(animProgress, 2, 33),
        easedRange(animProgress, 34, 66),
        easedRange(animProgress, 67, 100),
      ];

  const rowHeight = 166;
  const rowGap = 34;
  const totalHeight = rowHeight * 3 + rowGap * 2;
  const rowCenters = [
    rowHeight / 2,
    rowHeight + rowGap + rowHeight / 2,
    (rowHeight + rowGap) * 2 + rowHeight / 2,
  ];

  const descStyle = elementStyles['layers-descriptions'];

  return (
    <div className="w-full h-full flex flex-col justify-between overflow-hidden">
      <DraggableBlock
        blockId="header"
        label="Encabezado"
        offset={offsets['header']}
        canDrag={canDragBlocks}
        selected={selectedElementId === 'header'}
        onSelect={(id) => onSelectElement?.(id)}
        canvasScale={canvasScale}
        onChangeOffset={onOffsetChange}
        className="max-w-[1480px] shrink-0"
        maxX={160}
        maxY={64}
      >
        <div
          style={{
            opacity: Math.max(0.15, pHeader),
            transform: `translate3d(0, ${(1 - pHeader) * 20}px, 0)`,
          }}
        >
          <div style={resolveTextOffsetStyle(headerStyle)}>
            <EditableText
              as="h2"
              value={slide.title}
              editable={editable}
              onChange={(v) => onUpdateField('title', v)}
              maxLength={75}
              className="slide-display-title break-words"
              style={{
                fontSize: 'calc(56px * var(--slide-h2-scale))',
                lineHeight: 1.12,
                color: headerHighlighted ? resolveAccent(headerStyle) : 'var(--slide-text-primary)',
              }}
            />
            <EditableText
              as="p"
              value={slide.subtitle}
              editable={editable}
              multiline
              onChange={(v) => onUpdateField('subtitle', v)}
              maxLength={160}
              className="slide-body-text mt-4 max-w-[1280px] break-words"
              style={{
                fontSize: '26px',
                lineHeight: 1.42,
                color: 'var(--slide-text-secondary)',
              }}
            />
          </div>
        </div>
      </DraggableBlock>

      <div
        className="grid items-center w-full shrink-0"
        style={{
          gridTemplateColumns: '500px 180px 1fr',
          height: totalHeight,
        }}
      >
        {/* Left column: 3 individually selectable & draggable architectural blocks */}
        <div className="flex flex-col" style={{ gap: rowGap }}>
          {layers.map((layer, idx) => {
            const cardId = `layer-card-${idx}`;
            const cardStyle = elementStyles[cardId];
            const isHighlighted = resolveHighlight(cardStyle, Boolean(layer.highlighted));
            const accent = resolveAccent(cardStyle);
            const vis = layerVis[idx] ?? 1;

            return (
              <DraggableBlock
                key={layer.id}
                blockId={cardId}
                label={layer.tag || `Capa 0${idx + 1}`}
                offset={offsets[cardId]}
                canDrag={canDragBlocks}
                selected={selectedElementId === cardId}
                onSelect={(id) => onSelectElement?.(id)}
                canvasScale={canvasScale}
                onChangeOffset={onOffsetChange}
                maxX={120}
                maxY={80}
              >
                <div
                  className="flex flex-col justify-center px-9 box-border overflow-hidden"
                  style={{
                    height: rowHeight,
                    borderRadius: 'var(--slide-radius)',
                    ...resolveContainerStyles(
                      cardStyle,
                      isHighlighted,
                      '1.5px solid var(--slide-border-strong)',
                      'var(--slide-surface)'
                    ),
                    opacity: vis,
                    transform: `translate3d(${(1 - vis) * -28}px, 0, 0)`,
                  }}
                >
                  <div style={resolveTextOffsetStyle(cardStyle)}>
                    <EditableText
                      as="span"
                      value={layer.tag}
                      editable={editable}
                      onChange={(v) => updateLayer(idx, { tag: v })}
                      maxLength={24}
                      className="slide-mono uppercase tracking-[0.12em] font-semibold block"
                      style={{
                        fontSize: '18px',
                        color: isHighlighted ? accent : 'var(--slide-text-muted)',
                      }}
                    />
                    <EditableText
                      as="h3"
                      value={layer.title}
                      editable={editable}
                      onChange={(v) => updateLayer(idx, { title: v })}
                      maxLength={42}
                      className="slide-display-title mt-2 truncate"
                      style={{
                        fontSize: 'calc(32px * var(--slide-h2-scale))',
                        lineHeight: 1.24,
                        color: 'var(--slide-text-primary)',
                      }}
                    />
                  </div>
                </div>
              </DraggableBlock>
            );
          })}
        </div>

        {/* Middle column: Interactive Editable SVG Connectors */}
        <svg
          width="180"
          height={totalHeight}
          viewBox={`0 0 180 ${totalHeight}`}
          className="w-full h-full overflow-visible"
          aria-hidden={!canDragBlocks}
        >
          {layers.map((layer, idx) => {
            const connId = `conn-layer-${idx}`;
            const cardStyle = elementStyles[`layer-card-${idx}`];
            const connStyle = elementStyles[connId];
            const isHighlighted = resolveHighlight(
              connStyle,
              resolveHighlight(cardStyle, Boolean(layer.highlighted))
            );
            const accent = connStyle?.accentColor || cardStyle?.accentColor || 'var(--accent)';
            const strokeColor = isHighlighted ? accent : 'var(--slide-border-strong)';
            const vis = layerVis[idx] ?? 1;
            const y = rowCenters[idx];
            const x2Animated = 16 + 154 * vis;

            return (
              <EditableSvgConnector
                key={connId}
                id={connId}
                x1={10}
                y1={y}
                x2={x2Animated}
                y2={y}
                override={connectorOverrides[connId]}
                stroke={strokeColor}
                strokeWidth={isHighlighted ? 3 : 2}
                strokeDasharray="8 8"
                opacity={vis}
                showStartDot={true}
                showEndDot={vis > 0.85}
                endDotFilled={isHighlighted}
                editable={canDragBlocks}
                selected={selectedElementId === connId}
                onSelect={(id) => onSelectElement?.(id)}
                onChangeOverride={onConnectorChange}
              />
            );
          })}
        </svg>

        {/* Right column: aligned descriptions */}
        <DraggableBlock
          blockId="layers-descriptions"
          label="Descripciones"
          offset={offsets['layers-descriptions']}
          canDrag={canDragBlocks}
          selected={selectedElementId === 'layers-descriptions'}
          onSelect={(id) => onSelectElement?.(id)}
          canvasScale={canvasScale}
          onChangeOffset={onOffsetChange}
          className="flex flex-col pl-4 min-w-0"
          style={{ gap: rowGap }}
          maxX={120}
          maxY={70}
        >
          {layers.map((layer, idx) => {
            const cardStyle = elementStyles[`layer-card-${idx}`];
            const isHighlighted = resolveHighlight(cardStyle, Boolean(layer.highlighted));
            const accent = resolveAccent(cardStyle);
            const vis = layerVis[idx] ?? 1;

            return (
              <div
                key={layer.id}
                className="flex flex-col justify-center overflow-hidden min-w-0"
                style={{
                  height: rowHeight,
                  opacity: vis,
                  transform: `translate3d(${(1 - vis) * 24}px, 0, 0)`,
                }}
              >
                <div style={resolveTextOffsetStyle(descStyle)}>
                  <div className="flex items-center gap-3 mb-2">
                    <span
                      className="slide-mono font-semibold"
                      style={{
                        fontSize: '20px',
                        color: isHighlighted ? accent : 'var(--slide-text-muted)',
                      }}
                    >
                      0{idx + 1}.
                    </span>
                    <span
                      className="slide-body-text font-semibold truncate"
                      style={{
                        fontSize: '26px',
                        color: isHighlighted ? accent : 'var(--slide-text-primary)',
                      }}
                    >
                      <MathText text={layer.title} />
                    </span>
                  </div>
                  <EditableText
                    as="p"
                    value={layer.description}
                    editable={editable}
                    multiline
                    onChange={(v) => updateLayer(idx, { description: v })}
                    maxLength={145}
                    className="slide-body-text break-words"
                    style={{
                      fontSize: '25px',
                      lineHeight: 1.44,
                      color: 'var(--slide-text-secondary)',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </DraggableBlock>
      </div>

      <div className="h-[16px] shrink-0" aria-hidden="true" />
    </div>
  );
};

/* ============================================================================
   3. CÓDIGO + MEMORIA (CON FLECHAS ORTOGONALES EDITABLES EN MODO EDICIÓN)
   ============================================================================ */
interface CodeMemoryProps {
  slide: Slide;
  animProgress: number;
  offsets: Record<string, BlockOffset>;
  elementStyles: Record<string, ElementStyleOverride>;
  connectorOverrides: Record<string, ConnectorOverride>;
  editable: boolean;
  canDragBlocks: boolean;
  selectedElementId: string | null;
  onSelectElement?: (id: string | null) => void;
  canvasScale: number;
  onOffsetChange: (blockId: string, offset: BlockOffset) => void;
  onConnectorChange: (connId: string, next: ConnectorOverride) => void;
  onUpdateSlide?: (updater: (prev: Slide) => Slide) => void;
  onUpdateField: <K extends keyof Slide>(key: K, value: Slide[K]) => void;
}

const CodeMemoryView: React.FC<CodeMemoryProps> = ({
  slide,
  animProgress,
  offsets,
  elementStyles,
  connectorOverrides,
  editable,
  canDragBlocks,
  selectedElementId,
  onSelectElement,
  canvasScale,
  onOffsetChange,
  onConnectorChange,
  onUpdateSlide,
  onUpdateField,
}) => {
  const steps = slide.codeSteps ?? [];
  const stepCount = Math.max(1, steps.length);
  const diagram: CodeDiagramMeta = {
    ...DEFAULT_CODE_DIAGRAM,
    ...(slide.codeDiagram ?? {}),
  };

  const isStepMode = slide.animation?.playbackMode === 'step-by-step';
  const pHeader = isStepMode ? 1 : easedRange(animProgress, 0, 12);
  const pPanels = isStepMode ? 1 : easedRange(animProgress, 2, 16);

  const activeIdx =
    stepCount <= 1
      ? 0
      : isStepMode
        ? Math.max(0, Math.min(stepCount - 1, Math.round((animProgress / 100) * (stepCount - 1))))
        : Math.min(
            stepCount - 1,
            Math.floor((Math.max(0, Math.min(99.99, animProgress)) / 100) * stepCount)
          );
  const activeStep = steps[activeIdx] ?? {
    line: 'a = [10, 20]',
    caption: 'Instancia en Heap.',
    refCount: 1,
    hasPointerA: true,
    hasPointerB: false,
    values: ['10', '20'],
  };

  const updateStep = (idx: number, patch: { line?: string; caption?: string }) => {
    if (!onUpdateSlide) return;
    onUpdateSlide((prev) => ({
      ...prev,
      codeSteps: (prev.codeSteps ?? []).map((st, i) => (i === idx ? { ...st, ...patch } : st)),
    }));
  };

  const termStyle = elementStyles['code-terminal'];
  const termHighlighted = resolveHighlight(termStyle, false);

  const heapStyle = elementStyles['heap-diagram'];
  const heapHighlighted = resolveHighlight(heapStyle, false);

  const ptrAStyle = elementStyles['conn-ptr-a'];
  const ptrAColor = ptrAStyle?.accentColor || 'var(--accent)';

  const ptrBStyle = elementStyles['conn-ptr-b'];
  const ptrBColor = ptrBStyle?.accentColor || 'var(--accent-secondary)';

  return (
    <div className="w-full h-full flex flex-col justify-between overflow-hidden">
      <DraggableBlock
        blockId="header"
        label="Encabezado"
        offset={offsets['header']}
        canDrag={canDragBlocks}
        selected={selectedElementId === 'header'}
        onSelect={(id) => onSelectElement?.(id)}
        canvasScale={canvasScale}
        onChangeOffset={onOffsetChange}
        className="max-w-[1480px] shrink-0"
        maxX={160}
        maxY={64}
      >
        <div
          style={{
            opacity: Math.max(0.15, pHeader),
            transform: `translate3d(0, ${(1 - pHeader) * 20}px, 0)`,
          }}
        >
          <div style={resolveTextOffsetStyle(elementStyles['header'])}>
            <EditableText
              as="h2"
              value={slide.title}
              editable={editable}
              onChange={(v) => onUpdateField('title', v)}
              maxLength={75}
              className="slide-display-title break-words"
              style={{
                fontSize: 'calc(56px * var(--slide-h2-scale))',
                lineHeight: 1.12,
              }}
            />
            <EditableText
              as="p"
              value={slide.subtitle}
              editable={editable}
              multiline
              onChange={(v) => onUpdateField('subtitle', v)}
              maxLength={160}
              className="slide-body-text mt-4 max-w-[1280px] break-words"
              style={{
                fontSize: '26px',
                lineHeight: 1.42,
                color: 'var(--slide-text-secondary)',
              }}
            />
          </div>
        </div>
      </DraggableBlock>

      <div
        className="grid w-full items-stretch shrink-0"
        style={{
          gridTemplateColumns: '744px 1fr',
          gap: '52px',
          height: '620px',
          opacity: Math.max(0.15, pPanels),
          transform: `translate3d(0, ${(1 - pPanels) * 20}px, 0)`,
        }}
      >
        {/* Left: Theme-Aware Code Terminal */}
        <DraggableBlock
          blockId="code-terminal"
          label="Terminal Código"
          offset={offsets['code-terminal']}
          canDrag={canDragBlocks}
          selected={selectedElementId === 'code-terminal'}
          onSelect={(id) => onSelectElement?.(id)}
          canvasScale={canvasScale}
          onChangeOffset={onOffsetChange}
          className="h-full min-w-0"
          maxX={110}
          maxY={70}
        >
          <div
            className="w-full h-full flex flex-col justify-between overflow-hidden"
            style={{
              color: 'var(--slide-code-text)',
              borderRadius: 'var(--slide-radius)',
              ...resolveContainerStyles(
                termStyle,
                termHighlighted,
                '1.5px solid var(--slide-code-border)',
                'var(--slide-code-bg)'
              ),
            }}
          >
            <div
              className="flex items-center justify-between px-8 py-5 shrink-0"
              style={{
                backgroundColor: 'var(--slide-code-elevated)',
                borderBottom: '1px solid var(--slide-code-divider)',
              }}
            >
              <EditableText
                as="span"
                value={slide.codeFilename ?? 'heap_aliasing.py'}
                editable={editable}
                disableMath
                onChange={(v) => onUpdateField('codeFilename', v)}
                maxLength={40}
                className="slide-mono text-[22px] tracking-tight font-medium"
                style={{ color: 'var(--slide-code-text)' }}
              />
              <span
                className="slide-mono text-[20px] font-semibold"
                style={{ color: 'var(--accent)' }}
              >
                Línea {activeIdx + 1} / {stepCount}
              </span>
            </div>

            <div
              className="flex-1 flex flex-col justify-center py-6 px-4 gap-2 overflow-hidden"
              style={resolveTextOffsetStyle(termStyle)}
            >
              {steps.map((step, idx) => {
                const isActive = idx === activeIdx;
                const isExecuted = idx < activeIdx;
                return (
                  <div
                    key={idx}
                    className="flex items-center gap-6 px-6 py-4 transition-colors duration-200"
                    style={{
                      borderRadius: 'var(--slide-radius-sm)',
                      backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
                      border: isActive
                        ? '1.5px solid var(--accent-border)'
                        : '1.5px solid transparent',
                    }}
                  >
                    <span
                      className="slide-mono w-10 text-right shrink-0 select-none"
                      style={{
                        fontSize: '23px',
                        color: isActive ? 'var(--accent)' : 'var(--slide-code-muted)',
                        fontWeight: isActive ? 700 : 400,
                      }}
                    >
                      {isActive ? '▸' : ''} {idx + 1}
                    </span>
                    <EditableText
                      as="div"
                      value={step.line}
                      editable={editable}
                      disableMath
                      onChange={(v) => updateStep(idx, { line: v })}
                      maxLength={48}
                      className="slide-mono truncate flex-1 min-w-0"
                      style={{
                        fontSize: '29px',
                        color: isActive
                          ? 'var(--slide-code-text)'
                          : isExecuted
                            ? 'var(--slide-code-text-dim)'
                            : 'var(--slide-code-muted)',
                        fontWeight: isActive ? 600 : 400,
                      }}
                    />
                  </div>
                );
              })}
            </div>

            <div
              className="px-8 py-6 shrink-0"
              style={{
                borderTop: '1px solid var(--slide-code-divider)',
                backgroundColor: 'var(--slide-code-elevated)',
              }}
            >
              <EditableText
                as="p"
                value={activeStep.caption}
                editable={editable}
                multiline
                onChange={(v) => updateStep(activeIdx, { caption: v })}
                maxLength={140}
                className="slide-body-text break-words"
                style={{
                  fontSize: '22px',
                  lineHeight: 1.42,
                  color: 'var(--slide-code-text-dim)',
                }}
              />
            </div>
          </div>
        </DraggableBlock>

        {/* Right: PyObject Heap SVG Diagram with Editable Orthogonal Arrows */}
        <DraggableBlock
          blockId="heap-diagram"
          label="Diagrama PyObject"
          offset={offsets['heap-diagram']}
          canDrag={canDragBlocks}
          selected={selectedElementId === 'heap-diagram'}
          onSelect={(id) => onSelectElement?.(id)}
          canvasScale={canvasScale}
          onChangeOffset={onOffsetChange}
          className="h-full min-w-0"
          maxX={110}
          maxY={70}
        >
          <div
            className="w-full h-full flex items-center justify-center p-6 box-border overflow-hidden"
            style={{
              borderRadius: 'var(--slide-radius)',
              ...resolveContainerStyles(
                heapStyle,
                heapHighlighted,
                '1.5px solid var(--slide-border-strong)',
                'var(--slide-surface)'
              ),
            }}
          >
            <svg
              viewBox="0 0 848 560"
              className="w-full h-full overflow-visible"
              preserveAspectRatio="xMidYMid meet"
              role="img"
              aria-label="Diagrama de Stack y PyObject en el Heap"
            >
              <defs>
                <marker
                  id="arrow-ptr-a"
                  viewBox="0 0 12 12"
                  refX="10"
                  refY="6"
                  markerWidth="10"
                  markerHeight="10"
                  orient="auto"
                >
                  <path d="M 0 1 L 11 6 L 0 11 z" fill={ptrAColor} />
                </marker>
                <marker
                  id="arrow-ptr-b"
                  viewBox="0 0 12 12"
                  refX="10"
                  refY="6"
                  markerWidth="10"
                  markerHeight="10"
                  orient="auto"
                >
                  <path d="M 0 1 L 11 6 L 0 11 z" fill={ptrBColor} />
                </marker>
              </defs>

              <text
                x="20"
                y="38"
                fill="var(--slide-text-muted)"
                fontSize="18"
                fontFamily="var(--font-mono)"
                fontWeight="600"
                letterSpacing="1.4"
              >
                {diagram.stackTitle}
              </text>
              <text
                x="348"
                y="38"
                fill="var(--slide-text-muted)"
                fontSize="18"
                fontFamily="var(--font-mono)"
                fontWeight="600"
                letterSpacing="1.4"
              >
                {diagram.heapTitle}
              </text>

              <rect
                x="20"
                y="62"
                width="198"
                height="466"
                rx="4"
                fill="var(--slide-surface-subtle)"
                stroke="var(--slide-border-strong)"
                strokeWidth="1.5"
              />

              {/* Variable slot A */}
              <g opacity={activeStep.hasPointerA ? 1 : 0.25}>
                <rect
                  x="42"
                  y="112"
                  width="154"
                  height="90"
                  rx="4"
                  fill="var(--slide-surface)"
                  stroke={activeStep.hasPointerA ? ptrAColor : 'var(--slide-border)'}
                  strokeWidth={activeStep.hasPointerA ? '2.5' : '1.5'}
                />
                <text
                  x="62"
                  y="148"
                  fill="var(--slide-text-muted)"
                  fontSize="16"
                  fontFamily="var(--font-mono)"
                >
                  {diagram.varRoleLabel}
                </text>
                <text
                  x="62"
                  y="182"
                  fill="var(--slide-text-primary)"
                  fontSize="27"
                  fontFamily="var(--font-mono)"
                  fontWeight="700"
                >
                  {diagram.varAName}
                </text>
                <circle
                  cx="176"
                  cy="157"
                  r="6"
                  fill={activeStep.hasPointerA ? ptrAColor : 'var(--slide-border-strong)'}
                />
              </g>

              {/* Variable slot B */}
              <g opacity={activeStep.hasPointerB ? 1 : 0.22}>
                <rect
                  x="42"
                  y="246"
                  width="154"
                  height="90"
                  rx="4"
                  fill="var(--slide-surface)"
                  stroke={activeStep.hasPointerB ? ptrBColor : 'var(--slide-border)'}
                  strokeWidth={activeStep.hasPointerB ? '2.5' : '1.5'}
                />
                <text
                  x="62"
                  y="282"
                  fill="var(--slide-text-muted)"
                  fontSize="16"
                  fontFamily="var(--font-mono)"
                >
                  {diagram.varRoleLabel}
                </text>
                <text
                  x="62"
                  y="316"
                  fill="var(--slide-text-primary)"
                  fontSize="27"
                  fontFamily="var(--font-mono)"
                  fontWeight="700"
                >
                  {diagram.varBName}
                </text>
                <circle
                  cx="176"
                  cy="291"
                  r="6"
                  fill={activeStep.hasPointerB ? ptrBColor : 'var(--slide-border-strong)'}
                />
              </g>

              {/* Heap PyListObject container */}
              <rect
                x="348"
                y="62"
                width="480"
                height="466"
                rx="4"
                fill="var(--slide-surface-subtle)"
                stroke="var(--slide-border-strong)"
                strokeWidth="2"
              />

              <rect
                x="348"
                y="62"
                width="480"
                height="58"
                rx="4"
                fill="var(--accent-soft)"
                stroke="var(--accent-border)"
                strokeWidth="1.5"
              />
              <text
                x="374"
                y="99"
                fill="var(--accent)"
                fontSize="21"
                fontFamily="var(--font-mono)"
                fontWeight="700"
              >
                {diagram.objectHeader}
              </text>

              <rect
                x="374"
                y="142"
                width="428"
                height="62"
                rx="4"
                fill="var(--slide-surface)"
                stroke="var(--accent)"
                strokeWidth="2"
              />
              <text
                x="396"
                y="181"
                fill="var(--slide-text-secondary)"
                fontSize="21"
                fontFamily="var(--font-mono)"
              >
                {diagram.refCountLabel}
              </text>
              <text
                x="780"
                y="182"
                textAnchor="end"
                fill="var(--accent)"
                fontSize="27"
                fontFamily="var(--font-mono)"
                fontWeight="700"
              >
                {activeStep.refCount}
              </text>

              <rect
                x="374"
                y="220"
                width="428"
                height="58"
                rx="4"
                fill="var(--slide-surface)"
                stroke="var(--slide-border)"
                strokeWidth="1.5"
              />
              <text
                x="396"
                y="257"
                fill="var(--slide-text-secondary)"
                fontSize="21"
                fontFamily="var(--font-mono)"
              >
                {diagram.typeLabel}
              </text>
              <text
                x="780"
                y="257"
                textAnchor="end"
                fill="var(--slide-text-primary)"
                fontSize="21"
                fontFamily="var(--font-mono)"
                fontWeight="600"
              >
                {diagram.typeValue}
              </text>

              <text
                x="374"
                y="322"
                fill="var(--slide-text-muted)"
                fontSize="17"
                fontFamily="var(--font-mono)"
                letterSpacing="0.5"
              >
                {diagram.itemsLabel}
              </text>

              {[0, 1, 2].map((slotIdx) => {
                const val = activeStep.values[slotIdx];
                const slotX = 374 + slotIdx * 148;
                const isNew = slotIdx === 2 && val !== undefined;
                return (
                  <g key={slotIdx} opacity={val !== undefined ? 1 : 0.25}>
                    <rect
                      x={slotX}
                      y="342"
                      width="132"
                      height="112"
                      rx="4"
                      fill="var(--slide-surface)"
                      stroke={isNew ? 'var(--accent-secondary)' : 'var(--slide-border-strong)'}
                      strokeWidth={isNew ? '2.5' : '1.5'}
                      strokeDasharray={val === undefined ? '6 6' : undefined}
                    />
                    <text
                      x={slotX + 66}
                      y="374"
                      textAnchor="middle"
                      fill="var(--slide-text-muted)"
                      fontSize="16"
                      fontFamily="var(--font-mono)"
                    >
                      [{slotIdx}]
                    </text>
                    <text
                      x={slotX + 66}
                      y="426"
                      textAnchor="middle"
                      fill={isNew ? 'var(--accent-secondary)' : 'var(--slide-text-primary)'}
                      fontSize="31"
                      fontFamily="var(--font-mono)"
                      fontWeight="700"
                    >
                      {val ?? '—'}
                    </text>
                  </g>
                );
              })}

              <text
                x="374"
                y="500"
                fill="var(--slide-text-muted)"
                fontSize="16.5"
                fontFamily="var(--font-mono)"
              >
                ob_size: {activeStep.values.length} · {diagram.footerRule}
              </text>

              {/* Editable orthogonal arrow A -> Heap */}
              {(activeStep.hasPointerA || (canDragBlocks && selectedElementId === 'conn-ptr-a')) && (
                <EditableSvgConnector
                  id="conn-ptr-a"
                  x1={182}
                  y1={157}
                  x2={340}
                  y2={157}
                  override={connectorOverrides['conn-ptr-a']}
                  stroke={ptrAColor}
                  strokeWidth={3}
                  opacity={activeStep.hasPointerA ? 1 : 0.45}
                  mode="straight"
                  markerEnd="url(#arrow-ptr-a)"
                  editable={canDragBlocks}
                  selected={selectedElementId === 'conn-ptr-a'}
                  onSelect={(id) => onSelectElement?.(id)}
                  onChangeOverride={onConnectorChange}
                />
              )}

              {/* Editable orthogonal arrow B -> Heap */}
              {(activeStep.hasPointerB || (canDragBlocks && selectedElementId === 'conn-ptr-b')) && (
                <EditableSvgConnector
                  id="conn-ptr-b"
                  x1={182}
                  y1={291}
                  x2={340}
                  y2={205}
                  stepMidX={278}
                  override={connectorOverrides['conn-ptr-b']}
                  stroke={ptrBColor}
                  strokeWidth={3}
                  opacity={activeStep.hasPointerB ? 1 : 0.45}
                  mode="orthogonal-step"
                  markerEnd="url(#arrow-ptr-b)"
                  editable={canDragBlocks}
                  selected={selectedElementId === 'conn-ptr-b'}
                  onSelect={(id) => onSelectElement?.(id)}
                  onChangeOverride={onConnectorChange}
                />
              )}
            </svg>
          </div>
        </DraggableBlock>
      </div>

      <div className="h-[12px] shrink-0" aria-hidden="true" />
    </div>
  );
};

/* ============================================================================
   4. TOPOLOGÍA GIT
   ============================================================================ */
interface GitProps {
  slide: Slide;
  animProgress: number;
  offsets: Record<string, BlockOffset>;
  elementStyles: Record<string, ElementStyleOverride>;
  editable: boolean;
  canDragBlocks: boolean;
  selectedElementId: string | null;
  onSelectElement?: (id: string | null) => void;
  canvasScale: number;
  onOffsetChange: (blockId: string, offset: BlockOffset) => void;
  onUpdateField: <K extends keyof Slide>(key: K, value: Slide[K]) => void;
}

const GitTopologyView: React.FC<GitProps> = ({
  slide,
  animProgress,
  offsets,
  elementStyles,
  editable,
  canDragBlocks,
  selectedElementId,
  onSelectElement,
  canvasScale,
  onOffsetChange,
  onUpdateField,
}) => {
  const git: GitTopologyData = {
    ...DEFAULT_GIT_DATA,
    ...(slide.gitData ?? {}),
    commitLabels:
      slide.gitData?.commitLabels && slide.gitData.commitLabels.length === 6
        ? slide.gitData.commitLabels
        : DEFAULT_GIT_DATA.commitLabels,
    commitNotes:
      slide.gitData?.commitNotes && slide.gitData.commitNotes.length === 6
        ? slide.gitData.commitNotes
        : DEFAULT_GIT_DATA.commitNotes,
    phaseHints:
      slide.gitData?.phaseHints && slide.gitData.phaseHints.length === 4
        ? slide.gitData.phaseHints
        : DEFAULT_GIT_DATA.phaseHints,
  };

  const pHeader = easedRange(animProgress, 0, 18);
  const pBase = easedRange(animProgress, 4, 26);
  const pBranchUp = easedRange(animProgress, 24, 52);
  const pParallel = easedRange(animProgress, 48, 76);
  const pMerge = easedRange(animProgress, 72, 100);

  const phaseIdx =
    animProgress < 25 ? 0 : animProgress < 52 ? 1 : animProgress < 76 ? 2 : 3;

  const longestBranchLen = Math.max(git.mainLabel.length, git.featureLabel.length, 8);
  const labelBoxWidth = Math.max(204, Math.min(270, longestBranchLen * 13 + 56));
  const labelBoxCenter = 18 + labelBoxWidth / 2;

  const graphStyle = elementStyles['git-graph'];
  const graphHighlighted = resolveHighlight(graphStyle, false);
  const accent = resolveAccent(graphStyle);

  return (
    <div className="w-full h-full flex flex-col justify-between overflow-hidden">
      <DraggableBlock
        blockId="header"
        label="Encabezado"
        offset={offsets['header']}
        canDrag={canDragBlocks}
        selected={selectedElementId === 'header'}
        onSelect={(id) => onSelectElement?.(id)}
        canvasScale={canvasScale}
        onChangeOffset={onOffsetChange}
        className="max-w-[1480px] shrink-0"
        maxX={160}
        maxY={64}
      >
        <div
          style={{
            opacity: Math.max(0.15, pHeader),
            transform: `translate3d(0, ${(1 - pHeader) * 20}px, 0)`,
          }}
        >
          <div style={resolveTextOffsetStyle(elementStyles['header'])}>
            <EditableText
              as="h2"
              value={slide.title}
              editable={editable}
              onChange={(v) => onUpdateField('title', v)}
              maxLength={75}
              className="slide-display-title break-words"
              style={{
                fontSize: 'calc(56px * var(--slide-h2-scale))',
                lineHeight: 1.12,
              }}
            />
            <EditableText
              as="p"
              value={slide.subtitle}
              editable={editable}
              multiline
              onChange={(v) => onUpdateField('subtitle', v)}
              maxLength={160}
              className="slide-body-text mt-4 max-w-[1280px] break-words"
              style={{
                fontSize: '26px',
                lineHeight: 1.42,
                color: 'var(--slide-text-secondary)',
              }}
            />
          </div>
        </div>
      </DraggableBlock>

      <DraggableBlock
        blockId="git-graph"
        label="Grafo Git"
        offset={offsets['git-graph']}
        canDrag={canDragBlocks}
        selected={selectedElementId === 'git-graph'}
        onSelect={(id) => onSelectElement?.(id)}
        canvasScale={canvasScale}
        onChangeOffset={onOffsetChange}
        className="w-full shrink-0"
        maxX={100}
        maxY={64}
      >
        <div
          className="w-full px-10 py-8 box-border"
          style={{
            borderRadius: 'var(--slide-radius)',
            ...resolveContainerStyles(
              graphStyle,
              graphHighlighted,
              '1.5px solid var(--slide-border-strong)',
              'var(--slide-surface)'
            ),
          }}
        >
          <svg
            viewBox="0 0 1600 470"
            className="w-full h-[470px]"
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label="Topología animada de ramas en Git"
          >
            <line
              x1={labelBoxWidth + 46}
              y1="320"
              x2="1540"
              y2="320"
              stroke="var(--slide-border)"
              strokeWidth="2"
              strokeDasharray="6 10"
            />
            <line
              x1={labelBoxWidth + 46}
              y1="140"
              x2="1540"
              y2="140"
              stroke="var(--slide-border)"
              strokeWidth="2"
              strokeDasharray="6 10"
            />

            <rect
              x="18"
              y="293"
              width={labelBoxWidth}
              height="54"
              rx="4"
              fill="var(--slide-surface-subtle)"
              stroke="var(--slide-border-strong)"
              strokeWidth="1.5"
            />
            <text
              x={labelBoxCenter}
              y="327"
              textAnchor="middle"
              fill="var(--slide-text-primary)"
              fontSize="21"
              fontFamily="var(--font-mono)"
              fontWeight="600"
            >
              {git.mainLabel}
            </text>

            <g opacity={0.25 + pBranchUp * 0.75}>
              <rect
                x="18"
                y="113"
                width={labelBoxWidth}
                height="54"
                rx="4"
                fill="var(--accent-soft)"
                stroke={accent}
                strokeWidth="2"
              />
              <text
                x={labelBoxCenter}
                y="147"
                textAnchor="middle"
                fill={accent}
                fontSize="19"
                fontFamily="var(--font-mono)"
                fontWeight="700"
              >
                {git.featureLabel}
              </text>
            </g>

            <path
              d="M 340 320 L 580 320"
              fill="none"
              stroke="var(--slide-text-primary)"
              strokeWidth="6"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - pBase}
            />
            <path
              d="M 580 320 C 685 320, 705 140, 830 140"
              fill="none"
              stroke={accent}
              strokeWidth="6"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - pBranchUp}
            />
            <path
              d="M 580 320 L 1060 320"
              fill="none"
              stroke="var(--slide-text-primary)"
              strokeWidth="6"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - pParallel}
            />
            <path
              d="M 830 140 L 1140 140"
              fill="none"
              stroke={accent}
              strokeWidth="6"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - pParallel}
            />
            <path
              d="M 1140 140 C 1280 140, 1300 320, 1440 320"
              fill="none"
              stroke={accent}
              strokeWidth="6"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - pMerge}
            />
            <path
              d="M 1060 320 L 1440 320"
              fill="none"
              stroke="var(--slide-text-primary)"
              strokeWidth="6"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - pMerge}
            />

            <g>
              <circle cx="340" cy="320" r="28" fill="var(--slide-bg)" stroke="var(--slide-text-primary)" strokeWidth="5" />
              <text x="340" y="329" textAnchor="middle" fill="var(--slide-text-primary)" fontSize="21" fontFamily="var(--font-mono)" fontWeight="700">
                {git.commitLabels[0]}
              </text>
              <text x="340" y="386" textAnchor="middle" fill="var(--slide-text-muted)" fontSize="19" fontFamily="var(--font-body)">
                {git.commitNotes[0]}
              </text>
            </g>

            <g opacity={pBase > 0.65 ? 1 : 0.14}>
              <circle cx="580" cy="320" r="28" fill="var(--slide-bg)" stroke="var(--slide-text-primary)" strokeWidth="5" />
              <text x="580" y="329" textAnchor="middle" fill="var(--slide-text-primary)" fontSize="21" fontFamily="var(--font-mono)" fontWeight="700">
                {git.commitLabels[1]}
              </text>
              <text x="580" y="386" textAnchor="middle" fill="var(--slide-text-muted)" fontSize="19" fontFamily="var(--font-body)">
                {git.commitNotes[1]}
              </text>
            </g>

            <g opacity={pBranchUp > 0.72 ? 1 : 0.12}>
              <circle cx="830" cy="140" r="28" fill="var(--slide-bg)" stroke={accent} strokeWidth="5" />
              <text x="830" y="149" textAnchor="middle" fill={accent} fontSize="21" fontFamily="var(--font-mono)" fontWeight="700">
                {git.commitLabels[2]}
              </text>
              <text x="830" y="84" textAnchor="middle" fill={accent} fontSize="19" fontFamily="var(--font-body)">
                {git.commitNotes[2]}
              </text>
            </g>

            <g opacity={pParallel > 0.72 ? 1 : 0.12}>
              <circle cx="1060" cy="320" r="28" fill="var(--slide-bg)" stroke="var(--slide-text-primary)" strokeWidth="5" />
              <text x="1060" y="329" textAnchor="middle" fill="var(--slide-text-primary)" fontSize="21" fontFamily="var(--font-mono)" fontWeight="700">
                {git.commitLabels[3]}
              </text>
              <text x="1060" y="386" textAnchor="middle" fill="var(--slide-text-muted)" fontSize="19" fontFamily="var(--font-body)">
                {git.commitNotes[3]}
              </text>
            </g>

            <g opacity={pParallel > 0.78 ? 1 : 0.12}>
              <circle cx="1140" cy="140" r="28" fill="var(--slide-bg)" stroke={accent} strokeWidth="5" />
              <text x="1140" y="149" textAnchor="middle" fill={accent} fontSize="21" fontFamily="var(--font-mono)" fontWeight="700">
                {git.commitLabels[4]}
              </text>
              <text x="1140" y="84" textAnchor="middle" fill={accent} fontSize="19" fontFamily="var(--font-body)">
                {git.commitNotes[4]}
              </text>
            </g>

            <g opacity={pMerge > 0.82 ? 1 : 0.1}>
              <circle cx="1440" cy="320" r="40" fill="var(--accent-soft)" stroke="var(--accent-border)" strokeWidth="2" />
              <circle cx="1440" cy="320" r="28" fill={accent} stroke="var(--slide-bg)" strokeWidth="4" />
              <text x="1440" y="329" textAnchor="middle" fill="var(--accent-contrast)" fontSize="21" fontFamily="var(--font-mono)" fontWeight="700">
                {git.commitLabels[5]}
              </text>
              <text x="1440" y="394" textAnchor="middle" fill={accent} fontSize="20" fontFamily="var(--font-mono)" fontWeight="600">
                {git.commitNotes[5]}
              </text>
            </g>
          </svg>
        </div>
      </DraggableBlock>

      <div className="flex items-center pt-5 shrink-0" style={{ borderTop: '1px solid var(--slide-border)' }}>
        <p className="slide-body-text" style={{ fontSize: '24px', color: 'var(--slide-text-secondary)' }}>
          <MathText text={git.phaseHints[phaseIdx] ?? ''} />
        </p>
      </div>
    </div>
  );
};

/* ============================================================================
   5. FLUJO ABIERTO (4 ETAPAS GRANULARMENTE EDITABLES + FLECHAS EDITABLES)
   ============================================================================ */
interface OpenFlowProps {
  slide: Slide;
  animProgress: number;
  offsets: Record<string, BlockOffset>;
  elementStyles: Record<string, ElementStyleOverride>;
  connectorOverrides: Record<string, ConnectorOverride>;
  editable: boolean;
  canDragBlocks: boolean;
  selectedElementId: string | null;
  onSelectElement?: (id: string | null) => void;
  canvasScale: number;
  onOffsetChange: (blockId: string, offset: BlockOffset) => void;
  onConnectorChange: (connId: string, next: ConnectorOverride) => void;
  onUpdateSlide?: (updater: (prev: Slide) => Slide) => void;
  onUpdateField: <K extends keyof Slide>(key: K, value: Slide[K]) => void;
}

const OpenFlowView: React.FC<OpenFlowProps> = ({
  slide,
  animProgress,
  offsets,
  elementStyles,
  connectorOverrides,
  editable,
  canDragBlocks,
  selectedElementId,
  onSelectElement,
  canvasScale,
  onOffsetChange,
  onConnectorChange,
  onUpdateSlide,
  onUpdateField,
}) => {
  const stages = (slide.stages ?? []).slice(0, 4);
  const pHeader = easedRange(animProgress, 0, 20);

  const updateStage = (
    idx: number,
    patch: { number?: string; title?: string; description?: string }
  ) => {
    if (!onUpdateSlide) return;
    onUpdateSlide((prev) => ({
      ...prev,
      stages: (prev.stages ?? []).map((st, i) => (i === idx ? { ...st, ...patch } : st)),
    }));
  };

  return (
    <div className="w-full h-full flex flex-col justify-between overflow-hidden">
      <DraggableBlock
        blockId="header"
        label="Encabezado"
        offset={offsets['header']}
        canDrag={canDragBlocks}
        selected={selectedElementId === 'header'}
        onSelect={(id) => onSelectElement?.(id)}
        canvasScale={canvasScale}
        onChangeOffset={onOffsetChange}
        className="max-w-[1480px] shrink-0"
        maxX={160}
        maxY={64}
      >
        <div
          style={{
            opacity: Math.max(0.15, pHeader),
            transform: `translate3d(0, ${(1 - pHeader) * 20}px, 0)`,
          }}
        >
          <div style={resolveTextOffsetStyle(elementStyles['header'])}>
            <EditableText
              as="h2"
              value={slide.title}
              editable={editable}
              onChange={(v) => onUpdateField('title', v)}
              maxLength={75}
              className="slide-display-title break-words"
              style={{
                fontSize: 'calc(56px * var(--slide-h2-scale))',
                lineHeight: 1.12,
              }}
            />
            <EditableText
              as="p"
              value={slide.subtitle}
              editable={editable}
              multiline
              onChange={(v) => onUpdateField('subtitle', v)}
              maxLength={160}
              className="slide-body-text mt-4 max-w-[1280px] break-words"
              style={{
                fontSize: '26px',
                lineHeight: 1.42,
                color: 'var(--slide-text-secondary)',
              }}
            />
          </div>
        </div>
      </DraggableBlock>

      <div
        className="grid w-full items-start my-auto"
        style={{
          gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          gap: '32px',
        }}
      >
        {stages.map((stage, idx) => {
          const stageId = `flow-stage-${idx}`;
          const connId = `conn-flow-${idx}`;
          const stStyle = elementStyles[stageId];
          const isHighlighted = resolveHighlight(stStyle, Boolean(stage.highlighted));
          const accent = resolveAccent(stStyle);

          const connStyle = elementStyles[connId];
          const connHighlighted = resolveHighlight(connStyle, isHighlighted);
          const connStroke = connHighlighted
            ? connStyle?.accentColor || accent
            : 'var(--slide-border-strong)';

          const stageStart = idx * 25;
          const stageEnd = (idx + 1) * 25;
          const vis = easedRange(animProgress, stageStart, stageEnd);
          const arrowVis = easedRange(animProgress, stageStart + 10, stageEnd);

          const containerMode = stStyle?.containerStyle ?? 'default';
          const hasContainerBox = containerMode === 'solid' || containerMode === 'outline';

          return (
            <DraggableBlock
              key={`${stage.number}-${idx}`}
              blockId={stageId}
              label={`Etapa ${stage.number}`}
              offset={offsets[stageId]}
              canDrag={canDragBlocks}
              selected={selectedElementId === stageId}
              onSelect={(id) => onSelectElement?.(id)}
              canvasScale={canvasScale}
              onChangeOffset={onOffsetChange}
              maxX={100}
              maxY={90}
            >
              <div
                className={`flex flex-col min-w-0 ${hasContainerBox ? 'p-6' : 'p-1'}`}
                style={{
                  borderRadius: 'var(--slide-radius)',
                  ...(hasContainerBox
                    ? resolveContainerStyles(stStyle, isHighlighted, 'none', 'transparent')
                    : {}),
                  opacity: vis,
                  transform: `translate3d(0, ${(1 - vis) * 32}px, 0)`,
                }}
              >
                <div className="flex items-center justify-between gap-4 mb-8">
                  <EditableText
                    as="span"
                    value={stage.number}
                    editable={editable}
                    onChange={(v) => updateStage(idx, { number: v })}
                    maxLength={4}
                    className="slide-display-title slide-mono leading-none"
                    style={{
                      fontSize: 'calc(112px * var(--slide-h1-scale))',
                      color: isHighlighted ? accent : 'var(--slide-text-primary)',
                      opacity: isHighlighted ? 1 : 0.88,
                    }}
                  />

                  {idx < stages.length - 1 && (
                    <svg
                      width="68"
                      height="32"
                      viewBox="0 0 68 32"
                      className="shrink-0 overflow-visible"
                      aria-hidden={!canDragBlocks}
                    >
                      <EditableSvgConnector
                        id={connId}
                        x1={4}
                        y1={16}
                        x2={4 + 54 * arrowVis}
                        y2={16}
                        override={connectorOverrides[connId]}
                        stroke={connStroke}
                        strokeWidth={2.5}
                        opacity={arrowVis}
                        mode="arrow"
                        editable={canDragBlocks}
                        selected={selectedElementId === connId}
                        onSelect={(id) => onSelectElement?.(id)}
                        onChangeOverride={onConnectorChange}
                      />
                    </svg>
                  )}
                </div>

                <div style={resolveTextOffsetStyle(stStyle)}>
                  <EditableText
                    as="h3"
                    value={stage.title}
                    editable={editable}
                    onChange={(v) => updateStage(idx, { title: v })}
                    maxLength={32}
                    className="slide-display-title break-words"
                    style={{
                      fontSize: 'calc(32px * var(--slide-h2-scale))',
                      lineHeight: 1.2,
                      color: isHighlighted ? accent : 'var(--slide-text-primary)',
                    }}
                  />

                  <EditableText
                    as="p"
                    value={stage.description}
                    editable={editable}
                    multiline
                    onChange={(v) => updateStage(idx, { description: v })}
                    maxLength={120}
                    className="slide-body-text mt-4 break-words"
                    style={{
                      fontSize: '24px',
                      lineHeight: 1.48,
                      color: 'var(--slide-text-secondary)',
                    }}
                  />
                </div>
              </div>
            </DraggableBlock>
          );
        })}
      </div>

      <div className="h-[36px] shrink-0" aria-hidden="true" />
    </div>
  );
};

/* ============================================================================
   6. GEOMETRÍA 3D · KEYFRAME PDF & ANIMACIÓN INTERNA EN BUCLE
   ============================================================================ */
interface Geometry3DProps {
  slide: Slide;
  animProgress: number;
  liveLoopPhase: number;
  isInspectingKeyframe: boolean;
  isPrint: boolean;
  offsets: Record<string, BlockOffset>;
  elementStyles: Record<string, ElementStyleOverride>;
  editable: boolean;
  canDragBlocks: boolean;
  selectedElementId: string | null;
  onSelectElement?: (id: string | null) => void;
  canvasScale: number;
  onOffsetChange: (blockId: string, offset: BlockOffset) => void;
  onUpdateSlide?: (updater: (prev: Slide) => Slide) => void;
  onUpdateField: <K extends keyof Slide>(key: K, value: Slide[K]) => void;
}

const Geometry3DView: React.FC<Geometry3DProps> = ({
  slide,
  animProgress,
  liveLoopPhase,
  isInspectingKeyframe,
  isPrint,
  offsets,
  elementStyles,
  editable,
  canDragBlocks,
  selectedElementId,
  onSelectElement,
  canvasScale,
  onOffsetChange,
  onUpdateSlide,
  onUpdateField,
}) => {
  const geo: Geometry3DData = {
    ...DEFAULT_GEOMETRY_3D,
    ...(slide.geometry3dData ?? {}),
  };

  const loopEnabled =
    slide.animation?.playbackMode === 'loop' || Boolean(slide.animation?.loopActive);

  // In loop mode, disable the 0->100 entrance sweep so the 3D scene starts rotating
  // immediately at constant orbital velocity with zero speed jump or teleport.
  const pText = isPrint || loopEnabled ? 1 : easedRange(animProgress, 0, 42);
  const pVisual = isPrint || loopEnabled ? 1 : easedRange(animProgress, 8, 52);

  // Unified continuous angle source:
  // - Print/PDF always freezes at animProgress (= slide.animation.pdfKeyframe).
  // - Keyframe inspection (pdfKeyframe slider, "Previsualizar Frame PDF", Shift scrub) shows exact animProgress.
  // - Live loop mode consumes the unified continuous orbital accumulator (liveLoopPhase).
  const angleProgress = isPrint
    ? animProgress
    : loopEnabled && !isInspectingKeyframe
      ? liveLoopPhase
      : animProgress;

  const infoStyle = elementStyles['geo-info'];
  const visualStyle = elementStyles['geo-visual'];
  const visualHighlighted = resolveHighlight(visualStyle, true);
  const visualAccent = resolveAccent(visualStyle);

  const updateGeo = (patch: Partial<Geometry3DData>) => {
    if (!onUpdateSlide) return;
    onUpdateSlide((prev) => ({
      ...prev,
      geometry3dData: {
        ...geo,
        ...patch,
      },
    }));
  };

  return (
    <div
      className="w-full h-full grid items-center overflow-hidden"
      style={{ gridTemplateColumns: '1fr 680px', gap: '64px' }}
    >
      {/* Left: Conceptual Copy & Architectural Notes */}
      <DraggableBlock
        blockId="geo-info"
        label="Texto y Métricas"
        offset={offsets['geo-info']}
        canDrag={canDragBlocks}
        selected={selectedElementId === 'geo-info'}
        onSelect={(id) => onSelectElement?.(id)}
        canvasScale={canvasScale}
        onChangeOffset={onOffsetChange}
        className="flex flex-col justify-center min-w-0 p-4 box-border"
        style={{
          borderRadius: 'var(--slide-radius)',
          ...resolveContainerStyles(
            infoStyle,
            resolveHighlight(infoStyle, false),
            'none',
            'transparent'
          ),
          opacity: Math.max(0.15, pText),
          transform: `translate3d(0, ${(1 - pText) * 26}px, 0)`,
        }}
        maxX={120}
        maxY={90}
      >
        <div style={resolveTextOffsetStyle(infoStyle)}>
          <EditableText
            as="span"
            value={geo.eyebrow}
            editable={editable}
            onChange={(v) => updateGeo({ eyebrow: v })}
            maxLength={54}
            className="slide-mono uppercase tracking-[0.16em] font-semibold block mb-6"
            style={{ fontSize: '20px', color: visualAccent }}
          />
          <EditableText
            as="h1"
            value={slide.title}
            editable={editable}
            multiline
            onChange={(v) => onUpdateField('title', v)}
            maxLength={85}
            className="slide-display-title break-words"
            style={{
              fontSize: 'calc(66px * var(--slide-h1-scale))',
              lineHeight: 1.15,
              color: 'var(--slide-text-primary)',
            }}
          />
          <EditableText
            as="p"
            value={slide.subtitle}
            editable={editable}
            multiline
            onChange={(v) => onUpdateField('subtitle', v)}
            maxLength={170}
            className="slide-body-text mt-7 break-words"
            style={{
              fontSize: '27px',
              lineHeight: 1.48,
              color: 'var(--slide-text-secondary)',
            }}
          />

          <div
            className="mt-12 pt-8 grid grid-cols-2 gap-8"
            style={{ borderTop: '1.5px solid var(--slide-border-strong)' }}
          >
            <div>
              <span
                className="slide-mono block text-[18px] mb-2"
                style={{ color: visualAccent }}
              >
                01.
              </span>
              <EditableText
                as="p"
                value={geo.metricA}
                editable={editable}
                onChange={(v) => updateGeo({ metricA: v })}
                maxLength={64}
                className="slide-body-text font-medium break-words"
                style={{ fontSize: '23px', color: 'var(--slide-text-primary)' }}
              />
            </div>
            <div>
              <span
                className="slide-mono block text-[18px] mb-2"
                style={{ color: visualAccent }}
              >
                02.
              </span>
              <EditableText
                as="p"
                value={geo.metricB}
                editable={editable}
                onChange={(v) => updateGeo({ metricB: v })}
                maxLength={64}
                className="slide-body-text font-medium break-words"
                style={{ fontSize: '23px', color: 'var(--slide-text-primary)' }}
              />
            </div>
          </div>
        </div>
      </DraggableBlock>

      {/* Right: Deterministic 3D Wireframe Object */}
      <DraggableBlock
        blockId="geo-visual"
        label="Proyección 3D SVG"
        offset={offsets['geo-visual']}
        canDrag={canDragBlocks}
        selected={selectedElementId === 'geo-visual'}
        onSelect={(id) => onSelectElement?.(id)}
        canvasScale={canvasScale}
        onChangeOffset={onOffsetChange}
        className="w-full h-[640px]"
        maxX={110}
        maxY={80}
      >
        <div
          className="w-full h-full flex flex-col justify-between p-6 box-border overflow-hidden"
          style={{
            borderRadius: 'var(--slide-radius)',
            ...resolveContainerStyles(
              visualStyle,
              visualHighlighted,
              '1.5px solid var(--slide-border-strong)',
              'var(--slide-surface)'
            ),
            opacity: Math.max(0.15, pVisual),
            transform: `scale(${0.92 + pVisual * 0.08})`,
          }}
        >
          <div className="flex-1 min-h-0">
            <Wireframe3DProjection
              angleProgress={angleProgress}
              solidType={geo.solidType}
              accentColor={visualStyle?.accentColor}
            />
          </div>
        </div>
      </DraggableBlock>
    </div>
  );
};

/* ============================================================================
   7. CIERRE EDITORIAL
   ============================================================================ */
interface ClosingProps {
  slide: Slide;
  animProgress: number;
  offsets: Record<string, BlockOffset>;
  elementStyles: Record<string, ElementStyleOverride>;
  editable: boolean;
  canDragBlocks: boolean;
  selectedElementId: string | null;
  onSelectElement?: (id: string | null) => void;
  canvasScale: number;
  onOffsetChange: (blockId: string, offset: BlockOffset) => void;
  onUpdateSlide?: (updater: (prev: Slide) => Slide) => void;
}

const ClosingStatementView: React.FC<ClosingProps> = ({
  slide,
  animProgress,
  offsets,
  elementStyles,
  editable,
  canDragBlocks,
  selectedElementId,
  onSelectElement,
  canvasScale,
  onOffsetChange,
  onUpdateSlide,
}) => {
  const closing = slide.closingData
    ? {
        eyebrow: slide.closingData.eyebrow ?? '',
        statement: slide.closingData.statement ?? slide.title ?? '',
        takeaways: Array.isArray(slide.closingData.takeaways)
          ? slide.closingData.takeaways
          : [],
        reference: slide.closingData.reference ?? '',
      }
    : {
        eyebrow: '',
        statement: slide.title ?? '',
        takeaways: [],
        reference: slide.subtitle ?? '',
      };

  const pEyebrow = easedRange(animProgress, 0, 26);
  const pStatement = easedRange(animProgress, 12, 54);
  const takeawayCount = closing.takeaways.length;
  const pPoints = closing.takeaways.map((_, idx) => {
    const span = takeawayCount > 1 ? 48 / takeawayCount : 34;
    const start = 38 + idx * (span * 0.72);
    const end = Math.min(96, start + 30);
    return easedRange(animProgress, start, end);
  });
  const pRef = easedRange(animProgress, 74, 100);

  const mainStyle = elementStyles['closing-main'];
  const mainAccent = resolveAccent(mainStyle);

  const updateClosing = (patch: Partial<NonNullable<Slide['closingData']>>) => {
    if (!onUpdateSlide) return;
    onUpdateSlide((prev) => ({
      ...prev,
      closingData: {
        ...closing,
        ...patch,
      },
    }));
  };

  const updateTakeaway = (idx: number, val: string) => {
    const next = [...closing.takeaways];
    next[idx] = val;
    updateClosing({ takeaways: next });
  };

  const gridColsClass =
    takeawayCount <= 1
      ? 'grid-cols-1 max-w-[960px]'
      : takeawayCount === 2
        ? 'grid-cols-2'
        : takeawayCount === 4
          ? 'grid-cols-4'
          : 'grid-cols-3';

  return (
    <div className="w-full h-full flex flex-col justify-between overflow-hidden">
      <DraggableBlock
        blockId="closing-main"
        label="Mensaje de Cierre"
        offset={offsets['closing-main']}
        canDrag={canDragBlocks}
        selected={selectedElementId === 'closing-main'}
        onSelect={(id) => onSelectElement?.(id)}
        canvasScale={canvasScale}
        onChangeOffset={onOffsetChange}
        className="max-w-[1460px] pt-8"
        maxX={140}
        maxY={80}
      >
        <div style={resolveTextOffsetStyle(mainStyle)}>
          {(closing.eyebrow || editable) && (
            <div
              style={{
                opacity: pEyebrow,
                transform: `translate3d(0, ${(1 - pEyebrow) * 18}px, 0)`,
              }}
            >
              <EditableText
                as="span"
                value={closing.eyebrow}
                editable={editable}
                onChange={(v) => updateClosing({ eyebrow: v })}
                maxLength={50}
                className="slide-mono uppercase tracking-[0.18em] font-semibold block mb-7"
                style={{ fontSize: '22px', color: mainAccent }}
              />
            </div>
          )}
          <div
            style={{
              opacity: pStatement,
              transform: `translate3d(0, ${(1 - pStatement) * 30}px, 0)`,
            }}
          >
            <EditableText
              as="h1"
              value={closing.statement}
              editable={editable}
              multiline
              onChange={(v) => updateClosing({ statement: v })}
              maxLength={180}
              className="slide-display-title break-words"
              style={{
                fontSize: 'calc(72px * var(--slide-h1-scale))',
                lineHeight: 1.12,
                color: 'var(--slide-text-primary)',
              }}
            />
          </div>
        </div>
      </DraggableBlock>

      {takeawayCount > 0 && (
        <DraggableBlock
          blockId="closing-points"
          label="Claves Finales"
          offset={offsets['closing-points']}
          canDrag={canDragBlocks}
          selected={selectedElementId === 'closing-points'}
          onSelect={(id) => onSelectElement?.(id)}
          canvasScale={canvasScale}
          onChangeOffset={onOffsetChange}
          className="w-full"
          maxX={100}
          maxY={70}
        >
          <div
            className={`grid ${gridColsClass} gap-10 pt-10`}
            style={{ borderTop: '1.5px solid var(--slide-border-strong)' }}
          >
            {closing.takeaways.map((point, idx) => (
              <div
                key={idx}
                className="min-w-0 overflow-hidden"
                style={{
                  opacity: pPoints[idx] ?? 1,
                  transform: `translate3d(0, ${(1 - (pPoints[idx] ?? 1)) * 24}px, 0)`,
                }}
              >
                <span
                  className="slide-mono block mb-3 font-semibold"
                  style={{ fontSize: '21px', color: 'var(--accent)' }}
                >
                  {String(idx + 1).padStart(2, '0')}.
                </span>
                <EditableText
                  as="p"
                  value={point}
                  editable={editable}
                  multiline
                  onChange={(v) => updateTakeaway(idx, v)}
                  maxLength={180}
                  className="slide-body-text break-words"
                  style={{
                    fontSize: takeawayCount >= 4 ? '22px' : '25px',
                    lineHeight: 1.44,
                    color: 'var(--slide-text-secondary)',
                  }}
                />
              </div>
            ))}
          </div>
        </DraggableBlock>
      )}

      {(closing.reference || editable) && (
        <div
          className="pt-4"
          style={{
            opacity: pRef,
            transform: `translate3d(0, ${(1 - pRef) * 14}px, 0)`,
          }}
        >
          <EditableText
            as="p"
            value={closing.reference}
            editable={editable}
            onChange={(v) => updateClosing({ reference: v })}
            maxLength={220}
            className="slide-mono break-words"
            style={{ fontSize: '21px', color: 'var(--slide-text-muted)' }}
          />
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   8. ESCENARIO DE VIDEO LIMPIO (MANIM / MP4 / WEBM — CERO CONTROLES EN PANTALLA)
   ============================================================================ */
interface VideoStageProps {
  slide: Slide;
  isPrint: boolean;
  offsets: Record<string, BlockOffset>;
  elementStyles: Record<string, ElementStyleOverride>;
  editable: boolean;
  canDragBlocks: boolean;
  selectedElementId: string | null;
  onSelectElement?: (id: string | null) => void;
  canvasScale: number;
  videoControls?: VideoControlHandlers;
  isPrimaryVideoStage: boolean;
  onOffsetChange: (blockId: string, offset: BlockOffset) => void;
  onUpdateField: <K extends keyof Slide>(key: K, value: Slide[K]) => void;
}

const VideoStageView: React.FC<VideoStageProps> = ({
  slide,
  isPrint,
  offsets,
  elementStyles,
  editable,
  canDragBlocks,
  selectedElementId,
  onSelectElement,
  canvasScale,
  videoControls,
  isPrimaryVideoStage,
  onOffsetChange,
  onUpdateField,
}) => {
  const videoData: VideoStageData = {
    ...DEFAULT_VIDEO_STAGE,
    ...(slide.videoData ?? {}),
  };

  const showHeader = videoData.showHeader !== false;
  const frameWidth = Math.max(640, Math.min(1688, videoData.frameWidth ?? 1460));
  const frameHeight = Math.max(
    360,
    Math.min(showHeader ? 690 : 880, videoData.frameHeight ?? (showHeader ? 660 : 840))
  );

  const headerStyle = elementStyles['header'];
  const headerHighlighted = resolveHighlight(headerStyle, false);

  const frameStyle = elementStyles['video-frame'];
  const frameHighlighted = resolveHighlight(frameStyle, false);

  return (
    <div className="w-full h-full flex flex-col justify-between gap-6 overflow-hidden">
      {showHeader && (
        <DraggableBlock
          blockId="header"
          label="Encabezado"
          offset={offsets['header']}
          canDrag={canDragBlocks}
          selected={selectedElementId === 'header'}
          onSelect={(id) => onSelectElement?.(id)}
          canvasScale={canvasScale}
          onChangeOffset={onOffsetChange}
          className="max-w-[1480px] shrink-0"
          maxX={160}
          maxY={64}
        >
          <div style={resolveTextOffsetStyle(headerStyle)}>
            <EditableText
              as="h2"
              value={slide.title}
              editable={editable}
              onChange={(v) => onUpdateField('title', v)}
              maxLength={75}
              className="slide-display-title break-words"
              style={{
                fontSize: 'calc(54px * var(--slide-h2-scale))',
                lineHeight: 1.12,
                color: headerHighlighted ? resolveAccent(headerStyle) : 'var(--slide-text-primary)',
              }}
            />
            <EditableText
              as="p"
              value={slide.subtitle}
              editable={editable}
              multiline
              onChange={(v) => onUpdateField('subtitle', v)}
              maxLength={160}
              className="slide-body-text mt-3 max-w-[1280px] break-words"
              style={{
                fontSize: '25px',
                lineHeight: 1.4,
                color: 'var(--slide-text-secondary)',
              }}
            />
          </div>
        </DraggableBlock>
      )}

      <div className="flex-1 flex items-center justify-center min-h-0">
        <DraggableBlock
          blockId="video-frame"
          label="Marco de Video"
          offset={offsets['video-frame']}
          canDrag={canDragBlocks}
          selected={selectedElementId === 'video-frame'}
          onSelect={(id) => onSelectElement?.(id)}
          canvasScale={canvasScale}
          onChangeOffset={onOffsetChange}
          maxX={180}
          maxY={120}
        >
          <div
            className="overflow-hidden box-border"
            style={{
              width: frameWidth,
              height: frameHeight,
              borderRadius: 'var(--slide-radius)',
              ...resolveContainerStyles(
                frameStyle,
                frameHighlighted,
                '1.5px solid var(--slide-border-strong)',
                'var(--slide-surface)'
              ),
            }}
          >
            <VideoFramePlayer
              sourceType={videoData.sourceType}
              src={videoData.src}
              assetId={videoData.assetId}
              videoControls={videoControls}
              isPrimaryClock={isPrimaryVideoStage}
              isPrint={isPrint}
              canEdit={canDragBlocks}
              loop={videoData.loop !== false}
            />
          </div>
        </DraggableBlock>
      </div>
    </div>
  );
};
