import React, { useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Code2,
  Download,
  FilePlus2,
  Film,
  Layers,
  Library,
  Pencil,
  PlusCircle,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CustomLibraryItem,
  DEFAULT_SLIDE_ANIMATION,
  ManimClipItem,
  ProjectIdentity,
  Slide,
  StyleVariant,
  ThemeMode,
} from '../types/presentation';
import {
  VISUALIZATION_CATEGORIES,
  VISUALIZATION_LIBRARY,
  VisualizationCategoryId,
  VisualizationTemplate,
} from '../data/visualizationLibrary';
import { parseCustomLibraryJson, serializeCustomLibrary } from '../utils/customLibraryStorage';
import { CanvasStage } from './CanvasStage';

interface VisualizationLibraryModalProps {
  open: boolean;
  theme: ThemeMode;
  variant: StyleVariant;
  identity: ProjectIdentity;
  customItems: CustomLibraryItem[];
  manimClips?: ManimClipItem[];
  onInsertIntoCurrentSlide: (template: VisualizationTemplate) => void;
  onCreateSlideFromTemplate: (template: VisualizationTemplate) => void;
  onInsertCustomItem: (item: CustomLibraryItem) => void;
  onCreateSlideFromCustomItem: (item: CustomLibraryItem) => void;
  onUpdateCustomItem: (id: string, patch: { name?: string; category?: string }) => void;
  onDeleteCustomItem: (id: string) => void;
  onImportCustomItems: (items: CustomLibraryItem[]) => void;
  onInsertManimClip?: (clip: ManimClipItem) => void;
  onCreateSlideFromManimClip?: (clip: ManimClipItem) => void;
  onDeleteManimClip?: (id: string) => void;
  onClose: () => void;
}

type CategoryFilter = 'all' | 'my-standards' | 'manim-clips' | VisualizationCategoryId;

