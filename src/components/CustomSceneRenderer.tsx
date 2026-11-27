import React, { useMemo, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import {
  CustomSceneElement,
  ElementStyleOverride,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  Slide,
  VideoControlHandlers,
} from '../types/presentation';
import { useAssetUrl } from '../utils/assetStore';
import { easeSlowInSlowOut } from '../utils/drawingEngine';
import { SafeSvgGraphic } from '../utils/safeSvg';
import {
  getContainerSurfaceClass,
  resolveAccent,
  resolveContainerStyles,
  resolveHighlight,
  resolveTextOffsetStyle,
} from '../utils/slideElements';
import { CanvaElementFrame, SmartGuideLine } from './CanvaElementFrame';
import { EditableText } from './EditableText';
import { MathText } from './MathText';
import { Scene3DRenderer } from './Scene3DRenderer';
import { VideoFramePlayer } from './VideoFramePlayer';

interface CustomSceneRendererProps {
  slide: Slide;
  animProgress: number;
  liveLoopPhase?: number;
  isInspectingKeyframe?: boolean;
  isPrint?: boolean;
  elementStyles: Record<string, ElementStyleOverride>;
  editable: boolean;
  canDragBlocks: boolean;
  selectedElementId: string | null;
  multiSelectedIds?: string[];
  croppingElementId?: string | null;
  qaHighlightedMap?: Record<string, 'error' | 'warning'>;
  onSelectElement?: (id: string | null) => void;
  onToggleMultiSelect?: (id: string) => void;
  onToggleCropElement?: (id: string | null) => void;
  canvasScale: number;
  videoControls?: VideoControlHandlers;
  isPrimaryVideoStage?: boolean;
  onUpdateSlide?: (updater: (prev: Slide) => Slide) => void;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easedRange(progress: number, start: number, end: number): number {
  if (end <= start) return progress >= end ? 1 : 0;
  return easeSlowInSlowOut(clamp01((progress - start) / (end - start)));
}

function resolveMaskRadius(el: CustomSceneElement): string {
  if (el.imageMask === 'circle') return '50%';
  if (el.imageMask === 'rect') return '0px';
  if (typeof el.borderRadius === 'number' && Number.isFinite(el.borderRadius)) {
    return `${Math.max(0, el.borderRadius)}px`;
  }
  return 'var(--slide-radius)';
}

function resolveClipInset(el: CustomSceneElement): string | undefined {
  const crop = el.crop;
  if (!crop) return undefined;
  const t = Math.max(0, Math.min(85, crop.top || 0));
  const r = Math.max(0, Math.min(85, crop.right || 0));
  const b = Math.max(0, Math.min(85, crop.bottom || 0));
  const l = Math.max(0, Math.min(85, crop.left || 0));
  if (t === 0 && r === 0 && b === 0 && l === 0) return undefined;

  if (el.imageMask === 'circle') {
    return `inset(${t}% ${r}% ${b}% ${l}% round 50%)`;
  }
  if (el.imageMask === 'rect') {
    return `inset(${t}% ${r}% ${b}% ${l}% round 0px)`;
  }
  const radPx = typeof el.borderRadius === 'number' ? `${Math.max(0, el.borderRadius)}px` : '14px';
  return `inset(${t}% ${r}% ${b}% ${l}% round ${radPx})`;
}

/** Dedicated child so useAssetUrl obeys React Rules of Hooks cleanly */
const ImageElementContent: React.FC<{
  el: CustomSceneElement;
  isCropping: boolean;
  canDragBlocks: boolean;
  accent: string;
}> = ({ el, isCropping, canDragBlocks, accent }) => {
  const resolvedSrc = useAssetUrl(el.assetId, el.imageSrc);
  return (
    <div
      className="w-full h-full relative overflow-hidden"
      style={{
        borderRadius: resolveMaskRadius(el),
        clipPath: isCropping ? undefined : resolveClipInset(el),
      }}
    >
      {resolvedSrc ? (
        <img
          src={resolvedSrc}
          alt={el.imageAlt || el.label || 'Imagen'}
          draggable={false}
          className="w-full h-full select-none pointer-events-none"
          style={{
            objectFit: el.imageFit ?? 'cover',
            objectPosition: `${el.imageOffsetX ?? 50}% ${el.imageOffsetY ?? 50}%`,
            transform: `scale(${el.imageZoom ?? 1})`,
            transformOrigin: `${el.imageOffsetX ?? 50}% ${el.imageOffsetY ?? 50}%`,
          }}
        />
      ) : (
        <div
          className="w-full h-full flex flex-col items-center justify-center gap-4 border-2 border-dashed p-8 text-center"
          style={{
            borderColor: 'var(--slide-border-strong)',
            borderRadius: resolveMaskRadius(el),
            backgroundColor: 'var(--slide-surface-subtle)',
            color: 'var(--slide-text-muted)',
          }}
        >
          <ImagePlus className="w-16 h-16 opacity-60" style={{ color: accent }} />
          <div className="slide-display-title text-[28px]" style={{ color: 'var(--slide-text-primary)' }}>
            Marco de Imagen
          </div>
          {canDragBlocks && (
            <p className="slide-body-text text-[20px] max-w-[460px]">
              Sube una imagen en el inspector, pega una URL o presiona Ctrl+V.
            </p>
          )}
        </div>
      )}
    </div>
  );
};

/**
 * Free 1920x1080 Canva-style scene renderer supporting:
 * - Free drag anywhere on canvas + magnetic Smart Guides (Alt disables)
 * - 8 resize handles (Shift locks aspect ratio) + top circular rotation handle
 * - Lock (`locked`), group/multi-select coordinated drag (`groupId` / `Shift+Click`), `zIndex` ordering
 * - Interactive image elements with IndexedDB storage (`assetId`), 4-edge crop, zoom, pan & masks
 * - Zero editor chrome or QA outlines in Presentation monitor or ?view=present
 */
export const CustomSceneRenderer: React.FC<CustomSceneRendererProps> = ({
  slide,
  animProgress,
  liveLoopPhase = 0,
  isInspectingKeyframe = false,
  isPrint = false,
  elementStyles,
  editable,
  canDragBlocks,
  selectedElementId,
  multiSelectedIds = [],
  croppingElementId = null,
  qaHighlightedMap,
  onSelectElement,
  onToggleMultiSelect,
  onToggleCropElement,
  canvasScale,
  videoControls,
  isPrimaryVideoStage = false,
  onUpdateSlide,
}) => {
  const [smartGuides, setSmartGuides] = useState<SmartGuideLine[]>([]);

  const elements = slide.elements ?? [];
  const sortedElements = useMemo(() => {
    return elements
      .map((el, idx) => ({ el, z: el.zIndex ?? idx + 1 }))
      .sort((a, b) => a.z - b.z);
  }, [elements]);

  const isStepMode = slide.animation?.playbackMode === 'step-by-step';
  const maxRevealStep = elements.reduce((acc, el) => Math.max(acc, el.revealStep ?? 0), 0);
  const totalSteps = Math.max(1, maxRevealStep);

  const updateElement = (elId: string, patch: Partial<CustomSceneElement>) => {
    if (!onUpdateSlide) return;
    onUpdateSlide((prev) => ({
      ...prev,
      elements: (prev.elements ?? []).map((item) =>
        item.id === elId ? { ...item, ...patch } : item
      ),
    }));
  };

  const moveGroup = (anchorId: string, dx: number, dy: number) => {
    if (!onUpdateSlide || (dx === 0 && dy === 0)) return;
    onUpdateSlide((prev) => {
      const list = prev.elements ?? [];
      const anchor = list.find((item) => item.id === anchorId);
      if (!anchor || anchor.locked) return prev;

      const movingIds = new Set<string>([anchorId]);
      if (anchor.groupId) {
        for (const item of list) {
          if (item.groupId === anchor.groupId && !item.locked) {
            movingIds.add(item.id);
          }
        }
      }
      if (multiSelectedIds.includes(anchorId)) {
        for (const id of multiSelectedIds) {
          const item = list.find((e) => e.id === id);
          if (item && !item.locked) {
            movingIds.add(id);
            if (item.groupId) {
              for (const g of list) {
                if (g.groupId === item.groupId && !g.locked) movingIds.add(g.id);
              }
            }
          }
        }
      }

      return {
        ...prev,
        elements: list.map((item) =>
          movingIds.has(item.id)
            ? { ...item, x: Math.round(item.x + dx), y: Math.round(item.y + dy) }
            : item
        ),
      };
    });
  };

  const getElementReveal = (el: CustomSceneElement, idx: number): number => {
    if (isPrint || canDragBlocks) return 1;
    if (el.revealStep && el.revealStep >= 1) {
      if (isStepMode && totalSteps > 1) {
        const span = 100 / totalSteps;
        const start = (el.revealStep - 1) * span;
        const end = el.revealStep * span;
        return easedRange(animProgress, start, end);
      }
      const start = Math.min(72, (el.revealStep - 1) * 18);
      return easedRange(animProgress, start, Math.min(100, start + 28));
    }
    if (isStepMode) return 1;
    const start = Math.min(60, idx * 8);
    return easedRange(animProgress, start, Math.min(100, start + 34));
  };

  const selectedElement = elements.find((e) => e.id === selectedElementId) ?? null;

  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{ width: LOGICAL_WIDTH, height: LOGICAL_HEIGHT }}
    >
      {/* Empty blank canvas hint — strictly only in Edit Mode */}
      {elements.length === 0 && canDragBlocks && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div
            className="px-10 py-8 text-center border-2 border-dashed"
            style={{
              borderColor: 'var(--slide-border-strong)',
              borderRadius: 'var(--slide-radius)',
              color: 'var(--slide-text-muted)',
            }}
          >
            <p className="slide-display-title text-[34px]" style={{ color: 'var(--slide-text-secondary)' }}>
              Lienzo libre 1920 × 1080
            </p>
            <p className="slide-body-text text-[22px] mt-2">
              Usa la pestaña Insertar (Texto, Imagen, Forma, SVG, 3D, Código, Video/Manim) o pega una imagen con Ctrl+V.
            </p>
          </div>
        </div>
      )}

      {sortedElements.map(({ el, z }, idx) => {
        const styleOverride = elementStyles[el.id];
        const mergedStyle: ElementStyleOverride = {
          highlighted: el.highlighted,
          accentColor: el.accentColor,
          containerStyle: el.containerStyle,
          visualStyle: el.visualStyle,
          ...styleOverride,
          ...(el.visualStyle || styleOverride?.visualStyle
            ? {
                visualStyle: {
                  ...(el.visualStyle ?? {}),
                  ...(styleOverride?.visualStyle ?? {}),
                },
              }
            : {}),
        };
        const isHighlighted = resolveHighlight(mergedStyle, Boolean(el.highlighted));
        const accent = resolveAccent(mergedStyle);
        const vis = getElementReveal(el, idx);
        const isSelected = selectedElementId === el.id;
        const isInSelectedGroup = Boolean(
          selectedElement?.groupId && el.groupId === selectedElement.groupId && !isSelected
        );
        const isMultiSelected = multiSelectedIds.includes(el.id) || isInSelectedGroup;
        const isCropping = croppingElementId === el.id;
        const siblings = elements.filter(
          (other) =>
            other.id !== el.id &&
            (!el.groupId || other.groupId !== el.groupId) &&
            !(multiSelectedIds.includes(el.id) && multiSelectedIds.includes(other.id))
        );

        const defaultContainerBg =
          el.type === 'text' || el.type === 'svg-graphic' || el.type === 'scene-3d' || el.type === 'image'
            ? 'transparent'
            : 'var(--slide-surface)';
        const defaultContainerBorder =
          el.type === 'text' || el.type === 'svg-graphic' || el.type === 'scene-3d' || el.type === 'image'
            ? 'none'
            : '1.5px solid var(--slide-border-strong)';

        const effectiveContainerStyle = mergedStyle.containerStyle ?? 'default';
        const effectiveRadius =
          effectiveContainerStyle === 'pill' && typeof el.borderRadius !== 'number'
            ? '9999px'
            : typeof el.borderRadius === 'number' && Number.isFinite(el.borderRadius)
              ? `${Math.max(0, el.borderRadius)}px`
              : 'var(--slide-radius)';

        const surfaceClass = getContainerSurfaceClass(effectiveContainerStyle);
        const vs = mergedStyle.visualStyle;
        const customPadding =
          vs?.padding !== undefined && vs.padding !== ''
            ? typeof vs.padding === 'number'
              ? `${vs.padding}px`
              : vs.padding
            : undefined;
        const defaultPaddingClass =
          customPadding !== undefined
            ? ''
            : effectiveContainerStyle === 'pill'
              ? 'px-6 py-2'
              : el.type === 'container' ||
                  (el.type === 'text' &&
                    effectiveContainerStyle !== 'default' &&
                    effectiveContainerStyle !== 'open')
                ? 'px-8 py-6'
                : 'px-2 py-1';

        const qaSeverity = canDragBlocks ? qaHighlightedMap?.[el.id] ?? null : null;
        const techCornerColor = isHighlighted
          ? accent
          : vs?.borderColor || vs?.accentOverride || el.accentColor || accent;

        return (
          <CanvaElementFrame
            key={el.id}
            element={el}
            siblings={siblings}
            zIndex={z}
            canEdit={canDragBlocks}
            selected={isSelected}
            isMultiSelected={isMultiSelected}
            isCropping={isCropping}
            qaSeverity={qaSeverity}
            canvasScale={canvasScale}
            onSelect={(id) => onSelectElement?.(id)}
            onShiftSelect={onToggleMultiSelect}
            onToggleCrop={onToggleCropElement}
            onChangeElement={updateElement}
            onMoveGroup={moveGroup}
            onSmartGuidesChange={setSmartGuides}
          >
            <div
              className={`relative w-full h-full box-border ${
                el.type === 'text' &&
                (effectiveContainerStyle === 'open' || effectiveContainerStyle === 'default')
                  ? 'overflow-visible'
                  : 'overflow-hidden'
              } ${surfaceClass}`}
              style={{
                borderRadius: el.type === 'image' ? resolveMaskRadius(el) : effectiveRadius,
                opacity: vis,
                transform: !canDragBlocks && vis < 1 ? `translate3d(0, ${(1 - vis) * 20}px, 0)` : undefined,
                ...resolveContainerStyles(
                  mergedStyle,
                  isHighlighted,
                  defaultContainerBorder,
                  defaultContainerBg
                ),
              }}
            >
              {/* Technical HUD Corner Registration Marks */}
              {effectiveContainerStyle === 'technical-frame' && (
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20">
                  <span
                    className="absolute top-0 left-0 w-5 h-5"
                    style={{
                      borderTop: `3px solid ${techCornerColor}`,
                      borderLeft: `3px solid ${techCornerColor}`,
                    }}
                  />
                  <span
                    className="absolute top-0 right-0 w-5 h-5"
                    style={{
                      borderTop: `3px solid ${techCornerColor}`,
                      borderRight: `3px solid ${techCornerColor}`,
                    }}
                  />
                  <span
                    className="absolute bottom-0 left-0 w-5 h-5"
                    style={{
                      borderBottom: `3px solid ${techCornerColor}`,
                      borderLeft: `3px solid ${techCornerColor}`,
                    }}
                  />
                  <span
                    className="absolute bottom-0 right-0 w-5 h-5"
                    style={{
                      borderBottom: `3px solid ${techCornerColor}`,
                      borderRight: `3px solid ${techCornerColor}`,
                    }}
                  />
                </div>
              )}

              {/* 1. TEXT / CONTAINER */}
              {(el.type === 'text' || el.type === 'container') && (
                <div
                  className={`w-full h-full flex flex-col ${defaultPaddingClass}`}
                  style={{
                    padding: customPadding,
                    textAlign: el.align ?? 'left',
                    ...resolveTextOffsetStyle(styleOverride),
                  }}
                >
                  <div className="my-auto w-full">
                    {el.title !== undefined && el.title !== '' && (
                      <EditableText
                        as={el.type === 'text' ? 'h2' : 'h3'}
                        value={el.title}
                        editable={editable && !el.locked}
                        onChange={(v) => updateElement(el.id, { title: v })}
                        maxLength={140}
                        className="slide-display-title break-words"
                        style={{
                          fontSize: `${el.fontSize ?? (el.type === 'text' ? 52 : 30)}px`,
                          lineHeight: 1.14,
                          color:
                            vs?.textColor ||
                            (isHighlighted ? accent : 'var(--slide-text-primary)'),
                          ...(vs?.fontWeight !== undefined ? { fontWeight: vs.fontWeight } : {}),
                          ...(vs?.letterSpacing ? { letterSpacing: vs.letterSpacing } : {}),
                        }}
                      />
                    )}
                    {el.content !== undefined && el.content !== '' && (
                      <EditableText
                        as="p"
                        value={el.content}
                        editable={editable && !el.locked}
                        multiline
                        onChange={(v) => updateElement(el.id, { content: v })}
                        maxLength={480}
                        className={`slide-body-text break-words whitespace-pre-line ${
                          el.title ? 'mt-3' : ''
                        }`}
                        style={{
                          fontSize: `${
                            el.title
                              ? Math.max(20, Math.round((el.fontSize ?? 32) * 0.62))
                              : el.fontSize ?? 26
                          }px`,
                          lineHeight: !el.title && (el.fontSize ?? 26) >= 40 ? 1.22 : 1.44,
                          color:
                            vs?.textColor && !el.title
                              ? vs.textColor
                              : 'var(--slide-text-secondary)',
                          ...(!el.title && vs?.fontWeight !== undefined
                            ? { fontWeight: vs.fontWeight }
                            : {}),
                          ...(!el.title && vs?.letterSpacing
                            ? { letterSpacing: vs.letterSpacing }
                            : {}),
                        }}
                      />
                    )}
                  </div>
                </div>
              )}

              {/* 2. IMAGE (IndexedDB + mask, free crop, zoom & focal pan) */}
              {el.type === 'image' && (
                <ImageElementContent
                  el={el}
                  isCropping={isCropping}
                  canDragBlocks={canDragBlocks}
                  accent={accent}
                />
              )}

              {/* 3. CODE STEPPER */}
              {el.type === 'code-stepper' && (() => {
                const steps = el.steps ?? [];
                const count = Math.max(1, steps.length);
                const activeIdx =
                  count <= 1
                    ? 0
                    : isStepMode
                      ? Math.max(0, Math.min(count - 1, Math.round((animProgress / 100) * (count - 1))))
                      : Math.min(
                          count - 1,
                          Math.floor((Math.max(0, Math.min(99.99, animProgress)) / 100) * count)
                        );
                const active = steps[activeIdx];
                return (
                  <div
                    className="w-full h-full flex flex-col justify-between overflow-hidden"
                    style={{
                      backgroundColor: 'var(--slide-code-bg)',
                      color: 'var(--slide-code-text)',
                      border: '1.5px solid var(--slide-code-border)',
                      borderRadius: effectiveRadius,
                    }}
                  >
                    <div
                      className="flex items-center justify-between px-7 py-4 shrink-0"
                      style={{
                        backgroundColor: 'var(--slide-code-elevated)',
                        borderBottom: '1px solid var(--slide-code-divider)',
                      }}
                    >
                      <span className="slide-mono text-[20px] font-medium">
                        {el.filename || 'snippet.py'}
                      </span>
                      <span className="slide-mono text-[19px] font-semibold" style={{ color: accent }}>
                        Paso {activeIdx + 1} / {count}
                      </span>
                    </div>
                    <div className="flex-1 flex flex-col justify-center px-5 py-4 gap-1.5 overflow-hidden">
                      {steps.map((st, sIdx) => {
                        const isCur = sIdx === activeIdx;
                        return (
                          <div
                            key={sIdx}
                            className="flex items-center gap-4 px-5 py-3"
                            style={{
                              borderRadius: 'var(--slide-radius-sm)',
                              backgroundColor: isCur ? 'var(--accent-soft)' : 'transparent',
                              border: isCur ? `1.5px solid ${accent}` : '1.5px solid transparent',
                            }}
                          >
                            <span
                              className="slide-mono w-8 text-right shrink-0 text-[20px]"
                              style={{ color: isCur ? accent : 'var(--slide-code-muted)' }}
                            >
                              {isCur ? '▸' : ''} {sIdx + 1}
                            </span>
                            <span
                              className="slide-mono text-[25px] truncate"
                              style={{
                                color: isCur ? 'var(--slide-code-text)' : 'var(--slide-code-text-dim)',
                                fontWeight: isCur ? 600 : 400,
                              }}
                            >
                              {st.line}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    {active?.annotation && (
                      <div
                        className="px-7 py-4 shrink-0 text-[20px] slide-body-text"
                        style={{
                          borderTop: '1px solid var(--slide-code-divider)',
                          backgroundColor: 'var(--slide-code-elevated)',
                          color: 'var(--slide-code-text-dim)',
                        }}
                      >
                        <MathText text={active.annotation} />
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* 4. SAFE SVG GRAPHIC */}
              {el.type === 'svg-graphic' && (
                <div className="w-full h-full flex items-center justify-center p-2 box-border">
                  <SafeSvgGraphic
                    svgMarkup={el.svg ?? ''}
                    progress={isPrint ? slide.animation?.pdfKeyframe ?? 100 : animProgress}
                    totalSteps={4}
                  />
                </div>
              )}

              {/* 5. VIDEO / MANIM PLAYER */}
              {el.type === 'video' && (
                <div className="w-full h-full">
                  <VideoFramePlayer
                    sourceType={el.videoSourceType ?? 'manim'}
                    src={el.videoSrc}
                    assetId={el.assetId}
                    videoControls={videoControls}
                    isPrimaryClock={isPrimaryVideoStage}
                    isPrint={isPrint}
                    canEdit={canDragBlocks}
                    loop={true}
                  />
                </div>
              )}

              {/* 6. DECLARATIVE 3D SCENE */}
              {el.type === 'scene-3d' && (() => {
                const isLoop = slide.animation?.playbackMode === 'loop' && !isInspectingKeyframe && !isPrint;
                const effective3DProgress = isPrint
                  ? slide.animation?.pdfKeyframe ?? 38
                  : isLoop
                    ? liveLoopPhase
                    : animProgress;
                return (
                  <div className="w-full h-full flex items-center justify-center p-3 box-border">
                    <Scene3DRenderer
                      config={el.scene3d}
                      progress={effective3DProgress}
                      isLoopActive={isLoop}
                      accentOverride={mergedStyle.accentColor}
                    />
                  </div>
                );
              })()}
            </div>
          </CanvaElementFrame>
        );
      })}

      {/* Magnetic Smart Guides Overlay — STRICTLY visible ONLY in Admin Edit Mode while dragging */}
      {canDragBlocks && smartGuides.length > 0 && (
        <svg
          width={LOGICAL_WIDTH}
          height={LOGICAL_HEIGHT}
          viewBox={`0 0 ${LOGICAL_WIDTH} ${LOGICAL_HEIGHT}`}
          className="absolute inset-0 pointer-events-none z-50"
          aria-hidden="true"
        >
          {smartGuides.map((g, i) =>
            g.orientation === 'vertical' ? (
              <line
                key={`v-${i}`}
                x1={g.pos}
                y1={0}
                x2={g.pos}
                y2={LOGICAL_HEIGHT}
                stroke="#38bdf8"
                strokeWidth={2}
                strokeDasharray="10 6"
              />
            ) : (
              <line
                key={`h-${i}`}
                x1={0}
                y1={g.pos}
                x2={LOGICAL_WIDTH}
                y2={g.pos}
                stroke="#38bdf8"
                strokeWidth={2}
                strokeDasharray="10 6"
              />
            )
          )}
        </svg>
      )}
    </div>
  );
};
