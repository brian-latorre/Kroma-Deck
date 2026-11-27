import React, { useMemo } from 'react';
import katex from 'katex';

export type MathSegment =
  | { type: 'text'; value: string }
  | { type: 'inline-math'; value: string }
  | { type: 'block-math'; value: string };

const KATEX_BASE_OPTIONS = {
  throwOnError: false,
  strict: false,
  trust: false,
} as const;

function isWhitespace(ch: string | undefined): boolean {
  return ch !== undefined && /\s/.test(ch);
}

function isDigit(ch: string | undefined): boolean {
  return ch !== undefined && ch >= '0' && ch <= '9';
}

/**
 * Finds the matching closing `$$` starting at `searchFrom` (ignoring escaped `\$`).
 * Returns the index of the first `$` in the closing `$$`, or -1 if none exists.
 */
function findClosingBlockMath(input: string, searchFrom: number): number {
  let i = searchFrom;
  while (i < input.length - 1) {
    if (input[i] === '\\') {
      i += 2;
      continue;
    }
    if (input[i] === '$' && input[i + 1] === '$') {
      return i;
    }
    i += 1;
  }
  return -1;
}

/**
 * Finds a valid closing single `$` on the same line starting at `searchFrom`.
 * Protects currency amounts like `$50`, `$100`, `$50 a $100`, `$50-$100`:
 * - Opening `$` must not be followed by whitespace (checked by caller).
 * - Inline math cannot span newlines.
 * - Closing `$` must not be escaped (`\$`), must not be preceded by whitespace,
 *   and must not be immediately followed by a digit (e.g. `$50-$100`).
 */
export function findClosingInlineMath(input: string, searchFrom: number): number {
  if (searchFrom >= input.length) return -1;
  if (isWhitespace(input[searchFrom]) || input[searchFrom] === '$' || input[searchFrom] === '\n') {
    return -1;
  }

  let i = searchFrom;
  while (i < input.length) {
    const ch = input[i];
    if (ch === '\n' || ch === '\r') {
      return -1;
    }
    if (ch === '\\') {
      i += 2;
      continue;
    }
    if (ch === '$') {
      // Must have non-empty content, not preceded by whitespace, not followed by another $ or digit
      const prev = input[i - 1];
      const next = input[i + 1];
      if (i > searchFrom && !isWhitespace(prev) && next !== '$' && !isDigit(next)) {
        return i;
      }
      // If we hit a `$` followed by a digit (currency like `$50-$100`), abort this candidate
      if (isDigit(next)) {
        return -1;
      }
      return -1;
    }
    i += 1;
  }
  return -1;
}

/**
 * Tokenizes a mixed string into plain text, inline LaTeX (`$...$`), and block LaTeX (`$$...$$`).
 * Handles escaped `\$` as a literal `$` and leaves loose currency amounts untouched.
 */
export function tokenizeMathSegments(input: string): MathSegment[] {
  if (!input) return [];
  if (!input.includes('$')) {
    return [{ type: 'text', value: input }];
  }

  const segments: MathSegment[] = [];
  let textBuffer = '';

  const flushText = () => {
    if (textBuffer.length > 0) {
      segments.push({ type: 'text', value: textBuffer });
      textBuffer = '';
    }
  };

  let i = 0;
  while (i < input.length) {
    // Escaped dollar `\$` -> literal `$`
    if (input[i] === '\\' && input[i + 1] === '$') {
      textBuffer += '$';
      i += 2;
      continue;
    }

    if (input[i] === '$') {
      // Block math: $$...$$
      if (input[i + 1] === '$') {
        const closeIdx = findClosingBlockMath(input, i + 2);
        if (closeIdx !== -1) {
          const expr = input.slice(i + 2, closeIdx).trim();
          if (expr.length > 0) {
            flushText();
            segments.push({ type: 'block-math', value: expr });
            i = closeIdx + 2;
            continue;
          }
        }
        // Unclosed or empty $$ -> keep literally
        textBuffer += '$$';
        i += 2;
        continue;
      }

      // Inline math: $...$
      const closeIdx = findClosingInlineMath(input, i + 1);
      if (closeIdx !== -1) {
        const expr = input.slice(i + 1, closeIdx);
        if (expr.trim().length > 0) {
          flushText();
          segments.push({ type: 'inline-math', value: expr });
          i = closeIdx + 1;
          continue;
        }
      }
    }

    textBuffer += input[i];
    i += 1;
  }

  flushText();
  return segments;
}

/**
 * Safe wrapper around `katex.renderToString` that never throws on malformed AI LaTeX.
 */
export function renderKatexToHtml(expression: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expression, {
      ...KATEX_BASE_OPTIONS,
      displayMode,
    });
  } catch {
    return expression;
  }
}

export const MathFormula: React.FC<{
  expression: string;
  displayMode: boolean;
}> = React.memo(({ expression, displayMode }) => {
  const html = useMemo(
    () => renderKatexToHtml(expression, displayMode),
    [expression, displayMode]
  );

  if (displayMode) {
    return (
      <span
        className="katex-block-wrapper"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <span
      className="katex-inline-wrapper"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});

MathFormula.displayName = 'MathFormula';

interface MathTextProps {
  text: string;
  className?: string;
  renderPlainText?: (plain: string, keyPrefix: string) => React.ReactNode;
}

/**
 * Renders mixed plain text and native LaTeX (`$...$` inline and `$$...$$` display block)
 * via KaTeX, preserving currency literals (`$50`, `\$100`) and inheriting theme colors.
 */
export const MathText: React.FC<MathTextProps> = ({
  text,
  className,
  renderPlainText,
}) => {
  const segments = useMemo(() => tokenizeMathSegments(text), [text]);

  if (!text) return null;

  const content = segments.map((seg, idx) => {
    if (seg.type === 'text') {
      return (
        <React.Fragment key={`t-${idx}`}>
          {renderPlainText ? renderPlainText(seg.value, `t-${idx}`) : seg.value}
        </React.Fragment>
      );
    }

    return (
      <MathFormula
        key={`m-${idx}`}
        expression={seg.value}
        displayMode={seg.type === 'block-math'}
      />
    );
  });

  if (className) {
    return <span className={className}>{content}</span>;
  }

  return <>{content}</>;
};