export const VisualizationLibraryModal: React.FC<VisualizationLibraryModalProps> = ({
  open,
  theme,
  variant,
  identity,
  customItems,
  manimClips = [],
  onInsertIntoCurrentSlide,
  onCreateSlideFromTemplate,
  onInsertCustomItem,
  onCreateSlideFromCustomItem,
  onUpdateCustomItem,
  onDeleteCustomItem,
  onImportCustomItems,
  onInsertManimClip,
  onCreateSlideFromManimClip,
  onDeleteManimClip,
  onClose,
}) => {
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('portadas');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editNameDraft, setEditNameDraft] = useState('');
  const [editCategoryDraft, setEditCategoryDraft] = useState('');
  const [libStatusMsg, setLibStatusMsg] = useState<string | null>(null);
  const [libErrorMsg, setLibErrorMsg] = useState<string | null>(null);
  const importFileRef = useRef<HTMLInputElement | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredTemplates = useMemo(() => {
    if ((activeCategory === 'my-standards' || activeCategory === 'manim-clips') && !normalizedQuery) {
      return [];
    }
    return VISUALIZATION_LIBRARY.filter((tpl) => {
      if (!normalizedQuery && activeCategory !== 'all' && tpl.category !== activeCategory) {
        return false;
      }
      if (normalizedQuery) {
        const catMeta = VISUALIZATION_CATEGORIES.find((c) => c.id === tpl.category);
        const haystack = `${tpl.name} ${tpl.summary} ${catMeta?.label ?? ''}`.toLowerCase();
        return haystack.includes(normalizedQuery);
      }
      return true;
    });
  }, [activeCategory, normalizedQuery]);

  const filteredCustomItems = useMemo(() => {
    if (activeCategory !== 'my-standards' && activeCategory !== 'all' && !normalizedQuery) {
      return [];
    }
    return customItems.filter((item) => {
      if (!normalizedQuery) return true;
      const haystack = `${item.name} ${item.category} ${item.summary ?? ''}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [activeCategory, customItems, normalizedQuery]);

  const filteredManimClips = useMemo(() => {
    if (activeCategory !== 'manim-clips' && activeCategory !== 'all' && !normalizedQuery) {
      return [];
    }
    return manimClips.filter((clip) => {
      if (!normalizedQuery) return true;
      const haystack = `${clip.name} ${clip.tags.join(' ')} ${clip.code}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [activeCategory, manimClips, normalizedQuery]);

  const previewSlidesById = useMemo(() => {
    const map: Record<string, Slide> = {};
    for (const tpl of VISUALIZATION_LIBRARY) {
      map[tpl.id] = tpl.createSlide();
    }
    return map;
  }, []);

  const customPreviewSlidesById = useMemo(() => {
    const map: Record<string, Slide> = {};
    for (const item of customItems) {
      if (item.kind === 'slide-standard' && item.slide) {
        map[item.id] = item.slide;
      } else if (item.kind === 'element' && item.element) {
        map[item.id] = {
          id: `preview-${item.id}`,
          layout: 'custom-scene',
          title: item.name,
          subtitle: '',
          notes: '',
          animation: { ...DEFAULT_SLIDE_ANIMATION, playbackMode: 'auto' },
          elements: [item.element],
        };
      }
    }
    return map;
  }, [customItems]);

  if (!open) return null;

  const activeCategoryMeta =
    activeCategory === 'all'
      ? {
          label: 'Todas las plantillas',
          description:
            'Explora plantillas universales, visualizaciones SVG transparentes, clips Manim y tus estándares guardados.',
        }
      : activeCategory === 'my-standards'
        ? {
            label: 'Mis Estándares',
            description:
              'Tus bloques, componentes y diapositivas estándar guardadas localmente. Exportables en JSON.',
          }
        : activeCategory === 'manim-clips'
          ? {
              label: 'Clips Manim',
              description:
                'Animaciones matemáticas Python (Manim) guardadas con su código fuente, calidad y caché MP4.',
            }
          : VISUALIZATION_CATEGORIES.find((c) => c.id === activeCategory) ??
            VISUALIZATION_CATEGORIES[0];

  const handleExportCustomLibrary = () => {
    setLibErrorMsg(null);
    const json = serializeCustomLibrary(customItems);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kroma-mis-estandares-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setLibStatusMsg(`Exportados ${customItems.length} estándar(es) en JSON.`);
    window.setTimeout(() => setLibStatusMsg(null), 2600);
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLibErrorMsg(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = typeof reader.result === 'string' ? reader.result : '';
        const imported = parseCustomLibraryJson(text);
        onImportCustomItems(imported);
        setActiveCategory('my-standards');
        setLibStatusMsg(`Importados ${imported.length} elemento(s)/estándar(es) a Mis Estándares.`);
        window.setTimeout(() => setLibStatusMsg(null), 3000);
      } catch (err) {
        setLibErrorMsg(err instanceof Error ? err.message : 'Archivo JSON inválido.');
      }
    };
    reader.readAsText(file);
  };

  const startEditingItem = (item: CustomLibraryItem) => {
    setEditingItemId(item.id);
    setEditNameDraft(item.name);
    setEditCategoryDraft(item.category);
  };

  const commitEditingItem = (id: string) => {
    const cleanName = editNameDraft.trim();
    if (cleanName) {
      onUpdateCustomItem(id, {
        name: cleanName,
        category: editCategoryDraft.trim() || 'Mis Estándares',
      });
    }
    setEditingItemId(null);
  };

  const showCustomSection =
    activeCategory === 'my-standards' ||
    (filteredCustomItems.length > 0 && (activeCategory === 'all' || Boolean(normalizedQuery)));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Biblioteca de Visualizaciones y Plantillas"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl h-[88vh] rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121214] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Search */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 flex items-center justify-center shrink-0">
              <Library className="w-4 h-4 text-neutral-800 dark:text-neutral-100" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                Biblioteca de Plantillas y Estándares
              </h2>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                Plantillas universales limpias, SVG transparente y tus estándares · Hereda {variant} + {identity}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-1 max-w-md justify-end">
            <div className="relative flex-1 max-w-xs">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onKeyDown={(e) => e.stopPropagation()}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar plantilla, métrica, grafo, estándar…"
                aria-label="Buscar en la biblioteca"
                className="w-full h-8 pl-8 pr-7 text-xs rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar biblioteca"
              className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Clean Category Tabs Bar */}
        <div className="flex items-center gap-1.5 px-5 py-2.5 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/80 dark:bg-[#0e0e10] overflow-x-auto shrink-0">
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setActiveCategory('my-standards');
            }}
            className={
              activeCategory === 'my-standards' && !normalizedQuery
                ? 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 whitespace-nowrap shrink-0 cursor-pointer transition-colors'
                : 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 whitespace-nowrap shrink-0 cursor-pointer transition-colors'
            }
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Mis Estándares</span>
            <span className="text-[10px] font-mono opacity-75">{customItems.length}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setActiveCategory('manim-clips');
            }}
            className={
              activeCategory === 'manim-clips' && !normalizedQuery
                ? 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 whitespace-nowrap shrink-0 cursor-pointer transition-colors'
                : 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 whitespace-nowrap shrink-0 cursor-pointer transition-colors'
            }
          >
            <Film className="w-3.5 h-3.5" />
            <span>Clips Manim</span>
            <span className="text-[10px] font-mono opacity-75">{manimClips.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveCategory('all')}
            className={
              activeCategory === 'all' && !normalizedQuery
                ? 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 whitespace-nowrap shrink-0 cursor-pointer transition-colors'
                : 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-neutral-100 whitespace-nowrap shrink-0 cursor-pointer transition-colors'
            }
          >
            <span>Todas</span>
            <span className="text-[10px] font-mono opacity-75">
              {VISUALIZATION_LIBRARY.length + customItems.length + manimClips.length}
            </span>
          </button>

          {VISUALIZATION_CATEGORIES.map((cat) => {
            const active = activeCategory === cat.id && !normalizedQuery;
            const count = VISUALIZATION_LIBRARY.filter((t) => t.category === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveCategory(cat.id);
                }}
                className={
                  active
                    ? 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 whitespace-nowrap shrink-0 cursor-pointer transition-colors'
                    : 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-neutral-100 whitespace-nowrap shrink-0 cursor-pointer transition-colors'
                }
              >
                <span>{cat.label}</span>
                <span className="text-[10px] font-mono opacity-75">{count}</span>
              </button>
            );
          })}
        </div>

        {/* Live 16:9 Grid */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-5 space-y-6 admin-scroll">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                {normalizedQuery
                  ? `Resultados para "${searchQuery.trim()}" (${filteredTemplates.length + filteredCustomItems.length})`
                  : activeCategoryMeta.label}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                {normalizedQuery
                  ? 'Coincidencias en plantillas base y Mis Estándares'
                  : activeCategoryMeta.description}
              </p>
            </div>

            {activeCategory === 'my-standards' ? (
              <div className="flex items-center gap-1.5 shrink-0">
                <input
                  ref={importFileRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => importFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Importar (.json)</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportCustomLibrary}
                  disabled={customItems.length === 0}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:opacity-90 disabled:opacity-40 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exportar (.json)</span>
                </button>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-neutral-500 dark:text-neutral-400 shrink-0">
                <Layers className="w-3.5 h-3.5" />
                <span>Lienzo 16:9 · 3 Capas</span>
              </span>
            )}
          </div>

          {libStatusMsg && (
            <div className="px-3 py-2 text-xs rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
              {libStatusMsg}
            </div>
          )}
          {libErrorMsg && (
            <div className="px-3 py-2 text-xs rounded-lg border border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300">
              {libErrorMsg}
            </div>
          )}

          {/* MIS ESTÁNDARES SECTION */}
          {showCustomSection && (
            <section className="space-y-3">
              {activeCategory !== 'my-standards' && (
                <div className="flex items-center gap-2 text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Mis Estándares ({filteredCustomItems.length})</span>
                </div>
              )}

              {filteredCustomItems.length === 0 ? (
                <div className="py-14 px-6 text-center rounded-xl border border-dashed border-neutral-300 dark:border-neutral-800 space-y-2">
                  <Bookmark className="w-7 h-7 mx-auto text-neutral-400" />
                  <p className="text-xs font-semibold text-neutral-700 dark:text-neutral-200">
                    Aún no has guardado estándares propios
                  </p>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 max-w-md mx-auto">
                    En Modo Edición, selecciona cualquier bloque y pulsa «Guardar en Biblioteca», o guarda una diapositiva completa con «Guardar como estándar». También puedes importar una biblioteca .json.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredCustomItems.map((item) => {
                    const previewSlide = customPreviewSlidesById[item.id];
                    const isEditing = editingItemId === item.id;
                    return (
                      <article
                        key={item.id}
                        className="rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden flex flex-col bg-white dark:bg-[#17171a] hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors"
                      >
                        {previewSlide && (
                          <div className="w-full aspect-video bg-neutral-950 border-b border-neutral-200 dark:border-neutral-800 pointer-events-none select-none overflow-hidden">
                            <CanvasStage
                              slide={previewSlide}
                              theme={theme}
                              variant={variant}
                              identity={identity}
                              animProgress={100}
                              showAnnotations={false}
                            />
                          </div>
                        )}

                        <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                          {isEditing ? (
                            <div className="space-y-1.5">
                              <input
                                type="text"
                                value={editNameDraft}
                                onKeyDown={(e) => {
                                  e.stopPropagation();
                                  if (e.key === 'Enter') commitEditingItem(item.id);
                                }}
                                onChange={(e) => setEditNameDraft(e.target.value)}
                                placeholder="Nombre del estándar"
                                className="w-full px-2 py-1 text-xs rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0c0c0e] text-neutral-900 dark:text-neutral-100"
                              />
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={editCategoryDraft}
                                  onKeyDown={(e) => {
                                    e.stopPropagation();
                                    if (e.key === 'Enter') commitEditingItem(item.id);
                                  }}
                                  onChange={(e) => setEditCategoryDraft(e.target.value)}
                                  placeholder="Categoría"
                                  className="flex-1 px-2 py-1 text-[11px] rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0c0c0e] text-neutral-900 dark:text-neutral-100"
                                />
                                <button
                                  type="button"
                                  onClick={() => commitEditingItem(item.id)}
                                  className="p-1.5 rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer"
                                  title="Guardar nombre"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <h4 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 leading-snug truncate">
                                    {item.name}
                                  </h4>
                                  <span className="inline-block mt-0.5 text-[10px] font-mono text-neutral-500 dark:text-neutral-400">
                                    {item.kind === 'slide-standard' ? 'Slide Estándar' : 'Bloque'} · {item.category}
                                  </span>
                                </div>
                                <div className="flex items-center gap-0.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => startEditingItem(item)}
                                    title="Renombrar / cambiar categoría"
                                    className="p-1 rounded text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                                  >
                                    <Pencil className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDeleteCustomItem(item.id)}
                                    title="Eliminar de Mis Estándares"
                                    className="p-1 rounded text-neutral-400 hover:text-red-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                              {item.summary && (
                                <p className="mt-1 text-[11px] leading-relaxed text-neutral-500 dark:text-neutral-400 line-clamp-2">
                                  {item.summary}
                                </p>
                              )}
                            </div>
                          )}

                          <div className="grid grid-cols-2 gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                onInsertCustomItem(item);
                                onClose();
                              }}
                              className="inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                            >
                              <PlusCircle className="w-3.5 h-3.5" />
                              <span>Insertar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onCreateSlideFromCustomItem(item);
                                onClose();
                              }}
                              className="inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:opacity-90 transition-opacity cursor-pointer"
                            >
                              <FilePlus2 className="w-3.5 h-3.5" />
                              <span>Crear slide</span>
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* CLIPS MANIM SECTION */}
          {(activeCategory === 'manim-clips' ||
            (filteredManimClips.length > 0 && (activeCategory === 'all' || Boolean(normalizedQuery)))) && (
            <section className="space-y-3">
              {activeCategory !== 'manim-clips' && (
                <div className="flex items-center gap-2 text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  <Film className="w-3.5 h-3.5" />
                  <span>Clips Manim ({filteredManimClips.length})</span>
                </div>
              )}

              {filteredManimClips.length === 0 ? (
                <div className="py-14 px-6 text-center rounded-xl border border-dashed border-neutral-300 dark:border-neutral-800 space-y-2">
                  <Code2 className="w-7 h-7 mx-auto text-neutral-400" />
                  <p className="text-xs font-semibold text-neutral-700 dark:text-neutral-200">
                    Aún no hay clips Manim guardados
                  </p>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 max-w-md mx-auto">
                    Agrega un bloque de Video / Manim en Modo Edición, edita tu escena Python y pulsa «Guardar clip» para reutilizarla en cualquier presentación.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredManimClips.map((clip) => (
                    <article
                      key={clip.id}
                      className="rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden flex flex-col bg-white dark:bg-[#17171a] hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors"
                    >
                      <div className="p-3 bg-neutral-950 border-b border-neutral-800 h-32 overflow-hidden relative">
                        <pre className="text-[10px] leading-relaxed font-mono text-neutral-300 whitespace-pre-wrap">
                          {clip.code.slice(0, 320)}
                        </pre>
                        <div className="absolute bottom-2 right-2 flex items-center gap-1">
                          <span className="px-1.5 py-0.5 text-[9px] font-mono rounded bg-neutral-800 text-neutral-200 border border-neutral-700">
                            -{clip.quality} · {clip.fps}fps
                          </span>
                          {clip.cachedVideoUrl && (
                            <span className="px-1.5 py-0.5 text-[9px] font-mono rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                              MP4 listo
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 leading-snug truncate">
                              {clip.name}
                            </h4>
                            {onDeleteManimClip && (
                              <button
                                type="button"
                                onClick={() => onDeleteManimClip(clip.id)}
                                title="Eliminar clip Manim"
                                className="p-1 rounded text-neutral-400 hover:text-red-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                          {clip.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1.5">
                              {clip.tags.slice(0, 4).map((tag) => (
                                <span
                                  key={tag}
                                  className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300"
                                >
                                  #{tag}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-1.5 pt-1">
                          {onInsertManimClip && (
                            <button
                              type="button"
                              onClick={() => {
                                onInsertManimClip(clip);
                                onClose();
                              }}
                              className="inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                            >
                              <PlusCircle className="w-3.5 h-3.5" />
                              <span>Insertar</span>
                            </button>
                          )}
                          {onCreateSlideFromManimClip && (
                            <button
                              type="button"
                              onClick={() => {
                                onCreateSlideFromManimClip(clip);
                                onClose();
                              }}
                              className="inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:opacity-90 transition-opacity cursor-pointer"
                            >
                              <FilePlus2 className="w-3.5 h-3.5" />
                              <span>Crear slide</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* BUILT-IN LIBRARY SECTION */}
          {activeCategory !== 'my-standards' && activeCategory !== 'manim-clips' && (
            <>
              {filteredTemplates.length === 0 &&
              filteredCustomItems.length === 0 &&
              filteredManimClips.length === 0 ? (
                <div className="py-16 text-center rounded-xl border border-dashed border-neutral-300 dark:border-neutral-800">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    No se encontraron plantillas que coincidan con "{searchQuery.trim()}".
                  </p>
                </div>
              ) : (
                filteredTemplates.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredTemplates.map((tpl) => {
                      const previewSlide = previewSlidesById[tpl.id];
                      return (
                        <article
                          key={tpl.id}
                          className="rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden flex flex-col bg-white dark:bg-[#17171a] hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors"
                        >
                          <div className="w-full aspect-video bg-neutral-950 border-b border-neutral-200 dark:border-neutral-800 pointer-events-none select-none overflow-hidden">
                            <CanvasStage
                              slide={previewSlide}
                              theme={theme}
                              variant={variant}
                              identity={identity}
                              animProgress={100}
                              showAnnotations={false}
                            />
                          </div>

                          <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <h4 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 leading-snug">
                                  {tpl.name}
                                </h4>
                                {tpl.isDefault && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 shrink-0">
                                    <Sparkles className="w-2.5 h-2.5" />
                                    Base
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-[11px] leading-relaxed text-neutral-500 dark:text-neutral-400 line-clamp-2">
                                {tpl.summary}
                              </p>
                            </div>

                            <div className="grid grid-cols-2 gap-1.5 pt-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onInsertIntoCurrentSlide(tpl);
                                  onClose();
                                }}
                                className="inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                              >
                                <PlusCircle className="w-3.5 h-3.5" />
                                <span>Insertar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onCreateSlideFromTemplate(tpl);
                                  onClose();
                                }}
                                className="inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:opacity-90 transition-opacity cursor-pointer"
                              >
                                <FilePlus2 className="w-3.5 h-3.5" />
                                <span>Crear slide</span>
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
