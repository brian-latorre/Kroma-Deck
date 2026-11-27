import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  FileJson,
  Folder,
  FolderPlus,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CopiedBadgeType } from './EditModeDrawer';
import {
  Course,
  Deck,
  ProjectIdentity,
  SLIDE_LAYOUT_META,
  StyleVariant,
  ThemeMode,
} from '../types/presentation';
import { CanvasStage } from './CanvasStage';

interface QuickIndexModalProps {
  open: boolean;
  courses: Course[];
  decks: Deck[];
  activeDeckId: string;
  activeSlideIndex: number;
  editModeOpen: boolean;
  theme: ThemeMode;
  variant: StyleVariant;
  identity: ProjectIdentity;
  jsonCopied: boolean;
  copiedBadge?: CopiedBadgeType;
  onSelectDeck: (deckId: string) => void;
  onSelectSlide: (slideIndex: number) => void;
  onAddSlide: () => void;
  onDuplicateSlide: (slideIndex: number) => void;
  onDeleteSlideAt: (slideIndex: number) => void;
  onCreateCourse: (name: string) => string;
  onRenameCourse: (courseId: string, name: string) => void;
  onCreateDeckInCourse: (courseId: string, title: string) => void;
  onDeleteDeck: (deckId: string) => void;
  onAssignDeckCourse: (deckId: string, courseId: string) => void;
  onCopyDeckJson: () => void;
  onCopyMasterNewDeckPrompt: () => void;
  onCopyMasterIterateDeckPrompt: () => void;
  onOpenImportJson: () => void;
  onResetDecks: () => void;
  onClose: () => void;
}

