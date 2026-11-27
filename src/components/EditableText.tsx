import React, { useEffect, useRef, useState } from 'react';
import { renderLinkifiedText } from '../utils/linkify';
import { MathText } from './MathText';

interface EditableTextProps {
  value: string;
  onChange?: (next: string) => void;
  editable?: boolean;
  multiline?: boolean;
  disableMath?: boolean;
  className?: string;
  style?: React.CSSProperties;
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'span' | 'div';
  maxLength?: number;
}

export const EditableText: React.FC<EditableTextProps> = ({
  value,
  onChange,
  editable = false,
  multiline = false,
  disableMath = false,
  className = '',
  style,
  as: Tag = 'div',
  maxLength,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  // Exit edit mode if editable becomes false (e.g., user enables Pen tool)
  useEffect(() => {
    if (!editable && isEditing) {
      setIsEditing(false);
    }
  }, [editable, isEditing]);

  const handleDoubleClick = (e: React.MouseEvent) => {
    if (!editable || !onChange) return;
    e.stopPropagation();
    setIsEditing(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      setIsEditing(false);
    } else if (e.key === 'Enter' && (!multiline || e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      setIsEditing(false);
    }
  };

  if (isEditing && editable && onChange) {
    const sharedClass = `${className} w-full bg-transparent outline-none ring-2 ring-[var(--accent)] rounded-[4px] px-1 -mx-1 resize-none`;

    if (multiline) {
      return (
        <textarea
          ref={(el) => {
            inputRef.current = el;
          }}
          value={value}
          rows={Math.max(2, Math.min(4, Math.ceil(value.length / 42)))}
          maxLength={maxLength}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => setIsEditing(false)}
          onKeyDown={handleKeyDown}
          onPointerDown={(e) => e.stopPropagation()}
          className={sharedClass}
          style={style}
        />
      );
    }

    return (
      <input
        ref={(el) => {
          inputRef.current = el;
        }}
        type="text"
        value={value}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => setIsEditing(false)}
        onKeyDown={handleKeyDown}
        onPointerDown={(e) => e.stopPropagation()}
        className={sharedClass}
        style={style}
      />
    );
  }

  return (
    <Tag
      onDoubleClick={handleDoubleClick}
      title={editable ? 'Doble clic para editar en vivo' : undefined}
      className={`${className} ${
        editable
          ? 'cursor-text rounded-[4px] transition-shadow duration-150 hover:ring-2 hover:ring-[var(--accent-border)]'
          : ''
      }`}
      style={style}
    >
      {disableMath ? (
        renderLinkifiedText(value)
      ) : (
        <MathText text={value} renderPlainText={(plain) => renderLinkifiedText(plain)} />
      )}
    </Tag>
  );
};
