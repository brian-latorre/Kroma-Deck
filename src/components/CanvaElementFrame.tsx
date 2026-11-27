import React, { useEffect, useRef, useState } from 'react';
import { Check, Crop, GripVertical, Lock, RotateCw } from 'lucide-react';
import {
  CustomSceneElement,
  ImageCrop,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
} from '../types/presentation';

export interface SmartGuideLine {
  orientation: 'vertical' | 'horizontal';
  pos: number; // logical 1920 or 1080 coordinate
}

interface CanvaElementFrameProps {
  element: CustomSceneElement;
  siblings: CustomSceneElement[];
  zIndex: number;
  canEdit: boolean;
  selected: boolean;
  isMultiSelected?: boolean;
  isCropping: boolean;
  qaSeverity?: 'error' | 'warning' | null;
  canvasScale: number;
  onSelect: (id: string) => void;
  onShiftSelect?: (id: string) => void;
  onToggleCrop?: (id: string | null) => void;
  onChangeElement: (id: string, patch: Partial<CustomSceneElement>) => void;
  onMoveGroup?: (anchorId: string, dx: number, dy: number) => void;
  onSmartGuidesChange: (guides: SmartGuideLine[]) => void;
  children: React.ReactNode;
}

type ResizeHandleDir = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

const DRAG_THRESHOLD_PX = 3;
const SNAP_THRESHOLD = 10;
const MIN_SIZE = 44;

function computeSnap(
  x: number,
  y: number,
  w: number,
  h: number,
  siblings: CustomSceneElement[],
  disabled: boolean
): { x: number; y: number; guides: SmartGuideLine[] } {
  if (disabled) {
    return { x, y, guides: [] };
  }

  const vTargets: number[] = [0, LOGICAL_WIDTH / 2, LOGICAL_WIDTH, 116, LOGICAL_WIDTH - 116];
  const hTargets: number[] = [0, LOGICAL_HEIGHT / 2, LOGICAL_HEIGHT, 84, LOGICAL_HEIGHT - 84];

  for (const sib of siblings) {
    vTargets.push(sib.x, sib.x + sib.w / 2, sib.x + sib.w);
    hTargets.push(sib.y, sib.y + sib.h / 2, sib.y + sib.h);
  }

  const xPoints = [
    { offset: 0, val: x },
    { offset: w / 2, val: x + w / 2 },
    { offset: w, val: x + w },
  ];
  const yPoints = [
    { offset: 0, val: y },
    { offset: h / 2, val: y + h / 2 },
    { offset: h, val: y + h },
  ];

  let bestX = x;
  let bestXDist = SNAP_THRESHOLD + 1;
  let matchedV: number | null = null;

  for (const pt of xPoints) {
    for (const target of vTargets) {
      const dist = Math.abs(pt.val - target);
      if (dist < bestXDist) {
        bestXDist = dist;
        bestX = target - pt.offset;
        matchedV = target;
      }
    }
  }

  let bestY = y;
  let bestYDist = SNAP_THRESHOLD + 1;
  let matchedH: number | null = null;

  for (const pt of yPoints) {
    for (const target of hTargets) {
      const dist = Math.abs(pt.val - target);
      if (dist < bestYDist) {
        bestYDist = dist;
        bestY = target - pt.offset;
        matchedH = target;
      }
    }
  }

  const guides: SmartGuideLine[] = [];
  if (matchedV !== null) guides.push({ orientation: 'vertical', pos: matchedV });
  if (matchedH !== null) guides.push({ orientation: 'horizontal', pos: matchedH });

  return { x: Math.round(bestX), y: Math.round(bestY), guides };
}

const HANDLE_STYLES: Record<ResizeHandleDir, { className: string; cursor: string }> = {
  nw: { className: '-top-2.5 -left-2.5 w-5 h-5 rounded-full', cursor: 'nwse-resize' },
  n: { className: '-top-2 left-1/2 -translate-x-1/2 w-8 h-3.5 rounded-full', cursor: 'ns-resize' },
  ne: { className: '-top-2.5 -right-2.5 w-5 h-5 rounded-full', cursor: 'nesw-resize' },
  e: { className: 'top-1/2 -translate-y-1/2 -right-2 w-3.5 h-8 rounded-full', cursor: 'ew-resize' },
  se: { className: '-bottom-2.5 -right-2.5 w-5 h-5 rounded-full', cursor: 'nwse-resize' },
  s: { className: '-bottom-2 left-1/2 -translate-x-1/2 w-8 h-3.5 rounded-full', cursor: 'ns-resize' },
  sw: { className: '-bottom-2.5 -left-2.5 w-5 h-5 rounded-full', cursor: 'nesw-resize' },
  w: { className: 'top-1/2 -translate-y-1/2 -left-2 w-3.5 h-8 rounded-full', cursor: 'ew-resize' },
};

