import React, { useEffect, useRef, useState } from 'react';

interface NumericScrubInputProps {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  step?: number;
  precision?: number;
  suffix?: string;
  ariaLabel?: string;
  title?: string;
  className?: string;
  inputClassName?: string;
  compact?: boolean;
}

function getDecimalPlaces(step: number): number {
  const str = String(step);
  const dot = str.indexOf('.');
  return dot === -1 ? 0 : str.length - dot - 1;
}

function roundToPrecision(val: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
}

/**
 * Monochrome numeric input with zero native spinner arrows.
 * Supports immediate mouse-wheel adjustment on hover (no click/focus required),
 * Shift+Wheel for 5x step, keyboard ArrowUp/ArrowDown, and direct typing.
 */
export const NumericScrubInput: React.FC<NumericScrubInputProps> = ({
  value,
  onChange,
  min,
  max,
  step = 1,
  precision,
  suffix,
  ariaLabel,
  title,
  className = '',
  inputClassName = '',
  compact = false,
}) => {
  const decimals = precision ?? Math.max(getDecimalPlaces(step), getDecimalPlaces(value));
  const [draft, setDraft] = useState<string>(String(roundToPrecision(value, decimals)));
  const [focused, setFocused] = useState<boolean>(false);

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const latestRef = useRef({ value, min, max, step, decimals, onChange });
  latestRef.current = { value, min, max, step, decimals, onChange };

  useEffect(() => {
    if (!focused) {
      setDraft(String(roundToPrecision(value, decimals)));
    }
  }, [value, decimals, focused]);

  const clampValue = (raw: number, minVal?: number, maxVal?: number): number => {
    let next = raw;
    if (minVal !== undefined && next < minVal) next = minVal;
    if (maxVal !== undefined && next > maxVal) next = maxVal;
    return next;
  };

  // Native non-passive wheel listener so hovering & scrolling immediately adjusts the value
  // without scrolling parent panels or triggering slide navigation.
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const {
        value: curVal,
        min: curMin,
        max: curMax,
        step: curStep,
        decimals: curDec,
        onChange: emit,
      } = latestRef.current;

      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (delta === 0) return;

      const direction = delta < 0 ? 1 : -1;
      const mult = e.shiftKey ? 5 : 1;
      const stepped = roundToPrecision(curVal + direction * curStep * mult, Math.max(curDec, 2));
      const clamped = clampValue(stepped, curMin, curMax);

      if (clamped !== curVal) {
        emit(clamped);
        setDraft(String(clamped));
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, []);

  const commitDraft = (rawStr: string) => {
    const normalized = rawStr.replace(',', '.').trim();
    const parsed = parseFloat(normalized);
    if (!Number.isFinite(parsed)) {
      setDraft(String(roundToPrecision(value, decimals)));
      return;
    }
    const clamped = clampValue(roundToPrecision(parsed, Math.max(decimals, 2)), min, max);
    onChange(clamped);
    setDraft(String(clamped));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    e.stopPropagation();
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const dir = e.key === 'ArrowUp' ? 1 : -1;
      const mult = e.shiftKey ? 5 : 1;
      const next = clampValue(
        roundToPrecision(value + dir * step * mult, Math.max(decimals, 2)),
        min,
        max
      );
      onChange(next);
      setDraft(String(next));
    } else if (e.key === 'Enter') {
      commitDraft(draft);
      (e.target as HTMLInputElement).blur();
    } else if (e.key === 'Escape') {
      setDraft(String(roundToPrecision(value, decimals)));
      (e.target as HTMLInputElement).blur();
    }
  };

  const tooltip = title
    ? `${title} · Rueda del ratón para ajustar`
    : 'Usa la rueda del ratón encima para ajustar (Shift ×5)';

  return (
    <div
      ref={wrapperRef}
      title={tooltip}
      className={`group inline-flex items-center rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0c0c0e] focus-within:border-neutral-900 dark:focus-within:border-neutral-200 hover:border-neutral-400 dark:hover:border-neutral-500 transition-colors cursor-ns-resize ${
        compact ? 'px-1.5 py-0.5' : 'px-2 py-1'
      } ${className}`}
    >
      <input
        type="text"
        inputMode="decimal"
        aria-label={ariaLabel}
        value={draft}
        onFocus={(e) => {
          setFocused(true);
          e.currentTarget.select();
        }}
        onBlur={() => {
          setFocused(false);
          commitDraft(draft);
        }}
        onKeyDown={handleKeyDown}
        onChange={(e) => {
          const val = e.target.value;
          setDraft(val);
          const parsed = parseFloat(val.replace(',', '.'));
          if (Number.isFinite(parsed) && !val.endsWith('.') && !val.endsWith(',')) {
            const clamped = clampValue(parsed, min, max);
            if (clamped === parsed) {
              onChange(clamped);
            }
          }
        }}
        className={`w-full min-w-0 bg-transparent text-right font-mono font-medium tabular-nums text-neutral-900 dark:text-neutral-100 outline-none ${
          compact ? 'text-[11px]' : 'text-xs'
        } ${inputClassName}`}
      />
      {suffix && (
        <span
          className={`ml-1 font-mono text-neutral-400 dark:text-neutral-500 select-none shrink-0 ${
            compact ? 'text-[10px]' : 'text-[11px]'
          }`}
        >
          {suffix}
        </span>
      )}
    </div>
  );
};
