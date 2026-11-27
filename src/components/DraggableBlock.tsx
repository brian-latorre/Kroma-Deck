import React, { useEffect, useRef, useState } from 'react';
import { GripVertical } from 'lucide-react';
import { BlockOffset } from '../types/presentation';

const DRAG_THRESHOLD_PX = 4;

interface DraggableBlockProps {
  blockId: string;
  label: string;
  offset?: BlockOffset;
  canDrag: boolean;
  selected?: boolean;
  onSelect?: (blockId: string) => void;
  canvasScale: number;
  onChangeOffset?: (blockId: string, offset: BlockOffset) => void;
  /**
   * Optional direct-position mode (used by custom-scene):
   * skips translate3d(offset) and reports absolute (x, y) via onChangeOffset
   * starting from `basePosition`.
   */
  basePosition?: BlockOffset;
  className?: string;
  style?: React.CSSProperties;
  maxX?: number;
  maxY?: number;
  minX?: number;
  minY?: number;
  children: React.ReactNode;
}

export const DraggableBlock: React.FC<DraggableBlockProps> = ({
  blockId,
  label,
  offset,
  canDrag,
  selected = false,
  onSelect,
  canvasScale,
  onChangeOffset,
  basePosition,
  className = '',
  style,
  maxX = 640,
  maxY = 420,
  minX,
  minY,
  children,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const cleanupRef = useRef<(() => void) | null>(null);
  const scaleRef = useRef(canvasScale);
  scaleRef.current = canvasScale;

  const isAbsoluteMode = basePosition !== undefined;
  const tx = isAbsoluteMode ? basePosition.x : (offset?.x ?? 0);
  const ty = isAbsoluteMode ? basePosition.y : (offset?.y ?? 0);
  const hasOffset = !isAbsoluteMode && (Math.abs(tx) > 0.5 || Math.abs(ty) > 0.5);

  useEffect(() => {
    return () => {
      if (cleanupRef.current) {
        cleanupRef.current();
        cleanupRef.current = null;
      }
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!canDrag || !onChangeOffset) return;
    if (e.button !== 0) return;

    const target = e.target as HTMLElement;
    // Never hijack clicks inside active text inputs, textareas, or editable SVG handles
    if (
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.closest('[data-svg-connector-interactive="true"]')
    ) {
      return;
    }

    e.stopPropagation();

    if (onSelect) {
      onSelect(blockId);
    }

    // Clean any lingering listeners
    if (cleanupRef.current) {
      cleanupRef.current();
      cleanupRef.current = null;
    }

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const origX = tx;
    const origY = ty;
    let startedDragging = false;

    const onWindowMove = (ev: PointerEvent) => {
      const rawDx = ev.clientX - startClientX;
      const rawDy = ev.clientY - startClientY;

      if (!startedDragging) {
        if (Math.hypot(rawDx, rawDy) <= DRAG_THRESHOLD_PX) {
          return;
        }
        startedDragging = true;
        setIsDragging(true);
      }

      ev.preventDefault();
      const stageScale = Math.max(0.06, scaleRef.current);
      const dx = rawDx / stageScale;
      const dy = rawDy / stageScale;
      // Free movement across the full 1920x1080 canvas (and edges) with generous safety envelope
      const nextX = Math.round(Math.max(-1800, Math.min(2400, origX + dx)));
      const nextY = Math.round(Math.max(-1000, Math.min(1600, origY + dy)));
      onChangeOffset(blockId, { x: nextX, y: nextY });
    };

    const onWindowUp = () => {
      setIsDragging(false);
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', onWindowUp);
      window.removeEventListener('pointercancel', onWindowUp);
      cleanupRef.current = null;
    };

    window.addEventListener('pointermove', onWindowMove, { passive: false });
    window.addEventListener('pointerup', onWindowUp);
    window.addEventListener('pointercancel', onWindowUp);

    cleanupRef.current = () => {
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', onWindowUp);
      window.removeEventListener('pointercancel', onWindowUp);
    };
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      className={`${isAbsoluteMode ? 'absolute' : 'relative'} ${className} ${
        canDrag
          ? isDragging
            ? 'cursor-grabbing z-30 ring-[3px] ring-[var(--accent)]'
            : selected
              ? 'cursor-grab z-20 ring-[3px] ring-[var(--accent)]'
              : 'cursor-grab hover:ring-[2px] hover:ring-dashed hover:ring-[var(--accent-border)]'
          : ''
      }`}
      style={{
        ...style,
        ...(isAbsoluteMode
          ? {
              left: tx,
              top: ty,
            }
          : {
              transform: `translate3d(${tx}px, ${ty}px, 0)`,
              transition: isDragging ? 'none' : 'transform 120ms cubic-bezier(0.16, 1, 0.3, 1)',
            }),
      }}
    >
      {canDrag && (selected || isDragging || hasOffset) && (
        <div
          className="pointer-events-none absolute -top-9 left-0 flex items-center gap-1.5 px-2.5 py-1 text-[17px] font-semibold tracking-tight select-none z-40 whitespace-nowrap"
          style={{
            backgroundColor: selected || isDragging ? 'var(--accent)' : 'var(--slide-surface)',
            color: selected || isDragging ? 'var(--accent-contrast)' : 'var(--slide-text-secondary)',
            border: '2px solid var(--accent-border)',
            borderRadius: 'var(--slide-radius-sm)',
          }}
        >
          <GripVertical className="w-4 h-4" />
          <span>{label}</span>
          {(hasOffset || isAbsoluteMode) && (
            <span className="slide-mono opacity-85">
              {isAbsoluteMode
                ? `(${tx}, ${ty})`
                : `(${tx >= 0 ? `+${tx}` : tx}, ${ty >= 0 ? `+${ty}` : ty})`}
            </span>
          )}
        </div>
      )}
      {children}
    </div>
  );
};
