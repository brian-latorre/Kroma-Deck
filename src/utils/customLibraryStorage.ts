import { CustomLibraryItem } from '../types/presentation';

export const CUSTOM_LIBRARY_STORAGE_KEY = 'kroma_deck_custom_library_v1';

export function loadCustomLibrary(): CustomLibraryItem[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_LIBRARY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CustomLibraryItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as CustomLibraryItem).id === 'string' &&
        typeof (item as CustomLibraryItem).name === 'string' &&
        ((item as CustomLibraryItem).kind === 'element' ||
          (item as CustomLibraryItem).kind === 'slide-standard')
    );
  } catch {
    return [];
  }
}

export function saveCustomLibrary(items: CustomLibraryItem[]): void {
  try {
    window.localStorage.setItem(CUSTOM_LIBRARY_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors safely
  }
}

export function serializeCustomLibrary(items: CustomLibraryItem[]): string {
  return JSON.stringify(
    {
      format: 'kroma-custom-library-v1',
      exportedAt: new Date().toISOString(),
      items,
    },
    null,
    2
  );
}

export function parseCustomLibraryJson(raw: string): CustomLibraryItem[] {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const cleaned = fenceMatch ? fenceMatch[1].trim() : trimmed;
  const parsed = JSON.parse(cleaned) as unknown;

  const normalizeSingle = (rawItem: unknown): CustomLibraryItem | null => {
    if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) return null;
    const item = rawItem as Partial<CustomLibraryItem> & {
      layout?: string;
      title?: string;
      elements?: unknown[];
    };

    // Case 1: Full CustomLibraryItem
    if (
      typeof item.name === 'string' &&
      (item.kind === 'element' || item.kind === 'slide-standard') &&
      ((item.kind === 'element' && item.element) ||
        (item.kind === 'slide-standard' && item.slide))
    ) {
      return {
        id:
          typeof item.id === 'string' && item.id.trim()
            ? item.id
            : `std-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        kind: item.kind,
        name: item.name.trim(),
        category:
          typeof item.category === 'string' && item.category.trim()
            ? item.category.trim()
            : 'Mis Estándares',
        summary: typeof item.summary === 'string' ? item.summary : undefined,
        createdAt:
          typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
        element: item.element,
        slide: item.slide,
      };
    }

    // Case 2: Template wrapper { name, category?, summary?, slide }
    if (item.slide && typeof item.slide === 'object') {
      const slideObj = item.slide;
      return {
        id:
          typeof item.id === 'string' && item.id.trim()
            ? item.id
            : `std-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        kind: 'slide-standard',
        name:
          typeof item.name === 'string' && item.name.trim()
            ? item.name.trim()
            : slideObj.title?.trim() || 'Plantilla importada',
        category:
          typeof item.category === 'string' && item.category.trim()
            ? item.category.trim()
            : 'Mis Estándares',
        summary: typeof item.summary === 'string' ? item.summary : slideObj.subtitle || undefined,
        createdAt: new Date().toISOString(),
        slide: slideObj,
      };
    }

    // Case 3: Raw Slide JSON ({ layout, title, elements })
    if (typeof item.layout === 'string' || Array.isArray(item.elements)) {
      const rawSlide = item as unknown as NonNullable<CustomLibraryItem['slide']>;
      return {
        id: `std-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        kind: 'slide-standard',
        name:
          typeof item.title === 'string' && item.title.trim()
            ? item.title.trim()
            : 'Plantilla JSON',
        category: 'Mis Estándares',
        summary: rawSlide.subtitle || undefined,
        createdAt: new Date().toISOString(),
        slide: {
          ...rawSlide,
          layout: rawSlide.layout ?? 'custom-scene',
        },
      };
    }

    return null;
  };

  let candidates: unknown[] = [];
  if (Array.isArray(parsed)) {
    candidates = parsed;
  } else if (
    parsed &&
    typeof parsed === 'object' &&
    Array.isArray((parsed as { items?: unknown[] }).items)
  ) {
    candidates = (parsed as { items: unknown[] }).items;
  } else if (parsed && typeof parsed === 'object') {
    candidates = [parsed];
  } else {
    throw new Error(
      'Formato inválido: se esperaba una biblioteca JSON ("items"), una plantilla o un Slide JSON.'
    );
  }

  const valid: CustomLibraryItem[] = [];
  for (const rawItem of candidates) {
    const normalized = normalizeSingle(rawItem);
    if (normalized) valid.push(normalized);
  }

  if (valid.length === 0) {
    throw new Error('No se encontraron plantillas, elementos ni slides válidos en el JSON.');
  }
  return valid;
}
