import React from 'react';

const URL_REGEX = /(https?:\/\/[^\s<>"'`]+)/g;
const TRAILING_PUNCT_REGEX = /[.,;:!?)\]]+$/;

/**
 * Splits plain text into text segments and real clickable external links for any http(s) URLs.
 * Stops pointer/click propagation so clicking links works cleanly inside interactive slide blocks.
 */
export function renderLinkifiedText(text: string): React.ReactNode {
  if (!text || !text.includes('http')) return text;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  URL_REGEX.lastIndex = 0;
  while ((match = URL_REGEX.exec(text)) !== null) {
    const start = match.index;
    if (start > lastIndex) {
      nodes.push(text.slice(lastIndex, start));
    }

    const rawToken = match[0];
    const trailingMatch = rawToken.match(TRAILING_PUNCT_REGEX);
    const trailing = trailingMatch ? trailingMatch[0] : '';
    const href = trailing ? rawToken.slice(0, rawToken.length - trailing.length) : rawToken;

    if (href.startsWith('http://') || href.startsWith('https://')) {
      nodes.push(
        <a
          key={`link-${keyIdx++}`}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          className="underline underline-offset-4 decoration-1 hover:opacity-80 transition-opacity cursor-pointer pointer-events-auto"
          style={{ color: 'var(--accent)' }}
        >
          {href}
        </a>
      );
      if (trailing) {
        nodes.push(trailing);
      }
    } else {
      nodes.push(rawToken);
    }

    lastIndex = URL_REGEX.lastIndex;
  }

  if (lastIndex === 0) return text;
  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}