/**
 * Full Canva-style interactive frame for custom-scene elements.
 * STRICTLY interactive & visible ONLY when `canEdit` (Admin preview in Edit Mode or Fullscreen Editor).
 * In Presentation Monitor & `?view=present`, renders zero handles, rings, or badges.
 */
export const CanvaElementFrame: React.FC<CanvaElementFrameProps> = ({
  element,
  siblings,
  zIndex,
  canEdit,
  selected,
  isMultiSelected = false,
  isCropping,
  qaSeverity = null,
  canvasScale,
  onSelect,
  onShiftSelect,
  onToggleCrop,
  onChangeElement,
  onMoveGroup,
  onSmartGuidesChange,
  children,
}) => {
  const [interaction, setInteraction] = useState<'idle' | 'drag' | 'resize' | 'rotate' | 'pan' | 'crop'>('idle');
  const frameRef = useRef<HTMLDivElement | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const scaleRef = useRef(canvasScale);
  scaleRef.current = canvasScale;

  useEffect(() => {
    return () => {
      if (cleanupRef.current) {
        cleanupRef.current();
        cleanupRef.current = null;
      }
    };
  }, []);

  const clearListeners = () => {
    if (cleanupRef.current) {
      cleanupRef.current();
      cleanupRef.current = null;
    }
  };

  const attachWindowDrag = (
    onMove: (ev: PointerEvent) => void,
    onUp: () => void
  ) => {
    clearListeners();
    const handleUp = () => {
      onUp();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      cleanupRef.current = null;
    };
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    cleanupRef.current = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  };

  const isLocked = Boolean(element.locked);

  const handleBodyPointerDown = (e: React.PointerEvent) => {
    if (!canEdit || e.button !== 0) return;

    const target = e.target as HTMLElement;
    if (
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.closest('[data-canva-handle="true"]') ||
      target.closest('[data-svg-connector-interactive="true"]')
    ) {
      return;
    }

    e.stopPropagation();
    if (e.shiftKey && onShiftSelect) {
      onShiftSelect(element.id);
      return;
    }
    onSelect(element.id);

    if (isLocked) return;

    const startClientX = e.clientX;
    const startClientY = e.clientY;

    // If we are in interactive image crop mode, dragging inside the image pans focal point (imageOffsetX/Y)
    if (isCropping && element.type === 'image') {
      const origOffX = element.imageOffsetX ?? 50;
      const origOffY = element.imageOffsetY ?? 50;
      setInteraction('pan');
      attachWindowDrag(
        (ev) => {
          ev.preventDefault();
          const s = Math.max(0.06, scaleRef.current);
          const dx = (ev.clientX - startClientX) / s;
          const dy = (ev.clientY - startClientY) / s;
          const nextOffX = Math.max(0, Math.min(100, Math.round(origOffX - (dx / Math.max(80, element.w)) * 100)));
          const nextOffY = Math.max(0, Math.min(100, Math.round(origOffY - (dy / Math.max(80, element.h)) * 100)));
          onChangeElement(element.id, { imageOffsetX: nextOffX, imageOffsetY: nextOffY });
        },
        () => {
          setInteraction('idle');
        }
      );
      return;
    }

    const origX = element.x;
    const origY = element.y;
    let lastX = origX;
    let lastY = origY;
    let moved = false;
    const shouldMoveGroup = Boolean(onMoveGroup && (element.groupId || isMultiSelected));

    attachWindowDrag(
      (ev) => {
        const rawDx = ev.clientX - startClientX;
        const rawDy = ev.clientY - startClientY;
        if (!moved) {
          if (Math.hypot(rawDx, rawDy) <= DRAG_THRESHOLD_PX) return;
          moved = true;
          setInteraction('drag');
        }
        ev.preventDefault();
        const s = Math.max(0.06, scaleRef.current);
        const rawX = origX + rawDx / s;
        const rawY = origY + rawDy / s;
        const snapped = computeSnap(rawX, rawY, element.w, element.h, siblings, ev.altKey);
        onSmartGuidesChange(snapped.guides);
        if (shouldMoveGroup && onMoveGroup) {
          const stepDx = snapped.x - lastX;
          const stepDy = snapped.y - lastY;
          if (stepDx !== 0 || stepDy !== 0) {
            lastX = snapped.x;
            lastY = snapped.y;
            onMoveGroup(element.id, stepDx, stepDy);
          }
        } else {
          onChangeElement(element.id, { x: snapped.x, y: snapped.y });
        }
      },
      () => {
        setInteraction('idle');
        onSmartGuidesChange([]);
      }
    );
  };

  const handleResizePointerDown = (dir: ResizeHandleDir, e: React.PointerEvent) => {
    if (!canEdit || isLocked || e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    onSelect(element.id);
    setInteraction('resize');

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const origX = element.x;
    const origY = element.y;
    const origW = element.w;
    const origH = element.h;
    const aspect = origW / Math.max(1, origH);
    const rad = ((element.rotation ?? 0) * Math.PI) / 180;
    const cos = Math.cos(-rad);
    const sin = Math.sin(-rad);

    attachWindowDrag(
      (ev) => {
        ev.preventDefault();
        const s = Math.max(0.06, scaleRef.current);
        const rawDx = (ev.clientX - startClientX) / s;
        const rawDy = (ev.clientY - startClientY) / s;
        // Project pointer delta into element's local rotated axes
        const dx = rawDx * cos - rawDy * sin;
        const dy = rawDx * sin + rawDy * cos;

        let nextX = origX;
        let nextY = origY;
        let nextW = origW;
        let nextH = origH;

        if (dir.includes('e')) nextW = Math.max(MIN_SIZE, origW + dx);
        if (dir.includes('s')) nextH = Math.max(MIN_SIZE, origH + dy);
        if (dir.includes('w')) {
          const clampedDx = Math.min(origW - MIN_SIZE, dx);
          nextX = origX + clampedDx;
          nextW = origW - clampedDx;
        }
        if (dir.includes('n')) {
          const clampedDy = Math.min(origH - MIN_SIZE, dy);
          nextY = origY + clampedDy;
          nextH = origH - clampedDy;
        }

        // Shift locks aspect ratio on corner handles
        const isCorner = dir.length === 2;
        if (ev.shiftKey && isCorner) {
          if (Math.abs(dx) >= Math.abs(dy)) {
            const lockedH = Math.max(MIN_SIZE, nextW / aspect);
            if (dir.includes('n')) {
              nextY = origY + (origH - lockedH);
            }
            nextH = lockedH;
          } else {
            const lockedW = Math.max(MIN_SIZE, nextH * aspect);
            if (dir.includes('w')) {
              nextX = origX + (origW - lockedW);
            }
            nextW = lockedW;
          }
        }

        onChangeElement(element.id, {
          x: Math.round(nextX),
          y: Math.round(nextY),
          w: Math.round(nextW),
          h: Math.round(nextH),
        });
      },
      () => {
        setInteraction('idle');
      }
    );
  };

  const handleRotatePointerDown = (e: React.PointerEvent) => {
    if (!canEdit || e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    onSelect(element.id);
    setInteraction('rotate');

    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    attachWindowDrag(
      (ev) => {
        ev.preventDefault();
        const angleRad = Math.atan2(ev.clientY - cy, ev.clientX - cx);
        let deg = Math.round((angleRad * 180) / Math.PI + 90);
        deg = ((deg % 360) + 360) % 360;
        if (ev.shiftKey) {
          deg = Math.round(deg / 15) * 15;
        } else {
          // Gentle magnetic snap to cardinal angles (0, 90, 180, 270)
          for (const cardinal of [0, 90, 180, 270, 360]) {
            if (Math.abs(deg - cardinal) <= 4) {
              deg = cardinal % 360;
              break;
            }
          }
        }
        onChangeElement(element.id, { rotation: deg });
      },
      () => {
        setInteraction('idle');
      }
    );
  };

  const handleCropEdgePointerDown = (
    edge: keyof ImageCrop,
    e: React.PointerEvent
  ) => {
    if (!canEdit || e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    setInteraction('crop');

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const origCrop: ImageCrop = {
      top: element.crop?.top ?? 0,
      right: element.crop?.right ?? 0,
      bottom: element.crop?.bottom ?? 0,
      left: element.crop?.left ?? 0,
    };

    attachWindowDrag(
      (ev) => {
        ev.preventDefault();
        const s = Math.max(0.06, scaleRef.current);
        const dxPct = ((ev.clientX - startClientX) / s / Math.max(40, element.w)) * 100;
        const dyPct = ((ev.clientY - startClientY) / s / Math.max(40, element.h)) * 100;

        const next: ImageCrop = { ...origCrop };
        if (edge === 'top') {
          next.top = Math.max(0, Math.min(85 - origCrop.bottom, Math.round(origCrop.top + dyPct)));
        } else if (edge === 'bottom') {
          next.bottom = Math.max(0, Math.min(85 - origCrop.top, Math.round(origCrop.bottom - dyPct)));
        } else if (edge === 'left') {
          next.left = Math.max(0, Math.min(85 - origCrop.right, Math.round(origCrop.left + dxPct)));
        } else if (edge === 'right') {
          next.right = Math.max(0, Math.min(85 - origCrop.left, Math.round(origCrop.right - dxPct)));
        }
        onChangeElement(element.id, { crop: next });
      },
      () => {
        setInteraction('idle');
      }
    );
  };

  const rotation = element.rotation ?? 0;
  const crop: ImageCrop = element.crop ?? { top: 0, right: 0, bottom: 0, left: 0 };

  const qaRingClass =
    canEdit && qaSeverity === 'error'
      ? 'ring-[4px] ring-rose-500 shadow-[0_0_0_6px_rgba(244,63,94,0.28)]'
      : canEdit && qaSeverity === 'warning'
        ? 'ring-[4px] ring-amber-400 shadow-[0_0_0_6px_rgba(245,158,11,0.24)]'
        : '';

  return (
    <div
      ref={frameRef}
      onPointerDown={handleBodyPointerDown}
      onDoubleClick={(e) => {
        if (canEdit && !isLocked && element.type === 'image' && onToggleCrop) {
          e.stopPropagation();
          onSelect(element.id);
          onToggleCrop(isCropping ? null : element.id);
        }
      }}
      className={`absolute ${
        canEdit
          ? qaRingClass
            ? qaRingClass
            : isCropping
              ? 'cursor-move ring-[3px] ring-amber-400'
              : isLocked
                ? selected
                  ? 'cursor-not-allowed ring-[2.5px] ring-dashed ring-amber-400'
                  : 'cursor-pointer hover:ring-[2px] hover:ring-dashed hover:ring-amber-400/60'
                : interaction === 'drag'
                  ? 'cursor-grabbing ring-[3px] ring-[var(--accent)]'
                  : selected
                    ? 'cursor-grab ring-[3px] ring-[var(--accent)]'
                    : isMultiSelected
                      ? 'cursor-grab ring-[2.5px] ring-sky-400'
                      : 'cursor-grab hover:ring-[2px] hover:ring-dashed hover:ring-[var(--accent-border)]'
          : ''
      }`}
      style={{
        left: element.x,
        top: element.y,
        width: element.w,
        height: element.h,
        zIndex: canEdit && selected ? Math.max(zIndex, 40) : zIndex,
        transform: rotation !== 0 ? `rotate(${rotation}deg)` : undefined,
        transformOrigin: 'center center',
        opacity: element.opacity ?? 1,
      }}
    >
      {/* Top Info Pill (strictly Admin Edit Mode only) */}
      {canEdit && (selected || interaction !== 'idle') && (
        <div
          data-canva-handle="true"
          className="absolute -top-11 left-0 flex items-center gap-2 px-2.5 py-1 text-[16px] font-semibold tracking-tight select-none z-50 whitespace-nowrap"
          style={{
            backgroundColor: isCropping || isLocked ? '#f59e0b' : 'var(--accent)',
            color: isCropping || isLocked ? '#0b0b0c' : 'var(--accent-contrast)',
            borderRadius: '6px',
          }}
        >
          {isLocked ? <Lock className="w-4 h-4" /> : <GripVertical className="w-4 h-4" />}
          <span>{element.label || element.type}</span>
          {element.groupId && (
            <span className="px-1.5 py-0.5 rounded bg-black/20 text-[12px] font-mono">
              Grupo
            </span>
          )}
          <span className="slide-mono opacity-90">
            {isLocked
              ? 'Bloqueado'
              : interaction === 'rotate'
                ? `${rotation}°`
                : `${Math.round(element.x)},${Math.round(element.y)} · ${Math.round(element.w)}×${Math.round(element.h)}`}
          </span>
          {!isLocked && element.type === 'image' && onToggleCrop && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCrop(isCropping ? null : element.id);
              }}
              className="ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded text-[14px] font-bold bg-black/20 hover:bg-black/35 cursor-pointer"
            >
              {isCropping ? <Check className="w-3.5 h-3.5" /> : <Crop className="w-3.5 h-3.5" />}
              <span>{isCropping ? 'Listo' : 'Recortar'}</span>
            </button>
          )}
        </div>
      )}

      {children}

      {/* Interactive Image Crop Handles (4 independent edges) */}
      {canEdit && selected && isCropping && element.type === 'image' && (
        <div
          data-canva-handle="true"
          className="absolute inset-0 pointer-events-none z-50"
        >
          {/* Dimmed crop outer mask preview */}
          <div
            className="absolute border-[3px] border-amber-400 shadow-[0_0_0_9999px_rgba(0,0,0,0.38)] pointer-events-none"
            style={{
              top: `${crop.top}%`,
              right: `${crop.right}%`,
              bottom: `${crop.bottom}%`,
              left: `${crop.left}%`,
            }}
          />
          {/* Top crop bar */}
          <div
            onPointerDown={(e) => handleCropEdgePointerDown('top', e)}
            style={{ top: `calc(${crop.top}% - 8px)`, left: `calc(${crop.left}% + 24px)`, right: `calc(${crop.right}% + 24px)` }}
            className="pointer-events-auto absolute h-4 flex items-center justify-center cursor-ns-resize"
          >
            <div className="w-16 h-2.5 rounded-full bg-amber-400 border-2 border-neutral-950 shadow-md" />
          </div>
          {/* Bottom crop bar */}
          <div
            onPointerDown={(e) => handleCropEdgePointerDown('bottom', e)}
            style={{ bottom: `calc(${crop.bottom}% - 8px)`, left: `calc(${crop.left}% + 24px)`, right: `calc(${crop.right}% + 24px)` }}
            className="pointer-events-auto absolute h-4 flex items-center justify-center cursor-ns-resize"
          >
            <div className="w-16 h-2.5 rounded-full bg-amber-400 border-2 border-neutral-950 shadow-md" />
          </div>
          {/* Left crop bar */}
          <div
            onPointerDown={(e) => handleCropEdgePointerDown('left', e)}
            style={{ left: `calc(${crop.left}% - 8px)`, top: `calc(${crop.top}% + 24px)`, bottom: `calc(${crop.bottom}% + 24px)` }}
            className="pointer-events-auto absolute w-4 flex items-center justify-center cursor-ew-resize"
          >
            <div className="h-16 w-2.5 rounded-full bg-amber-400 border-2 border-neutral-950 shadow-md" />
          </div>
          {/* Right crop bar */}
          <div
            onPointerDown={(e) => handleCropEdgePointerDown('right', e)}
            style={{ right: `calc(${crop.right}% - 8px)`, top: `calc(${crop.top}% + 24px)`, bottom: `calc(${crop.bottom}% + 24px)` }}
            className="pointer-events-auto absolute w-4 flex items-center justify-center cursor-ew-resize"
          >
            <div className="h-16 w-2.5 rounded-full bg-amber-400 border-2 border-neutral-950 shadow-md" />
          </div>
        </div>
      )}

      {/* 8 Canva Resize Handles + Top Circular Rotation Handle (ONLY when unlocked & selected in Admin Edit Mode and not cropping) */}
      {canEdit && selected && !isCropping && !isLocked && (
        <>
          {(Object.keys(HANDLE_STYLES) as ResizeHandleDir[]).map((dir) => (
            <div
              key={dir}
              data-canva-handle="true"
              onPointerDown={(e) => handleResizePointerDown(dir, e)}
              className={`absolute z-50 bg-white border-[2.5px] border-[var(--accent)] shadow-md hover:scale-125 transition-transform ${HANDLE_STYLES[dir].className}`}
              style={{ cursor: HANDLE_STYLES[dir].cursor }}
              title="Arrastra para redimensionar (Shift mantiene proporción)"
            />
          ))}

          {/* Top Rotation Handle Stem + Knob */}
          <div
            data-canva-handle="true"
            className="absolute -top-16 left-1/2 -translate-x-1/2 flex flex-col items-center z-50"
          >
            <button
              type="button"
              onPointerDown={handleRotatePointerDown}
              title="Arrastra para rotar libremente (Shift encaja cada 15°)"
              className="w-8 h-8 rounded-full bg-white border-[2.5px] border-[var(--accent)] text-neutral-900 shadow-lg flex items-center justify-center cursor-grab active:cursor-grabbing hover:scale-110 transition-transform"
            >
              <RotateCw className="w-4 h-4" />
            </button>
            <div className="w-[2px] h-6 bg-[var(--accent)] pointer-events-none" />
          </div>
        </>
      )}
    </div>
  );
};
