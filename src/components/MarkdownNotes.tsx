import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Eraser,
  Highlighter,
  Maximize2,
  Minimize2,
  Pencil,
} from 'lucide-react';
import { MathFormula, findClosingInlineMath } from './MathText';

interface MarkdownNotesProps {
  slideId: string;
  value: string;
  onChange: (next: string) => void;
  expanded?: boolean;
  onToggleExpanded?: () => void;
}

const NOTES_FONT_SIZE_KEY = 'kroma_deck_notes_font_size_v1';
const NOTES_HIGHLIGHTS_KEY = 'kroma_deck_notes_highlights_v1';
const MIN_FONT_SIZE = 13;
const MAX_FONT_SIZE = 22;
const DEFAULT_FONT_SIZE = 15;

function loadStoredFontSize(): number {
  try {
    const raw = window.localStorage.getItem(NOTES_FONT_SIZE_KEY);
    const parsed = raw ? Number(raw) : NaN;
    if (Number.isFinite(parsed)) {
      return Math.max(MIN_FONT_SIZE, Math.min(MAX_FONT_SIZE, Math.round(parsed)));
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_FONT_SIZE;
}

function loadAllHighlights(): Record<string, string[]> {
  try {
    const raw = window.localStorage.getItem(NOTES_HIGHLIGHTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (Array.isArray(v)) {
        clean[k] = v.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function saveSlideHighlights(slideId: string, list: string[]): void {
  try {
    const all = loadAllHighlights();
    if (list.length === 0) {
      delete all[slideId];
    } else {
      all[slideId] = list;
    }
    window.localStorage.setItem(NOTES_HIGHLIGHTS_KEY, JSON.stringify(all));
  } catch {
    // ignore storage errors
  }
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function applyHighlightsToText(
  text: string,
  highlights: string[],
  onRemoveHighlight: (phrase: string) => void,
  keyPrefix: string
): React.ReactNode {
  if (!text || highlights.length === 0) return text;
  const sorted = [...highlights]
    .map((h) => h.trim())
    .filter((h) => h.length > 0)
    .sort((a, b) => b.length - a.length);
  if (sorted.length === 0) return text;

  const pattern = new RegExp(`(${sorted.map(escapeRegExp).join('|')})`, 'gi');
  const parts = text.split(pattern);
  if (parts.length <= 1) return text;

  return parts.map((part, idx) => {
    const matchedPhrase = sorted.find((h) => h.toLowerCase() === part.toLowerCase());
    if (!matchedPhrase) {
      return <React.Fragment key={`${keyPrefix}-t-${idx}`}>{part}</React.Fragment>;
    }
    return (
      <mark
        key={`${keyPrefix}-m-${idx}`}
        title="Clic para quitar subrayado"
        onClick={(e) => {
          const sel = window.getSelection()?.toString().trim();
          if (sel && sel.length > 0) return;
          e.stopPropagation();
          onRemoveHighlight(matchedPhrase);
        }}
        className="px-0.5 rounded-[3px] bg-amber-300/65 dark:bg-amber-400/30 text-inherit underline decoration-amber-500 dark:decoration-amber-300 decoration-2 underline-offset-2 cursor-pointer hover:bg-amber-300/90 dark:hover:bg-amber-400/45 transition-colors"
      >
        {part}
      </mark>
    );
  });
}

function findClosingDoubleDollar(input: string, searchFrom: number): number {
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
 * Safe inline Markdown + KaTeX parser returning React nodes (`$...$`, `$$...$$`,
 * `` `code` ``, `**bold**`, `*italic*`) with live persistent visual highlights
 * layered cleanly on rendered text.
 */
function renderInlineMarkdown(
  text: string,
  highlights: string[],
  onRemoveHighlight: (phrase: string) => void,
  blockKey: string
): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let plainBuffer = '';
  let key = 0;

  const flushPlain = () => {
    if (!plainBuffer) return;
    const chunk = plainBuffer;
    plainBuffer = '';
    const k = key++;
    nodes.push(
      <React.Fragment key={`${blockKey}-p-${k}`}>
        {applyHighlightsToText(chunk, highlights, onRemoveHighlight, `${blockKey}-p-${k}`)}
      </React.Fragment>
    );
  };

  let i = 0;
  while (i < text.length) {
    // Escaped dollar `\$` -> literal `$`
    if (text[i] === '\\' && text[i + 1] === '$') {
      plainBuffer += '$';
      i += 2;
      continue;
    }

    // Inline display math: $$...$$
    if (text[i] === '$' && text[i + 1] === '$') {
      const closeIdx = findClosingDoubleDollar(text, i + 2);
      if (closeIdx !== -1) {
        const expr = text.slice(i + 2, closeIdx).trim();
        if (expr.length > 0) {
          flushPlain();
          nodes.push(
            <MathFormula
              key={`${blockKey}-dm-${key++}`}
              expression={expr}
              displayMode={true}
            />
          );
          i = closeIdx + 2;
          continue;
        }
      }
      plainBuffer += '$$';
      i += 2;
      continue;
    }

    // Inline math: $...$ (protects currency like $50, $100, $50-$100)
    if (text[i] === '$') {
      const closeIdx = findClosingInlineMath(text, i + 1);
      if (closeIdx !== -1) {
        const expr = text.slice(i + 1, closeIdx);
        if (expr.trim().length > 0) {
          flushPlain();
          nodes.push(
            <MathFormula
              key={`${blockKey}-im-${key++}`}
              expression={expr}
              displayMode={false}
            />
          );
          i = closeIdx + 1;
          continue;
        }
      }
    }

    // Inline code: `...` (no KaTeX inside code spans)
    if (text[i] === '`') {
      const closeIdx = text.indexOf('`', i + 1);
      if (closeIdx > i + 1) {
        const inner = text.slice(i + 1, closeIdx);
        flushPlain();
        const k = key++;
        nodes.push(
          <code
            key={`${blockKey}-c-${k}`}
            className="px-1.5 py-0.5 rounded bg-neutral-200/80 dark:bg-neutral-800 text-[0.9em] font-mono text-neutral-900 dark:text-neutral-100"
          >
            {applyHighlightsToText(inner, highlights, onRemoveHighlight, `${blockKey}-c-${k}`)}
          </code>
        );
        i = closeIdx + 1;
        continue;
      }
    }

    // Bold: **...**
    if (text[i] === '*' && text[i + 1] === '*') {
      const closeIdx = text.indexOf('**', i + 2);
      if (closeIdx > i + 2) {
        const inner = text.slice(i + 2, closeIdx);
        flushPlain();
        const k = key++;
        nodes.push(
          <strong
            key={`${blockKey}-b-${k}`}
            className="font-semibold text-neutral-900 dark:text-neutral-100"
          >
            {renderInlineMarkdown(inner, highlights, onRemoveHighlight, `${blockKey}-b-${k}`)}
          </strong>
        );
        i = closeIdx + 2;
        continue;
      }
    }

    // Italic: *...*
    if (text[i] === '*' && text[i + 1] !== '*' && text[i + 1] !== ' ') {
      const closeIdx = text.indexOf('*', i + 1);
      if (closeIdx > i + 1 && text[closeIdx - 1] !== ' ') {
        const inner = text.slice(i + 1, closeIdx);
        flushPlain();
        const k = key++;
        nodes.push(
          <em key={`${blockKey}-i-${k}`} className="italic">
            {renderInlineMarkdown(inner, highlights, onRemoveHighlight, `${blockKey}-i-${k}`)}
          </em>
        );
        i = closeIdx + 1;
        continue;
      }
    }

    plainBuffer += text[i];
    i += 1;
  }

  flushPlain();
  return nodes;
}

function renderMarkdownBlocks(
  markdown: string,
  highlights: string[],
  onRemoveHighlight: (phrase: string) => void
): React.ReactNode {
  const lines = markdown.split('\n');
  const elements: React.ReactNode[] = [];
  let listItems: React.ReactNode[] = [];
  let key = 0;

  const flushList = () => {
    if (listItems.length > 0) {
      elements.push(
        <ul key={`ul-${key++}`} className="list-disc pl-5 space-y-2 my-2">
          {listItems}
        </ul>
      );
      listItems = [];
    }
  };

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const rawLine = lines[lineIdx];
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushList();
      continue;
    }

    // Multi-line or standalone display math block: $$ ... $$
    if (trimmed.startsWith('$$')) {
      // Single-line standalone `$$expr$$`
      if (trimmed.length > 4 && trimmed.endsWith('$$')) {
        const expr = trimmed.slice(2, -2).trim();
        if (expr.length > 0) {
          flushList();
          elements.push(
            <div key={`math-block-${key++}`} className="my-2 overflow-x-auto">
              <MathFormula expression={expr} displayMode={true} />
            </div>
          );
          continue;
        }
      }

      // Multi-line fenced `$$` ... `$$`
      if (trimmed === '$$' || !trimmed.slice(2).includes('$$')) {
        let endIdx = -1;
        for (let j = lineIdx + 1; j < lines.length; j++) {
          if (lines[j].trim().endsWith('$$')) {
            endIdx = j;
            break;
          }
        }
        if (endIdx !== -1) {
          const collected: string[] = [];
          const firstAfter = trimmed.slice(2).trim();
          if (firstAfter) collected.push(firstAfter);
          for (let j = lineIdx + 1; j < endIdx; j++) {
            collected.push(lines[j]);
          }
          const lastBefore = lines[endIdx].trim().slice(0, -2).trim();
          if (lastBefore) collected.push(lastBefore);
          const expr = collected.join('\n').trim();
          if (expr.length > 0) {
            flushList();
            elements.push(
              <div key={`math-block-${key++}`} className="my-2 overflow-x-auto">
                <MathFormula expression={expr} displayMode={true} />
              </div>
            );
            lineIdx = endIdx;
            continue;
          }
        }
      }
    }

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      const itemKey = `li-${key++}`;
      listItems.push(
        <li key={itemKey} className="leading-relaxed">
          {renderInlineMarkdown(trimmed.slice(2), highlights, onRemoveHighlight, itemKey)}
        </li>
      );
      continue;
    }

    flushList();

    if (trimmed.startsWith('### ')) {
      const hKey = `h3-${key++}`;
      elements.push(
        <h4
          key={hKey}
          className="text-[1.02em] font-semibold text-neutral-900 dark:text-neutral-100 mt-2 mb-1.5"
        >
          {renderInlineMarkdown(trimmed.slice(4), highlights, onRemoveHighlight, hKey)}
        </h4>
      );
    } else if (trimmed.startsWith('## ')) {
      const hKey = `h2-${key++}`;
      elements.push(
        <h3
          key={hKey}
          className="text-[1.12em] font-semibold text-neutral-900 dark:text-neutral-100 mt-2 mb-1.5"
        >
          {renderInlineMarkdown(trimmed.slice(3), highlights, onRemoveHighlight, hKey)}
        </h3>
      );
    } else if (trimmed.startsWith('> ')) {
      const bqKey = `bq-${key++}`;
      elements.push(
        <p
          key={bqKey}
          className="pl-3 py-1.5 my-2 text-neutral-600 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800/60 rounded-md italic leading-relaxed"
        >
          {renderInlineMarkdown(trimmed.slice(2), highlights, onRemoveHighlight, bqKey)}
        </p>
      );
    } else {
      const pKey = `p-${key++}`;
      elements.push(
        <p key={pKey} className="leading-relaxed my-1.5">
          {renderInlineMarkdown(trimmed, highlights, onRemoveHighlight, pKey)}
        </p>
      );
    }
  }

  flushList();

  if (elements.length === 0) {
    return (
      <p className="text-neutral-400 dark:text-neutral-500 italic">
        Sin notas todavía. Pulsa «Editar» para escribir en Markdown.
      </p>
    );
  }

  return elements;
}

export const MarkdownNotes: React.FC<MarkdownNotesProps> = ({
  slideId,
  value,
  onChange,
  expanded = false,
  onToggleExpanded,
}) => {
  const [editing, setEditing] = useState(false);
  const [fontSize, setFontSize] = useState<number>(loadStoredFontSize);
  const [highlightMode, setHighlightMode] = useState<boolean>(false);
  const [selectedSnippet, setSelectedSnippet] = useState<string>('');
  const [highlights, setHighlights] = useState<string[]>(() => loadAllHighlights()[slideId] ?? []);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const renderedRef = useRef<HTMLDivElement | null>(null);

  // Sync persisted highlights whenever active slide changes
  useEffect(() => {
    setHighlights(loadAllHighlights()[slideId] ?? []);
    setSelectedSnippet('');
    setEditing(false);
  }, [slideId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(NOTES_FONT_SIZE_KEY, String(fontSize));
    } catch {
      // ignore storage errors
    }
  }, [fontSize]);

  useEffect(() => {
    if (editing && textareaRef.current) {
      textareaRef.current.focus();
      const len = textareaRef.current.value.length;
      textareaRef.current.setSelectionRange(len, len);
    }
  }, [editing]);

  const addHighlightPhrase = (raw: string) => {
    const cleaned = raw.replace(/\s+/g, ' ').trim();
    if (cleaned.length < 2) return;
    setHighlights((prev) => {
      if (prev.some((p) => p.toLowerCase() === cleaned.toLowerCase())) {
        return prev;
      }
      const next = [...prev, cleaned];
      saveSlideHighlights(slideId, next);
      return next;
    });
    window.getSelection()?.removeAllRanges();
    setSelectedSnippet('');
  };

  const removeHighlightPhrase = (phrase: string) => {
    setHighlights((prev) => {
      const next = prev.filter((p) => p.toLowerCase() !== phrase.toLowerCase());
      saveSlideHighlights(slideId, next);
      return next;
    });
  };

  const clearAllHighlights = () => {
    setHighlights([]);
    saveSlideHighlights(slideId, []);
    setSelectedSnippet('');
  };

  const handleRenderedMouseUp = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) {
      setSelectedSnippet('');
      return;
    }
    const container = renderedRef.current;
    if (!container) return;
    const anchorInNotes = sel.anchorNode && container.contains(sel.anchorNode);
    const focusInNotes = sel.focusNode && container.contains(sel.focusNode);
    if (!anchorInNotes || !focusInNotes) {
      setSelectedSnippet('');
      return;
    }

    const text = sel.toString().trim();
    if (text.length < 2) {
      setSelectedSnippet('');
      return;
    }

    // If the selection spans multiple lines, highlight each non-empty line cleanly
    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length >= 2);

    if (highlightMode) {
      lines.forEach((line) => addHighlightPhrase(line));
    } else {
      setSelectedSnippet(lines[0] ?? text);
    }
  };

  const renderedBlocks = useMemo(
    () => renderMarkdownBlocks(value, highlights, removeHighlightPhrase),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [value, highlights, slideId]
  );

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-white dark:bg-[#121214] overflow-hidden">
      {/* Header labeled strictly "Notas" with A-/A+, Subrayar, Expandir/Contraer & Editar */}
      <div className="flex items-center justify-between gap-1.5 px-3 py-1.5 border-b border-neutral-200 dark:border-neutral-800 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-100 shrink-0">
            Notas
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {/* Font size A- / A+ (13px..22px) */}
          <div className="inline-flex items-center rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] p-0.5">
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.max(MIN_FONT_SIZE, s - 1))}
              disabled={fontSize <= MIN_FONT_SIZE}
              title={`Reducir tamaño de fuente (${fontSize}px)`}
              className="h-5 px-1 text-[10px] font-semibold rounded text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 disabled:opacity-30 cursor-pointer"
            >
              A-
            </button>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.min(MAX_FONT_SIZE, s + 1))}
              disabled={fontSize >= MAX_FONT_SIZE}
              title={`Aumentar tamaño de fuente (${fontSize}px)`}
              className="h-5 px-1 text-[10px] font-semibold rounded text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 disabled:opacity-30 cursor-pointer"
            >
              A+
            </button>
          </div>

          {/* Direct Highlight Mode Toggle (active on rendered notes without opening Markdown) */}
          {!editing && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (selectedSnippet) {
                    addHighlightPhrase(selectedSnippet);
                  } else {
                    setHighlightMode((v) => !v);
                  }
                }}
                aria-pressed={highlightMode}
                title={
                  highlightMode
                    ? 'Modo subrayar activo: selecciona cualquier texto en la nota para subrayarlo'
                    : 'Activar subrayador directo sobre la nota renderizada'
                }
                className={
                  highlightMode
                    ? 'inline-flex items-center gap-1 h-6 px-1.5 text-[11px] font-semibold rounded bg-amber-300/85 dark:bg-amber-400/35 text-neutral-950 dark:text-amber-100 border border-amber-500/50 cursor-pointer'
                    : 'inline-flex items-center justify-center h-6 w-6 rounded text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer'
                }
              >
                <Highlighter className="w-3.5 h-3.5" />
                {highlightMode && <span className="hidden sm:inline">Subrayar</span>}
              </button>

              {highlights.length > 0 && (
                <button
                  type="button"
                  onClick={clearAllHighlights}
                  title="Quitar todos los subrayados de esta nota"
                  className="inline-flex items-center justify-center h-6 w-6 rounded text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                >
                  <Eraser className="w-3.5 h-3.5" />
                </button>
              )}
            </>
          )}

          {/* Expandir / Contraer Reading Mode */}
          {onToggleExpanded && (
            <button
              type="button"
              onClick={onToggleExpanded}
              title={
                expanded
                  ? 'Contraer Notas y mostrar vista previa'
                  : 'Expandir Notas para lectura cómoda'
              }
              className={
                expanded
                  ? 'inline-flex items-center gap-1 h-6 px-1.5 text-[11px] font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer'
                  : 'inline-flex items-center gap-1 h-6 px-1.5 text-[11px] font-medium rounded text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer'
              }
            >
              {expanded ? (
                <>
                  <Minimize2 className="w-3 h-3" />
                  <span>Contraer</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3 h-3" />
                  <span>Expandir</span>
                </>
              )}
            </button>
          )}

          {/* Explicit Editar / Listo button — ONLY trigger to open Markdown editor */}
          <button
            type="button"
            onClick={() => {
              setEditing((prev) => !prev);
              setSelectedSnippet('');
            }}
            className={
              editing
                ? 'inline-flex items-center gap-1 h-6 px-2 text-[11px] font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
                : 'inline-flex items-center gap-1 h-6 px-2 text-[11px] font-medium rounded text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
            }
          >
            {editing ? (
              <>
                <Check className="w-3 h-3" />
                <span>Listo</span>
              </>
            ) : (
              <>
                <Pencil className="w-3 h-3" />
                <span>Editar</span>
              </>
            )}
          </button>
        </div>
      </div>

      {editing ? (
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Escape') setEditing(false);
          }}
          style={{ fontSize: `${fontSize}px` }}
          placeholder="Escribe notas del presentador en Markdown..."
          className="flex-1 min-h-0 w-full p-3.5 leading-relaxed font-mono bg-transparent text-neutral-800 dark:text-neutral-100 outline-none resize-none overflow-x-hidden break-words [overflow-wrap:anywhere] select-text admin-scroll"
        />
      ) : (
        <div
          ref={renderedRef}
          onMouseUp={handleRenderedMouseUp}
          style={{ fontSize: `${fontSize}px` }}
          className={`flex-1 min-h-0 p-3.5 leading-relaxed text-neutral-700 dark:text-neutral-300 overflow-y-auto overflow-x-hidden break-words [overflow-wrap:anywhere] select-text admin-scroll ${
            highlightMode ? 'cursor-text selection:bg-amber-300/70 dark:selection:bg-amber-400/40' : ''
          }`}
        >
          {renderedBlocks}
        </div>
      )}
    </div>
  );
};
