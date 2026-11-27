import React, { useEffect, useRef, useState } from 'react';
import { ConnectorOverride } from '../types/presentation';

interface EditableSvgConnectorProps {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  override?: ConnectorOverride;
  stroke: string;
  strokeWidth?: number;
  strokeDasharray?: string;
  opacity?: number;
  mode?: 'straight' | 'orthogonal-step' | 'arrow';
  stepMidX?: number;
  markerEnd?: string;
  showStartDot?: boolean;
  showEndDot?: boolean;
  endDotFilled?: boolean;
  editable: boolean;
  selected: boolean;
  onSelect?: (id: string) => void;
  onChangeOverride?: (id: string, next: ConnectorOverride) => void;
}

const ZERO_OVERRIDE: ConnectorOverride = { dx1: 0, dy1: 0, dx2: 0, dy2: 0 };

/**
 * Interactive SVG connector/arrow supporting click selection and smooth
 * window-tracked draggable start (x1, y1) and end (x2, y2) circular handles in Edit Mode.
 */
export const EditableSvgConnector: React.FC<EditableSvgConnectorProps> = ({
  id,
  x1,
  y1,
  x2,
  y2,
  override = ZERO_OVERRIDE,
  stroke,
  strokeWidth = 2.5,
  strokeDasharray,
  opacity = 1,
  mode = 'straight',
  stepMidX,
  markerEnd,
  showStartDot = false,
  showEndDot = false,
  endDotFilled = false,
  editable,
  selected,
  onSelect,
  onChangeOverride,
}) => {
  const [draggingHandle, setDraggingHandle] = useState<'start' | 'end' | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      if (cleanupRef.current) {
        cleanupRef.current();
        cleanupRef.current = null;
      }
    };
  }, []);

  const ax1 = x1 + override.dx1;
  const ay1 = y1 + override.dy1;
  const ax2 = x2 + override.dx2;
  const ay2 = y2 + override.dy2;

  const clientToSvg = (svg: SVGSVGElement, clientX: number, clientY: number) => {
    const ctm = svg.getScreenCTM();
    if (ctm) {
      const pt = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
      return { x: pt.x, y: pt.y };
    }
    const rect = svg.getBoundingClientRect();
    const vb = svg.viewBox.baseVal;
    const vbW = vb && vb.width > 0 ? vb.width : rect.width;
    const vbH = vb && vb.height > 0 ? vb.height : rect.height;
    return {
      x: ((clientX - rect.left) / Math.max(1, rect.width)) * vbW,
      y: ((clientY - rect.top) / Math.max(1, rect.height)) * vbH,
    };
  };

  const handleStartDrag = (which: 'start' | 'end', e: React.PointerEvent<SVGCircleElement>) => {
    if (!editable || !onChangeOverride) return;
    if (e.button !== 0) return;

    e.stopPropagation();
    e.preventDefault();

    const svg = e.currentTarget.closest('svg');
    if (!svg) return;

    if (onSelect) onSelect(id);

    if (cleanupRef.current) {
      cleanupRef.current();
      cleanupRef.current = null;
    }

    const startPt = clientToSvg(svg, e.clientX, e.clientY);
    const baseOverride: ConnectorOverride = { ...override };
    setDraggingHandle(which);

    const clamp = (v: number) => Math.max(-480, Math.min(480, v));

    const onWindowMove = (ev: PointerEvent) => {
      ev.preventDefault();
      const pt = clientToSvg(svg, ev.clientX, ev.clientY);
      const dx = Math.round(pt.x - startPt.x);
      const dy = Math.round(pt.y - startPt.y);

      if (which === 'start') {
        onChangeOverride(id, {
          ...baseOverride,
          dx1: clamp(baseOverride.dx1 + dx),
          dy1: clamp(baseOverride.dy1 + dy),
        });
      } else {
        onChangeOverride(id, {
          ...baseOverride,
          dx2: clamp(baseOverride.dx2 + dx),
          dy2: clamp(baseOverride.dy2 + dy),
        });
      }
    };

    const onWindowUp = () => {
      setDraggingHandle(null);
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

  const buildPathD = () => {
    if (mode === 'orthogonal-step') {
      const mx =
        stepMidX !== undefined
          ? stepMidX + (override.dx1 + override.dx2) * 0.5
          : (ax1 + ax2) * 0.5;
      return `M ${ax1} ${ay1} L ${mx} ${ay1} L ${mx} ${ay2} L ${ax2} ${ay2}`;
    }
    return `M ${ax1} ${ay1} L ${ax2} ${ay2}`;
  };

  const d = buildPathD();

  // Compute arrowhead angle for 'arrow' mode
  const angle = Math.atan2(ay2 - ay1, ax2 - ax1);
  const arrowLen = 10;
  const ah1x = ax2 - arrowLen * Math.cos(angle - Math.PI / 6);
  const ah1y = ay2 - arrowLen * Math.sin(angle - Math.PI / 6);
  const ah2x = ax2 - arrowLen * Math.cos(angle + Math.PI / 6);
  const ah2y = ay2 - arrowLen * Math.sin(angle + Math.PI / 6);

  return (
    <g opacity={opacity} data-svg-connector-interactive={editable ? 'true' : undefined}>
      {/* Wide transparent click target in Edit Mode */}
      {editable && (
        <path
          d={d}
          fill="none"
          stroke="transparent"
          strokeWidth={32}
          className="cursor-pointer"
          style={{ pointerEvents: 'stroke' }}
          onPointerDown={(e) => {
            e.stopPropagation();
            if (onSelect) onSelect(id);
          }}
        />
      )}

      {/* Subtle selection highlight in Edit Mode */}
      {editable && selected && (
        <path
          d={d}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={strokeWidth + 9}
          strokeOpacity="0.24"
          strokeLinecap="round"
        />
      )}

      {/* Primary vector connector */}
      <path
        d={d}
        fill="none"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeDasharray={strokeDasharray}
        strokeLinecap="round"
        strokeLinejoin="round"
        markerEnd={markerEnd}
      />

      {mode === 'arrow' && (
        <path
          d={`M ${ah1x} ${ah1y} L ${ax2} ${ay2} L ${ah2x} ${ah2y}`}
          fill="none"
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {showStartDot && <circle cx={ax1} cy={ay1} r="5" fill={stroke} />}

      {showEndDot && (
        <circle
          cx={ax2}
          cy={ay2}
          r={endDotFilled ? 6.5 : 5}
          fill={endDotFilled ? stroke : 'var(--slide-surface)'}
          stroke={stroke}
          strokeWidth="2.5"
        />
      )}

      {/* Draggable start & end circular handles when selected in Edit Mode */}
      {editable && selected && (
        <>
          {/* Start handle (x1, y1) */}
          <g>
            <circle
              cx={ax1}
              cy={ay1}
              r={draggingHandle === 'start' ? 12 : 10}
              fill="var(--slide-surface)"
              stroke="var(--accent)"
              strokeWidth="3.5"
              pointerEvents="none"
            />
            <circle
              cx={ax1}
              cy={ay1}
              r="22"
              fill="transparent"
              className="cursor-move"
              style={{ pointerEvents: 'all' }}
              onPointerDown={(e) => handleStartDrag('start', e)}
            />
          </g>

          {/* End handle (x2, y2) */}
          <g>
            <circle
              cx={ax2}
              cy={ay2}
              r={draggingHandle === 'end' ? 12 : 10}
              fill="var(--accent)"
              stroke="var(--slide-surface)"
              strokeWidth="3.5"
              pointerEvents="none"
            />
            <circle
              cx={ax2}
              cy={ay2}
              r="22"
              fill="transparent"
              className="cursor-move"
              style={{ pointerEvents: 'all' }}
              onPointerDown={(e) => handleStartDrag('end', e)}
            />
          </g>
        </>
      )}
    </g>
  );
};
