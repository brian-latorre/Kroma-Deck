export type ShortcutActionId =
  | 'cursor'
  | 'toggleDraw'
  | 'laser'
  | 'line'
  | 'arrow'
  | 'rect'
  | 'ellipse'
  | 'eraser'
  | 'clearStrokes'
  | 'whiteboard'
  | 'resetZoom';

export type ShortcutConfig = Record<ShortcutActionId, string>;

export interface ShortcutMeta {
  id: ShortcutActionId;
  label: string;
  description: string;
}

export const SHORTCUTS_STORAGE_KEY = 'kroma_deck_shortcuts_v1';

export const DEFAULT_SHORTCUTS: ShortcutConfig = {
  cursor: 'v',
  toggleDraw: 'x',
  laser: 'k',
  line: 'l',
  arrow: 'a',
  rect: 'r',
  ellipse: 'o',
  eraser: 'e',
  clearStrokes: 'c',
  whiteboard: 'w',
  resetZoom: '0',
};

export const SHORTCUT_METADATA: ShortcutMeta[] = [
  {
    id: 'cursor',
    label: 'Cursor / Selección',
    description: 'Vuelve al puntero normal (Esc también devuelve al cursor).',
  },
  {
    id: 'toggleDraw',
    label: 'Alternar dibujo favorito',
    description: 'Activa ★ desde el cursor y alterna entre ★ y ☆ al pulsar de nuevo.',
  },
  {
    id: 'laser',
    label: 'Puntero láser',
    description: 'Activa el láser con estela efímera sincronizada.',
  },
  {
    id: 'line',
    label: 'Línea recta',
    description: 'Activa el dibujo de líneas rectas vectoriales.',
  },
  {
    id: 'arrow',
    label: 'Flecha',
    description: 'Activa el dibujo de flechas vectoriales.',
  },
  {
    id: 'rect',
    label: 'Rectángulo',
    description: 'Activa el dibujo de rectángulos vectoriales.',
  },
  {
    id: 'ellipse',
    label: 'Elipse / Círculo',
    description: 'Activa el dibujo de elipses y círculos vectoriales.',
  },
  {
    id: 'eraser',
    label: 'Borrador',
    description: 'Activa el borrador de trazos vectoriales.',
  },
  {
    id: 'clearStrokes',
    label: 'Limpiar trazos (Tacho)',
    description: 'Borra todas las anotaciones de la diapositiva o pizarra activa (admite Ctrl+Z).',
  },
  {
    id: 'whiteboard',
    label: 'Pizarra temporal',
    description: 'Abre o cierra la pizarra adaptable sobre la diapositiva.',
  },
  {
    id: 'resetZoom',
    label: 'Restablecer Zoom (100%)',
    description: 'Devuelve la cámara sincronizada al 100% sin paneo.',
  },
];

const RESERVED_KEYS = new Set([
  'escape',
  'enter',
  'tab',
  ' ',
  'backspace',
  'delete',
  'arrowleft',
  'arrowright',
  'arrowup',
  'arrowdown',
  'pageup',
  'pagedown',
  'shift',
  'control',
  'alt',
  'meta',
  'capslock',
]);

export function normalizeShortcutKey(rawKey: string): string | null {
  if (!rawKey) return null;
  const trimmed = rawKey.trim().toLowerCase();
  if (!trimmed || RESERVED_KEYS.has(trimmed)) return null;
  // Allow single printable ASCII/alphanumeric character or function keys F1..F12
  if (trimmed.length === 1 && /^[a-z0-9\-=[\];',./\\`]$/.test(trimmed)) {
    return trimmed;
  }
  if (/^f([1-9]|1[0-2])$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export function formatShortcutKey(key: string): string {
  if (!key) return '—';
  if (/^f\d+$/i.test(key)) return key.toUpperCase();
  return key.length === 1 ? key.toUpperCase() : key;
}

export function loadShortcuts(): ShortcutConfig {
  try {
    const raw = window.localStorage.getItem(SHORTCUTS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SHORTCUTS };
    const parsed = JSON.parse(raw) as Partial<Record<ShortcutActionId, string>>;
    const result: ShortcutConfig = { ...DEFAULT_SHORTCUTS };
    const used = new Set<string>();

    for (const meta of SHORTCUT_METADATA) {
      const candidate = normalizeShortcutKey(parsed[meta.id] ?? '');
      if (candidate && !used.has(candidate)) {
        result[meta.id] = candidate;
        used.add(candidate);
      } else {
        used.add(result[meta.id]);
      }
    }
    return result;
  } catch {
    return { ...DEFAULT_SHORTCUTS };
  }
}

export function saveShortcuts(config: ShortcutConfig): void {
  try {
    window.localStorage.setItem(SHORTCUTS_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota errors
  }
}

export function findShortcutCollision(
  config: ShortcutConfig,
  actionId: ShortcutActionId,
  candidateKey: string
): ShortcutActionId | null {
  for (const meta of SHORTCUT_METADATA) {
    if (meta.id !== actionId && config[meta.id] === candidateKey) {
      return meta.id;
    }
  }
  return null;
}