export const QuickIndexModal: React.FC<QuickIndexModalProps> = ({
  open,
  courses,
  decks,
  activeDeckId,
  activeSlideIndex,
  editModeOpen,
  theme,
  variant,
  identity,
  jsonCopied,
  copiedBadge,
  onSelectDeck,
  onSelectSlide,
  onAddSlide,
  onDuplicateSlide,
  onDeleteSlideAt,
  onCreateCourse,
  onRenameCourse,
  onCreateDeckInCourse,
  onDeleteDeck,
  onAssignDeckCourse,
  onCopyDeckJson,
  onCopyMasterNewDeckPrompt,
  onCopyMasterIterateDeckPrompt,
  onOpenImportJson,
  onResetDecks,
  onClose,
}) => {
  const [selectedCourseId, setSelectedCourseId] = useState<string>('all');
  const [addingCourse, setAddingCourse] = useState(false);
  const [newCourseName, setNewCourseName] = useState('');
  const [renamingCourseId, setRenamingCourseId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteSlideIdx, setConfirmDeleteSlideIdx] = useState<number | null>(null);
  const [confirmDeleteDeckId, setConfirmDeleteDeckId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setConfirmDeleteSlideIdx(null);
      setConfirmDeleteDeckId(null);
      setAddingCourse(false);
      setRenamingCourseId(null);
    }
  }, [open]);

  useEffect(() => {
    setConfirmDeleteSlideIdx(null);
  }, [activeDeckId, editModeOpen]);

  if (!open) return null;

  const activeDeck = decks.find((d) => d.id === activeDeckId) ?? decks[0];
  const fallbackCourseId = courses[0]?.id ?? 'course-general';

  const getDeckCourseId = (deck: Deck): string => {
    if (deck.courseId && courses.some((c) => c.id === deck.courseId)) {
      return deck.courseId;
    }
    return fallbackCourseId;
  };

  const getLayoutLabel = (layoutId: string) =>
    SLIDE_LAYOUT_META.find((m) => m.id === layoutId)?.label ?? layoutId;

  const visibleCourses =
    selectedCourseId === 'all'
      ? courses
      : courses.filter((c) => c.id === selectedCourseId);

  const handleCommitNewCourse = () => {
    const trimmed = newCourseName.trim();
    if (trimmed) {
      const createdId = onCreateCourse(trimmed);
      setSelectedCourseId(createdId);
    }
    setNewCourseName('');
    setAddingCourse(false);
  };

  const handleCommitRenameCourse = () => {
    if (renamingCourseId && renameDraft.trim()) {
      onRenameCourse(renamingCourseId, renameDraft.trim());
    }
    setRenamingCourseId(null);
    setRenameDraft('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Índice Rápido de Cursos y Presentaciones"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-6xl h-[86vh] flex flex-col rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121214] shadow-2xl overflow-hidden"
      >
        {/* Top Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-neutral-200 dark:border-neutral-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Índice Rápido
            </h2>
            <span className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
              {courses.length} cursos · {decks.length} presentaciones
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onCopyDeckJson}
              title="Copiar JSON sanitizado de la presentación activa"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {jsonCopied ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>JSON copiado</span>
                </>
              ) : (
                <>
                  <FileJson className="w-3.5 h-3.5" />
                  <span>Exportar todo (JSON)</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenImportJson();
              }}
              title="Importar presentación completa desde JSON"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Importar presentación (JSON)</span>
            </button>

            <button
              type="button"
              onClick={onResetDecks}
              title="Restaurar presentaciones de demostración"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restaurar demo</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar índice"
              className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Two-Column Workspace: Left Courses & Presentations | Right Slides */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* LEFT COLUMN: Courses & Presentations */}
          <aside className="w-80 shrink-0 border-r border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#0e0e10] flex flex-col overflow-hidden">
            <div className="p-3 border-b border-neutral-200 dark:border-neutral-800 space-y-2 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                  Cursos y carpetas
                </span>
                <button
                  type="button"
                  onClick={() => setAddingCourse((v) => !v)}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#17171a] text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                >
                  <FolderPlus className="w-3 h-3" />
                  <span>Nuevo curso</span>
                </button>
              </div>

              {addingCourse && (
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    autoFocus
                    value={newCourseName}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.key === 'Enter') handleCommitNewCourse();
                      if (e.key === 'Escape') {
                        setAddingCourse(false);
                        setNewCourseName('');
                      }
                    }}
                    onChange={(e) => setNewCourseName(e.target.value)}
                    placeholder="Nombre del curso…"
                    className="flex-1 min-w-0 h-7 px-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#17171a] text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-neutral-500"
                  />
                  <button
                    type="button"
                    onClick={handleCommitNewCourse}
                    className="h-7 px-2 text-xs font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 cursor-pointer"
                  >
                    Crear
                  </button>
                </div>
              )}

              {/* Quick course filter strip */}
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedCourseId('all')}
                  className={
                    selectedCourseId === 'all'
                      ? 'px-2 py-0.5 text-[11px] font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 whitespace-nowrap shrink-0 cursor-pointer'
                      : 'px-2 py-0.5 text-[11px] font-medium rounded text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 whitespace-nowrap shrink-0 cursor-pointer'
                  }
                >
                  Todos
                </button>
                {courses.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCourseId(c.id)}
                    className={
                      selectedCourseId === c.id
                        ? 'px-2 py-0.5 text-[11px] font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 whitespace-nowrap shrink-0 cursor-pointer max-w-[140px] truncate'
                        : 'px-2 py-0.5 text-[11px] font-medium rounded text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 whitespace-nowrap shrink-0 cursor-pointer max-w-[140px] truncate'
                    }
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Course tree + nested presentations */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden p-3 space-y-4 admin-scroll">
              {visibleCourses.map((course) => {
                const courseDecks = decks.filter((d) => getDeckCourseId(d) === course.id);
                const isRenaming = renamingCourseId === course.id;

                return (
                  <div key={course.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-1.5 px-1">
                      {isRenaming ? (
                        <div className="flex items-center gap-1 flex-1 min-w-0">
                          <input
                            type="text"
                            autoFocus
                            value={renameDraft}
                            onKeyDown={(e) => {
                              e.stopPropagation();
                              if (e.key === 'Enter') handleCommitRenameCourse();
                              if (e.key === 'Escape') setRenamingCourseId(null);
                            }}
                            onBlur={handleCommitRenameCourse}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            className="flex-1 min-w-0 h-6 px-1.5 text-xs rounded border border-neutral-400 dark:border-neutral-600 bg-white dark:bg-[#17171a] text-neutral-900 dark:text-neutral-100 outline-none"
                          />
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 min-w-0 flex-1">
                          <Folder className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                          <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 truncate">
                            {course.name}
                          </span>
                          <span className="text-[10px] font-mono text-neutral-400 shrink-0">
                            ({courseDecks.length})
                          </span>
                        </div>
                      )}

                      {!isRenaming && (
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingCourseId(course.id);
                              setRenameDraft(course.name);
                            }}
                            title="Renombrar curso"
                            className="p-1 rounded text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onCreateDeckInCourse(
                                course.id,
                                `Nueva presentación ${courseDecks.length + 1}`
                              )
                            }
                            title={`Crear nueva presentación en ${course.name}`}
                            className="p-1 rounded text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1 pl-2">
                      {courseDecks.length === 0 ? (
                        <button
                          type="button"
                          onClick={() =>
                            onCreateDeckInCourse(course.id, `Sesión 1 · ${course.name}`)
                          }
                          className="w-full text-left px-2.5 py-2 rounded-lg border border-dashed border-neutral-300 dark:border-neutral-800 text-[11px] text-neutral-500 dark:text-neutral-400 hover:border-neutral-400 dark:hover:border-neutral-600 hover:text-neutral-800 dark:hover:text-neutral-200 transition-colors cursor-pointer"
                        >
                          + Nueva presentación en este curso
                        </button>
                      ) : (
                        courseDecks.map((deck) => {
                          const isCurrent = deck.id === activeDeck.id;
                          const isConfirmingDeck = confirmDeleteDeckId === deck.id;
                          return (
                            <div
                              key={deck.id}
                              className={
                                isCurrent
                                  ? 'rounded-lg border border-neutral-900 dark:border-neutral-100 bg-white dark:bg-[#1a1a1f] p-2 transition-colors'
                                  : 'rounded-lg border border-transparent hover:border-neutral-200 dark:hover:border-neutral-800 hover:bg-white/80 dark:hover:bg-[#16161a] p-2 transition-colors'
                              }
                            >
                              <div className="flex items-start justify-between gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onSelectDeck(deck.id)}
                                  className="min-w-0 flex-1 text-left cursor-pointer"
                                >
                                  <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                                    {deck.title}
                                  </div>
                                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5 mt-0.5">
                                    <span>{deck.slides.length} slides</span>
                                    {deck.defaultTheme && (
                                      <span className="font-mono text-[10px] opacity-80">
                                        · {deck.defaultTheme === 'light' ? 'Claro' : 'Oscuro'}
                                      </span>
                                    )}
                                  </div>
                                </button>

                                {editModeOpen && decks.length > 1 && (
                                  <div className="shrink-0">
                                    {isConfirmingDeck ? (
                                      <div className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setConfirmDeleteDeckId(null);
                                            onDeleteDeck(deck.id);
                                          }}
                                          className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-red-600 text-white hover:bg-red-500 cursor-pointer"
                                        >
                                          Borrar
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteDeckId(null)}
                                          className="p-0.5 rounded text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer"
                                        >
                                          <X className="w-3 h-3" />
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteDeckId(deck.id)}
                                        title="Eliminar presentación (solo disponible en Modo Edición)"
                                        className="p-1 rounded text-neutral-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>

                              {/* Reassign deck course cleanly when current & >1 course */}
                              {isCurrent && courses.length > 1 && (
                                <div className="mt-2 pt-1.5 border-t border-neutral-200/70 dark:border-neutral-800 flex items-center justify-between gap-1.5">
                                  <span className="text-[10px] text-neutral-400 shrink-0">
                                    Carpeta:
                                  </span>
                                  <select
                                    aria-label="Mover presentación de curso"
                                    value={getDeckCourseId(deck)}
                                    onChange={(e) => onAssignDeckCourse(deck.id, e.target.value)}
                                    className="flex-1 min-w-0 h-5 px-1 text-[10px] rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#121214] text-neutral-700 dark:text-neutral-200 cursor-pointer"
                                  >
                                    {courses.map((c) => (
                                      <option key={c.id} value={c.id}>
                                        {c.name}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>

          {/* RIGHT COLUMN: Slides of Selected Presentation */}
          <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
            <div className="px-5 py-3 border-b border-neutral-200 dark:border-neutral-800 space-y-2.5 shrink-0">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                    {activeDeck.title}
                  </h3>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                    {activeDeck.slides.length} diapositivas
                    {editModeOpen
                      ? ' · Modo Edición activo (borrado habilitado)'
                      : ' · Activa Modo Edición para eliminar slides o presentaciones'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onAddSlide}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nuevo slide</span>
                </button>
              </div>

              {/* Integrated Master AI Prompts & Replace Deck JSON strip */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={onCopyMasterNewDeckPrompt}
                  className="text-left p-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:opacity-95 transition-opacity cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold leading-tight">
                    {copiedBadge === 'master-new-deck' ? (
                      <Check className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate">
                      {copiedBadge === 'master-new-deck'
                        ? 'Prompt maestro copiado'
                        : 'Copiar prompt: Nueva presentación (IA)'}
                    </span>
                  </div>
                  <p className="text-[10px] opacity-80 leading-snug mt-0.5 line-clamp-2">
                    Copia todas las reglas de diseño, redacción y formato JSON para crear un deck desde cero sin sesgar con slides actuales
                  </p>
                </button>

                <button
                  type="button"
                  onClick={onCopyMasterIterateDeckPrompt}
                  className="text-left p-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold leading-tight">
                    {copiedBadge === 'master-iterate-deck' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate">
                      {copiedBadge === 'master-iterate-deck'
                        ? 'Prompt + JSON actual copiado'
                        : 'Copiar prompt: Iterar presentación actual (IA)'}
                    </span>
                  </div>
                  <p className="text-[10px] text-neutral-500 dark:text-neutral-400 leading-snug mt-0.5 line-clamp-2">
                    Copia las reglas completas + el JSON de la presentación activa para rediseñarla o corregirla entera
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenImportJson();
                  }}
                  className="text-left p-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold leading-tight">
                    <Upload className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Pegar / Reemplazar presentación (JSON)</span>
                  </div>
                  <p className="text-[10px] text-neutral-500 dark:text-neutral-400 leading-snug mt-0.5 line-clamp-2">
                    Aplica el JSON de un Deck completo devuelto por la IA
                  </p>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto overflow-x-hidden p-5 admin-scroll">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {activeDeck.slides.map((slide, idx) => {
                  const isSelected = idx === activeSlideIndex;
                  const previewFrame = slide.animation?.pdfKeyframe ?? 100;
                  const canDeleteThisSlide = editModeOpen && activeDeck.slides.length > 1;
                  const isConfirmingSlide = confirmDeleteSlideIdx === idx;

                  return (
                    <div
                      key={slide.id}
                      className={
                        isSelected
                          ? 'group rounded-lg border-2 border-neutral-900 dark:border-neutral-100 overflow-hidden transition-all'
                          : 'group rounded-lg border border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600 overflow-hidden transition-all'
                      }
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSlide(idx);
                          onClose();
                        }}
                        className="block w-full aspect-video relative overflow-hidden bg-neutral-950 cursor-pointer"
                      >
                        <CanvasStage
                          slide={slide}
                          theme={slide.theme ?? activeDeck.defaultTheme ?? theme}
                          variant={slide.variant ?? activeDeck.defaultVariant ?? variant}
                          identity={slide.identity ?? activeDeck.defaultIdentity ?? identity}
                          deckCustomTokens={activeDeck.customTokens}
                          animProgress={previewFrame}
                          showAnnotations={false}
                        />
                      </button>

                      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-white dark:bg-[#17171a] border-t border-neutral-200 dark:border-neutral-800">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectSlide(idx);
                            onClose();
                          }}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                            {String(idx + 1).padStart(2, '0')}. {slide.title}
                          </div>
                          <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                            {getLayoutLabel(slide.layout)}
                          </div>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onDuplicateSlide(idx)}
                            title="Duplicar slide"
                            className="p-1 rounded text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>

                          {canDeleteThisSlide &&
                            (isConfirmingSlide ? (
                              <div className="flex items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmDeleteSlideIdx(null);
                                    onDeleteSlideAt(idx);
                                  }}
                                  className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-red-600 text-white hover:bg-red-500 cursor-pointer"
                                >
                                  Borrar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteSlideIdx(null)}
                                  className="p-0.5 rounded text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteSlideIdx(idx)}
                                title="Eliminar diapositiva (solo en Modo Edición)"
                                className="p-1 rounded text-neutral-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
