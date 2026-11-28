import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Code2,
  Film,
  Image as ImageIcon,
  Minimize2,
  Plus,
  Redo2,
  Shapes,
  Square,
  Type,
  Undo2,
  Unlock,
} from 'lucide-react';
import {
  ActiveStrokeStyle,
  CameraState,
  Course,
  CustomElementType,
  CustomLibraryItem,
  CustomSceneElement,
  DEFAULT_AUTO_LOOP_DURATION_SEC,
  DEFAULT_CAMERA,
  DEFAULT_COURSES,
  DEFAULT_DARK_PEN_COLOR,
  DEFAULT_FAVORITE_PEN_COLORS,
  DEFAULT_LAZY_SMOOTHING,
  DEFAULT_LIGHT_PEN_COLOR,
  DEFAULT_SLIDE_ANIMATION,
  DEFAULT_STEP_DURATION_SEC,
  Deck,
  DrawingShape,
  DrawingTool,
  ExperimentProposal,
  LaserDurationSec,
  LaserPoint,
  LaserStroke,
  ManimClipItem,
  ACTIVE_STROKE_STYLES,
  PenOpacityByStyle,
  PlaybackMode,
  ProjectIdentity,
  Scene3DConfig,
  Slide,
  SlideAnimationConfig,
  SlideLayout,
  STYLE_VARIANTS,
  Stroke,
  StrokeStyle,
  StyleVariant,
  ThemeMode,
  VideoControlHandlers,
  VideoPlaybackState,
  VideoSourceType,
  WhiteboardSheet,
  createDefaultPenOpacityByStyle,
  normalizeActiveStrokeStyle,
} from './types/presentation';
import {
  coerceSlideToLayout,
  createBlankDeck,
  createBlankSlide,
  createInitialDecks,
  hydrateDecks,
  serializeDeckSchema,
} from './data/demoDecks';
import { createDemoExperiments } from './data/demoExperiments';
import { VisualizationTemplate } from './data/visualizationLibrary';
import {
  dataUrlToBlob,
  exportDeckWithAssetsOption,
  offloadDeckDataUrlsToIndexedDb,
  offloadSlideDataUrlsToIndexedDb,
  saveAssetBlob,
  syncSlideAssetsToServer,
} from './utils/assetStore';
import { clampCamera, isDefaultCamera, stepCameraZoom } from './utils/camera';
import { loadCustomLibrary, saveCustomLibrary } from './utils/customLibraryStorage';
import { evaluateAnimationCurve, hitTestStroke } from './utils/drawingEngine';
import {
  createImageSceneElement,
  fileOrBlobToOptimizedDataUrl,
} from './utils/imageOptimize';
import { LiveAnnotationBus } from './utils/liveAnnotationBus';
import {
  DEFAULT_MANIM_SCENE_CODE,
  loadManimLibrary,
  saveManimLibrary,
} from './utils/manimLibraryStorage';
import { convertSlideToCustomScene } from './utils/slideConverter';
import {
  QuickAiActionType,
  buildAiDeckContextMarkdown,
  buildAiSlideContextMarkdown,
  buildMasterIterateDeckPrompt,
  buildMasterNewDeckPrompt,
  buildQuickAiPrompt,
  getSlideStepCheckpoints,
  getStepIndexForProgress,
  serializeSlideSchema,
  slideHasVideo,
} from './utils/slideSteps';
import {
  AppViewMode,
  DualSyncTransport,
  SyncMessage,
  SyncStateSnapshot,
  SyncTransportStatus,
  createDualSyncTransport,
  getAppViewMode,
  getConfiguredAdminPin,
  isAdminPinUnlockedForSession,
  isLocalhostOrigin,
  markAdminPinUnlockedForSession,
  setConfiguredAdminPin,
} from './utils/syncChannel';
import {
  auditSlideVisualQuality,
  autoFixSlideVisualIssues,
  buildQaCorrectionPrompt,
} from './utils/visualQaLinter';
import {
  ShortcutConfig,
  loadShortcuts,
  saveShortcuts,
} from './utils/shortcuts';
import { AdminPanel } from './components/AdminPanel';
import { AdminPinGate } from './components/AdminPinGate';
import { CameraChangeOptions, CanvasStage } from './components/CanvasStage';
import { DeckJsonModal, JsonModalMode } from './components/DeckJsonModal';
import { CopiedBadgeType, EditDrawerTab, EditModeDrawer } from './components/EditModeDrawer';
import { ExperimentsInboxModal } from './components/ExperimentsInboxModal';
import { ExportModal, ExportModalMode } from './components/ExportModal';
import { MobileAdminLayout } from './components/MobileAdminLayout';
import { PrintView } from './components/PrintView';
import { QuickIndexModal } from './components/QuickIndexModal';
import { DEFAULT_SCENE_3D_CONFIG } from './components/Scene3DRenderer';
import { ShortcutsModal } from './components/ShortcutsModal';
import { VideoFramePlayer } from './components/VideoFramePlayer';
import { VisualizationLibraryModal } from './components/VisualizationLibraryModal';

const STORAGE_KEY = 'kroma_deck_session_v4';
const EXPERIMENTS_STORAGE_KEY = 'kroma_deck_experiments_v1';
const COURSES_STORAGE_KEY = 'kroma_deck_courses_v1';
const FAVORITE_COLORS_STORAGE_KEY = 'kroma_deck_fav_colors_v1';
const DEFAULT_DRAW_PREFS_STORAGE_KEY = 'kroma_deck_default_draw_prefs_v1';
const WHITEBOARD_MODE_STORAGE_KEY = 'kroma_deck_whiteboard_autosave_v1';
const WHITEBOARD_SHEETS_STORAGE_KEY = 'kroma_deck_whiteboard_sheets_v1';
const PRESENT_VIEWPORT_STORAGE_KEY = 'kroma_deck_present_viewport_v1';
const MAX_UNDO_HISTORY = 50;

function loadInitialPresentViewport(): { width: number; height: number } | null {
  try {
    const raw = window.localStorage.getItem(PRESENT_VIEWPORT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { width?: unknown; height?: unknown };
    if (
      typeof parsed.width === 'number' &&
      typeof parsed.height === 'number' &&
      Number.isFinite(parsed.width) &&
      Number.isFinite(parsed.height) &&
      parsed.width >= 100 &&
      parsed.height >= 100
    ) {
      return { width: Math.round(parsed.width), height: Math.round(parsed.height) };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

interface DefaultDrawPrefs {
  defaultTool: 'pen' | 'laser' | null;
  favoritePenPrimary: ActiveStrokeStyle;
  favoritePenSecondary: ActiveStrokeStyle;
  penSmoothing: number;
  penOpacityByStyle: PenOpacityByStyle;
}

function clampPenOpacity(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 1;
  return Math.max(0.1, Math.min(1, Math.round(value * 20) / 20));
}

function loadInitialDefaultDrawPrefs(): DefaultDrawPrefs {
  const defaultOpacities = createDefaultPenOpacityByStyle();
  const fallback: DefaultDrawPrefs = {
    defaultTool: null,
    favoritePenPrimary: 'cal-1-one-euro',
    favoritePenSecondary: 'highlighter',
    penSmoothing: DEFAULT_LAZY_SMOOTHING,
    penOpacityByStyle: defaultOpacities,
  };
  try {
    const raw = window.localStorage.getItem(DEFAULT_DRAW_PREFS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<DefaultDrawPrefs> & {
      defaultPenStyle?: string;
    };
    const defaultTool =
      parsed.defaultTool === 'pen' || parsed.defaultTool === 'laser' ? parsed.defaultTool : null;
    const favoritePenPrimary = normalizeActiveStrokeStyle(
      parsed.favoritePenPrimary ?? parsed.defaultPenStyle ?? 'cal-1-one-euro'
    );
    const rawSecondary = parsed.favoritePenSecondary;
    const favoritePenSecondary = rawSecondary
      ? normalizeActiveStrokeStyle(rawSecondary)
      : 'highlighter';
    const penSmoothing =
      typeof parsed.penSmoothing === 'number' && Number.isFinite(parsed.penSmoothing)
        ? Math.max(10, Math.min(100, Math.round(parsed.penSmoothing)))
        : DEFAULT_LAZY_SMOOTHING;
    const penOpacityByStyle = createDefaultPenOpacityByStyle();
    if (parsed.penOpacityByStyle && typeof parsed.penOpacityByStyle === 'object') {
      for (const styleKey of ACTIVE_STROKE_STYLES) {
        const stored = (parsed.penOpacityByStyle as Record<string, unknown>)[styleKey];
        if (typeof stored === 'number' && Number.isFinite(stored)) {
          penOpacityByStyle[styleKey] = clampPenOpacity(stored);
        }
      }
    }
    return {
      defaultTool,
      favoritePenPrimary,
      favoritePenSecondary,
      penSmoothing,
      penOpacityByStyle,
    };
  } catch {
    return fallback;
  }
}

function loadInitialWhiteboardAutoSave(): boolean {
  try {
    return window.localStorage.getItem(WHITEBOARD_MODE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function parseSavedWhiteboardSheets(parsed: unknown): Record<string, WhiteboardSheet[]> {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  const result: Record<string, WhiteboardSheet[]> = {};
  for (const [slideId, list] of Object.entries(parsed as Record<string, unknown>)) {
    if (!Array.isArray(list)) continue;
    const validSheets: WhiteboardSheet[] = [];
    for (const item of list) {
      if (
        item &&
        typeof item === 'object' &&
        typeof (item as WhiteboardSheet).id === 'string' &&
        Array.isArray((item as WhiteboardSheet).strokes)
      ) {
        validSheets.push({
          id: (item as WhiteboardSheet).id,
          strokes: (item as WhiteboardSheet).strokes,
          saved: Boolean((item as WhiteboardSheet).saved),
        });
      }
    }
    if (validSheets.length > 0) {
      result[slideId] = validSheets;
    }
  }
  return result;
}

function loadInitialWhiteboardSheets(): Record<string, WhiteboardSheet[]> {
  try {
    const raw = window.localStorage.getItem(WHITEBOARD_SHEETS_STORAGE_KEY);
    if (!raw) return {};
    return parseSavedWhiteboardSheets(JSON.parse(raw) as unknown);
  } catch {
    return {};
  }
}

function createWhiteboardSheet(saved: boolean): WhiteboardSheet {
  return {
    id: `wb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    strokes: [],
    saved,
  };
}

interface PersistedSession {
  decks: Deck[];
  activeDeckId: string;
  activeSlideIndex: number;
  theme: ThemeMode;
  variant: StyleVariant;
  identity: ProjectIdentity;
  splitPercent: number;
  laserDurationSec: LaserDurationSec;
  updatedAt?: number;
}

interface DiskSessionPayload extends PersistedSession {
  courses: Course[];
  whiteboardsBySlide: Record<string, WhiteboardSheet[]>;
  favoriteColors: string[];
  shortcuts: ShortcutConfig;
  updatedAt: number;
}

function hasLocalSavedSession(): boolean {
  try {
    return Boolean(
      window.localStorage.getItem(STORAGE_KEY) ??
        window.localStorage.getItem('kroma_deck_session_v3') ??
        window.localStorage.getItem('kroma_deck_session_v2') ??
        window.localStorage.getItem('kroma_deck_session_v1')
    );
  } catch {
    return false;
  }
}

function loadInitialSession(): PersistedSession {
  const fallbackDecks = createInitialDecks();
  const fallback: PersistedSession = {
    decks: fallbackDecks,
    activeDeckId: fallbackDecks[0].id,
    activeSlideIndex: 0,
    theme: 'dark',
    variant: 'standard',
    identity: 'core-cs',
    splitPercent: 34,
    laserDurationSec: 2,
    updatedAt: 0,
  };

  try {
    const rawV4 = window.localStorage.getItem(STORAGE_KEY);
    const raw =
      rawV4 ??
      window.localStorage.getItem('kroma_deck_session_v3') ??
      window.localStorage.getItem('kroma_deck_session_v2') ??
      window.localStorage.getItem('kroma_deck_session_v1');
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedSession>;

    const rawDecks =
      Array.isArray(parsed.decks) && parsed.decks.length > 0 ? parsed.decks : fallbackDecks;
    let decks = hydrateDecks(rawDecks);

    if (!rawV4) {
      const freshDemo = createInitialDecks();
      const firstDemoSlide6 = freshDemo[0].slides[5];
      const firstDemoSlide7 = freshDemo[0].slides[6];
      decks = decks.map((d) => {
        let slides = d.slides.map((s) => {
          if (s.layout === 'code-memory' || s.layout === 'layered-architecture') {
            return {
              ...s,
              animation: {
                ...DEFAULT_SLIDE_ANIMATION,
                ...(s.animation ?? {}),
                playbackMode: 'step-by-step' as PlaybackMode,
                loopActive: false,
              },
            };
          }
          if (s.layout === 'geometry-3d') {
            return {
              ...s,
              animation: {
                ...DEFAULT_SLIDE_ANIMATION,
                ...(s.animation ?? {}),
                playbackMode: 'loop' as PlaybackMode,
                loopActive: true,
              },
            };
          }
          return s;
        });

        if (d.id === 'deck-core-architecture') {
          if (!slides.some((s) => s.layout === 'geometry-3d') && firstDemoSlide6) {
            slides = [...slides, firstDemoSlide6];
          }
          if (!slides.some((s) => s.layout === 'video-stage') && firstDemoSlide7) {
            slides = [...slides, firstDemoSlide7];
          }
        }
        return { ...d, slides };
      });
    }

    const activeDeck = decks.find((d) => d.id === parsed.activeDeckId) ?? decks[0];
    const safeSlideIdx =
      typeof parsed.activeSlideIndex === 'number'
        ? Math.max(0, Math.min(activeDeck.slides.length - 1, parsed.activeSlideIndex))
        : 0;

    const laserDurationSec =
      typeof parsed.laserDurationSec === 'number' &&
      Number.isFinite(parsed.laserDurationSec) &&
      parsed.laserDurationSec > 0
        ? parsed.laserDurationSec
        : 2;

    const activeSlide = activeDeck.slides[safeSlideIdx];
    const resolvedTheme: ThemeMode =
      activeSlide?.theme ??
      activeDeck.defaultTheme ??
      (parsed.theme === 'light' ? 'light' : 'dark');
    const resolvedVariant: StyleVariant =
      activeSlide?.variant ?? parsed.variant ?? activeDeck.defaultVariant ?? 'standard';
    const resolvedIdentity: ProjectIdentity =
      activeSlide?.identity ?? parsed.identity ?? activeDeck.defaultIdentity ?? 'core-cs';

    return {
      decks,
      activeDeckId: activeDeck.id,
      activeSlideIndex: safeSlideIdx,
      theme: resolvedTheme,
      variant: resolvedVariant,
      identity: resolvedIdentity,
      splitPercent:
        typeof parsed.splitPercent === 'number'
          ? Math.max(24, Math.min(52, parsed.splitPercent))
          : 34,
      laserDurationSec,
      updatedAt:
        typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
          ? parsed.updatedAt
          : 1,
    };
  } catch {
    return fallback;
  }
}

function loadInitialExperiments(): ExperimentProposal[] {
  try {
    const raw = window.localStorage.getItem(EXPERIMENTS_STORAGE_KEY);
    if (!raw) return createDemoExperiments();
    const parsed = JSON.parse(raw) as ExperimentProposal[];
    return Array.isArray(parsed) ? parsed : createDemoExperiments();
  } catch {
    return createDemoExperiments();
  }
}

function loadInitialCourses(): Course[] {
  try {
    const raw = window.localStorage.getItem(COURSES_STORAGE_KEY);
    if (!raw) return [...DEFAULT_COURSES];
    const parsed = JSON.parse(raw) as Course[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.filter((c) => c && typeof c.id === 'string' && typeof c.name === 'string');
    }
    return [...DEFAULT_COURSES];
  } catch {
    return [...DEFAULT_COURSES];
  }
}

function loadInitialFavoriteColors(): string[] {
  try {
    const raw = window.localStorage.getItem(FAVORITE_COLORS_STORAGE_KEY);
    if (!raw) return [...DEFAULT_FAVORITE_PEN_COLORS];
    const parsed = JSON.parse(raw) as string[];
    if (Array.isArray(parsed)) {
      return parsed.filter((c) => typeof c === 'string' && c.trim().length > 0);
    }
    return [...DEFAULT_FAVORITE_PEN_COLORS];
  } catch {
    return [...DEFAULT_FAVORITE_PEN_COLORS];
  }
}

const DEFAULT_VIDEO_STATE: VideoPlaybackState = {
  isPlaying: false,
  currentTime: 0,
  duration: 12,
  fps: 30,
  volume: 0.85,
  muted: false,
  playbackRate: 1,
  seekVersion: 0,
};

function getPrimaryVideoConfig(
  slide: Slide
): { sourceType: VideoSourceType; src?: string; assetId?: string; fps: number; loop: boolean } | null {
  if (slide.layout === 'video-stage') {
    return {
      sourceType: slide.videoData?.sourceType ?? 'manim',
      src: slide.videoData?.src,
      assetId: slide.videoData?.assetId,
      fps: slide.videoData?.fps ?? 30,
      loop: slide.videoData?.loop !== false,
    };
  }
  if (slide.layout === 'custom-scene') {
    const vidEl = (slide.elements ?? []).find((el) => el.type === 'video');
    if (vidEl) {
      return {
        sourceType: vidEl.videoSourceType ?? 'manim',
        src: vidEl.videoSrc,
        assetId: vidEl.assetId,
        fps: vidEl.videoFps ?? 30,
        loop: true,
      };
    }
  }
  return null;
}

function buildNavSyncSignature(p: {
  activeDeckId: string;
  activeSlideIndex: number;
  theme: ThemeMode;
  variant: StyleVariant;
  identity: ProjectIdentity;
  laserDurationSec: LaserDurationSec;
  whiteboardActive: boolean;
}): string {
  return `${p.activeDeckId}|${p.activeSlideIndex}|${p.theme}|${p.variant}|${p.identity}|${p.laserDurationSec}|${p.whiteboardActive ? '1' : '0'}`;
}

function buildAnimSyncSignature(p: {
  animProgress: number;
  targetProgress: number;
  isInspectingKeyframe: boolean;
  liveLoopPhase: number;
}): string {
  return `${Math.round(p.animProgress * 100)}|${Math.round(p.targetProgress * 100)}|${p.isInspectingKeyframe ? '1' : '0'}|${p.isInspectingKeyframe ? Math.round(p.liveLoopPhase * 100) : 0}`;
}

function buildVideoSyncSignature(vs: VideoPlaybackState, fullscreen: boolean): string {
  return `${vs.isPlaying ? '1' : '0'}|${Math.round(vs.currentTime * 100)}|${Math.round(vs.duration * 100)}|${vs.fps}|${Math.round(vs.volume * 100)}|${vs.muted ? '1' : '0'}|${vs.playbackRate}|${vs.seekVersion}|${fullscreen ? '1' : '0'}`;
}

function buildPenSyncSignature(p: {
  activeTool: DrawingTool;
  drawingShape: DrawingShape;
  penStyle: ActiveStrokeStyle;
  penColor: string;
  penWidth: number;
  penOpacity: number;
  penOpacityByStyle: PenOpacityByStyle;
  penSmoothing: number;
  favoritePenPrimary: ActiveStrokeStyle;
  favoritePenSecondary: ActiveStrokeStyle;
  shortcuts: ShortcutConfig;
}): string {
  const opMapSig = ACTIVE_STROKE_STYLES.map((k) => Math.round((p.penOpacityByStyle[k] ?? 1) * 100)).join(',');
  const scSig = [
    p.shortcuts.cursor,
    p.shortcuts.toggleDraw,
    p.shortcuts.laser,
    p.shortcuts.line,
    p.shortcuts.arrow,
    p.shortcuts.rect,
    p.shortcuts.ellipse,
    p.shortcuts.eraser,
    p.shortcuts.clearStrokes,
    p.shortcuts.whiteboard,
    p.shortcuts.resetZoom,
  ].join(',');
  return `${p.activeTool}|${p.drawingShape}|${p.penStyle}|${p.penColor}|${p.penWidth}|${Math.round(p.penOpacity * 100)}|${opMapSig}|${p.penSmoothing}|${p.favoritePenPrimary}|${p.favoritePenSecondary}|${scSig}`;
}

export default function App() {
  const viewMode: AppViewMode = useMemo(() => getAppViewMode(), []);
  const initialRef = useRef<PersistedSession | null>(null);
  if (initialRef.current === null) {
    initialRef.current = loadInitialSession();
  }
  const init = initialRef.current;

  const [courses, setCourses] = useState<Course[]>(loadInitialCourses);
  const [decks, setDecks] = useState<Deck[]>(init.decks);
  const [activeDeckId, setActiveDeckId] = useState<string>(init.activeDeckId);
  const [activeSlideIndex, setActiveSlideIndex] = useState<number>(init.activeSlideIndex);
  const [theme, setTheme] = useState<ThemeMode>(init.theme);
  const [variant, setVariant] = useState<StyleVariant>(init.variant);
  const [identity, setIdentity] = useState<ProjectIdentity>(init.identity);
  const [themeApplyScope, setThemeApplyScope] = useState<'deck' | 'slide'>('deck');
  const [shortcuts, setShortcuts] = useState<ShortcutConfig>(loadShortcuts);
  const [shortcutsModalOpen, setShortcutsModalOpen] = useState<boolean>(false);
  const [splitPercent, setSplitPercent] = useState<number>(init.splitPercent);
  const [laserDurationSec, setLaserDurationSec] = useState<LaserDurationSec>(
    init.laserDurationSec
  );

  const [editModeOpen, setEditModeOpen] = useState<boolean>(false);
  const [activeEditTab, setActiveEditTab] = useState<EditDrawerTab>('insert');
  const [fullscreenEditMode, setFullscreenEditMode] = useState<boolean>(false);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [multiSelectedIds, setMultiSelectedIds] = useState<string[]>([]);
  const [croppingElementId, setCroppingElementId] = useState<string | null>(null);
  const [qaHoverState, setQaHoverState] = useState<{
    ids: string[];
    severity: 'error' | 'warning';
  } | null>(null);
  const [quickIndexOpen, setQuickIndexOpen] = useState<boolean>(false);
  const [libraryOpen, setLibraryOpen] = useState<boolean>(false);
  const [customLibraryItems, setCustomLibraryItems] = useState<CustomLibraryItem[]>(
    loadCustomLibrary
  );
  const [manimClips, setManimClips] = useState<ManimClipItem[]>(loadManimLibrary);
  const [experimentsOpen, setExperimentsOpen] = useState<boolean>(false);
  const [experiments, setExperiments] = useState<ExperimentProposal[]>(loadInitialExperiments);
  const [exportModal, setExportModal] = useState<{ open: boolean; mode: ExportModalMode }>({
    open: false,
    mode: 'pdf',
  });
  const [jsonModalState, setJsonModalState] = useState<{
    open: boolean;
    mode: JsonModalMode;
  }>({ open: false, mode: 'import-deck' });
  const [copiedBadge, setCopiedBadge] = useState<CopiedBadgeType>(null);
  const [fullscreenPresentation, setFullscreenPresentation] = useState<boolean>(false);
  const [popupNotice, setPopupNotice] = useState<{
    message: string;
    presentUrl: string;
  } | null>(null);
  const senderIdRef = useRef<string>(
    `win-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
  );
  const syncChannelRef = useRef<DualSyncTransport | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncTransportStatus>('local');
  const [copiedShareTarget, setCopiedShareTarget] = useState<'present' | 'admin' | null>(null);

  // Optional remote PIN gate (only enforced on ?view=admin when NOT on localhost/127.0.0.1)
  const [adminPin, setAdminPin] = useState<string>(() => getConfiguredAdminPin());
  const [pinUnlocked, setPinUnlocked] = useState<boolean>(() =>
    isAdminPinUnlockedForSession(getConfiguredAdminPin())
  );
  const isAdminPinLocked =
    viewMode === 'admin' && !isLocalhostOrigin() && adminPin.length >= 4 && !pinUnlocked;
  const isAdminPinLockedRef = useRef<boolean>(isAdminPinLocked);
  isAdminPinLockedRef.current = isAdminPinLocked;

  // Responsive viewport & coarse-pointer detection for Tablet / Mobile Admin mode
  const [viewportInfo, setViewportInfo] = useState<{
    isCompactOrCoarse: boolean;
    orientation: 'landscape' | 'portrait';
  }>(() => {
    if (typeof window === 'undefined') {
      return { isCompactOrCoarse: false, orientation: 'landscape' };
    }
    const coarse =
      typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    return {
      isCompactOrCoarse: window.innerWidth < 960 || coarse,
      orientation: window.innerWidth >= window.innerHeight ? 'landscape' : 'portrait',
    };
  });
  const [forceDesktopAdmin, setForceDesktopAdmin] = useState<boolean>(false);
  const hasAutoSelectedMobilePenRef = useRef<boolean>(false);

  const lastAnimSyncRef = useRef<number>(0);
  const lastCameraSyncRef = useRef<number>(0);
  const lastLiveStrokeSyncRef = useRef<number>(0);
  const lastLaserHoverSyncRef = useRef<number>(0);
  const lastActiveLaserSyncRef = useRef<number>(0);
  const lastSyncedNavSigRef = useRef<string>(
    buildNavSyncSignature({
      activeDeckId: init.activeDeckId,
      activeSlideIndex: init.activeSlideIndex,
      theme: init.theme,
      variant: init.variant,
      identity: init.identity,
      laserDurationSec: init.laserDurationSec,
      whiteboardActive: false,
    })
  );
  const lastSyncedDecksRef = useRef<Deck[]>(init.decks);
  const hasMountedAnimSyncRef = useRef<boolean>(false);
  const lastSyncedAnimSigRef = useRef<string>(
    buildAnimSyncSignature({
      animProgress: 0,
      targetProgress: 100,
      isInspectingKeyframe: false,
      liveLoopPhase: 0,
    })
  );
  const lastSyncedVideoSigRef = useRef<string>(
    buildVideoSyncSignature(DEFAULT_VIDEO_STATE, false)
  );
  const [presentViewport, setPresentViewport] = useState<{ width: number; height: number } | null>(
    loadInitialPresentViewport
  );
  const presentViewportRef = useRef<{ width: number; height: number } | null>(presentViewport);
  presentViewportRef.current = presentViewport;
  const hasLocalSavedSessionRef = useRef<boolean>(hasLocalSavedSession());
  const localSessionUpdatedAtRef = useRef<number>(init.updatedAt ?? 0);
  const [diskHydrated, setDiskHydrated] = useState<boolean>(viewMode === 'present');
  const diskHydratedRef = useRef<boolean>(viewMode === 'present');
  const suppressDiskSaveRef = useRef<boolean>(false);
  const hasMountedDiskSaveRef = useRef<boolean>(false);
  const diskSaveTimerRef = useRef<number | null>(null);
  const handleClearStrokesRef = useRef<() => void>(() => {});
  const slaveWhiteboardStrokesRef = useRef<Stroke[]>([]);
  const whiteboardStrokesRef = useRef<Stroke[]>([]);
  const activeDeckIdRef = useRef<string>(init.activeDeckId);
  const activeSlideIndexRef = useRef<number>(init.activeSlideIndex);

  const liveBusRef = useRef<LiveAnnotationBus | null>(null);
  if (!liveBusRef.current) {
    liveBusRef.current = new LiveAnnotationBus();
  }
  const liveBus = liveBusRef.current;

  const safePostSyncMessage = useCallback((msg: SyncMessage) => {
    if (isAdminPinLockedRef.current && msg.type !== 'REQUEST_STATE') return;
    const ch = syncChannelRef.current;
    if (!ch) return;
    try {
      ch.postMessage(msg);
    } catch {
      // Ignore closed channel or non-cloneable payload errors safely
    }
  }, []);

  const broadcastStrokesSync = useCallback(
    (slideId: string, strokes: Stroke[], whiteboard: boolean) => {
      safePostSyncMessage({
        type: 'STROKES_SYNC',
        senderId: senderIdRef.current,
        payload: { slideId, strokes, whiteboard },
      });
    },
    [safePostSyncMessage]
  );

  const handleReportPresentViewport = useCallback(
    (size: { width: number; height: number }) => {
      if (!Number.isFinite(size.width) || !Number.isFinite(size.height) || size.width < 100 || size.height < 100) {
        return;
      }
      const next = { width: Math.round(size.width), height: Math.round(size.height) };
      const prev = presentViewportRef.current;
      const changed = !prev || Math.abs(prev.width - next.width) >= 1 || Math.abs(prev.height - next.height) >= 1;
      presentViewportRef.current = next;
      if (changed) {
        setPresentViewport(next);
        try {
          window.localStorage.setItem(PRESENT_VIEWPORT_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore storage errors
        }
      }
      if (viewMode === 'present' && changed) {
        safePostSyncMessage({
          type: 'VIEWPORT_SYNC',
          senderId: senderIdRef.current,
          payload: next,
        });
      }
    },
    [viewMode, safePostSyncMessage]
  );

  const handleCopyShareUrl = useCallback((target: 'present' | 'admin') => {
    const url = new URL(window.location.href);
    url.searchParams.set('view', target);
    const urlStr = url.toString();

    const markCopied = () => {
      setCopiedShareTarget(target);
      window.setTimeout(() => {
        setCopiedShareTarget((curr) => (curr === target ? null : curr));
      }, 2000);
    };

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard
        .writeText(urlStr)
        .then(markCopied)
        .catch(() => {
          try {
            const ta = document.createElement('textarea');
            ta.value = urlStr;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            markCopied();
          } catch {
            // ignore clipboard fallback failure
          }
        });
    } else {
      try {
        const ta = document.createElement('textarea');
        ta.value = urlStr;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        markCopied();
      } catch {
        // ignore
      }
    }
  }, []);

  const handleConfigureAdminPin = useCallback((nextPin: string) => {
    const clean = nextPin.replace(/\D/g, '').slice(0, 6);
    setConfiguredAdminPin(clean);
    setAdminPin(clean);
  }, []);

  // Track viewport size, coarse pointer, and orientation changes cleanly
  useEffect(() => {
    const updateViewport = () => {
      const coarse =
        typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
      setViewportInfo({
        isCompactOrCoarse: window.innerWidth < 960 || coarse,
        orientation: window.innerWidth >= window.innerHeight ? 'landscape' : 'portrait',
      });
    };
    updateViewport();
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    const mq =
      typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)') : null;
    mq?.addEventListener?.('change', updateViewport);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
      mq?.removeEventListener?.('change', updateViewport);
    };
  }, []);

  const useMobileAdminUi =
    viewMode === 'admin' && viewportInfo.isCompactOrCoarse && !forceDesktopAdmin;

  // In Tablet Drawing mode, activate Pen by default if no tool is selected yet
  useEffect(() => {
    if (useMobileAdminUi && !hasAutoSelectedMobilePenRef.current) {
      hasAutoSelectedMobilePenRef.current = true;
      setActiveTool((prev) => (prev === 'none' ? 'pen' : prev));
    }
  }, [useMobileAdminUi]);

  const handleTogglePresentFullscreen = useCallback(() => {
    try {
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
      } else {
        void document.exitFullscreen?.();
      }
    } catch {
      // Ignore fullscreen rejections on unsupported mobile browsers
    }
  }, []);

  // ============================================================================
  // SYNCHRONIZED CLEAN VIDEO PLAYBACK & ISOLATED FOCUS STATE
  // ============================================================================
  const [videoState, setVideoState] = useState<VideoPlaybackState>(DEFAULT_VIDEO_STATE);
  const [videoFocused, setVideoFocused] = useState<boolean>(false);
  const [videoFullscreen, setVideoFullscreen] = useState<boolean>(false);

  const activeDeck = decks.find((d) => d.id === activeDeckId) ?? decks[0];
  const safeIndex = Math.max(0, Math.min(activeDeck.slides.length - 1, activeSlideIndex));
  const currentSlide = activeDeck.slides[safeIndex];
  const nextSlide = activeDeck.slides[safeIndex + 1] ?? null;
  const activeSlideHasVideo = slideHasVideo(currentSlide);
  const primaryVideoConfig = useMemo(() => getPrimaryVideoConfig(currentSlide), [currentSlide]);
  const visualQaIssues = useMemo(() => auditSlideVisualQuality(currentSlide), [currentSlide]);
  const qaHighlightedMap = useMemo(() => {
    if (!qaHoverState || !editModeOpen) return undefined;
    const map: Record<string, 'error' | 'warning'> = {};
    qaHoverState.ids.forEach((id) => {
      map[id] = qaHoverState.severity;
    });
    return map;
  }, [qaHoverState, editModeOpen]);

  // Reset video focus & playback cleanly when switching slides
  useEffect(() => {
    setVideoFocused(false);
    setVideoFullscreen(false);
    setVideoState((prev) => ({
      ...DEFAULT_VIDEO_STATE,
      fps: primaryVideoConfig?.fps ?? 30,
      volume: prev.volume,
      muted: prev.muted,
      playbackRate: prev.playbackRate,
      seekVersion: prev.seekVersion + 1,
    }));
  }, [currentSlide.id, primaryVideoConfig?.fps]);

  // Clicking anywhere outside the video frame or decoupled Admin video bar clears video focus
  useEffect(() => {
    if (!videoFocused) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-video-frame="true"]') || target.closest('[data-video-controls="true"]')) {
        return;
      }
      setVideoFocused(false);
    };
    window.addEventListener('pointerdown', handlePointerDown);
    return () => window.removeEventListener('pointerdown', handlePointerDown);
  }, [videoFocused]);

  const handleToggleVideoPlay = useCallback(() => {
    setVideoState((prev) => ({ ...prev, isPlaying: !prev.isPlaying }));
  }, []);

  const handleSeekVideo = useCallback((timeSec: number) => {
    setVideoState((prev) => ({
      ...prev,
      currentTime: Math.max(0, Math.min(prev.duration, timeSec)),
      seekVersion: prev.seekVersion + 1,
    }));
  }, []);

  // Circular frame-by-frame stepping: wraps seamlessly 0 <-> end using exact 1 / fps
  const handleStepVideoFrame = useCallback((deltaFrames: number) => {
    setVideoState((prev) => {
      const fps = prev.fps && prev.fps > 0 ? prev.fps : 30;
      const frameStep = 1 / fps;
      const duration = Math.max(frameStep, prev.duration || 0);
      let nextTime: number;
      if (deltaFrames > 0) {
        const candidate = prev.currentTime + deltaFrames * frameStep;
        nextTime = candidate >= duration - 0.001 ? 0 : candidate;
      } else {
        const candidate = prev.currentTime + deltaFrames * frameStep;
        nextTime =
          prev.currentTime <= 0.001 || candidate < 0
            ? Math.max(0, duration - frameStep)
            : candidate;
      }
      return {
        ...prev,
        isPlaying: false,
        currentTime: nextTime,
        seekVersion: prev.seekVersion + 1,
      };
    });
  }, []);

  const handleChangeVideoVolume = useCallback((volume: number) => {
    const clamped = Math.max(0, Math.min(1, volume));
    setVideoState((prev) => ({
      ...prev,
      volume: clamped,
      muted: clamped === 0,
    }));
  }, []);

  const handleToggleVideoMute = useCallback(() => {
    setVideoState((prev) => ({ ...prev, muted: !prev.muted }));
  }, []);

  const handleChangeVideoRate = useCallback((rate: number) => {
    setVideoState((prev) => ({ ...prev, playbackRate: rate }));
  }, []);

  const handleScrubVideoWheel = useCallback((deltaSec: number) => {
    setVideoState((prev) => ({
      ...prev,
      isPlaying: false,
      currentTime: Math.max(0, Math.min(prev.duration, prev.currentTime + deltaSec)),
      seekVersion: prev.seekVersion + 1,
    }));
  }, []);

  const handleReportVideoDuration = useCallback((duration: number) => {
    setVideoState((prev) =>
      Math.abs(prev.duration - duration) < 0.05 ? prev : { ...prev, duration }
    );
  }, []);

  const handleVideoTimeTick = useCallback((time: number) => {
    setVideoState((prev) => ({ ...prev, currentTime: time }));
  }, []);

  const handleVideoEnded = useCallback(() => {
    setVideoState((prev) => ({ ...prev, isPlaying: false }));
  }, []);

  const videoControls: VideoControlHandlers = useMemo(
    () => ({
      state: videoState,
      videoFocused,
      onFocusVideo: () => setVideoFocused(true),
      onReportDuration: handleReportVideoDuration,
      onTimeTick: handleVideoTimeTick,
      onEnded: handleVideoEnded,
      onScrubVideoWheel: handleScrubVideoWheel,
    }),
    [
      videoState,
      videoFocused,
      handleReportVideoDuration,
      handleVideoTimeTick,
      handleVideoEnded,
      handleScrubVideoWheel,
    ]
  );

  // ============================================================================
  // UNIFIED ANIMATION ENGINE (STEP-BY-STEP 0 -> 33 -> 66 -> 100 / AUTO / LOOP)
  // ============================================================================
  const [animProgress, setAnimProgress] = useState<number>(0);
  const [targetProgress, setTargetProgress] = useState<number>(100);
  const [liveLoopPhase, setLiveLoopPhase] = useState<number>(
    currentSlide.animation?.pdfKeyframe ?? 38
  );
  const [isInspectingKeyframe, setIsInspectingKeyframe] = useState<boolean>(false);

  const animCurrentRef = useRef<number>(0);
  const animTargetRef = useRef<number>(100);
  const animRafRef = useRef<number | null>(null);
  const animModeRef = useRef<'tween' | 'scrub'>('tween');
  const tweenStartTimeRef = useRef<number>(0);
  const tweenFromRef = useRef<number>(0);
  const tweenToRef = useRef<number>(100);

  // Unified continuous 3D orbital angle accumulator (0..100 -> 0°..360°)
  const angleRef = useRef<number>(currentSlide.animation?.pdfKeyframe ?? 38);

  const currentPlaybackMode: PlaybackMode =
    currentSlide.animation?.playbackMode ??
    (currentSlide.animation?.loopActive ? 'loop' : 'auto');
  const stepCheckpoints = useMemo(() => getSlideStepCheckpoints(currentSlide), [currentSlide]);
  const currentStepIdx = useMemo(
    () => getStepIndexForProgress(stepCheckpoints, targetProgress),
    [stepCheckpoints, targetProgress]
  );

  const stopAnimLoop = useCallback(() => {
    if (animRafRef.current !== null) {
      cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
    }
  }, []);

  const animateBetween = useCallback(
    (from: number, to: number, animCfg?: SlideAnimationConfig, durationOverrideMs?: number) => {
      const cfg: SlideAnimationConfig = {
        ...DEFAULT_SLIDE_ANIMATION,
        ...(animCfg ?? {}),
      };

      stopAnimLoop();

      const rawDurationMs =
        durationOverrideMs !== undefined ? durationOverrideMs : cfg.durationSec * 1000;
      const durationMs = Number.isFinite(rawDurationMs) ? Math.max(0, rawDurationMs) : 0;

      if (cfg.curve === 'none' || Math.abs(to - from) < 0.05 || durationMs <= 16) {
        animModeRef.current = 'scrub';
        animCurrentRef.current = to;
        animTargetRef.current = to;
        setAnimProgress(to);
        setTargetProgress(to);
        return;
      }

      animModeRef.current = 'tween';
      tweenFromRef.current = from;
      tweenToRef.current = to;
      animCurrentRef.current = from;
      animTargetRef.current = to;
      setAnimProgress(from);
      setTargetProgress(to);
      tweenStartTimeRef.current = performance.now();

      const step = (now: number) => {
        if (animModeRef.current !== 'tween') return;
        const elapsed = now - tweenStartTimeRef.current;
        const rawT = Math.min(1, elapsed / durationMs);
        const eased = evaluateAnimationCurve(rawT, cfg.curve);
        const value = tweenFromRef.current + (tweenToRef.current - tweenFromRef.current) * eased;

        animCurrentRef.current = value;
        setAnimProgress(value);

        if (rawT < 1) {
          animRafRef.current = requestAnimationFrame(step);
        } else {
          animCurrentRef.current = tweenToRef.current;
          setAnimProgress(tweenToRef.current);
          animRafRef.current = null;
        }
      };

      animRafRef.current = requestAnimationFrame(step);
    },
    [stopAnimLoop]
  );

  const startSlidePlayback = useCallback(
    (slide: Slide, entryMode: 'forward' | 'backward' | 'direct' = 'forward') => {
      const cfg: SlideAnimationConfig = {
        ...DEFAULT_SLIDE_ANIMATION,
        ...(slide.animation ?? {}),
      };
      const mode: PlaybackMode = cfg.playbackMode ?? (cfg.loopActive ? 'loop' : 'auto');
      setIsInspectingKeyframe(false);

      if (mode === 'loop') {
        stopAnimLoop();
        const startAngle = cfg.pdfKeyframe ?? 38;
        angleRef.current = startAngle;
        setLiveLoopPhase(startAngle);
        animCurrentRef.current = startAngle;
        animTargetRef.current = startAngle;
        setAnimProgress(startAngle);
        setTargetProgress(startAngle);
        return;
      }

      // Going backward or jumping directly via Ctrl+Arrow / Ctrl+Wheel ALWAYS lands at 100%
      // so the presenter immediately sees the complete slide instead of a blank 0% state.
      if (entryMode === 'backward' || entryMode === 'direct') {
        stopAnimLoop();
        animModeRef.current = 'scrub';
        animCurrentRef.current = 100;
        animTargetRef.current = 100;
        setAnimProgress(100);
        setTargetProgress(100);
        return;
      }

      if (mode === 'step-by-step') {
        const checkpoints = getSlideStepCheckpoints(slide);
        // Start cleanly at 0% (first checkpoint) so forward stepping walks 0% -> 33% -> 66% -> 100%
        const firstStop = checkpoints[0] ?? 0;
        stopAnimLoop();
        animModeRef.current = 'scrub';
        animCurrentRef.current = firstStop;
        animTargetRef.current = firstStop;
        setAnimProgress(firstStop);
        setTargetProgress(firstStop);
        return;
      }

      // 'auto' forward entrance
      animateBetween(0, 100, cfg);
    },
    [animateBetween, stopAnimLoop]
  );

  const scrubToTarget = useCallback(
    (nextTargetOrUpdater: number | ((prevTarget: number) => number)) => {
      const base =
        currentPlaybackMode === 'loop' && !isInspectingKeyframe
          ? angleRef.current
          : animTargetRef.current;

      const computed =
        typeof nextTargetOrUpdater === 'function'
          ? nextTargetOrUpdater(base)
          : nextTargetOrUpdater;
      const clamped = Math.max(0, Math.min(100, Math.round(computed)));

      if (currentPlaybackMode === 'loop') {
        setIsInspectingKeyframe(true);
        angleRef.current = clamped;
        setLiveLoopPhase(clamped);
      }

      animTargetRef.current = clamped;
      setTargetProgress(clamped);

      if (animModeRef.current === 'tween') {
        stopAnimLoop();
        animModeRef.current = 'scrub';
      }

      if (animRafRef.current === null) {
        const dampTick = () => {
          const diff = animTargetRef.current - animCurrentRef.current;
          if (Math.abs(diff) < 0.06) {
            animCurrentRef.current = animTargetRef.current;
            setAnimProgress(animTargetRef.current);
            if (currentPlaybackMode === 'loop') {
              angleRef.current = animTargetRef.current;
              setLiveLoopPhase(animTargetRef.current);
            }
            animRafRef.current = null;
            return;
          }
          animCurrentRef.current += diff * 0.28;
          setAnimProgress(animCurrentRef.current);
          if (currentPlaybackMode === 'loop') {
            angleRef.current = animCurrentRef.current;
            setLiveLoopPhase(animCurrentRef.current);
          }
          animRafRef.current = requestAnimationFrame(dampTick);
        };
        animRafRef.current = requestAnimationFrame(dampTick);
      }
    },
    [currentPlaybackMode, isInspectingKeyframe, stopAnimLoop]
  );

  useEffect(() => {
    if (viewMode === 'present') {
      // Strictly passive slave: do not run a local 0% -> 100% entrance timer on mount.
      stopAnimLoop();
      return () => stopAnimLoop();
    }
    startSlidePlayback(currentSlide);
    return () => stopAnimLoop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Local 3D continuous loop rotation runs freely in both Admin and ?view=present
  // Driven directly by currentSlide.animation.durationSec (default 5.0s per full cycle, unrestricted > 4s).
  const isLoopRunning = currentPlaybackMode === 'loop' && !isInspectingKeyframe;
  const loopDurationSec = Math.max(
    0.5,
    currentSlide.animation?.durationSec ?? DEFAULT_AUTO_LOOP_DURATION_SEC
  );
  useEffect(() => {
    if (!isLoopRunning) return;

    let rafId: number;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dtSec = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      angleRef.current = (angleRef.current + (dtSec / loopDurationSec) * 100) % 100;
      setLiveLoopPhase(angleRef.current);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isLoopRunning, currentSlide.id, loopDurationSec]);

  useEffect(() => {
    setSelectedElementId(null);
    setMultiSelectedIds([]);
    setCroppingElementId(null);
    setQaHoverState(null);
  }, [currentSlide.id]);

  useEffect(() => {
    if (!editModeOpen) {
      setQaHoverState(null);
    }
  }, [editModeOpen]);

  useEffect(() => {
    if (croppingElementId && croppingElementId !== selectedElementId) {
      setCroppingElementId(null);
    }
  }, [selectedElementId, croppingElementId]);

  useEffect(() => {
    if (viewMode === 'present') return;
    saveCustomLibrary(customLibraryItems);
  }, [viewMode, customLibraryItems]);

  useEffect(() => {
    if (viewMode === 'present') return;
    saveManimLibrary(manimClips);
  }, [viewMode, manimClips]);

  // ============================================================================
  // VECTOR DRAWING, SHAPES, FAVORITE COLORS, PINNED DEFAULTS & DUAL UNDO/REDO
  // ============================================================================
  const initialDrawPrefsRef = useRef<DefaultDrawPrefs | null>(null);
  if (initialDrawPrefsRef.current === null) {
    initialDrawPrefsRef.current = loadInitialDefaultDrawPrefs();
  }
  const initialDrawPrefs = initialDrawPrefsRef.current;

  const [defaultDrawingTool, setDefaultDrawingTool] = useState<'pen' | 'laser' | null>(
    initialDrawPrefs.defaultTool
  );
  const [favoritePenPrimary, setFavoritePenPrimary] = useState<ActiveStrokeStyle>(
    initialDrawPrefs.favoritePenPrimary
  );
  const [favoritePenSecondary, setFavoritePenSecondary] = useState<ActiveStrokeStyle>(
    initialDrawPrefs.favoritePenSecondary
  );
  const [penSmoothing, setPenSmoothing] = useState<number>(initialDrawPrefs.penSmoothing);
  const [defaultToast, setDefaultToast] = useState<string | null>(null);
  const defaultToastTimerRef = useRef<number | null>(null);

  const [activeTool, setActiveTool] = useState<DrawingTool>(() =>
    viewMode === 'present' ? 'none' : initialDrawPrefs.defaultTool ?? 'none'
  );
  const [penColor, setPenColor] = useState<string>(() =>
    init.theme === 'dark' ? DEFAULT_DARK_PEN_COLOR : DEFAULT_LIGHT_PEN_COLOR
  );
  const [penWidth, setPenWidth] = useState<number>(3.5);
  const [penOpacityByStyle, setPenOpacityByStyle] = useState<PenOpacityByStyle>(
    initialDrawPrefs.penOpacityByStyle
  );
  const [penStyle, setPenStyle] = useState<ActiveStrokeStyle>(
    initialDrawPrefs.favoritePenPrimary
  );
  const penOpacity = penOpacityByStyle[penStyle] ?? 1;
  const handleSelectPenOpacity = useCallback((nextOpacity: number) => {
    const clamped = clampPenOpacity(nextOpacity);
    const activeStyle = penStyleRef.current;
    setPenOpacityByStyle((prev) =>
      Math.abs((prev[activeStyle] ?? 1) - clamped) < 0.001
        ? prev
        : { ...prev, [activeStyle]: clamped }
    );
  }, []);
  const [drawingShape, setDrawingShape] = useState<DrawingShape>('freehand');
  const lastSyncedPenSigRef = useRef<string>(
    buildPenSyncSignature({
      activeTool,
      drawingShape,
      penStyle,
      penColor,
      penWidth,
      penOpacity,
      penOpacityByStyle,
      penSmoothing,
      favoritePenPrimary,
      favoritePenSecondary,
      shortcuts,
    })
  );
  const [favoriteColors, setFavoriteColors] = useState<string[]>(loadInitialFavoriteColors);
  const [strokesBySlide, setStrokesBySlide] = useState<Record<string, Stroke[]>>({});

  // Slide-anchored adaptable Whiteboard Overlay state (isolated from slide strokes & history)
  const [whiteboardActive, setWhiteboardActive] = useState<boolean>(false);
  const [whiteboardAutoSave, setWhiteboardAutoSave] = useState<boolean>(
    loadInitialWhiteboardAutoSave
  );
  const [whiteboardsBySlide, setWhiteboardsBySlide] = useState<
    Record<string, WhiteboardSheet[]>
  >(loadInitialWhiteboardSheets);
  const [whiteboardPageIndexBySlide, setWhiteboardPageIndexBySlide] = useState<
    Record<string, number>
  >({});
  const [whiteboardHistoryBySheetId, setWhiteboardHistoryBySheetId] = useState<
    Record<string, { past: Stroke[][]; future: Stroke[][] }>
  >({});
  const [slaveWhiteboardStrokes, setSlaveWhiteboardStrokes] = useState<Stroke[]>([]);

  // Synchronized 2D virtual camera (1.0x .. 4.0x) + Space pan hold state
  const [camera, setCamera] = useState<CameraState>(DEFAULT_CAMERA);
  const [cameraSmooth, setCameraSmooth] = useState<boolean>(false);
  const [spacePanActive, setSpacePanActive] = useState<boolean>(false);

  const [drawingHistoryBySlide, setDrawingHistoryBySlide] = useState<
    Record<string, { past: Stroke[][]; future: Stroke[][] }>
  >({});
  const lastEraseHistoryRef = useRef<number>(0);

  const [editHistory, setEditHistory] = useState<{ past: Deck[][]; future: Deck[][] }>({
    past: [],
    future: [],
  });
  const lastEditSnapshotRef = useRef<number>(0);

  const isResizingRef = useRef(false);
  const lastWheelNavRef = useRef(0);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Non-volatile disk hydration on startup: compares updatedAt between .kroma-data/session.json
  // and localStorage, keeping whichever is newer without overwriting or emitting DECK_SYNC.
  const persistPayloadToDisk = useCallback((payload: DiskSessionPayload) => {
    void fetch('/api/storage/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {
      // Ignore offline/preview server errors gracefully; localStorage remains active
    });
  }, []);

  useEffect(() => {
    if (viewMode === 'present') {
      diskHydratedRef.current = true;
      setDiskHydrated(true);
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch('/api/storage/session', { cache: 'no-store' });
        if (!res.ok) throw new Error('Disk storage unavailable');
        const json = (await res.json()) as {
          ok?: boolean;
          exists?: boolean;
          data?: Partial<DiskSessionPayload> | null;
        };
        if (cancelled) return;

        const disk = json.exists && json.data && Array.isArray(json.data.decks) && json.data.decks.length > 0
          ? json.data
          : null;
        const localHasData = hasLocalSavedSessionRef.current;
        const localTs = localSessionUpdatedAtRef.current;
        const diskTs =
          disk && typeof disk.updatedAt === 'number' && Number.isFinite(disk.updatedAt)
            ? disk.updatedAt
            : disk
              ? 1
              : 0;

        if (disk && (!localHasData || diskTs > localTs)) {
          const hydratedDecks = hydrateDecks(disk.decks as Deck[]);
          const activeD =
            hydratedDecks.find((d) => d.id === disk.activeDeckId) ?? hydratedDecks[0];
          const safeIdx =
            typeof disk.activeSlideIndex === 'number'
              ? Math.max(0, Math.min(activeD.slides.length - 1, disk.activeSlideIndex))
              : 0;
          const activeS = activeD.slides[safeIdx];
          const nextTheme: ThemeMode =
            activeS?.theme ??
            activeD.defaultTheme ??
            (disk.theme === 'light' ? 'light' : 'dark');
          const nextVariant: StyleVariant =
            activeS?.variant ?? disk.variant ?? activeD.defaultVariant ?? 'standard';
          const nextIdentity: ProjectIdentity =
            activeS?.identity ?? disk.identity ?? activeD.defaultIdentity ?? 'core-cs';
          const nextSplit =
            typeof disk.splitPercent === 'number'
              ? Math.max(24, Math.min(52, disk.splitPercent))
              : 34;
          const nextLaser =
            typeof disk.laserDurationSec === 'number' &&
            Number.isFinite(disk.laserDurationSec) &&
            disk.laserDurationSec > 0
              ? disk.laserDurationSec
              : 2;

          lastSyncedDecksRef.current = hydratedDecks;
          lastSyncedNavSigRef.current = buildNavSyncSignature({
            activeDeckId: activeD.id,
            activeSlideIndex: safeIdx,
            theme: nextTheme,
            variant: nextVariant,
            identity: nextIdentity,
            laserDurationSec: nextLaser,
            whiteboardActive: whiteboardActiveRef.current,
          });
          suppressDiskSaveRef.current = true;
          localSessionUpdatedAtRef.current = diskTs;
          hasLocalSavedSessionRef.current = true;

          setDecks(hydratedDecks);
          setActiveDeckId(activeD.id);
          setActiveSlideIndex(safeIdx);
          setTheme(nextTheme);
          setVariant(nextVariant);
          setIdentity(nextIdentity);
          setSplitPercent(nextSplit);
          setLaserDurationSec(nextLaser);

          if (Array.isArray(disk.courses) && disk.courses.length > 0) {
            const validCourses = disk.courses.filter(
              (c) => c && typeof c.id === 'string' && typeof c.name === 'string'
            );
            if (validCourses.length > 0) setCourses(validCourses);
          }
          if (disk.whiteboardsBySlide && typeof disk.whiteboardsBySlide === 'object') {
            setWhiteboardsBySlide(parseSavedWhiteboardSheets(disk.whiteboardsBySlide));
          }
          if (Array.isArray(disk.favoriteColors) && disk.favoriteColors.length > 0) {
            const validColors = disk.favoriteColors.filter(
              (c) => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c.trim())
            );
            if (validColors.length > 0) setFavoriteColors(validColors);
          }
          if (disk.shortcuts && typeof disk.shortcuts === 'object') {
            setShortcuts((prev) => ({ ...prev, ...disk.shortcuts }));
          }

          try {
            const localMirror: PersistedSession = {
              decks: hydratedDecks,
              activeDeckId: activeD.id,
              activeSlideIndex: safeIdx,
              theme: nextTheme,
              variant: nextVariant,
              identity: nextIdentity,
              splitPercent: nextSplit,
              laserDurationSec: nextLaser,
              updatedAt: diskTs,
            };
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(localMirror));
          } catch {
            // Ignore quota errors
          }
        } else if (localHasData && (!disk || localTs > diskTs)) {
          const seedTs = localTs > 1 ? localTs : Date.now();
          localSessionUpdatedAtRef.current = seedTs;
          const savedOnly: Record<string, WhiteboardSheet[]> = {};
          for (const [sId, sheets] of Object.entries(whiteboardsBySlideRef.current)) {
            const persistedSheets = sheets.filter((s) => s.saved && s.strokes.length > 0);
            if (persistedSheets.length > 0) savedOnly[sId] = persistedSheets;
          }
          persistPayloadToDisk({
            decks: decksRef.current,
            activeDeckId: activeDeckIdRef.current,
            activeSlideIndex: activeSlideIndexRef.current,
            theme: themeRef.current,
            variant,
            identity,
            splitPercent,
            laserDurationSec,
            courses,
            whiteboardsBySlide: savedOnly,
            favoriteColors,
            shortcuts: shortcutsRef.current,
            updatedAt: seedTs,
          });
        }
      } catch {
        // Disk endpoint unavailable; proceed with browser localStorage seamlessly
      } finally {
        if (!cancelled) {
          diskHydratedRef.current = true;
          setDiskHydrated(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // Run strictly once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode]);

  useEffect(() => {
    if (viewMode === 'present' || !diskHydrated) return;
    if (!hasMountedDiskSaveRef.current) {
      hasMountedDiskSaveRef.current = true;
      suppressDiskSaveRef.current = false;
      return;
    }
    if (suppressDiskSaveRef.current) {
      suppressDiskSaveRef.current = false;
      return;
    }

    const now = Date.now();
    localSessionUpdatedAtRef.current = now;
    hasLocalSavedSessionRef.current = true;

    const savedOnlyWhiteboards: Record<string, WhiteboardSheet[]> = {};
    for (const [slideId, sheets] of Object.entries(whiteboardsBySlide)) {
      const persistedSheets = sheets.filter((s) => s.saved && s.strokes.length > 0);
      if (persistedSheets.length > 0) {
        savedOnlyWhiteboards[slideId] = persistedSheets;
      }
    }

    try {
      const payload: PersistedSession = {
        decks,
        activeDeckId: activeDeck.id,
        activeSlideIndex: safeIndex,
        theme,
        variant,
        identity,
        splitPercent,
        laserDurationSec,
        updatedAt: now,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors safely
    }

    if (diskSaveTimerRef.current !== null) {
      window.clearTimeout(diskSaveTimerRef.current);
    }
    diskSaveTimerRef.current = window.setTimeout(() => {
      diskSaveTimerRef.current = null;
      persistPayloadToDisk({
        decks,
        activeDeckId: activeDeck.id,
        activeSlideIndex: safeIndex,
        theme,
        variant,
        identity,
        splitPercent,
        laserDurationSec,
        courses,
        whiteboardsBySlide: savedOnlyWhiteboards,
        favoriteColors,
        shortcuts,
        updatedAt: now,
      });
    }, 450);

    return () => {
      if (diskSaveTimerRef.current !== null) {
        window.clearTimeout(diskSaveTimerRef.current);
        diskSaveTimerRef.current = null;
      }
    };
  }, [
    viewMode,
    diskHydrated,
    decks,
    activeDeck.id,
    safeIndex,
    theme,
    variant,
    identity,
    splitPercent,
    laserDurationSec,
    courses,
    whiteboardsBySlide,
    favoriteColors,
    shortcuts,
    persistPayloadToDisk,
  ]);

  useEffect(() => {
    try {
      window.localStorage.setItem(EXPERIMENTS_STORAGE_KEY, JSON.stringify(experiments));
    } catch {
      // Ignore storage quota errors safely
    }
  }, [experiments]);

  useEffect(() => {
    if (viewMode === 'present' || !diskHydrated) return;
    try {
      window.localStorage.setItem(COURSES_STORAGE_KEY, JSON.stringify(courses));
    } catch {
      // Ignore storage quota errors safely
    }
  }, [viewMode, diskHydrated, courses]);

  useEffect(() => {
    if (!diskHydrated) return;
    try {
      window.localStorage.setItem(FAVORITE_COLORS_STORAGE_KEY, JSON.stringify(favoriteColors));
    } catch {
      // Ignore storage quota errors safely
    }
  }, [diskHydrated, favoriteColors]);

  useEffect(() => {
    if (viewMode === 'present') return;
    try {
      const payload: DefaultDrawPrefs = {
        defaultTool: defaultDrawingTool,
        favoritePenPrimary,
        favoritePenSecondary,
        penSmoothing,
        penOpacityByStyle,
      };
      window.localStorage.setItem(DEFAULT_DRAW_PREFS_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors safely
    }
  }, [
    viewMode,
    defaultDrawingTool,
    favoritePenPrimary,
    favoritePenSecondary,
    penSmoothing,
    penOpacityByStyle,
  ]);

  useEffect(() => {
    if (viewMode === 'present' || !diskHydrated) return;
    saveShortcuts(shortcuts);
  }, [viewMode, diskHydrated, shortcuts]);

  useEffect(() => {
    if (viewMode === 'present') return;
    try {
      window.localStorage.setItem(WHITEBOARD_MODE_STORAGE_KEY, String(whiteboardAutoSave));
    } catch {
      // Ignore storage quota errors safely
    }
  }, [viewMode, whiteboardAutoSave]);

  useEffect(() => {
    if (viewMode === 'present' || !diskHydrated) return;
    try {
      const savedOnly: Record<string, WhiteboardSheet[]> = {};
      for (const [slideId, sheets] of Object.entries(whiteboardsBySlide)) {
        const persistedSheets = sheets.filter((s) => s.saved && s.strokes.length > 0);
        if (persistedSheets.length > 0) {
          savedOnly[slideId] = persistedSheets;
        }
      }
      window.localStorage.setItem(WHITEBOARD_SHEETS_STORAGE_KEY, JSON.stringify(savedOnly));
    } catch {
      // Ignore storage quota errors safely
    }
  }, [viewMode, diskHydrated, whiteboardsBySlide]);

  useEffect(() => {
    return () => {
      if (defaultToastTimerRef.current !== null) {
        window.clearTimeout(defaultToastTimerRef.current);
      }
    };
  }, []);

  const showDefaultPinnedToast = useCallback((message = 'Establecido como predeterminado') => {
    setDefaultToast(message);
    if (defaultToastTimerRef.current !== null) {
      window.clearTimeout(defaultToastTimerRef.current);
    }
    defaultToastTimerRef.current = window.setTimeout(() => {
      setDefaultToast(null);
      defaultToastTimerRef.current = null;
    }, 2200);
  }, []);

  const handleSelectTool = useCallback(
    (nextTool: DrawingTool) => {
      setActiveTool((prev) => {
        if (nextTool === 'pen' && prev !== 'pen') {
          setPenStyle(favoritePenPrimary);
        }
        return nextTool;
      });
    },
    [favoritePenPrimary]
  );

  const handleSetDefaultDrawingTool = useCallback(
    (tool: 'pen' | 'laser') => {
      setDefaultDrawingTool(tool);
      setActiveTool(tool);
      if (tool === 'pen') {
        setPenStyle(favoritePenPrimary);
      }
      showDefaultPinnedToast();
    },
    [favoritePenPrimary, showDefaultPinnedToast]
  );

  const handleSetFavoritePenPrimary = useCallback(
    (style: ActiveStrokeStyle) => {
      setFavoritePenPrimary(style);
      setPenStyle(style);
      showDefaultPinnedToast('Favorito 1 (★) actualizado');
    },
    [showDefaultPinnedToast]
  );

  const handleSetFavoritePenSecondary = useCallback(
    (style: ActiveStrokeStyle) => {
      setFavoritePenSecondary(style);
      showDefaultPinnedToast('Favorito 2 (☆) actualizado');
    },
    [showDefaultPinnedToast]
  );

  const handleSelectPenStyle = useCallback((style: StrokeStyle) => {
    setPenStyle(normalizeActiveStrokeStyle(style));
  }, []);

  const decksRef = useRef<Deck[]>(decks);
  decksRef.current = decks;
  const currentSlideRef = useRef<Slide>(currentSlide);
  currentSlideRef.current = currentSlide;
  activeDeckIdRef.current = activeDeck.id;
  activeSlideIndexRef.current = safeIndex;
  const themeRef = useRef<ThemeMode>(theme);
  themeRef.current = theme;
  const themeApplyScopeRef = useRef<'deck' | 'slide'>(themeApplyScope);
  themeApplyScopeRef.current = themeApplyScope;
  const shortcutsRef = useRef<ShortcutConfig>(shortcuts);
  shortcutsRef.current = shortcuts;
  const favoritePenPrimaryRef = useRef<ActiveStrokeStyle>(favoritePenPrimary);
  favoritePenPrimaryRef.current = favoritePenPrimary;
  const favoritePenSecondaryRef = useRef<ActiveStrokeStyle>(favoritePenSecondary);
  favoritePenSecondaryRef.current = favoritePenSecondary;
  const activeToolRef = useRef<DrawingTool>(activeTool);
  activeToolRef.current = activeTool;
  const penStyleRef = useRef<ActiveStrokeStyle>(penStyle);
  penStyleRef.current = penStyle;
  const penColorRef = useRef<string>(penColor);
  penColorRef.current = penColor;
  const penWidthRef = useRef<number>(penWidth);
  penWidthRef.current = penWidth;
  const penOpacityByStyleRef = useRef<PenOpacityByStyle>(penOpacityByStyle);
  penOpacityByStyleRef.current = penOpacityByStyle;
  const penSmoothingRef = useRef<number>(penSmoothing);
  penSmoothingRef.current = penSmoothing;
  const drawingShapeRef = useRef<DrawingShape>(drawingShape);
  drawingShapeRef.current = drawingShape;
  const cameraRef = useRef<CameraState>(camera);
  cameraRef.current = camera;
  const editHistoryRef = useRef(editHistory);
  editHistoryRef.current = editHistory;
  const drawingHistoryRef = useRef(drawingHistoryBySlide);
  drawingHistoryRef.current = drawingHistoryBySlide;
  const strokesBySlideRef = useRef(strokesBySlide);
  strokesBySlideRef.current = strokesBySlide;
  const currentSlideWbSheets = whiteboardsBySlide[currentSlide.id] ?? [];
  const safeWbPageIndex =
    currentSlideWbSheets.length > 0
      ? Math.max(
          0,
          Math.min(
            currentSlideWbSheets.length - 1,
            whiteboardPageIndexBySlide[currentSlide.id] ?? 0
          )
        )
      : 0;
  const activeWbSheet = currentSlideWbSheets[safeWbPageIndex] ?? null;
  const whiteboardCurrentSheetSaved = activeWbSheet
    ? activeWbSheet.saved
    : whiteboardAutoSave;

  const whiteboardActiveRef = useRef<boolean>(whiteboardActive);
  whiteboardActiveRef.current = whiteboardActive;
  const whiteboardAutoSaveRef = useRef<boolean>(whiteboardAutoSave);
  whiteboardAutoSaveRef.current = whiteboardAutoSave;
  const whiteboardsBySlideRef = useRef<Record<string, WhiteboardSheet[]>>(whiteboardsBySlide);
  whiteboardsBySlideRef.current = whiteboardsBySlide;
  const whiteboardPageIndexBySlideRef = useRef<Record<string, number>>(
    whiteboardPageIndexBySlide
  );
  whiteboardPageIndexBySlideRef.current = whiteboardPageIndexBySlide;
  const whiteboardHistoryRef = useRef(whiteboardHistoryBySheetId);
  whiteboardHistoryRef.current = whiteboardHistoryBySheetId;

  const applyThemeWithInk = useCallback((nextTheme: ThemeMode) => {
    setTheme(nextTheme);
    setPenColor((curr) => {
      if (
        curr.toLowerCase() === DEFAULT_DARK_PEN_COLOR.toLowerCase() ||
        curr.toLowerCase() === DEFAULT_LIGHT_PEN_COLOR.toLowerCase()
      ) {
        return nextTheme === 'dark' ? DEFAULT_DARK_PEN_COLOR : DEFAULT_LIGHT_PEN_COLOR;
      }
      return curr;
    });
  }, []);

  const recordEditHistory = useCallback((snapshotDecks: Deck[], coalesceMs = 0) => {
    const now = performance.now();
    if (coalesceMs > 0 && now - lastEditSnapshotRef.current < coalesceMs) {
      return;
    }
    lastEditSnapshotRef.current = now;
    const cloned = JSON.parse(JSON.stringify(snapshotDecks)) as Deck[];
    setEditHistory((prev) => ({
      past: [...prev.past.slice(-(MAX_UNDO_HISTORY - 1)), cloned],
      future: [],
    }));
  }, []);

  const handleUndoEdit = useCallback(() => {
    const hist = editHistoryRef.current;
    if (hist.past.length === 0) return;
    const previousDecks = hist.past[hist.past.length - 1];
    const currentSnapshot = JSON.parse(JSON.stringify(decksRef.current)) as Deck[];

    setEditHistory({
      past: hist.past.slice(0, -1),
      future: [currentSnapshot, ...hist.future.slice(0, MAX_UNDO_HISTORY - 1)],
    });
    setDecks(previousDecks);
    const matchedDeck = previousDecks.find((d) => d.id === activeDeckId) ?? previousDecks[0];
    if (matchedDeck) {
      if (matchedDeck.id !== activeDeckId) {
        setActiveDeckId(matchedDeck.id);
      }
      setActiveSlideIndex((idx) => Math.max(0, Math.min(matchedDeck.slides.length - 1, idx)));
    }
  }, [activeDeckId]);

  const handleRedoEdit = useCallback(() => {
    const hist = editHistoryRef.current;
    if (hist.future.length === 0) return;
    const nextDecks = hist.future[0];
    const currentSnapshot = JSON.parse(JSON.stringify(decksRef.current)) as Deck[];

    setEditHistory({
      past: [...hist.past.slice(-(MAX_UNDO_HISTORY - 1)), currentSnapshot],
      future: hist.future.slice(1),
    });
    setDecks(nextDecks);
    const matchedDeck = nextDecks.find((d) => d.id === activeDeckId) ?? nextDecks[0];
    if (matchedDeck) {
      if (matchedDeck.id !== activeDeckId) {
        setActiveDeckId(matchedDeck.id);
      }
      setActiveSlideIndex((idx) => Math.max(0, Math.min(matchedDeck.slides.length - 1, idx)));
    }
  }, [activeDeckId]);

  const pushDrawingHistorySnapshot = useCallback((slideId: string, prevStrokes: Stroke[]) => {
    setDrawingHistoryBySlide((hist) => {
      const entry = hist[slideId] ?? { past: [], future: [] };
      return {
        ...hist,
        [slideId]: {
          past: [...entry.past.slice(-(MAX_UNDO_HISTORY - 1)), prevStrokes],
          future: [],
        },
      };
    });
  }, []);

  const pushWhiteboardHistorySnapshot = useCallback((sheetId: string, prevStrokes: Stroke[]) => {
    setWhiteboardHistoryBySheetId((hist) => {
      const entry = hist[sheetId] ?? { past: [], future: [] };
      return {
        ...hist,
        [sheetId]: {
          past: [...entry.past.slice(-(MAX_UNDO_HISTORY - 1)), prevStrokes],
          future: [],
        },
      };
    });
  }, []);

  const handleUndoDrawing = useCallback(() => {
    if (whiteboardActiveRef.current) {
      const slideId = currentSlideRef.current.id;
      if (viewMode === 'present') {
        const sheetKey = '__present_wb__';
        const entry = whiteboardHistoryRef.current[sheetKey];
        if (!entry || entry.past.length === 0) return;
        const prevStrokes = entry.past[entry.past.length - 1];
        const current = slaveWhiteboardStrokesRef.current;
        slaveWhiteboardStrokesRef.current = prevStrokes;
        setSlaveWhiteboardStrokes(prevStrokes);
        setWhiteboardHistoryBySheetId((prev) => ({
          ...prev,
          [sheetKey]: {
            past: entry.past.slice(0, -1),
            future: [current, ...entry.future.slice(0, MAX_UNDO_HISTORY - 1)],
          },
        }));
        broadcastStrokesSync(slideId, prevStrokes, true);
        return;
      }
      const sheets = whiteboardsBySlideRef.current[slideId] ?? [];
      const rawIdx = whiteboardPageIndexBySlideRef.current[slideId] ?? 0;
      const idx = sheets.length > 0 ? Math.max(0, Math.min(sheets.length - 1, rawIdx)) : 0;
      const activeSheet = sheets[idx];
      if (!activeSheet) return;
      const entry = whiteboardHistoryRef.current[activeSheet.id];
      if (!entry || entry.past.length === 0) return;
      const prevStrokes = entry.past[entry.past.length - 1];
      const current = activeSheet.strokes;

      setWhiteboardsBySlide((map) => ({
        ...map,
        [slideId]: (map[slideId] ?? []).map((sheet) =>
          sheet.id === activeSheet.id ? { ...sheet, strokes: prevStrokes } : sheet
        ),
      }));
      setWhiteboardHistoryBySheetId((prev) => ({
        ...prev,
        [activeSheet.id]: {
          past: entry.past.slice(0, -1),
          future: [current, ...entry.future.slice(0, MAX_UNDO_HISTORY - 1)],
        },
      }));
      broadcastStrokesSync(slideId, prevStrokes, true);
      return;
    }

    const slideId = currentSlideRef.current.id;
    const hist = drawingHistoryRef.current;
    const entry = hist[slideId];
    if (!entry || entry.past.length === 0) return;
    const prevStrokes = entry.past[entry.past.length - 1];
    const current = strokesBySlideRef.current[slideId] ?? [];

    setStrokesBySlide((map) => ({ ...map, [slideId]: prevStrokes }));
    setDrawingHistoryBySlide((prev) => ({
      ...prev,
      [slideId]: {
        past: entry.past.slice(0, -1),
        future: [current, ...entry.future.slice(0, MAX_UNDO_HISTORY - 1)],
      },
    }));
    broadcastStrokesSync(slideId, prevStrokes, false);
  }, [viewMode, broadcastStrokesSync]);

  const handleRedoDrawing = useCallback(() => {
    if (whiteboardActiveRef.current) {
      const slideId = currentSlideRef.current.id;
      if (viewMode === 'present') {
        const sheetKey = '__present_wb__';
        const entry = whiteboardHistoryRef.current[sheetKey];
        if (!entry || entry.future.length === 0) return;
        const nextStrokes = entry.future[0];
        const current = slaveWhiteboardStrokesRef.current;
        slaveWhiteboardStrokesRef.current = nextStrokes;
        setSlaveWhiteboardStrokes(nextStrokes);
        setWhiteboardHistoryBySheetId((prev) => ({
          ...prev,
          [sheetKey]: {
            past: [...entry.past.slice(-(MAX_UNDO_HISTORY - 1)), current],
            future: entry.future.slice(1),
          },
        }));
        broadcastStrokesSync(slideId, nextStrokes, true);
        return;
      }
      const sheets = whiteboardsBySlideRef.current[slideId] ?? [];
      const rawIdx = whiteboardPageIndexBySlideRef.current[slideId] ?? 0;
      const idx = sheets.length > 0 ? Math.max(0, Math.min(sheets.length - 1, rawIdx)) : 0;
      const activeSheet = sheets[idx];
      if (!activeSheet) return;
      const entry = whiteboardHistoryRef.current[activeSheet.id];
      if (!entry || entry.future.length === 0) return;
      const nextStrokes = entry.future[0];
      const current = activeSheet.strokes;

      setWhiteboardsBySlide((map) => ({
        ...map,
        [slideId]: (map[slideId] ?? []).map((sheet) =>
          sheet.id === activeSheet.id ? { ...sheet, strokes: nextStrokes } : sheet
        ),
      }));
      setWhiteboardHistoryBySheetId((prev) => ({
        ...prev,
        [activeSheet.id]: {
          past: [...entry.past.slice(-(MAX_UNDO_HISTORY - 1)), current],
          future: entry.future.slice(1),
        },
      }));
      broadcastStrokesSync(slideId, nextStrokes, true);
      return;
    }

    const slideId = currentSlideRef.current.id;
    const hist = drawingHistoryRef.current;
    const entry = hist[slideId];
    if (!entry || entry.future.length === 0) return;
    const nextStrokes = entry.future[0];
    const current = strokesBySlideRef.current[slideId] ?? [];

    setStrokesBySlide((map) => ({ ...map, [slideId]: nextStrokes }));
    setDrawingHistoryBySlide((prev) => ({
      ...prev,
      [slideId]: {
        past: [...entry.past.slice(-(MAX_UNDO_HISTORY - 1)), current],
        future: entry.future.slice(1),
      },
    }));
    broadcastStrokesSync(slideId, nextStrokes, false);
  }, [viewMode, broadcastStrokesSync]);

  const activeDrawingHist = whiteboardActive
    ? activeWbSheet
      ? whiteboardHistoryBySheetId[activeWbSheet.id]
      : undefined
    : drawingHistoryBySlide[currentSlide.id];
  const canUndoDrawing = Boolean(activeDrawingHist && activeDrawingHist.past.length > 0);
  const canRedoDrawing = Boolean(activeDrawingHist && activeDrawingHist.future.length > 0);
  const canUndoEdit = editHistory.past.length > 0;
  const canRedoEdit = editHistory.future.length > 0;

  const normalizeHexColor = useCallback((raw: string): string | null => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
    if (/^#[0-9a-fA-F]{6}$/.test(withHash)) {
      return withHash.toUpperCase();
    }
    if (/^#[0-9a-fA-F]{3}$/.test(withHash)) {
      const r = withHash[1];
      const g = withHash[2];
      const b = withHash[3];
      return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
    }
    return null;
  }, []);

  const handleAddFavoriteColor = useCallback(
    (color: string) => {
      const normalized = normalizeHexColor(color);
      if (!normalized) return;
      setFavoriteColors((prev) => {
        if (prev.some((c) => c.toLowerCase() === normalized.toLowerCase())) return prev;
        return [...prev, normalized];
      });
    },
    [normalizeHexColor]
  );

  const handleUpdateFavoriteColor = useCallback(
    (index: number, color: string) => {
      const normalized = normalizeHexColor(color);
      if (!normalized) return;
      setFavoriteColors((prev) => prev.map((c, idx) => (idx === index ? normalized : c)));
    },
    [normalizeHexColor]
  );

  const handleRemoveFavoriteColor = useCallback((index: number) => {
    setFavoriteColors((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((_, idx) => idx !== index);
    });
  }, []);

  const handleResetFavoriteColors = useCallback(() => {
    setFavoriteColors([...DEFAULT_FAVORITE_PEN_COLORS]);
  }, []);

  const handleToggleTheme = useCallback(() => {
    const next: ThemeMode = themeRef.current === 'dark' ? 'light' : 'dark';
    applyThemeWithInk(next);
    const targetDeckId = activeDeckIdRef.current;
    const targetSlideId = currentSlideRef.current.id;
    const scope = themeApplyScopeRef.current;

    setDecks((prev) =>
      prev.map((d) => {
        if (d.id !== targetDeckId) return d;
        if (scope === 'slide') {
          return {
            ...d,
            slides: d.slides.map((s) => (s.id === targetSlideId ? { ...s, theme: next } : s)),
          };
        }
        return {
          ...d,
          defaultTheme: next,
          slides: d.slides.map((s) => {
            if (s.theme === undefined) return s;
            const { theme: _removed, ...rest } = s;
            return rest;
          }),
        };
      })
    );
  }, [applyThemeWithInk]);

  const clearTransientLaser = useCallback(() => {
    liveBus.clearTransients();
    safePostSyncMessage({
      type: 'LASER_TICK',
      senderId: senderIdRef.current,
      payload: { clear: true },
    });
  }, [liveBus, safePostSyncMessage]);

  const handleCameraChange = useCallback(
    (next: CameraState, opts: CameraChangeOptions) => {
      const clamped = clampCamera(next);
      cameraRef.current = clamped;
      setCamera(clamped);
      setCameraSmooth(opts.smooth);

      // Bidirectional sync: incoming CAMERA_SYNC updates state directly (never calls handleCameraChange),
      // so emitting from either Admin or ?view=present stays strictly echo-free.
      if (!syncChannelRef.current) return;

      const now = performance.now();
      if (!opts.immediate && now - lastCameraSyncRef.current < 33) {
        return;
      }
      lastCameraSyncRef.current = now;
      safePostSyncMessage({
        type: 'CAMERA_SYNC',
        senderId: senderIdRef.current,
        payload: {
          zoom: clamped.zoom,
          panX: clamped.panX,
          panY: clamped.panY,
          smooth: opts.smooth,
        },
      });
    },
    [safePostSyncMessage]
  );

  const handleZoomStep = useCallback(
    (delta: number) => {
      const next = stepCameraZoom(cameraRef.current, delta);
      handleCameraChange(next, { smooth: true, immediate: true });
    },
    [handleCameraChange]
  );

  const handleResetCamera = useCallback(() => {
    handleCameraChange(DEFAULT_CAMERA, { smooth: true, immediate: true });
  }, [handleCameraChange]);

  // Automatically reset camera to 100% whenever switching slides
  useEffect(() => {
    if (!isDefaultCamera(cameraRef.current)) {
      handleCameraChange(DEFAULT_CAMERA, { smooth: true, immediate: true });
    }
  }, [currentSlide.id, handleCameraChange]);

  const handleToggleWhiteboard = useCallback(() => {
    clearTransientLaser();
    const nextActive = !whiteboardActiveRef.current;
    if (nextActive) {
      if (viewMode !== 'present') {
        const slideId = currentSlideRef.current.id;
        const existing = whiteboardsBySlideRef.current[slideId] ?? [];
        if (existing.length === 0) {
          const freshSheet = createWhiteboardSheet(whiteboardAutoSaveRef.current);
          setWhiteboardsBySlide((prev) => ({
            ...prev,
            [slideId]: [freshSheet],
          }));
          setWhiteboardPageIndexBySlide((prev) => ({ ...prev, [slideId]: 0 }));
          if (isLocalhostOrigin()) {
            broadcastStrokesSync(slideId, [], true);
          }
        } else {
          const rawIdx = whiteboardPageIndexBySlideRef.current[slideId] ?? 0;
          const idx = Math.max(0, Math.min(existing.length - 1, rawIdx));
          const sheetStrokes = existing[idx]?.strokes ?? [];
          if (sheetStrokes.length > 0 || isLocalhostOrigin()) {
            broadcastStrokesSync(slideId, sheetStrokes, true);
          }
        }
        setEditModeOpen(false);
        setFullscreenEditMode(false);
      }
      if (activeToolRef.current === 'none') {
        const autoTool: DrawingTool = defaultDrawingTool ?? 'pen';
        setActiveTool(autoTool);
        if (autoTool === 'pen') {
          setPenStyle(favoritePenPrimary);
        }
      }
    }
    setWhiteboardActive(nextActive);
  }, [viewMode, clearTransientLaser, defaultDrawingTool, favoritePenPrimary, broadcastStrokesSync]);

  const handleAddWhiteboardPage = useCallback(() => {
    clearTransientLaser();
    const slideId = currentSlideRef.current.id;
    const newSheet = createWhiteboardSheet(whiteboardAutoSaveRef.current);
    setWhiteboardsBySlide((prev) => {
      const currentList = prev[slideId] ?? [];
      const nextList = [...currentList, newSheet];
      setWhiteboardPageIndexBySlide((idxMap) => ({
        ...idxMap,
        [slideId]: nextList.length - 1,
      }));
      return { ...prev, [slideId]: nextList };
    });
    broadcastStrokesSync(slideId, [], true);
  }, [clearTransientLaser, broadcastStrokesSync]);

  const handlePrevWhiteboardPage = useCallback(() => {
    clearTransientLaser();
    const slideId = currentSlideRef.current.id;
    const sheets = whiteboardsBySlideRef.current[slideId] ?? [];
    const nextIdx = Math.max(0, (whiteboardPageIndexBySlideRef.current[slideId] ?? 0) - 1);
    setWhiteboardPageIndexBySlide((prev) => ({
      ...prev,
      [slideId]: nextIdx,
    }));
    broadcastStrokesSync(slideId, sheets[nextIdx]?.strokes ?? [], true);
  }, [clearTransientLaser, broadcastStrokesSync]);

  const handleNextWhiteboardPage = useCallback(() => {
    clearTransientLaser();
    const slideId = currentSlideRef.current.id;
    const sheets = whiteboardsBySlideRef.current[slideId] ?? [];
    const count = sheets.length;
    const nextIdx = Math.min(
      Math.max(0, count - 1),
      (whiteboardPageIndexBySlideRef.current[slideId] ?? 0) + 1
    );
    setWhiteboardPageIndexBySlide((prev) => ({
      ...prev,
      [slideId]: nextIdx,
    }));
    broadcastStrokesSync(slideId, sheets[nextIdx]?.strokes ?? [], true);
  }, [clearTransientLaser, broadcastStrokesSync]);

  const handleDeleteWhiteboardPage = useCallback(() => {
    clearTransientLaser();
    const slideId = currentSlideRef.current.id;
    const currentList = whiteboardsBySlideRef.current[slideId] ?? [];
    if (currentList.length === 0) {
      setWhiteboardActive(false);
      return;
    }
    const rawIdx = whiteboardPageIndexBySlideRef.current[slideId] ?? 0;
    const idx = Math.max(0, Math.min(currentList.length - 1, rawIdx));
    const removed = currentList[idx];
    const remaining = currentList.filter((_, i) => i !== idx);

    if (removed) {
      setWhiteboardHistoryBySheetId((hist) => {
        if (!(removed.id in hist)) return hist;
        const nextHist = { ...hist };
        delete nextHist[removed.id];
        return nextHist;
      });
    }

    if (remaining.length === 0) {
      setWhiteboardsBySlide((prev) => {
        const next = { ...prev };
        delete next[slideId];
        return next;
      });
      setWhiteboardPageIndexBySlide((prev) => ({ ...prev, [slideId]: 0 }));
      setWhiteboardActive(false);
      broadcastStrokesSync(slideId, [], true);
    } else {
      const nextIdx = Math.min(idx, remaining.length - 1);
      setWhiteboardsBySlide((prev) => ({ ...prev, [slideId]: remaining }));
      setWhiteboardPageIndexBySlide((prev) => ({
        ...prev,
        [slideId]: nextIdx,
      }));
      broadcastStrokesSync(slideId, remaining[nextIdx]?.strokes ?? [], true);
    }
  }, [clearTransientLaser, broadcastStrokesSync]);

  const handleToggleWhiteboardAutoSave = useCallback(() => {
    const nextSaved = !whiteboardAutoSaveRef.current;
    setWhiteboardAutoSave(nextSaved);
    const slideId = currentSlideRef.current.id;
    const sheets = whiteboardsBySlideRef.current[slideId] ?? [];
    if (sheets.length > 0) {
      const rawIdx = whiteboardPageIndexBySlideRef.current[slideId] ?? 0;
      const idx = Math.max(0, Math.min(sheets.length - 1, rawIdx));
      const targetId = sheets[idx]?.id;
      if (targetId) {
        setWhiteboardsBySlide((prev) => ({
          ...prev,
          [slideId]: (prev[slideId] ?? []).map((sheet) =>
            sheet.id === targetId ? { ...sheet, saved: nextSaved } : sheet
          ),
        }));
      }
    }
  }, []);

  const handleScrubProgressDelta = useCallback(
    (delta: number) => {
      scrubToTarget((prev) => prev + delta);
    },
    [scrubToTarget]
  );

  const goToSlide = useCallback(
    (
      nextIdx: number,
      targetDeck?: Deck,
      entryMode: 'forward' | 'backward' | 'direct' = 'forward'
    ) => {
      const deckRef = targetDeck ?? activeDeck;
      const clamped = Math.max(0, Math.min(deckRef.slides.length - 1, nextIdx));
      const targetSlide = deckRef.slides[clamped];
      if (whiteboardActiveRef.current) {
        setWhiteboardActive(false);
      }
      if (viewMode === 'present') {
        slaveWhiteboardStrokesRef.current = [];
        setSlaveWhiteboardStrokes([]);
      }
      setActiveSlideIndex(clamped);

      // Always resolve per-slide overrides -> active deck persisted defaults (never revert!)
      if (targetSlide) {
        const resolvedVariant: StyleVariant = targetSlide.variant ?? deckRef.defaultVariant;
        const resolvedIdentity: ProjectIdentity = targetSlide.identity ?? deckRef.defaultIdentity;
        const resolvedTheme: ThemeMode = targetSlide.theme ?? deckRef.defaultTheme ?? themeRef.current;
        setVariant(resolvedVariant);
        setIdentity(resolvedIdentity);
        if (resolvedTheme !== themeRef.current) {
          applyThemeWithInk(resolvedTheme);
        }
      }

      clearTransientLaser();
      if (!isDefaultCamera(cameraRef.current)) {
        handleCameraChange(DEFAULT_CAMERA, { smooth: true, immediate: true });
      }
      if (targetSlide) {
        startSlidePlayback(targetSlide, entryMode);
      }
    },
    [activeDeck, applyThemeWithInk, clearTransientLaser, handleCameraChange, startSlidePlayback, viewMode]
  );

  // Direct slide jump (Alt+Arrow / Alt+Wheel in cursor mode): bypasses intermediate steps and ALWAYS lands at 100%
  const handleJumpSlide = useCallback(
    (delta: -1 | 1) => {
      const nextIdx = safeIndex + delta;
      if (nextIdx >= 0 && nextIdx < activeDeck.slides.length) {
        goToSlide(nextIdx, undefined, 'direct');
      }
    },
    [safeIndex, activeDeck.slides.length, goToSlide]
  );

  // Step-by-step navigation: walks 100 -> 66 -> 33 -> 0 before going back to previous slide at 100%
  const handlePrev = useCallback(() => {
    if (currentPlaybackMode === 'step-by-step' && stepCheckpoints.length > 1) {
      const currentTarget = Math.round(animTargetRef.current);
      const lowerCheckpoints = stepCheckpoints.filter((cp) => cp < currentTarget);
      if (lowerCheckpoints.length > 0) {
        const prevTarget = lowerCheckpoints[lowerCheckpoints.length - 1];
        const cfg = currentSlide.animation;
        const stepMs = Math.max(0, (cfg?.durationSec ?? 0.5) * 1000);
        animateBetween(animCurrentRef.current, prevTarget, cfg, stepMs);
        return;
      }
    }
    if (safeIndex > 0) goToSlide(safeIndex - 1, undefined, 'backward');
  }, [
    currentPlaybackMode,
    stepCheckpoints,
    currentSlide.animation,
    animateBetween,
    safeIndex,
    goToSlide,
  ]);

  const handleNext = useCallback(() => {
    if (currentPlaybackMode === 'step-by-step' && stepCheckpoints.length > 1) {
      const currentTarget = Math.round(animTargetRef.current);
      const higherCheckpoints = stepCheckpoints.filter((cp) => cp > currentTarget);
      if (higherCheckpoints.length > 0) {
        const nextTarget = higherCheckpoints[0];
        const cfg = currentSlide.animation;
        const stepMs = Math.max(0, (cfg?.durationSec ?? 0.5) * 1000);
        animateBetween(animCurrentRef.current, nextTarget, cfg, stepMs);
        return;
      }
    }
    if (safeIndex < activeDeck.slides.length - 1) goToSlide(safeIndex + 1, undefined, 'forward');
  }, [
    currentPlaybackMode,
    stepCheckpoints,
    currentSlide.animation,
    animateBetween,
    safeIndex,
    activeDeck.slides.length,
    goToSlide,
  ]);

  const handleChangeVariant = useCallback((nextVariant: StyleVariant) => {
    const meta = STYLE_VARIANTS.find((v) => v.id === nextVariant);
    const pairedIdentity = meta?.defaultIdentity;
    setVariant(nextVariant);
    if (pairedIdentity) {
      setIdentity(pairedIdentity);
    }

    const targetDeckId = activeDeckIdRef.current;
    const targetSlideId = currentSlideRef.current.id;
    const scope = themeApplyScopeRef.current;

    setDecks((prev) =>
      prev.map((d) => {
        if (d.id !== targetDeckId) return d;
        if (scope === 'slide') {
          return {
            ...d,
            slides: d.slides.map((s) =>
              s.id === targetSlideId
                ? {
                    ...s,
                    variant: nextVariant,
                    ...(pairedIdentity ? { identity: pairedIdentity } : {}),
                  }
                : s
            ),
          };
        }
        return {
          ...d,
          defaultVariant: nextVariant,
          ...(pairedIdentity ? { defaultIdentity: pairedIdentity } : {}),
          slides: d.slides.map((s) => {
            if (s.variant === undefined && s.identity === undefined) return s;
            const { variant: _v, identity: _i, ...rest } = s;
            return rest;
          }),
        };
      })
    );
  }, []);

  const handleChangeIdentity = useCallback((nextIdentity: ProjectIdentity) => {
    setIdentity(nextIdentity);
    const targetDeckId = activeDeckIdRef.current;
    const targetSlideId = currentSlideRef.current.id;
    const scope = themeApplyScopeRef.current;

    setDecks((prev) =>
      prev.map((d) => {
        if (d.id !== targetDeckId) return d;
        if (scope === 'slide') {
          return {
            ...d,
            slides: d.slides.map((s) =>
              s.id === targetSlideId ? { ...s, identity: nextIdentity } : s
            ),
          };
        }
        return {
          ...d,
          defaultIdentity: nextIdentity,
          slides: d.slides.map((s) => {
            if (s.identity === undefined) return s;
            const { identity: _i, ...rest } = s;
            return rest;
          }),
        };
      })
    );
  }, []);

  const handleClearSlideThemeOverride = useCallback(() => {
    const targetDeckId = activeDeckIdRef.current;
    const targetSlideId = currentSlideRef.current.id;
    const deck = decksRef.current.find((d) => d.id === targetDeckId);
    if (!deck) return;

    setDecks((prev) =>
      prev.map((d) => {
        if (d.id !== targetDeckId) return d;
        return {
          ...d,
          slides: d.slides.map((s) => {
            if (s.id !== targetSlideId) return s;
            const { theme: _t, variant: _v, identity: _i, ...rest } = s;
            return rest;
          }),
        };
      })
    );

    setVariant(deck.defaultVariant);
    setIdentity(deck.defaultIdentity);
    if (deck.defaultTheme && deck.defaultTheme !== themeRef.current) {
      applyThemeWithInk(deck.defaultTheme);
    }
  }, [applyThemeWithInk]);

  const canPrev =
    safeIndex > 0 ||
    (currentPlaybackMode === 'step-by-step' &&
      stepCheckpoints.length > 1 &&
      Math.round(targetProgress) > stepCheckpoints[0]);
  const canNext =
    safeIndex < activeDeck.slides.length - 1 ||
    (currentPlaybackMode === 'step-by-step' &&
      stepCheckpoints.length > 1 &&
      Math.round(targetProgress) < stepCheckpoints[stepCheckpoints.length - 1]);

  const stepIndicator =
    currentPlaybackMode === 'step-by-step' && stepCheckpoints.length > 1
      ? { current: currentStepIdx + 1, total: stepCheckpoints.length }
      : null;

  // Global keyboard handler with strict Video Focus isolation & modal Escape precedence
  useEffect(() => {
    const anyModalOpen =
      quickIndexOpen ||
      jsonModalState.open ||
      libraryOpen ||
      experimentsOpen ||
      exportModal.open ||
      shortcutsModalOpen;

    const NON_TEXT_INPUT_TYPES = new Set([
      'range',
      'checkbox',
      'radio',
      'button',
      'color',
      'submit',
      'reset',
      'file',
    ]);

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextInput = Boolean(
        target &&
          (target.tagName === 'TEXTAREA' ||
            target.isContentEditable ||
            (target.tagName === 'INPUT' &&
              !NON_TEXT_INPUT_TYPES.has(((target as HTMLInputElement).type || 'text').toLowerCase())))
      );
      const isSelectTarget = Boolean(target && target.tagName === 'SELECT');
      const isTyping =
        isTextInput ||
        (isSelectTarget &&
          e.key !== 'ArrowLeft' &&
          e.key !== 'ArrowRight' &&
          e.key !== 'PageUp' &&
          e.key !== 'PageDown');

      if (e.key === 'Escape') {
        if (shortcutsModalOpen) {
          setShortcutsModalOpen(false);
          return;
        }
        if (videoFullscreen) {
          setVideoFullscreen(false);
          return;
        }
        if (videoFocused) {
          setVideoFocused(false);
          return;
        }
        if (exportModal.open) {
          setExportModal((s) => ({ ...s, open: false }));
          return;
        }
        if (experimentsOpen) {
          setExperimentsOpen(false);
          return;
        }
        if (libraryOpen) {
          setLibraryOpen(false);
          return;
        }
        if (jsonModalState.open) {
          setJsonModalState((s) => ({ ...s, open: false }));
          return;
        }
        if (quickIndexOpen) {
          setQuickIndexOpen(false);
          return;
        }
        if (croppingElementId) {
          setCroppingElementId(null);
          return;
        }
        if (fullscreenEditMode) {
          setFullscreenEditMode(false);
          return;
        }
        if (fullscreenPresentation) {
          setFullscreenPresentation(false);
          return;
        }
        if (activeTool !== 'none') {
          setActiveTool('none');
          return;
        }
        if (selectedElementId) {
          setSelectedElementId(null);
          return;
        }
        return;
      }

      if (isTyping || anyModalOpen) return;

      // Isolated Video Focus Shortcuts (when user clicked inside video or video fullscreen is open)
      if ((videoFocused || videoFullscreen) && activeSlideHasVideo) {
        if (e.key === ' ') {
          e.preventDefault();
          handleToggleVideoPlay();
          return;
        }
        if (e.key === '.') {
          e.preventDefault();
          handleStepVideoFrame(1);
          return;
        }
        if (e.key === ',') {
          e.preventDefault();
          handleStepVideoFrame(-1);
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setVideoState((prev) => ({
            ...prev,
            muted: false,
            volume: Math.min(1, Math.round((prev.volume + 0.1) * 10) / 10),
          }));
          return;
        }
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setVideoState((prev) => ({
            ...prev,
            volume: Math.max(0, Math.round((prev.volume - 0.1) * 10) / 10),
          }));
          return;
        }
        if (e.key === 'f' || e.key === 'F') {
          e.preventDefault();
          setVideoFullscreen((v) => !v);
          return;
        }
      }

      if (e.ctrlKey || e.metaKey) {
        const lowerKey = e.key.toLowerCase();
        if (lowerKey === 'd' && editModeOpen && selectedElementId) {
          e.preventDefault();
          canvaActionsRef.current.duplicateSelected();
          return;
        }
        if (lowerKey === 'g' && editModeOpen) {
          e.preventDefault();
          if (e.shiftKey) {
            canvaActionsRef.current.ungroupSelected();
          } else {
            canvaActionsRef.current.groupSelected();
          }
          return;
        }
        if (lowerKey === '0') {
          e.preventDefault();
          handleResetCamera();
          return;
        }
        if (lowerKey === 'z' || lowerKey === 'y') {
          const isRedo = lowerKey === 'y' || (lowerKey === 'z' && e.shiftKey);
          if (whiteboardActive || activeTool === 'pen' || activeTool === 'eraser' || !editModeOpen) {
            e.preventDefault();
            if (isRedo) handleRedoDrawing();
            else handleUndoDrawing();
            return;
          }
          if (editModeOpen) {
            e.preventDefault();
            if (isRedo) handleRedoEdit();
            else handleUndoEdit();
            return;
          }
        }
      }

      // Direct slide jump to 100%: Alt + Arrows (or Alt + PageUp/PageDown)
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown') {
          e.preventDefault();
          handleJumpSlide(1);
          return;
        }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
          e.preventDefault();
          handleJumpSlide(-1);
          return;
        }
      }

      // Dynamic customizable single-key shortcuts (work smoothly in BOTH Admin & Presentation)
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const lower = e.key.toLowerCase();
        const sc = shortcutsRef.current;

        if (lower === sc.resetZoom) {
          e.preventDefault();
          handleResetCamera();
          return;
        }
        if (lower === sc.whiteboard) {
          e.preventDefault();
          handleToggleWhiteboard();
          return;
        }
        if (lower === sc.cursor) {
          e.preventDefault();
          setActiveTool('none');
          return;
        }
        if (lower === sc.toggleDraw) {
          e.preventDefault();
          if (e.repeat) return;
          const fav1 = favoritePenPrimaryRef.current;
          const fav2 = favoritePenSecondaryRef.current;
          if (activeToolRef.current === 'pen' && drawingShapeRef.current === 'freehand') {
            setPenStyle(penStyleRef.current === fav1 ? fav2 : fav1);
          } else {
            setActiveTool('pen');
            setDrawingShape('freehand');
            setPenStyle(fav1);
          }
          return;
        }
        if (lower === sc.laser) {
          e.preventDefault();
          setActiveTool('laser');
          return;
        }
        if (lower === sc.line) {
          e.preventDefault();
          setActiveTool('pen');
          setDrawingShape('line');
          return;
        }
        if (lower === sc.arrow) {
          e.preventDefault();
          setActiveTool('pen');
          setDrawingShape('arrow');
          return;
        }
        if (lower === sc.rect) {
          e.preventDefault();
          setActiveTool('pen');
          setDrawingShape('rect');
          return;
        }
        if (lower === sc.ellipse) {
          e.preventDefault();
          setActiveTool('pen');
          setDrawingShape('ellipse');
          return;
        }
        if (lower === sc.eraser) {
          e.preventDefault();
          setActiveTool('eraser');
          return;
        }
        if (lower === sc.clearStrokes) {
          e.preventDefault();
          handleClearStrokesRef.current();
          return;
        }
        if (lower === 'f') {
          e.preventDefault();
          if (viewMode === 'present') {
            handleTogglePresentFullscreen();
          } else if (viewMode === 'split') {
            setFullscreenPresentation((v) => !v);
          }
          return;
        }
      }

      // Hold Space to pan smoothly while zoomed in (without accidentally advancing slides)
      if (e.key === ' ' && !e.ctrlKey && !e.metaKey && !e.altKey && cameraRef.current.zoom > 1.0005) {
        e.preventDefault();
        if (!e.repeat) {
          setSpacePanActive(true);
        }
        return;
      }

      // Canva Mode Element Delete & Fine Nudge (1px / Shift = 10px) when an element is selected
      if (editModeOpen && selectedElementId && !e.ctrlKey && !e.metaKey) {
        if (e.key === 'Delete' || e.key === 'Backspace') {
          if (currentSlideRef.current.layout === 'custom-scene') {
            e.preventDefault();
            canvaActionsRef.current.deleteSelected();
            return;
          }
        }
        if (
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight' ||
          e.key === 'ArrowUp' ||
          e.key === 'ArrowDown'
        ) {
          e.preventDefault();
          const step = e.shiftKey ? 10 : 1;
          const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
          const dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
          canvaActionsRef.current.nudgeSelected(dx, dy);
          return;
        }
      }

      if (e.shiftKey) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          scrubToTarget((prev) => prev + 1);
          return;
        }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          scrubToTarget((prev) => prev - 1);
          return;
        }
      }

      if (
        e.key === 'ArrowRight' ||
        e.key === 'ArrowDown' ||
        e.key === 'PageDown' ||
        e.key === ' '
      ) {
        e.preventDefault();
        if (
          target &&
          (target.tagName === 'BUTTON' ||
            target.tagName === 'SELECT' ||
            target.tagName === 'INPUT')
        ) {
          target.blur();
        }
        handleNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        if (
          target &&
          (target.tagName === 'BUTTON' ||
            target.tagName === 'SELECT' ||
            target.tagName === 'INPUT')
        ) {
          target.blur();
        }
        handlePrev();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ') {
        setSpacePanActive(false);
      }
    };

    const onWindowBlur = () => {
      setSpacePanActive(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [
    viewMode,
    handleNext,
    handlePrev,
    handleJumpSlide,
    handleResetCamera,
    handleToggleWhiteboard,
    handleTogglePresentFullscreen,
    scrubToTarget,
    quickIndexOpen,
    jsonModalState.open,
    libraryOpen,
    experimentsOpen,
    exportModal.open,
    shortcutsModalOpen,
    croppingElementId,
    fullscreenEditMode,
    fullscreenPresentation,
    activeTool,
    whiteboardActive,
    editModeOpen,
    selectedElementId,
    videoFocused,
    videoFullscreen,
    activeSlideHasVideo,
    handleToggleVideoPlay,
    handleStepVideoFrame,
    handleUndoDrawing,
    handleRedoDrawing,
    handleUndoEdit,
    handleRedoEdit,
  ]);

  const handleWheelNavigate = useCallback(
    (e: WheelEvent) => {
      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(delta) < 1) return;

      // Alt + Wheel is handled globally in capture phase (slide jump in cursor mode, pen width in pen mode)
      if (e.altKey) {
        e.preventDefault();
        return;
      }

      // Ctrl + Wheel over CanvasStage is handled directly as zoom-to-cursor
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        return;
      }

      if (e.shiftKey) {
        e.preventDefault();
        const step = delta > 0 ? 1 : -1;
        scrubToTarget((prev) => prev + step);
        return;
      }

      // While zoomed in (> 1.0x), block plain wheel navigation so scrolling never
      // accidentally switches slides and loses the zoomed view.
      if (cameraRef.current.zoom > 1.0005) {
        e.preventDefault();
        return;
      }

      const now = performance.now();
      if (now - lastWheelNavRef.current < 260) return;
      lastWheelNavRef.current = now;

      e.preventDefault();
      if (delta > 0) {
        handleNext();
      } else {
        handlePrev();
      }
    },
    [handleNext, handlePrev, scrubToTarget]
  );

  // Global non-passive Alt+Wheel (pen width ±0.5px in pen mode; direct 100% slide jump in cursor mode)
  // and Ctrl+Wheel interceptor (preventing native browser page zoom outside CanvasStage).
  useEffect(() => {
    const anyModalOpen =
      quickIndexOpen || jsonModalState.open || libraryOpen || experimentsOpen || exportModal.open;

    const onAltWheel = (e: WheelEvent) => {
      if (anyModalOpen) return;
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
        e.preventDefault();
        e.stopPropagation();
        if (Math.abs(delta) < 0.5) return;

        if (activeToolRef.current === 'pen') {
          const step = delta < 0 ? 0.5 : -0.5;
          setPenWidth((prev) => Math.max(0.5, Math.min(40, Math.round((prev + step) * 2) / 2)));
          return;
        }

        if (activeToolRef.current === 'none') {
          const now = performance.now();
          if (now - lastWheelNavRef.current < 260) return;
          lastWheelNavRef.current = now;
          handleJumpSlide(delta > 0 ? 1 : -1);
        }
      }
    };

    const onGlobalWheel = (e: WheelEvent) => {
      if (anyModalOpen || e.defaultPrevented) return;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
      }
    };

    window.addEventListener('wheel', onAltWheel, { passive: false, capture: true });
    window.addEventListener('wheel', onGlobalWheel, { passive: false });
    return () => {
      window.removeEventListener('wheel', onAltWheel, { capture: true });
      window.removeEventListener('wheel', onGlobalWheel);
    };
  }, [
    handleJumpSlide,
    quickIndexOpen,
    jsonModalState.open,
    libraryOpen,
    experimentsOpen,
    exportModal.open,
  ]);

  const handleResizePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    isResizingRef.current = true;
    document.body.style.cursor = 'col-resize';

    const onMove = (ev: PointerEvent) => {
      if (!isResizingRef.current) return;
      const pct = (ev.clientX / Math.max(1, window.innerWidth)) * 100;
      setSplitPercent(Math.max(24, Math.min(52, pct)));
    };

    const onUp = () => {
      isResizingRef.current = false;
      document.body.style.cursor = '';
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleUpdateCurrentSlide = useCallback(
    (updater: (prev: Slide) => Slide) => {
      recordEditHistory(decksRef.current, 450);
      setDecks((prevDecks) =>
        prevDecks.map((d) => {
          if (d.id !== activeDeck.id) return d;
          return {
            ...d,
            slides: d.slides.map((s, idx) => (idx === safeIndex ? updater(s) : s)),
          };
        })
      );
    },
    [activeDeck.id, safeIndex, recordEditHistory]
  );

  const handleChangeVideoFps = useCallback(
    (fps: number) => {
      const safeFps = fps === 60 ? 60 : 30;
      setVideoState((prev) => ({ ...prev, fps: safeFps }));
      handleUpdateCurrentSlide((prev) => {
        if (prev.layout === 'video-stage') {
          return {
            ...prev,
            videoData: {
              sourceType: prev.videoData?.sourceType ?? 'manim',
              src: prev.videoData?.src ?? '',
              assetId: prev.videoData?.assetId,
              filename: prev.videoData?.filename,
              caption: prev.videoData?.caption,
              loop: prev.videoData?.loop ?? true,
              manimCode: prev.videoData?.manimCode,
              manimQuality: prev.videoData?.manimQuality,
              manimClipName: prev.videoData?.manimClipName,
              fps: safeFps,
            },
          };
        }
        if (prev.layout === 'custom-scene') {
          return {
            ...prev,
            elements: (prev.elements ?? []).map((el) =>
              el.type === 'video' ? { ...el, videoFps: safeFps } : el
            ),
          };
        }
        return prev;
      });
    },
    [handleUpdateCurrentSlide]
  );

  const handleSelectElement = useCallback((id: string | null) => {
    setSelectedElementId(id);
    setMultiSelectedIds(id ? [id] : []);
    if (id) {
      setActiveEditTab('inspector');
    }
  }, []);

  const handleToggleMultiSelect = useCallback((id: string) => {
    setMultiSelectedIds((prev) => {
      const base = prev.length > 0 ? prev : selectedElementId ? [selectedElementId] : [];
      const exists = base.includes(id);
      const next = exists ? base.filter((x) => x !== id) : [...base, id];
      setSelectedElementId(next.length > 0 ? next[next.length - 1] : null);
      if (next.length > 0) setActiveEditTab('inspector');
      return next;
    });
  }, [selectedElementId]);

  const handleGroupSelected = useCallback(() => {
    const curr = currentSlideRef.current;
    if (curr.layout !== 'custom-scene') return;
    const ids = multiSelectedIds.length >= 2 ? multiSelectedIds : [];
    if (ids.length < 2) return;
    const idSet = new Set(ids);
    const groupId = `grp-${Date.now().toString(36).slice(-5)}`;
    handleUpdateCurrentSlide((prev) => ({
      ...prev,
      elements: (prev.elements ?? []).map((el) =>
        idSet.has(el.id) ? { ...el, groupId } : el
      ),
    }));
  }, [multiSelectedIds, handleUpdateCurrentSlide]);

  const handleUngroupSelected = useCallback(() => {
    const curr = currentSlideRef.current;
    if (curr.layout !== 'custom-scene') return;
    const elements = curr.elements ?? [];
    const selected = elements.find((el) => el.id === selectedElementId);
    const targetGroups = new Set<string>();
    if (selected?.groupId) targetGroups.add(selected.groupId);
    multiSelectedIds.forEach((id) => {
      const found = elements.find((el) => el.id === id);
      if (found?.groupId) targetGroups.add(found.groupId);
    });
    if (targetGroups.size === 0) return;
    handleUpdateCurrentSlide((prev) => ({
      ...prev,
      elements: (prev.elements ?? []).map((el) =>
        el.groupId && targetGroups.has(el.groupId) ? { ...el, groupId: undefined } : el
      ),
    }));
  }, [selectedElementId, multiSelectedIds, handleUpdateCurrentSlide]);

  const handleChangePlaybackMode = useCallback(
    (nextMode: PlaybackMode) => {
      const prevAnim = {
        ...DEFAULT_SLIDE_ANIMATION,
        ...(currentSlideRef.current.animation ?? {}),
      };
      const prevMode: PlaybackMode =
        prevAnim.playbackMode ?? (prevAnim.loopActive ? 'loop' : 'auto');
      let nextDurationSec = prevAnim.durationSec;
      if (nextMode === 'auto' || nextMode === 'loop') {
        if (prevMode === 'step-by-step' || nextDurationSec < 2.0) {
          nextDurationSec = DEFAULT_AUTO_LOOP_DURATION_SEC;
        }
      } else if (nextMode === 'step-by-step' && prevMode !== 'step-by-step' && nextDurationSec >= 2.5) {
        nextDurationSec = DEFAULT_STEP_DURATION_SEC;
      }

      const updatedSlide: Slide = {
        ...currentSlideRef.current,
        animation: {
          ...prevAnim,
          playbackMode: nextMode,
          durationSec: nextDurationSec,
          loopActive: nextMode === 'loop',
        },
      };
      handleUpdateCurrentSlide(() => updatedSlide);
      startSlidePlayback(updatedSlide);
    },
    [handleUpdateCurrentSlide, startSlidePlayback]
  );

  const handleInspectPdfKeyframe = useCallback(
    (keyframe: number) => {
      const clamped = Math.max(0, Math.min(100, Math.round(keyframe)));
      stopAnimLoop();
      setIsInspectingKeyframe(true);
      angleRef.current = clamped;
      setLiveLoopPhase(clamped);
      animCurrentRef.current = clamped;
      animTargetRef.current = clamped;
      setAnimProgress(clamped);
      setTargetProgress(clamped);
    },
    [stopAnimLoop]
  );

  const handleTogglePreviewPdfKeyframe = useCallback(() => {
    if (isInspectingKeyframe && currentPlaybackMode === 'loop') {
      setIsInspectingKeyframe(false);
      return;
    }
    const kf = currentSlide.animation?.pdfKeyframe ?? 100;
    handleInspectPdfKeyframe(kf);
  }, [
    isInspectingKeyframe,
    currentPlaybackMode,
    currentSlide.animation?.pdfKeyframe,
    handleInspectPdfKeyframe,
  ]);

  const handleChangeLayout = useCallback(
    (nextLayout: SlideLayout) => {
      const coercedSlide = coerceSlideToLayout(currentSlideRef.current, nextLayout);
      handleUpdateCurrentSlide(() => coercedSlide);
      setSelectedElementId(null);
      setCroppingElementId(null);
      startSlidePlayback(coercedSlide);
    },
    [handleUpdateCurrentSlide, startSlidePlayback]
  );

  const handleResetPositions = useCallback(() => {
    handleUpdateCurrentSlide((prev) => ({
      ...prev,
      blockOffsets: {},
      connectorOverrides: {},
    }));
  }, [handleUpdateCurrentSlide]);

  // ============================================================================
  // CANVA FREE MODE: UNLOCK, QUICK ADD, IMAGES, LAYERS, DUPLICATE, NUDGE & PASTE
  // ============================================================================
  const getNextZIndex = (elements: CustomSceneElement[]): number =>
    elements.reduce((max, el, i) => Math.max(max, el.zIndex ?? i), -1) + 1;

  const handleUnlockToFreeScene = useCallback(() => {
    const curr = currentSlideRef.current;
    if (curr.layout === 'custom-scene') return;
    recordEditHistory(decksRef.current, 0);
    const converted = convertSlideToCustomScene(curr);
    setDecks((prev) =>
      prev.map((d) =>
        d.id !== activeDeck.id
          ? d
          : { ...d, slides: d.slides.map((s, idx) => (idx === safeIndex ? converted : s)) }
      )
    );
    setSelectedElementId(converted.elements?.[0]?.id ?? null);
    setCroppingElementId(null);
  }, [activeDeck.id, safeIndex, recordEditHistory]);

  const handleQuickAddElement = useCallback(
    (type: CustomElementType) => {
      const curr = currentSlideRef.current;
      const baseSlide = curr.layout === 'custom-scene' ? curr : convertSlideToCustomScene(curr);
      const existing = baseSlide.elements ?? [];
      const nextZ = getNextZIndex(existing);
      const newId = `el-${type}-${Date.now().toString(36).slice(-4)}`;
      const jitter = (existing.length % 5) * 24;

      let created: CustomSceneElement;
      if (type === 'image') {
        created = {
          ...createImageSceneElement('', {
            label: 'Imagen',
            x: 240 + jitter,
            y: 200 + jitter,
            maxW: 760,
            maxH: 480,
            zIndex: nextZ,
          }),
          id: newId,
        };
      } else if (type === 'text') {
        created = {
          id: newId,
          type: 'text',
          label: 'Texto libre',
          x: 160 + jitter,
          y: 160 + jitter,
          w: 820,
          h: 170,
          title: 'Titular libre',
          content: 'Haz doble clic para editar o arrastra los tiradores.',
          fontSize: 42,
          align: 'left',
          zIndex: nextZ,
        };
      } else if (type === 'container') {
        created = {
          id: newId,
          type: 'container',
          label: 'Contenedor',
          x: 180 + jitter,
          y: 340 + jitter,
          w: 620,
          h: 240,
          title: 'Tarjeta modular',
          content: 'Bloque libre compatible con tema claro y oscuro.',
          containerStyle: 'solid',
          fontSize: 28,
          borderRadius: 16,
          zIndex: nextZ,
        };
      } else if (type === 'code-stepper') {
        created = {
          id: newId,
          type: 'code-stepper',
          label: 'Código Paso a Paso',
          x: 160 + jitter,
          y: 240 + jitter,
          w: 740,
          h: 420,
          filename: 'algorithm.py',
          zIndex: nextZ,
          steps: [
            { line: 'queue = [start]', annotation: 'Inicializa la frontera de búsqueda.' },
            { line: 'node = queue.pop(0)', annotation: 'Extrae el siguiente nodo FIFO.' },
          ],
        };
      } else if (type === 'video') {
        created = {
          id: newId,
          type: 'video',
          label: 'Video / Manim',
          x: 240 + jitter,
          y: 220 + jitter,
          w: 1120,
          h: 630,
          videoSourceType: 'manim',
          videoSrc: '',
          videoFilename: 'manim_clip.mp4',
          videoFps: 30,
          manimCode: DEFAULT_MANIM_SCENE_CODE,
          manimQuality: 'low',
          manimClipName: 'Escena Manim',
          zIndex: nextZ,
        };
      } else if (type === 'scene-3d') {
        created = {
          id: newId,
          type: 'scene-3d',
          label: 'Escena 3D',
          x: 840 + jitter,
          y: 220 + jitter,
          w: 920,
          h: 640,
          scene3d: JSON.parse(JSON.stringify(DEFAULT_SCENE_3D_CONFIG)) as Scene3DConfig,
          zIndex: nextZ,
        };
      } else {
        created = {
          id: newId,
          type: 'svg-graphic',
          label: 'Gráfico SVG',
          x: 880 + jitter,
          y: 240 + jitter,
          w: 820,
          h: 420,
          containerStyle: 'open',
          zIndex: nextZ,
          svg: `<svg viewBox="0 0 600 320" xmlns="http://www.w3.org/2000/svg">
  <rect x="40" y="90" width="120" height="140" rx="8" fill="none" stroke="var(--accent)" stroke-width="2.5"/>
  <rect x="230" y="50" width="120" height="180" rx="8" fill="none" stroke="var(--accent)" stroke-width="2.5"/>
  <rect x="420" y="20" width="120" height="210" rx="8" fill="none" stroke="var(--accent-secondary)" stroke-width="2.5"/>
  <text x="100" y="270" text-anchor="middle" fill="var(--text-primary)" font-size="20" font-family="var(--font-mono)">t=1</text>
  <text x="290" y="270" text-anchor="middle" fill="var(--text-primary)" font-size="20" font-family="var(--font-mono)">t=2</text>
  <text x="480" y="270" text-anchor="middle" fill="var(--accent-secondary)" font-size="20" font-family="var(--font-mono)">t=3</text>
</svg>`,
        };
      }

      const nextSlide: Slide = {
        ...baseSlide,
        elements: [...existing, created],
      };

      recordEditHistory(decksRef.current, 0);
      setDecks((prev) =>
        prev.map((d) =>
          d.id !== activeDeck.id
            ? d
            : { ...d, slides: d.slides.map((s, idx) => (idx === safeIndex ? nextSlide : s)) }
        )
      );
      setEditModeOpen(true);
      setSelectedElementId(newId);
      setMultiSelectedIds([newId]);
      setActiveEditTab('inspector');
      setCroppingElementId(null);
    },
    [activeDeck.id, safeIndex, recordEditHistory]
  );

  const handleInsertImageFromBlob = useCallback(
    async (blob: Blob, label = 'Imagen pegada') => {
      try {
        const optimized = await fileOrBlobToOptimizedDataUrl(blob);
        let storedAssetId: string | undefined;
        try {
          const compressedBlob = await dataUrlToBlob(optimized.dataUrl);
          const saved = await saveAssetBlob(compressedBlob, { name: label });
          storedAssetId = saved.assetId;
        } catch {
          storedAssetId = undefined;
        }
        const curr = currentSlideRef.current;
        const baseSlide = curr.layout === 'custom-scene' ? curr : convertSlideToCustomScene(curr);
        const existing = baseSlide.elements ?? [];

        // If an empty image slot is currently selected, fill it directly
        const selectedImg = existing.find(
          (el) => el.id === selectedElementId && el.type === 'image' && !el.imageSrc && !el.assetId
        );
        if (selectedImg) {
          recordEditHistory(decksRef.current, 0);
          const nextSlide: Slide = {
            ...baseSlide,
            elements: existing.map((el) =>
              el.id === selectedImg.id
                ? {
                    ...el,
                    assetId: storedAssetId,
                    imageSrc: storedAssetId ? '' : optimized.dataUrl,
                    imageAlt: label,
                  }
                : el
            ),
          };
          setDecks((prev) =>
            prev.map((d) =>
              d.id !== activeDeck.id
                ? d
                : { ...d, slides: d.slides.map((s, idx) => (idx === safeIndex ? nextSlide : s)) }
            )
          );
          return;
        }

        const nextZ = getNextZIndex(existing);
        const created: CustomSceneElement = {
          ...createImageSceneElement(storedAssetId ? '' : optimized.dataUrl, {
            label,
            naturalWidth: optimized.width,
            naturalHeight: optimized.height,
            maxW: 860,
            maxH: 560,
            zIndex: nextZ,
          }),
          assetId: storedAssetId,
        };

        recordEditHistory(decksRef.current, 0);
        const nextSlide: Slide = {
          ...baseSlide,
          elements: [...existing, created],
        };
        setDecks((prev) =>
          prev.map((d) =>
            d.id !== activeDeck.id
              ? d
              : { ...d, slides: d.slides.map((s, idx) => (idx === safeIndex ? nextSlide : s)) }
          )
        );
        setEditModeOpen(true);
        setSelectedElementId(created.id);
        setMultiSelectedIds([created.id]);
        setActiveEditTab('inspector');
        setCroppingElementId(null);
      } catch {
        // Ignore invalid clipboard image safely
      }
    },
    [activeDeck.id, safeIndex, selectedElementId, recordEditHistory]
  );

  // Direct Clipboard Image Paste (Ctrl+V anywhere outside inputs/modals)
  useEffect(() => {
    if (viewMode === 'present') return;
    const anyModalOpen =
      quickIndexOpen || jsonModalState.open || libraryOpen || experimentsOpen || exportModal.open;

    const onPaste = (e: ClipboardEvent) => {
      if (anyModalOpen) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTyping) return;

      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (item.type && item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            void handleInsertImageFromBlob(blob, 'Captura pegada');
            return;
          }
        }
      }
    };

    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [
    viewMode,
    quickIndexOpen,
    jsonModalState.open,
    libraryOpen,
    experimentsOpen,
    exportModal.open,
    handleInsertImageFromBlob,
  ]);

  const handleDuplicateSelectedElement = useCallback(() => {
    const curr = currentSlideRef.current;
    if (curr.layout !== 'custom-scene' || !selectedElementId) return;
    const elements = curr.elements ?? [];
    const source = elements.find((el) => el.id === selectedElementId);
    if (!source) return;
    const clone: CustomSceneElement = {
      ...JSON.parse(JSON.stringify(source)),
      id: `el-${source.type}-${Date.now().toString(36).slice(-4)}`,
      x: Math.round(source.x + 28),
      y: Math.round(source.y + 28),
      zIndex: getNextZIndex(elements),
    };
    recordEditHistory(decksRef.current, 0);
    setDecks((prev) =>
      prev.map((d) =>
        d.id !== activeDeck.id
          ? d
          : {
              ...d,
              slides: d.slides.map((s, idx) =>
                idx === safeIndex ? { ...s, elements: [...(s.elements ?? []), clone] } : s
              ),
            }
      )
    );
    setSelectedElementId(clone.id);
    setCroppingElementId(null);
  }, [activeDeck.id, safeIndex, selectedElementId, recordEditHistory]);

  const handleDeleteSelectedElement = useCallback(() => {
    const curr = currentSlideRef.current;
    if (curr.layout !== 'custom-scene' || !selectedElementId) return;
    const idsToDelete = new Set(
      multiSelectedIds.length > 0 ? multiSelectedIds : [selectedElementId]
    );
    const elements = curr.elements ?? [];
    const remaining = elements.filter((el) => !(idsToDelete.has(el.id) && !el.locked));
    if (remaining.length === elements.length) return;
    recordEditHistory(decksRef.current, 0);
    setDecks((prev) =>
      prev.map((d) =>
        d.id !== activeDeck.id
          ? d
          : {
              ...d,
              slides: d.slides.map((s, idx) =>
                idx === safeIndex ? { ...s, elements: remaining } : s
              ),
            }
      )
    );
    setSelectedElementId(null);
    setMultiSelectedIds([]);
    setCroppingElementId(null);
  }, [activeDeck.id, safeIndex, selectedElementId, multiSelectedIds, recordEditHistory]);

  const handleNudgeSelectedElement = useCallback(
    (dx: number, dy: number) => {
      if (!selectedElementId) return;
      const curr = currentSlideRef.current;
      if (curr.layout === 'custom-scene') {
        const idsToMove = new Set(
          multiSelectedIds.length > 0 ? multiSelectedIds : [selectedElementId]
        );
        // Also move unlocked siblings in the same group
        const elements = curr.elements ?? [];
        const activeGroups = new Set<string>();
        elements.forEach((el) => {
          if (idsToMove.has(el.id) && el.groupId) activeGroups.add(el.groupId);
        });
        handleUpdateCurrentSlide((prev) => ({
          ...prev,
          elements: (prev.elements ?? []).map((el) => {
            if (el.locked) return el;
            const inTarget = idsToMove.has(el.id) || (el.groupId && activeGroups.has(el.groupId));
            return inTarget
              ? { ...el, x: Math.round(el.x + dx), y: Math.round(el.y + dy) }
              : el;
          }),
        }));
      } else {
        handleUpdateCurrentSlide((prev) => {
          const prevOffset = prev.blockOffsets?.[selectedElementId] ?? { x: 0, y: 0 };
          return {
            ...prev,
            blockOffsets: {
              ...(prev.blockOffsets ?? {}),
              [selectedElementId]: {
                x: Math.round(prevOffset.x + dx),
                y: Math.round(prevOffset.y + dy),
              },
            },
          };
        });
      }
    },
    [selectedElementId, multiSelectedIds, handleUpdateCurrentSlide]
  );

  const handleReorderElementLayer = useCallback(
    (elId: string, action: 'front' | 'forward' | 'backward' | 'back') => {
      const curr = currentSlideRef.current;
      if (curr.layout !== 'custom-scene') return;
      const elements = curr.elements ?? [];
      if (elements.length < 2) return;

      // Sort current layer order cleanly so step moves are deterministic
      const ordered = [...elements]
        .map((el, idx) => ({ id: el.id, z: el.zIndex ?? idx, idx }))
        .sort((a, b) => (a.z !== b.z ? a.z - b.z : a.idx - b.idx));

      const pos = ordered.findIndex((o) => o.id === elId);
      if (pos === -1) return;

      const [moved] = ordered.splice(pos, 1);
      if (action === 'front') ordered.push(moved);
      else if (action === 'back') ordered.unshift(moved);
      else if (action === 'forward') ordered.splice(Math.min(ordered.length, pos + 1), 0, moved);
      else ordered.splice(Math.max(0, pos - 1), 0, moved);

      const zMap = new Map<string, number>();
      ordered.forEach((o, i) => zMap.set(o.id, i + 1));

      recordEditHistory(decksRef.current, 0);
      setDecks((prev) =>
        prev.map((d) =>
          d.id !== activeDeck.id
            ? d
            : {
                ...d,
                slides: d.slides.map((s, idx) =>
                  idx === safeIndex
                    ? {
                        ...s,
                        elements: (s.elements ?? []).map((el) => ({
                          ...el,
                          zIndex: zMap.get(el.id) ?? el.zIndex ?? 0,
                        })),
                      }
                    : s
                ),
              }
        )
      );
    },
    [activeDeck.id, safeIndex, recordEditHistory]
  );

  const canvaActionsRef = useRef({
    duplicateSelected: handleDuplicateSelectedElement,
    deleteSelected: handleDeleteSelectedElement,
    nudgeSelected: handleNudgeSelectedElement,
    groupSelected: handleGroupSelected,
    ungroupSelected: handleUngroupSelected,
  });
  canvaActionsRef.current = {
    duplicateSelected: handleDuplicateSelectedElement,
    deleteSelected: handleDeleteSelectedElement,
    nudgeSelected: handleNudgeSelectedElement,
    groupSelected: handleGroupSelected,
    ungroupSelected: handleUngroupSelected,
  };

  // ============================================================================
  // USER CUSTOM LIBRARY ("MIS ESTÁNDARES")
  // ============================================================================
  const handleSaveElementToLibrary = useCallback(
    (element: CustomSceneElement, name: string, category: string) => {
      const clonedEl = JSON.parse(JSON.stringify(element)) as CustomSceneElement;
      const item: CustomLibraryItem = {
        id: `std-el-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        kind: 'element',
        name: name.trim() || element.label || 'Elemento estándar',
        category: category.trim() || 'Elementos',
        createdAt: new Date().toISOString(),
        element: clonedEl,
      };
      setCustomLibraryItems((prev) => [item, ...prev]);
    },
    []
  );

  const handleSaveSlideAsStandard = useCallback((name: string, category: string) => {
    const clonedSlide = JSON.parse(JSON.stringify(currentSlideRef.current)) as Slide;
    const item: CustomLibraryItem = {
      id: `std-slide-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      kind: 'slide-standard',
      name: name.trim() || clonedSlide.title || 'Slide estándar',
      category: category.trim() || 'Mis Plantillas',
      createdAt: new Date().toISOString(),
      slide: clonedSlide,
    };
    setCustomLibraryItems((prev) => [item, ...prev]);
  }, []);

  const handleInsertCustomLibraryItem = useCallback(
    (item: CustomLibraryItem) => {
      const curr = currentSlideRef.current;
      const baseSlide = curr.layout === 'custom-scene' ? curr : convertSlideToCustomScene(curr);
      const existing = baseSlide.elements ?? [];
      let nextZ = getNextZIndex(existing);

      let toInsert: CustomSceneElement[] = [];
      if (item.kind === 'element' && item.element) {
        const clone = JSON.parse(JSON.stringify(item.element)) as CustomSceneElement;
        clone.id = `el-${clone.type}-${Date.now().toString(36).slice(-4)}`;
        clone.zIndex = nextZ++;
        toInsert = [clone];
      } else if (item.kind === 'slide-standard' && item.slide) {
        const converted = convertSlideToCustomScene(
          JSON.parse(JSON.stringify(item.slide)) as Slide
        );
        toInsert = (converted.elements ?? []).map((el, idx) => ({
          ...el,
          id: `el-${el.type}-${Date.now().toString(36).slice(-4)}-${idx}`,
          zIndex: nextZ++,
        }));
      }

      if (toInsert.length === 0) return;

      const updatedSlide: Slide = {
        ...baseSlide,
        elements: [...existing, ...toInsert],
      };

      recordEditHistory(decksRef.current, 0);
      setDecks((prev) =>
        prev.map((d) =>
          d.id !== activeDeck.id
            ? d
            : { ...d, slides: d.slides.map((s, idx) => (idx === safeIndex ? updatedSlide : s)) }
        )
      );
      setSelectedElementId(toInsert[0].id);
      setCroppingElementId(null);
      startSlidePlayback(updatedSlide);
    },
    [activeDeck.id, safeIndex, recordEditHistory, startSlidePlayback]
  );

  const handleCreateSlideFromCustomLibraryItem = useCallback(
    (item: CustomLibraryItem) => {
      let created: Slide;
      const newSlideId = `slide-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;

      if (item.kind === 'slide-standard' && item.slide) {
        created = {
          ...(JSON.parse(JSON.stringify(item.slide)) as Slide),
          id: newSlideId,
        };
      } else if (item.kind === 'element' && item.element) {
        const elClone = JSON.parse(JSON.stringify(item.element)) as CustomSceneElement;
        elClone.id = `el-${elClone.type}-${Date.now().toString(36).slice(-4)}`;
        elClone.zIndex = 1;
        created = {
          id: newSlideId,
          layout: 'custom-scene',
          title: item.name,
          subtitle: '',
          notes: `Creado desde estándar "${item.name}".`,
          animation: {
            ...DEFAULT_SLIDE_ANIMATION,
            playbackMode: 'auto',
            durationSec: 0.45,
          },
          elements: [elClone],
        };
      } else {
        return;
      }

      const insertAt = safeIndex + 1;
      recordEditHistory(decksRef.current, 0);
      setDecks((prev) =>
        prev.map((d) => {
          if (d.id !== activeDeck.id) return d;
          const nextSlides = [...d.slides];
          nextSlides.splice(insertAt, 0, created);
          return { ...d, slides: nextSlides };
        })
      );
      setActiveSlideIndex(insertAt);
      setSelectedElementId(null);
      setCroppingElementId(null);
      clearTransientLaser();
      startSlidePlayback(created);
    },
    [activeDeck.id, safeIndex, recordEditHistory, clearTransientLaser, startSlidePlayback]
  );

  const handleUpdateCustomLibraryItem = useCallback(
    (id: string, patch: { name?: string; category?: string }) => {
      setCustomLibraryItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
      );
    },
    []
  );

  const handleDeleteCustomLibraryItem = useCallback((id: string) => {
    setCustomLibraryItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleImportCustomLibraryItems = useCallback((incoming: CustomLibraryItem[]) => {
    if (incoming.length === 0) return;
    setCustomLibraryItems((prev) => {
      const existingIds = new Set(prev.map((p) => p.id));
      const deduped = incoming.map((item) =>
        existingIds.has(item.id)
          ? { ...item, id: `${item.id}-${Math.random().toString(36).slice(2, 5)}` }
          : item
      );
      return [...deduped, ...prev];
    });
  }, []);

  const handleSelectDeck = useCallback(
    (deckId: string) => {
      const target = decks.find((d) => d.id === deckId);
      if (!target) return;
      setActiveDeckId(target.id);
      setVariant(target.defaultVariant);
      setIdentity(target.defaultIdentity);
      if (target.defaultTheme) {
        applyThemeWithInk(target.defaultTheme);
      }
      goToSlide(0, target);
    },
    [decks, goToSlide, applyThemeWithInk]
  );

  const handleCreateCourse = useCallback((name: string): string => {
    const id = `course-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    setCourses((prev) => [...prev, { id, name: name.trim() }]);
    return id;
  }, []);

  const handleRenameCourse = useCallback((courseId: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setCourses((prev) => prev.map((c) => (c.id === courseId ? { ...c, name: trimmed } : c)));
    setDecks((prev) =>
      prev.map((d) => (d.courseId === courseId ? { ...d, courseName: trimmed } : d))
    );
  }, []);

  const handleCreateDeckInCourse = useCallback(
    (courseId: string, title: string) => {
      const course = courses.find((c) => c.id === courseId);
      const created = {
        ...createBlankDeck(courseId, course?.name ?? 'General', title),
        defaultTheme: theme,
      };
      recordEditHistory(decksRef.current, 0);
      setDecks((prev) => [...prev, created]);
      setActiveDeckId(created.id);
      setVariant(created.defaultVariant);
      setIdentity(created.defaultIdentity);
      setActiveSlideIndex(0);
      clearTransientLaser();
      if (created.slides[0]) {
        startSlidePlayback(created.slides[0]);
      }
    },
    [courses, theme, recordEditHistory, clearTransientLaser, startSlidePlayback]
  );

  const handleDeleteDeck = useCallback(
    (deckId: string) => {
      if (decks.length <= 1) return;
      const remaining = decks.filter((d) => d.id !== deckId);
      if (remaining.length === 0) return;
      recordEditHistory(decks, 0);
      setDecks(remaining);
      if (activeDeckId === deckId) {
        const nextDeck = remaining[0];
        setActiveDeckId(nextDeck.id);
        setVariant(nextDeck.defaultVariant);
        setIdentity(nextDeck.defaultIdentity);
        if (nextDeck.defaultTheme) {
          applyThemeWithInk(nextDeck.defaultTheme);
        }
        goToSlide(0, nextDeck);
      }
    },
    [decks, activeDeckId, recordEditHistory, applyThemeWithInk, goToSlide]
  );

  const handleAssignDeckCourse = useCallback(
    (deckId: string, courseId: string) => {
      const course = courses.find((c) => c.id === courseId);
      recordEditHistory(decksRef.current, 0);
      setDecks((prev) =>
        prev.map((d) =>
          d.id === deckId ? { ...d, courseId, courseName: course?.name ?? d.courseName } : d
        )
      );
    },
    [courses, recordEditHistory]
  );

  const handleAddSlide = useCallback(() => {
    // New slides default directly to unified free canvas (custom-scene)
    const created = createBlankSlide('custom-scene');

    recordEditHistory(decksRef.current, 0);
    setDecks((prev) =>
      prev.map((d) =>
        d.id === activeDeck.id ? { ...d, slides: [...d.slides, created] } : d
      )
    );
    setActiveSlideIndex(activeDeck.slides.length);
    startSlidePlayback(created);
  }, [activeDeck, recordEditHistory, startSlidePlayback]);

  const handleDuplicateSlide = useCallback(
    (idx: number) => {
      const source = activeDeck.slides[idx];
      if (!source) return;
      const clone: Slide = {
        ...JSON.parse(JSON.stringify(source)),
        id: `slide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      recordEditHistory(decksRef.current, 0);
      setDecks((prev) =>
        prev.map((d) => {
          if (d.id !== activeDeck.id) return d;
          const nextSlides = [...d.slides];
          nextSlides.splice(idx + 1, 0, clone);
          return { ...d, slides: nextSlides };
        })
      );
      setActiveSlideIndex(idx + 1);
      startSlidePlayback(clone);
    },
    [activeDeck, recordEditHistory, startSlidePlayback]
  );

  const handleDeleteSlideAt = useCallback(
    (idxToDelete: number) => {
      if (activeDeck.slides.length <= 1) return;
      const remaining = activeDeck.slides.filter((_, i) => i !== idxToDelete);
      recordEditHistory(decksRef.current, 0);
      setDecks((prev) =>
        prev.map((d) => (d.id === activeDeck.id ? { ...d, slides: remaining } : d))
      );
      const nextIdx =
        idxToDelete < safeIndex
          ? safeIndex - 1
          : Math.max(0, Math.min(remaining.length - 1, safeIndex));
      setActiveSlideIndex(nextIdx);
      clearTransientLaser();
      if (remaining[nextIdx]) {
        startSlidePlayback(remaining[nextIdx], 'direct');
      }
    },
    [activeDeck, safeIndex, recordEditHistory, clearTransientLaser, startSlidePlayback]
  );

  const handleDeleteCurrentSlide = useCallback(() => {
    handleDeleteSlideAt(safeIndex);
  }, [handleDeleteSlideAt, safeIndex]);

  const handleResetDecks = useCallback(() => {
    const fresh = createInitialDecks();
    setCourses([...DEFAULT_COURSES]);
    setDecks(fresh);
    setEditHistory({ past: [], future: [] });
    setActiveDeckId(fresh[0].id);
    setActiveSlideIndex(0);
    setVariant(fresh[0].defaultVariant);
    setIdentity(fresh[0].defaultIdentity);
    if (fresh[0].defaultTheme) {
      applyThemeWithInk(fresh[0].defaultTheme);
    }
    setStrokesBySlide({});
    setDrawingHistoryBySlide({});
    clearTransientLaser();
    if (fresh[0].slides[0]) {
      startSlidePlayback(fresh[0].slides[0]);
    }
  }, [applyThemeWithInk, clearTransientLaser, startSlidePlayback]);

  // ============================================================================
  // VISUALIZATION LIBRARY & EXPERIMENTS INBOX ACTIONS
  // ============================================================================
  const handleInsertTemplateIntoCurrentSlide = useCallback(
    (template: VisualizationTemplate) => {
      const insertedElements = template.createInsertElements();
      const prev = currentSlideRef.current;
      let updatedSlide: Slide;

      if (prev.layout === 'custom-scene') {
        const existing = prev.elements ?? [];
        const baseZ = getNextZIndex(existing);
        const withZ = insertedElements.map((el, i) => ({
          ...el,
          zIndex: el.zIndex ?? baseZ + i,
        }));
        updatedSlide = {
          ...prev,
          elements: [...existing, ...withZ],
        };
      } else {
        const converted = convertSlideToCustomScene(prev);
        const existing = converted.elements ?? [];
        const baseZ = getNextZIndex(existing);
        const withZ = insertedElements.map((el, i) => ({
          ...el,
          zIndex: el.zIndex ?? baseZ + i,
        }));
        updatedSlide = {
          ...converted,
          elements: [...existing, ...withZ],
        };
      }

      handleUpdateCurrentSlide(() => updatedSlide);

      if (insertedElements[0]) {
        setSelectedElementId(insertedElements[0].id);
      }
      startSlidePlayback(updatedSlide);
    },
    [handleUpdateCurrentSlide, startSlidePlayback]
  );

  const handleCreateSlideFromTemplate = useCallback(
    (template: VisualizationTemplate) => {
      const created = template.createSlide();
      const insertAt = safeIndex + 1;
      recordEditHistory(decksRef.current, 0);
      setDecks((prev) =>
        prev.map((d) => {
          if (d.id !== activeDeck.id) return d;
          const nextSlides = [...d.slides];
          nextSlides.splice(insertAt, 0, created);
          return { ...d, slides: nextSlides };
        })
      );
      setActiveSlideIndex(insertAt);
      setSelectedElementId(null);
      setMultiSelectedIds([]);
      setCroppingElementId(null);
      clearTransientLaser();
      startSlidePlayback(created);
    },
    [activeDeck.id, safeIndex, recordEditHistory, clearTransientLaser, startSlidePlayback]
  );

  const handleApplyUniversalTemplate = useCallback(
    (template: VisualizationTemplate) => {
      const generated = template.createSlide();
      const updatedSlide: Slide = {
        ...generated,
        id: currentSlideRef.current.id,
      };
      handleUpdateCurrentSlide(() => updatedSlide);
      setSelectedElementId(null);
      setMultiSelectedIds([]);
      setCroppingElementId(null);
      startSlidePlayback(updatedSlide);
    },
    [handleUpdateCurrentSlide, startSlidePlayback]
  );

  // ============================================================================
  // MANIM CLIPS REUSABLE LIBRARY
  // ============================================================================
  const handleSaveManimClip = useCallback((clip: Omit<ManimClipItem, 'id' | 'createdAt'>) => {
    const item: ManimClipItem = {
      ...clip,
      id: `manim-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      createdAt: new Date().toISOString(),
    };
    setManimClips((prev) => [item, ...prev]);
  }, []);

  const handleDeleteManimClip = useCallback((id: string) => {
    setManimClips((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleInsertManimClip = useCallback(
    (clip: ManimClipItem) => {
      const curr = currentSlideRef.current;
      const baseSlide = curr.layout === 'custom-scene' ? curr : convertSlideToCustomScene(curr);
      const existing = baseSlide.elements ?? [];
      const newId = `el-manim-${Date.now().toString(36).slice(-4)}`;
      const videoEl: CustomSceneElement = {
        id: newId,
        type: 'video',
        label: clip.name,
        x: 240,
        y: 220,
        w: 1120,
        h: 630,
        videoSourceType: 'manim',
        videoSrc: clip.cachedVideoUrl ?? '',
        videoFilename: `${clip.name.toLowerCase().replace(/\s+/g, '_')}.mp4`,
        videoFps: clip.fps,
        manimCode: clip.code,
        manimQuality: clip.quality,
        manimClipName: clip.name,
        zIndex: getNextZIndex(existing),
      };
      const updatedSlide: Slide = {
        ...baseSlide,
        elements: [...existing, videoEl],
      };
      handleUpdateCurrentSlide(() => updatedSlide);
      setSelectedElementId(newId);
      setMultiSelectedIds([newId]);
      setActiveEditTab('inspector');
    },
    [handleUpdateCurrentSlide]
  );

  const handleCreateSlideFromManimClip = useCallback(
    (clip: ManimClipItem) => {
      const created: Slide = {
        id: `slide-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        layout: 'custom-scene',
        title: clip.name,
        subtitle: '',
        notes: `Clip Manim reutilizable (${clip.fps} fps, -${clip.quality}).`,
        animation: {
          ...DEFAULT_SLIDE_ANIMATION,
          playbackMode: 'auto',
          durationSec: 0.45,
        },
        elements: [
          {
            id: `el-title-${Date.now().toString(36).slice(-4)}`,
            type: 'text',
            label: 'Título',
            x: 110,
            y: 72,
            w: 1700,
            h: 110,
            title: clip.name,
            fontSize: 48,
            align: 'left',
            zIndex: 1,
          },
          {
            id: `el-manim-${Date.now().toString(36).slice(-4)}`,
            type: 'video',
            label: clip.name,
            x: 160,
            y: 200,
            w: 1600,
            h: 780,
            videoSourceType: 'manim',
            videoSrc: clip.cachedVideoUrl ?? '',
            videoFilename: `${clip.name.toLowerCase().replace(/\s+/g, '_')}.mp4`,
            videoFps: clip.fps,
            manimCode: clip.code,
            manimQuality: clip.quality,
            manimClipName: clip.name,
            zIndex: 2,
          },
        ],
      };
      const insertAt = safeIndex + 1;
      recordEditHistory(decksRef.current, 0);
      setDecks((prev) =>
        prev.map((d) => {
          if (d.id !== activeDeck.id) return d;
          const nextSlides = [...d.slides];
          nextSlides.splice(insertAt, 0, created);
          return { ...d, slides: nextSlides };
        })
      );
      setActiveSlideIndex(insertAt);
      setSelectedElementId(null);
      setMultiSelectedIds([]);
      setCroppingElementId(null);
      clearTransientLaser();
      startSlidePlayback(created);
    },
    [activeDeck.id, safeIndex, recordEditHistory, clearTransientLaser, startSlidePlayback]
  );

  // ============================================================================
  // AUTOMATIC VISUAL QA LINTER ACTIONS
  // ============================================================================
  const handleHoverQaElements = useCallback(
    (ids: string[], severity: 'error' | 'warning' = 'warning') => {
      if (ids.length === 0) {
        setQaHoverState(null);
      } else {
        setQaHoverState({ ids, severity });
      }
    },
    []
  );

  const handleAutoFixQa = useCallback(() => {
    handleUpdateCurrentSlide((prev) => autoFixSlideVisualIssues(prev));
    setQaHoverState(null);
  }, [handleUpdateCurrentSlide]);

  const handleApplyExperiment = useCallback(
    (proposal: ExperimentProposal, mode: 'replace' | 'insert') => {
      const clonedSlide: Slide = {
        ...JSON.parse(JSON.stringify(proposal.slide)),
        id:
          mode === 'replace'
            ? currentSlide.id
            : `slide-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      };

      recordEditHistory(decksRef.current, 0);
      if (mode === 'replace') {
        setDecks((prev) =>
          prev.map((d) => {
            if (d.id !== activeDeck.id) return d;
            return {
              ...d,
              slides: d.slides.map((s, idx) => (idx === safeIndex ? clonedSlide : s)),
            };
          })
        );
      } else {
        const insertAt = safeIndex + 1;
        setDecks((prev) =>
          prev.map((d) => {
            if (d.id !== activeDeck.id) return d;
            const nextSlides = [...d.slides];
            nextSlides.splice(insertAt, 0, clonedSlide);
            return { ...d, slides: nextSlides };
          })
        );
        setActiveSlideIndex(insertAt);
      }

      setExperiments((prev) => prev.filter((item) => item.id !== proposal.id));
      setSelectedElementId(null);
      setCroppingElementId(null);
      clearTransientLaser();
      startSlidePlayback(clonedSlide);
    },
    [activeDeck.id, currentSlide.id, safeIndex, recordEditHistory, clearTransientLaser, startSlidePlayback]
  );

  const handleDiscardExperiment = useCallback((id: string) => {
    setExperiments((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleAddExperiment = useCallback((proposal: ExperimentProposal) => {
    setExperiments((prev) => [proposal, ...prev]);
  }, []);

  const handleRestoreDemoExperiments = useCallback(() => {
    setExperiments(createDemoExperiments());
  }, []);

  // ============================================================================
  // AI / JSON WORKFLOW (Full Deck + Single Slide + Slide Prompt + Deck Prompt)
  // ============================================================================
  const copyToClipboard = useCallback((text: string, badge: NonNullable<CopiedBadgeType>) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedBadge(badge);
    window.setTimeout(() => {
      setCopiedBadge((curr) => (curr === badge ? null : curr));
    }, 2200);
  }, []);

  const handleCopyDeckJson = useCallback(() => {
    copyToClipboard(serializeDeckSchema(activeDeck), 'deck');
  }, [activeDeck, copyToClipboard]);

  const handleExportDeckJson = useCallback(
    (embedAssets: boolean) => {
      void (async () => {
        try {
          const jsonText = await exportDeckWithAssetsOption(activeDeck, embedAssets);
          const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const slug =
            activeDeck.title
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/(^-|-$)/g, '') || 'presentacion';
          const a = document.createElement('a');
          a.href = url;
          a.download = `${slug}${embedAssets ? '-portable' : ''}.kroma.json`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          if (!embedAssets && navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(jsonText).catch(() => {});
          }
          setCopiedBadge('deck');
          window.setTimeout(() => {
            setCopiedBadge((curr) => (curr === 'deck' ? null : curr));
          }, 2200);
        } catch {
          copyToClipboard(serializeDeckSchema(activeDeck), 'deck');
        }
      })();
    },
    [activeDeck, copyToClipboard]
  );

  const handleCopySlideJson = useCallback(() => {
    copyToClipboard(serializeSlideSchema(currentSlide), 'slide');
  }, [currentSlide, copyToClipboard]);

  const handleCopyAiContext = useCallback(() => {
    copyToClipboard(buildAiSlideContextMarkdown(currentSlide, variant, identity), 'ai-context');
  }, [currentSlide, variant, identity, copyToClipboard]);

  const handleCopyAiDeckContext = useCallback(() => {
    copyToClipboard(
      buildAiDeckContextMarkdown(activeDeck, variant, identity),
      'ai-deck-context'
    );
  }, [activeDeck, variant, identity, copyToClipboard]);

  const handleCopyQaFixPrompt = useCallback(() => {
    copyToClipboard(
      buildQaCorrectionPrompt(currentSlide, visualQaIssues, variant, identity),
      'qa-fix'
    );
  }, [currentSlide, visualQaIssues, variant, identity, copyToClipboard]);

  const handleCopyQuickAiPrompt = useCallback(
    (kind: QuickAiActionType) => {
      copyToClipboard(
        buildQuickAiPrompt(kind, currentSlide, activeDeck, variant, identity),
        'quick-ai'
      );
    },
    [currentSlide, activeDeck, variant, identity, copyToClipboard]
  );

  const handleCopyMasterNewDeckPrompt = useCallback(() => {
    copyToClipboard(buildMasterNewDeckPrompt(variant, identity), 'master-new-deck');
  }, [variant, identity, copyToClipboard]);

  const handleCopyMasterIterateDeckPrompt = useCallback(() => {
    copyToClipboard(
      buildMasterIterateDeckPrompt(activeDeck, variant, identity),
      'master-iterate-deck'
    );
  }, [activeDeck, variant, identity, copyToClipboard]);

  const handleImportDeck = useCallback(
    (importedDeck: Deck) => {
      void (async () => {
        const offloadedDeck = await offloadDeckDataUrlsToIndexedDb(importedDeck);
        let resolvedCourseId = offloadedDeck.courseId;
        if (!resolvedCourseId && offloadedDeck.courseName) {
          const existingCourse = courses.find(
            (c) => c.name.toLowerCase() === offloadedDeck.courseName!.toLowerCase()
          );
          if (existingCourse) {
            resolvedCourseId = existingCourse.id;
          } else {
            const newId = `course-${Date.now().toString(36)}`;
            setCourses((prev) => [...prev, { id: newId, name: offloadedDeck.courseName! }]);
            resolvedCourseId = newId;
          }
        }
        const normalizedDeck: Deck = {
          ...offloadedDeck,
          courseId: resolvedCourseId ?? activeDeck.courseId ?? courses[0]?.id ?? 'course-general',
        };

        recordEditHistory(decksRef.current, 0);
        setDecks((prev) => [...prev, normalizedDeck]);
        setActiveDeckId(normalizedDeck.id);
        setVariant(normalizedDeck.defaultVariant);
        setIdentity(normalizedDeck.defaultIdentity);
        if (normalizedDeck.defaultTheme) {
          applyThemeWithInk(normalizedDeck.defaultTheme);
        }
        setActiveSlideIndex(0);
        clearTransientLaser();
        if (normalizedDeck.slides[0]) {
          startSlidePlayback(normalizedDeck.slides[0]);
        }
      })();
    },
    [courses, activeDeck.courseId, recordEditHistory, applyThemeWithInk, clearTransientLaser, startSlidePlayback]
  );

  const handleReplaceActiveDeck = useCallback(
    (replacementDeck: Deck) => {
      void (async () => {
        const offloadedDeck = await offloadDeckDataUrlsToIndexedDb(replacementDeck);
        const normalizedDeck: Deck = {
          ...offloadedDeck,
          id: activeDeck.id,
          courseId: offloadedDeck.courseId ?? activeDeck.courseId,
        };
        recordEditHistory(decksRef.current, 0);
        setDecks((prev) => prev.map((d) => (d.id === activeDeck.id ? normalizedDeck : d)));
        setVariant(normalizedDeck.defaultVariant);
        setIdentity(normalizedDeck.defaultIdentity);
        if (normalizedDeck.defaultTheme) {
          applyThemeWithInk(normalizedDeck.defaultTheme);
        }
        setActiveSlideIndex(0);
        setSelectedElementId(null);
        setMultiSelectedIds([]);
        setCroppingElementId(null);
        clearTransientLaser();
        if (normalizedDeck.slides[0]) {
          startSlidePlayback(normalizedDeck.slides[0]);
        }
      })();
    },
    [
      activeDeck.id,
      activeDeck.courseId,
      recordEditHistory,
      applyThemeWithInk,
      clearTransientLaser,
      startSlidePlayback,
    ]
  );

  const handleReplaceCurrentSlideJson = useCallback(
    (replacement: Slide) => {
      void (async () => {
        const offloaded = await offloadSlideDataUrlsToIndexedDb(replacement);
        const normalized: Slide = {
          ...offloaded,
          id: currentSlide.id,
        };
        recordEditHistory(decksRef.current, 0);
        setDecks((prev) =>
          prev.map((d) => {
            if (d.id !== activeDeck.id) return d;
            return {
              ...d,
              slides: d.slides.map((s, idx) => (idx === safeIndex ? normalized : s)),
            };
          })
        );
        setSelectedElementId(null);
        setMultiSelectedIds([]);
        setCroppingElementId(null);
        clearTransientLaser();
        startSlidePlayback(normalized);
      })();
    },
    [activeDeck.id, safeIndex, currentSlide.id, recordEditHistory, clearTransientLaser, startSlidePlayback]
  );

  const handleInsertSlideJson = useCallback(
    (inserted: Slide) => {
      void (async () => {
        const offloaded = await offloadSlideDataUrlsToIndexedDb(inserted);
        const insertAt = safeIndex + 1;
        recordEditHistory(decksRef.current, 0);
        setDecks((prev) =>
          prev.map((d) => {
            if (d.id !== activeDeck.id) return d;
            const nextSlides = [...d.slides];
            nextSlides.splice(insertAt, 0, offloaded);
            return { ...d, slides: nextSlides };
          })
        );
        setActiveSlideIndex(insertAt);
        setSelectedElementId(null);
        setMultiSelectedIds([]);
        setCroppingElementId(null);
        clearTransientLaser();
        startSlidePlayback(offloaded);
      })();
    },
    [activeDeck.id, safeIndex, recordEditHistory, clearTransientLaser, startSlidePlayback]
  );

  // Synchronized Pen, Shapes & Laser handlers (zero-re-render ref bus + commit ONLY on pointerup)
  const currentStrokes = strokesBySlide[currentSlide.id] ?? [];
  const whiteboardStrokes =
    viewMode === 'present' ? slaveWhiteboardStrokes : activeWbSheet?.strokes ?? [];
  slaveWhiteboardStrokesRef.current = slaveWhiteboardStrokes;
  whiteboardStrokesRef.current = whiteboardStrokes;
  const displayedStrokes = whiteboardActive ? whiteboardStrokes : currentStrokes;

  const handleCommitStroke = useCallback(
    (stroke: Stroke) => {
      if (!stroke || stroke.points.length === 0) return;
      const slideId = currentSlideRef.current.id;
      if (whiteboardActiveRef.current) {
        if (viewMode === 'present') {
          const prevList = slaveWhiteboardStrokesRef.current;
          const nextList = [...prevList, stroke];
          pushWhiteboardHistorySnapshot('__present_wb__', prevList);
          slaveWhiteboardStrokesRef.current = nextList;
          setSlaveWhiteboardStrokes(nextList);
          broadcastStrokesSync(slideId, nextList, true);
          return;
        }
        const sheets = whiteboardsBySlideRef.current[slideId] ?? [];
        if (sheets.length === 0) {
          const fresh = createWhiteboardSheet(whiteboardAutoSaveRef.current);
          const nextStrokes = [stroke];
          pushWhiteboardHistorySnapshot(fresh.id, []);
          setWhiteboardsBySlide((prev) => ({
            ...prev,
            [slideId]: [{ ...fresh, strokes: nextStrokes }],
          }));
          setWhiteboardPageIndexBySlide((prev) => ({ ...prev, [slideId]: 0 }));
          broadcastStrokesSync(slideId, nextStrokes, true);
          return;
        }
        const rawIdx = whiteboardPageIndexBySlideRef.current[slideId] ?? 0;
        const idx = Math.max(0, Math.min(sheets.length - 1, rawIdx));
        const targetSheet = sheets[idx];
        const nextStrokes = [...targetSheet.strokes, stroke];
        pushWhiteboardHistorySnapshot(targetSheet.id, targetSheet.strokes);
        setWhiteboardsBySlide((prev) => ({
          ...prev,
          [slideId]: (prev[slideId] ?? []).map((sheet) =>
            sheet.id === targetSheet.id ? { ...sheet, strokes: nextStrokes } : sheet
          ),
        }));
        broadcastStrokesSync(slideId, nextStrokes, true);
        return;
      }

      const prevList = strokesBySlideRef.current[slideId] ?? [];
      const nextList = [...prevList, stroke];
      pushDrawingHistorySnapshot(slideId, prevList);
      setStrokesBySlide((prev) => ({
        ...prev,
        [slideId]: nextList,
      }));
      broadcastStrokesSync(slideId, nextList, false);
    },
    [viewMode, pushDrawingHistorySnapshot, pushWhiteboardHistorySnapshot, broadcastStrokesSync]
  );

  const handleLiveStrokeTick = useCallback(
    (stroke: Stroke | null) => {
      if (!syncChannelRef.current) return;
      const now = performance.now();
      if (stroke !== null && now - lastLiveStrokeSyncRef.current < 33) {
        return;
      }
      lastLiveStrokeSyncRef.current = now;
      safePostSyncMessage({
        type: 'LIVE_STROKE_TICK',
        senderId: senderIdRef.current,
        payload: {
          slideId: whiteboardActiveRef.current ? '__whiteboard__' : currentSlideRef.current.id,
          stroke,
        },
      });
    },
    [safePostSyncMessage]
  );

  const handleEraseAtPoint = useCallback(
    (x: number, y: number) => {
      const slideId = currentSlideRef.current.id;
      if (whiteboardActiveRef.current) {
        if (viewMode === 'present') {
          const list = slaveWhiteboardStrokesRef.current;
          const filtered = list.filter((s) => !hitTestStroke(s, x, y));
          if (filtered.length === list.length) return;
          const now = performance.now();
          if (now - lastEraseHistoryRef.current > 400) {
            pushWhiteboardHistorySnapshot('__present_wb__', list);
          }
          lastEraseHistoryRef.current = now;
          slaveWhiteboardStrokesRef.current = filtered;
          setSlaveWhiteboardStrokes(filtered);
          broadcastStrokesSync(slideId, filtered, true);
          return;
        }
        const sheets = whiteboardsBySlideRef.current[slideId] ?? [];
        if (sheets.length === 0) return;
        const rawIdx = whiteboardPageIndexBySlideRef.current[slideId] ?? 0;
        const idx = Math.max(0, Math.min(sheets.length - 1, rawIdx));
        const targetSheet = sheets[idx];
        if (!targetSheet) return;
        const list = targetSheet.strokes;
        const filtered = list.filter((s) => !hitTestStroke(s, x, y));
        if (filtered.length === list.length) return;
        const now = performance.now();
        if (now - lastEraseHistoryRef.current > 400) {
          pushWhiteboardHistorySnapshot(targetSheet.id, list);
        }
        lastEraseHistoryRef.current = now;
        setWhiteboardsBySlide((prev) => ({
          ...prev,
          [slideId]: (prev[slideId] ?? []).map((sheet) =>
            sheet.id === targetSheet.id ? { ...sheet, strokes: filtered } : sheet
          ),
        }));
        broadcastStrokesSync(slideId, filtered, true);
        return;
      }

      const list = strokesBySlideRef.current[slideId] ?? [];
      const filtered = list.filter((s) => !hitTestStroke(s, x, y));
      if (filtered.length === list.length) return;
      const now = performance.now();
      if (now - lastEraseHistoryRef.current > 400) {
        pushDrawingHistorySnapshot(slideId, list);
      }
      lastEraseHistoryRef.current = now;
      setStrokesBySlide((prev) => ({ ...prev, [slideId]: filtered }));
      broadcastStrokesSync(slideId, filtered, false);
    },
    [viewMode, pushDrawingHistorySnapshot, pushWhiteboardHistorySnapshot, broadcastStrokesSync]
  );

  const handleClearStrokes = useCallback(() => {
    const slideId = currentSlideRef.current.id;
    if (whiteboardActiveRef.current) {
      if (viewMode === 'present') {
        const list = slaveWhiteboardStrokesRef.current;
        if (list.length > 0) {
          pushWhiteboardHistorySnapshot('__present_wb__', list);
          slaveWhiteboardStrokesRef.current = [];
          setSlaveWhiteboardStrokes([]);
          broadcastStrokesSync(slideId, [], true);
        }
        clearTransientLaser();
        return;
      }
      const sheets = whiteboardsBySlideRef.current[slideId] ?? [];
      if (sheets.length > 0) {
        const rawIdx = whiteboardPageIndexBySlideRef.current[slideId] ?? 0;
        const idx = Math.max(0, Math.min(sheets.length - 1, rawIdx));
        const targetSheet = sheets[idx];
        if (targetSheet && targetSheet.strokes.length > 0) {
          pushWhiteboardHistorySnapshot(targetSheet.id, targetSheet.strokes);
          setWhiteboardsBySlide((prev) => ({
            ...prev,
            [slideId]: (prev[slideId] ?? []).map((sheet) =>
              sheet.id === targetSheet.id ? { ...sheet, strokes: [] } : sheet
            ),
          }));
          broadcastStrokesSync(slideId, [], true);
        }
      }
      clearTransientLaser();
      return;
    }

    const list = strokesBySlideRef.current[slideId] ?? [];
    if (list.length > 0) {
      pushDrawingHistorySnapshot(slideId, list);
    }
    setStrokesBySlide((prev) => ({ ...prev, [slideId]: [] }));
    broadcastStrokesSync(slideId, [], false);
    clearTransientLaser();
  }, [
    viewMode,
    pushDrawingHistorySnapshot,
    pushWhiteboardHistorySnapshot,
    clearTransientLaser,
    broadcastStrokesSync,
  ]);

  handleClearStrokesRef.current = handleClearStrokes;

  const handleLaserHoverTick = useCallback(
    (points: LaserPoint[]) => {
      if (!syncChannelRef.current) return;
      const now = performance.now();
      if (points.length > 0 && now - lastLaserHoverSyncRef.current < 33) {
        return;
      }
      lastLaserHoverSyncRef.current = now;
      safePostSyncMessage({
        type: 'LASER_TICK',
        senderId: senderIdRef.current,
        payload: { hoverPoints: points },
      });
    },
    [safePostSyncMessage]
  );

  const handleActiveLaserTick = useCallback(
    (stroke: LaserStroke | null) => {
      if (!syncChannelRef.current) return;
      const now = performance.now();
      if (stroke !== null && now - lastActiveLaserSyncRef.current < 33) {
        return;
      }
      lastActiveLaserSyncRef.current = now;
      safePostSyncMessage({
        type: 'LASER_TICK',
        senderId: senderIdRef.current,
        payload: { activeLaser: stroke },
      });
    },
    [safePostSyncMessage]
  );

  const handleCommitLaserStroke = useCallback(
    (stroke: LaserStroke) => {
      if (!syncChannelRef.current) return;
      safePostSyncMessage({
        type: 'LASER_TICK',
        senderId: senderIdRef.current,
        payload: { committedLaser: stroke },
      });
    },
    [safePostSyncMessage]
  );

  const handleTriggerPdfPrint = useCallback((outputName: string) => {
    const prevTitle = document.title;
    document.title = outputName;
    window.setTimeout(() => {
      window.print();
      window.setTimeout(() => {
        document.title = prevTitle;
      }, 400);
    }, 60);
  }, []);

  // ============================================================================
  // STRICT MASTER-SLAVE BROADCASTCHANNEL SYNC ("kroma-deck-sync")
  // Admin emits separated non-duplicate channels; ?view=present only listens + REQUEST_STATE.
  // ============================================================================
  const latestSnapshotRef = useRef<SyncStateSnapshot>({
    decks,
    activeDeckId: activeDeck.id,
    activeSlideIndex: safeIndex,
    theme,
    variant,
    identity,
    animProgress,
    targetProgress,
    liveLoopPhase,
    isInspectingKeyframe,
    laserDurationSec,
    activeTool,
    drawingShape,
    penStyle,
    penColor,
    penWidth,
    penOpacity,
    penOpacityByStyle,
    penSmoothing,
    favoritePenPrimary,
    favoritePenSecondary,
    shortcuts,
    strokesBySlide,
    whiteboardActive,
    whiteboardStrokes,
    camera,
    videoState,
    videoFullscreen,
  });

  latestSnapshotRef.current = {
    decks,
    activeDeckId: activeDeck.id,
    activeSlideIndex: safeIndex,
    theme,
    variant,
    identity,
    animProgress,
    targetProgress,
    liveLoopPhase,
    isInspectingKeyframe,
    laserDurationSec,
    activeTool,
    drawingShape,
    penStyle,
    penColor,
    penWidth,
    penOpacity,
    penOpacityByStyle,
    penSmoothing,
    favoritePenPrimary,
    favoritePenSecondary,
    shortcuts,
    strokesBySlide,
    whiteboardActive,
    whiteboardStrokes,
    camera,
    videoState,
    videoFullscreen,
  };

  // Proactively sync the active slide's binary assets to the local Vite relay (/api/sync-assets)
  // so LAN mobile devices can hydrate images/videos immediately without manual exports.
  useEffect(() => {
    if (viewMode === 'present') return;
    void syncSlideAssetsToServer(currentSlide);
  }, [viewMode, currentSlide]);

  useEffect(() => {
    const transport = createDualSyncTransport(senderIdRef.current);
    syncChannelRef.current = transport;
    setSyncStatus(transport.getStatus());

    const sendPresentViewportIfKnown = () => {
      if (viewMode !== 'present') return;
      const vp = presentViewportRef.current ?? {
        width: Math.round(window.innerWidth),
        height: Math.round(window.innerHeight),
      };
      if (vp.width >= 100 && vp.height >= 100) {
        transport.postMessage({
          type: 'VIEWPORT_SYNC',
          senderId: senderIdRef.current,
          payload: vp,
        } satisfies SyncMessage);
      }
    };

    const unsubscribeStatus = transport.onStatusChange((nextStatus) => {
      setSyncStatus(nextStatus);
      // When a LAN WebSocket connection comes online, request state on ?view=present
      // (or on a remote non-localhost ?view=admin) so the device syncs immediately with the PC.
      if (nextStatus === 'network') {
        if (viewMode === 'present' || !isLocalhostOrigin()) {
          transport.postMessage({
            type: 'REQUEST_STATE',
            senderId: senderIdRef.current,
          } satisfies SyncMessage);
        }
        if (viewMode === 'present') {
          sendPresentViewportIfKnown();
        } else if (viewMode === 'admin') {
          transport.postMessage({
            type: 'REQUEST_VIEWPORT',
            senderId: senderIdRef.current,
          } satisfies SyncMessage);
        }
      }
    });

    const VALID_TOOLS = new Set<DrawingTool>(['none', 'pen', 'eraser', 'laser', 'pan']);
    const VALID_SHAPES = new Set<DrawingShape>(['freehand', 'line', 'arrow', 'rect', 'ellipse']);

    const applyIncomingPenOptions = (incoming: {
      activeTool?: DrawingTool;
      drawingShape?: DrawingShape;
      penStyle?: ActiveStrokeStyle;
      penColor?: string;
      penWidth?: number;
      penOpacity?: number;
      penOpacityByStyle?: PenOpacityByStyle;
      penSmoothing?: number;
      favoritePenPrimary?: ActiveStrokeStyle;
      favoritePenSecondary?: ActiveStrokeStyle;
      shortcuts?: ShortcutConfig;
    }) => {
      const nextTool: DrawingTool =
        incoming.activeTool && VALID_TOOLS.has(incoming.activeTool)
          ? incoming.activeTool
          : activeToolRef.current;
      const nextShape: DrawingShape =
        incoming.drawingShape && VALID_SHAPES.has(incoming.drawingShape)
          ? incoming.drawingShape
          : drawingShapeRef.current;
      const nextStyle: ActiveStrokeStyle = incoming.penStyle
        ? normalizeActiveStrokeStyle(incoming.penStyle)
        : penStyleRef.current;
      const nextColor: string =
        typeof incoming.penColor === 'string' && incoming.penColor.trim().length > 0
          ? incoming.penColor
          : penColorRef.current;
      const nextWidth: number =
        typeof incoming.penWidth === 'number' && Number.isFinite(incoming.penWidth)
          ? Math.max(0.5, Math.min(40, Math.round(incoming.penWidth * 2) / 2))
          : penWidthRef.current;
      const nextFav1: ActiveStrokeStyle = incoming.favoritePenPrimary
        ? normalizeActiveStrokeStyle(incoming.favoritePenPrimary)
        : favoritePenPrimaryRef.current;
      const nextFav2: ActiveStrokeStyle = incoming.favoritePenSecondary
        ? normalizeActiveStrokeStyle(incoming.favoritePenSecondary)
        : favoritePenSecondaryRef.current;
      const nextSmoothing: number =
        typeof incoming.penSmoothing === 'number' && Number.isFinite(incoming.penSmoothing)
          ? Math.max(10, Math.min(100, Math.round(incoming.penSmoothing)))
          : penSmoothingRef.current;

      const nextOpMap: PenOpacityByStyle = { ...penOpacityByStyleRef.current };
      if (incoming.penOpacityByStyle && typeof incoming.penOpacityByStyle === 'object') {
        for (const styleKey of ACTIVE_STROKE_STYLES) {
          const val = incoming.penOpacityByStyle[styleKey];
          if (typeof val === 'number' && Number.isFinite(val)) {
            nextOpMap[styleKey] = clampPenOpacity(val);
          }
        }
      }
      if (typeof incoming.penOpacity === 'number' && Number.isFinite(incoming.penOpacity)) {
        nextOpMap[nextStyle] = clampPenOpacity(incoming.penOpacity);
      }
      const nextOpacity = nextOpMap[nextStyle] ?? 1;

      const nextShortcuts: ShortcutConfig =
        incoming.shortcuts && typeof incoming.shortcuts === 'object'
          ? { ...shortcutsRef.current, ...incoming.shortcuts }
          : shortcutsRef.current;

      // Update echo-suppression signature BEFORE React state updates so we never bounce back
      lastSyncedPenSigRef.current = buildPenSyncSignature({
        activeTool: nextTool,
        drawingShape: nextShape,
        penStyle: nextStyle,
        penColor: nextColor,
        penWidth: nextWidth,
        penOpacity: nextOpacity,
        penOpacityByStyle: nextOpMap,
        penSmoothing: nextSmoothing,
        favoritePenPrimary: nextFav1,
        favoritePenSecondary: nextFav2,
        shortcuts: nextShortcuts,
      });

      if (nextTool !== activeToolRef.current) {
        activeToolRef.current = nextTool;
        setActiveTool(nextTool);
      }
      if (nextShape !== drawingShapeRef.current) {
        drawingShapeRef.current = nextShape;
        setDrawingShape(nextShape);
      }
      if (nextStyle !== penStyleRef.current) {
        penStyleRef.current = nextStyle;
        setPenStyle(nextStyle);
      }
      if (nextColor !== penColorRef.current) {
        penColorRef.current = nextColor;
        setPenColor(nextColor);
      }
      if (Math.abs(nextWidth - penWidthRef.current) >= 0.001) {
        penWidthRef.current = nextWidth;
        setPenWidth(nextWidth);
      }
      if (nextFav1 !== favoritePenPrimaryRef.current) {
        favoritePenPrimaryRef.current = nextFav1;
        setFavoritePenPrimary(nextFav1);
      }
      if (nextFav2 !== favoritePenSecondaryRef.current) {
        favoritePenSecondaryRef.current = nextFav2;
        setFavoritePenSecondary(nextFav2);
      }
      if (nextSmoothing !== penSmoothingRef.current) {
        penSmoothingRef.current = nextSmoothing;
        setPenSmoothing(nextSmoothing);
      }
      const opChanged = ACTIVE_STROKE_STYLES.some(
        (k) => Math.abs((nextOpMap[k] ?? 1) - (penOpacityByStyleRef.current[k] ?? 1)) >= 0.001
      );
      if (opChanged) {
        penOpacityByStyleRef.current = nextOpMap;
        setPenOpacityByStyle(nextOpMap);
      }
      if (incoming.shortcuts && typeof incoming.shortcuts === 'object') {
        shortcutsRef.current = nextShortcuts;
        setShortcuts(nextShortcuts);
      }
    };

    const applyIncomingWhiteboardStrokes = (targetSlideId: string, nextStrokes: Stroke[]) => {
      setWhiteboardsBySlide((prev) => {
        const existing = prev[targetSlideId] ?? [];
        if (existing.length === 0) {
          if (nextStrokes.length === 0) return prev;
          const fresh = createWhiteboardSheet(whiteboardAutoSaveRef.current);
          return {
            ...prev,
            [targetSlideId]: [{ ...fresh, strokes: nextStrokes }],
          };
        }
        const rawIdx = whiteboardPageIndexBySlideRef.current[targetSlideId] ?? 0;
        const idx = Math.max(0, Math.min(existing.length - 1, rawIdx));
        return {
          ...prev,
          [targetSlideId]: existing.map((sheet, i) =>
            i === idx ? { ...sheet, strokes: nextStrokes } : sheet
          ),
        };
      });
    };

    const applyIncomingStateSnapshot = (s: SyncStateSnapshot, isPeerAdmin: boolean) => {
      stopAnimLoop();
      liveBus.clearTransients();
      lastSyncedDecksRef.current = s.decks;
      lastSyncedNavSigRef.current = buildNavSyncSignature({
        activeDeckId: s.activeDeckId,
        activeSlideIndex: s.activeSlideIndex,
        theme: s.theme,
        variant: s.variant,
        identity: s.identity,
        laserDurationSec: s.laserDurationSec,
        whiteboardActive: Boolean(s.whiteboardActive),
      });
      lastSyncedAnimSigRef.current = buildAnimSyncSignature({
        animProgress: s.animProgress,
        targetProgress: s.targetProgress,
        isInspectingKeyframe: s.isInspectingKeyframe,
        liveLoopPhase: s.liveLoopPhase,
      });
      lastSyncedVideoSigRef.current = buildVideoSyncSignature(s.videoState, s.videoFullscreen);
      applyIncomingPenOptions({
        activeTool: s.activeTool,
        drawingShape: s.drawingShape,
        penStyle: s.penStyle,
        penColor: s.penColor,
        penWidth: s.penWidth,
        penOpacity: s.penOpacity,
        penOpacityByStyle: s.penOpacityByStyle,
        penSmoothing: s.penSmoothing,
        favoritePenPrimary: s.favoritePenPrimary,
        favoritePenSecondary: s.favoritePenSecondary,
        shortcuts: s.shortcuts,
      });
      setDecks(s.decks);
      setActiveDeckId(s.activeDeckId);
      setActiveSlideIndex(s.activeSlideIndex);
      setTheme(s.theme);
      setVariant(s.variant);
      setIdentity(s.identity);
      setLaserDurationSec(s.laserDurationSec);
      animCurrentRef.current = s.animProgress;
      animTargetRef.current = s.targetProgress;
      angleRef.current = s.liveLoopPhase;
      setAnimProgress(s.animProgress);
      setTargetProgress(s.targetProgress);
      setLiveLoopPhase(s.liveLoopPhase);
      setIsInspectingKeyframe(s.isInspectingKeyframe);
      setStrokesBySlide(s.strokesBySlide);
      setWhiteboardActive(Boolean(s.whiteboardActive));
      if (isPeerAdmin) {
        const targetSlideId =
          s.decks.find((d) => d.id === s.activeDeckId)?.slides[s.activeSlideIndex]?.id;
        if (targetSlideId) {
          applyIncomingWhiteboardStrokes(targetSlideId, s.whiteboardStrokes ?? []);
        }
      } else {
        const wb = s.whiteboardStrokes ?? [];
        slaveWhiteboardStrokesRef.current = wb;
        setSlaveWhiteboardStrokes(wb);
      }
      const nextCam = clampCamera(s.camera ?? DEFAULT_CAMERA);
      cameraRef.current = nextCam;
      setCamera(nextCam);
      setCameraSmooth(false);
      setVideoState(s.videoState);
      setVideoFullscreen(s.videoFullscreen);
    };

    const unsubscribeMessages = transport.subscribe((msg: SyncMessage) => {
      if (!msg || msg.senderId === senderIdRef.current) return;

      // Master (Admin / Split): respond to REQUEST_STATE, and cleanly accept bidirectional
      // updates from ?view=present or remote LAN Admin with signature-based echo suppression.
      if (viewMode !== 'present') {
        if (msg.type === 'REQUEST_STATE') {
          // Only localhost (primary PC) or unlocked admins broadcast state snapshots
          if (isAdminPinLockedRef.current) return;
          const snap = latestSnapshotRef.current;
          const snapDeck = snap.decks.find((d) => d.id === snap.activeDeckId) ?? snap.decks[0];
          const snapSlide = snapDeck?.slides[snap.activeSlideIndex];
          if (snapSlide) {
            void syncSlideAssetsToServer(snapSlide);
          }
          transport.postMessage({
            type: 'STATE_SNAPSHOT',
            senderId: senderIdRef.current,
            payload: snap,
          } satisfies SyncMessage);
          return;
        }

        // Direct DOM live stroke & laser ticks from paired remote Admin or ?view=present
        if (msg.type === 'LIVE_STROKE_TICK') {
          liveBus.setLiveStroke(msg.payload.stroke);
          return;
        }
        if (msg.type === 'LASER_TICK') {
          if (msg.payload.clear) liveBus.clearTransients();
          if (msg.payload.hoverPoints !== undefined) {
            liveBus.setLaserHoverPoints(msg.payload.hoverPoints);
          }
          if (msg.payload.activeLaser !== undefined) {
            liveBus.setActiveLaser(msg.payload.activeLaser);
          }
          if (msg.payload.committedLaser) {
            liveBus.addPersistentLaser(msg.payload.committedLaser);
          }
          return;
        }
        if (msg.type === 'STROKES_SYNC') {
          if (msg.payload.whiteboard) {
            applyIncomingWhiteboardStrokes(msg.payload.slideId, msg.payload.strokes);
          } else {
            setStrokesBySlide((prev) => ({
              ...prev,
              [msg.payload.slideId]: msg.payload.strokes,
            }));
          }
          return;
        }
        if (msg.type === 'PEN_SYNC') {
          applyIncomingPenOptions(msg.payload);
          return;
        }
        if (msg.type === 'VIEWPORT_SYNC') {
          const { width, height } = msg.payload;
          if (
            typeof width === 'number' &&
            typeof height === 'number' &&
            Number.isFinite(width) &&
            Number.isFinite(height) &&
            width >= 100 &&
            height >= 100
          ) {
            const nextVp = { width: Math.round(width), height: Math.round(height) };
            presentViewportRef.current = nextVp;
            setPresentViewport(nextVp);
            try {
              window.localStorage.setItem(PRESENT_VIEWPORT_STORAGE_KEY, JSON.stringify(nextVp));
            } catch {
              // ignore storage errors
            }
          }
          return;
        }
        if (msg.type === 'CAMERA_SYNC') {
          const nextCam = clampCamera({
            zoom: msg.payload.zoom,
            panX: msg.payload.panX,
            panY: msg.payload.panY,
          });
          cameraRef.current = nextCam;
          setCamera(nextCam);
          setCameraSmooth(Boolean(msg.payload.smooth));
          return;
        }
        if (msg.type === 'STATE_SNAPSHOT') {
          // Remote non-localhost Admin hydrates initial deck from primary PC
          if (!isLocalhostOrigin()) {
            applyIncomingStateSnapshot(msg.payload, true);
          }
          return;
        }
        if (msg.type === 'NAV_SYNC') {
          const p = msg.payload;
          const nextWbActive = Boolean(p.whiteboardActive);
          const wbJustEnabled = nextWbActive && !whiteboardActiveRef.current;
          const slideChanged =
            p.activeDeckId !== activeDeckIdRef.current ||
            p.activeSlideIndex !== activeSlideIndexRef.current;
          lastSyncedNavSigRef.current = buildNavSyncSignature({
            activeDeckId: p.activeDeckId,
            activeSlideIndex: p.activeSlideIndex,
            theme: p.theme,
            variant: p.variant,
            identity: p.identity,
            laserDurationSec: p.laserDurationSec,
            whiteboardActive: nextWbActive,
          });
          liveBus.clearTransients();
          setActiveDeckId(p.activeDeckId);
          setActiveSlideIndex(p.activeSlideIndex);
          setTheme(p.theme);
          setVariant(p.variant);
          setIdentity(p.identity);
          setLaserDurationSec(p.laserDurationSec);
          setWhiteboardActive(nextWbActive);
          if (wbJustEnabled) {
            const targetDeck =
              decksRef.current.find((d) => d.id === p.activeDeckId) ?? decksRef.current[0];
            const targetSlideId =
              targetDeck?.slides[p.activeSlideIndex]?.id ?? currentSlideRef.current.id;
            const existing = whiteboardsBySlideRef.current[targetSlideId] ?? [];
            if (existing.length === 0) {
              const freshSheet = createWhiteboardSheet(whiteboardAutoSaveRef.current);
              setWhiteboardsBySlide((prev) => ({
                ...prev,
                [targetSlideId]: [freshSheet],
              }));
              setWhiteboardPageIndexBySlide((prev) => ({ ...prev, [targetSlideId]: 0 }));
            } else if (isLocalhostOrigin()) {
              const rawIdx = whiteboardPageIndexBySlideRef.current[targetSlideId] ?? 0;
              const idx = Math.max(0, Math.min(existing.length - 1, rawIdx));
              const existingStrokes = existing[idx]?.strokes ?? [];
              if (existingStrokes.length > 0) {
                transport.postMessage({
                  type: 'STROKES_SYNC',
                  senderId: senderIdRef.current,
                  payload: { slideId: targetSlideId, strokes: existingStrokes, whiteboard: true },
                } satisfies SyncMessage);
              }
            }
          }
          if (slideChanged) {
            cameraRef.current = DEFAULT_CAMERA;
            setCamera(DEFAULT_CAMERA);
            setCameraSmooth(true);
          }
          return;
        }
        if (msg.type === 'DECK_SYNC') {
          lastSyncedDecksRef.current = msg.payload.decks;
          setDecks(msg.payload.decks);
          setStrokesBySlide(msg.payload.strokesBySlide);
          if (Array.isArray(msg.payload.whiteboardStrokes)) {
            applyIncomingWhiteboardStrokes(
              currentSlideRef.current.id,
              msg.payload.whiteboardStrokes
            );
          }
          return;
        }
        if (msg.type === 'ANIM_SYNC') {
          lastSyncedAnimSigRef.current = buildAnimSyncSignature({
            animProgress: msg.payload.animProgress,
            targetProgress: msg.payload.targetProgress,
            isInspectingKeyframe: msg.payload.isInspectingKeyframe,
            liveLoopPhase: msg.payload.liveLoopPhase,
          });
          stopAnimLoop();
          animCurrentRef.current = msg.payload.animProgress;
          animTargetRef.current = msg.payload.targetProgress;
          setAnimProgress(msg.payload.animProgress);
          setTargetProgress(msg.payload.targetProgress);
          setIsInspectingKeyframe(msg.payload.isInspectingKeyframe);
          if (msg.payload.isInspectingKeyframe) {
            angleRef.current = msg.payload.liveLoopPhase;
            setLiveLoopPhase(msg.payload.liveLoopPhase);
          }
          return;
        }
        if (msg.type === 'VIDEO_SYNC') {
          lastSyncedVideoSigRef.current = buildVideoSyncSignature(
            msg.payload.videoState,
            msg.payload.videoFullscreen
          );
          setVideoState(msg.payload.videoState);
          setVideoFullscreen(msg.payload.videoFullscreen);
          return;
        }
        return;
      }

      // ?view=present: accepts separated channels with signature-based echo suppression
      if (msg.type === 'STATE_SNAPSHOT') {
        applyIncomingStateSnapshot(msg.payload, false);
        sendPresentViewportIfKnown();
      } else if (msg.type === 'REQUEST_VIEWPORT') {
        sendPresentViewportIfKnown();
      } else if (msg.type === 'NAV_SYNC') {
        const p = msg.payload;
        const nextWbActive = Boolean(p.whiteboardActive);
        const slideChanged =
          p.activeDeckId !== activeDeckIdRef.current ||
          p.activeSlideIndex !== activeSlideIndexRef.current;
        lastSyncedNavSigRef.current = buildNavSyncSignature({
          activeDeckId: p.activeDeckId,
          activeSlideIndex: p.activeSlideIndex,
          theme: p.theme,
          variant: p.variant,
          identity: p.identity,
          laserDurationSec: p.laserDurationSec,
          whiteboardActive: nextWbActive,
        });
        liveBus.clearTransients();
        setActiveDeckId(p.activeDeckId);
        setActiveSlideIndex(p.activeSlideIndex);
        setTheme(p.theme);
        setVariant(p.variant);
        setIdentity(p.identity);
        setLaserDurationSec(p.laserDurationSec);
        setWhiteboardActive(nextWbActive);
        if (slideChanged) {
          slaveWhiteboardStrokesRef.current = [];
          setSlaveWhiteboardStrokes([]);
          cameraRef.current = DEFAULT_CAMERA;
          setCamera(DEFAULT_CAMERA);
          setCameraSmooth(true);
        }
      } else if (msg.type === 'DECK_SYNC') {
        lastSyncedDecksRef.current = msg.payload.decks;
        setDecks(msg.payload.decks);
        setStrokesBySlide(msg.payload.strokesBySlide);
        const wb = msg.payload.whiteboardStrokes ?? [];
        slaveWhiteboardStrokesRef.current = wb;
        setSlaveWhiteboardStrokes(wb);
      } else if (msg.type === 'STROKES_SYNC') {
        if (msg.payload.whiteboard) {
          slaveWhiteboardStrokesRef.current = msg.payload.strokes;
          setSlaveWhiteboardStrokes(msg.payload.strokes);
        } else {
          setStrokesBySlide((prev) => ({
            ...prev,
            [msg.payload.slideId]: msg.payload.strokes,
          }));
        }
      } else if (msg.type === 'PEN_SYNC') {
        applyIncomingPenOptions(msg.payload);
      } else if (msg.type === 'ANIM_SYNC') {
        lastSyncedAnimSigRef.current = buildAnimSyncSignature({
          animProgress: msg.payload.animProgress,
          targetProgress: msg.payload.targetProgress,
          isInspectingKeyframe: msg.payload.isInspectingKeyframe,
          liveLoopPhase: msg.payload.liveLoopPhase,
        });
        stopAnimLoop();
        animCurrentRef.current = msg.payload.animProgress;
        animTargetRef.current = msg.payload.targetProgress;
        setAnimProgress(msg.payload.animProgress);
        setTargetProgress(msg.payload.targetProgress);
        setIsInspectingKeyframe(msg.payload.isInspectingKeyframe);
        if (msg.payload.isInspectingKeyframe) {
          angleRef.current = msg.payload.liveLoopPhase;
          setLiveLoopPhase(msg.payload.liveLoopPhase);
        }
      } else if (msg.type === 'CAMERA_SYNC') {
        const nextCam = clampCamera({
          zoom: msg.payload.zoom,
          panX: msg.payload.panX,
          panY: msg.payload.panY,
        });
        cameraRef.current = nextCam;
        setCamera(nextCam);
        setCameraSmooth(Boolean(msg.payload.smooth));
      } else if (msg.type === 'LIVE_STROKE_TICK') {
        // Direct DOM ref update — ZERO React setState re-renders in ?view=present
        liveBus.setLiveStroke(msg.payload.stroke);
      } else if (msg.type === 'LASER_TICK') {
        // Direct DOM ref update — ZERO React setState re-renders in ?view=present
        if (msg.payload.clear) {
          liveBus.clearTransients();
        }
        if (msg.payload.hoverPoints !== undefined) {
          liveBus.setLaserHoverPoints(msg.payload.hoverPoints);
        }
        if (msg.payload.activeLaser !== undefined) {
          liveBus.setActiveLaser(msg.payload.activeLaser);
        }
        if (msg.payload.committedLaser) {
          liveBus.addPersistentLaser(msg.payload.committedLaser);
        }
      } else if (msg.type === 'VIDEO_SYNC') {
        lastSyncedVideoSigRef.current = buildVideoSyncSignature(
          msg.payload.videoState,
          msg.payload.videoFullscreen
        );
        setVideoState(msg.payload.videoState);
        setVideoFullscreen(msg.payload.videoFullscreen);
      }
    });

    if (viewMode === 'present' || !isLocalhostOrigin()) {
      transport.postMessage({
        type: 'REQUEST_STATE',
        senderId: senderIdRef.current,
      } satisfies SyncMessage);
    }
    if (viewMode === 'present') {
      sendPresentViewportIfKnown();
    } else if (viewMode === 'admin') {
      transport.postMessage({
        type: 'REQUEST_VIEWPORT',
        senderId: senderIdRef.current,
      } satisfies SyncMessage);
    }

    return () => {
      unsubscribeStatus();
      unsubscribeMessages();
      transport.close();
      syncChannelRef.current = null;
    };
  }, [viewMode, stopAnimLoop, liveBus]);

  // 1. NAV_SYNC (immediate, bidirectional with signature-based echo suppression)
  useEffect(() => {
    if (!syncChannelRef.current) return;
    const payload = {
      activeDeckId: activeDeck.id,
      activeSlideIndex: safeIndex,
      theme,
      variant,
      identity,
      laserDurationSec,
      whiteboardActive,
    };
    const nextSig = buildNavSyncSignature(payload);
    if (nextSig === lastSyncedNavSigRef.current) return;
    lastSyncedNavSigRef.current = nextSig;
    safePostSyncMessage({
      type: 'NAV_SYNC',
      senderId: senderIdRef.current,
      payload,
    });
  }, [
    viewMode,
    activeDeck.id,
    safeIndex,
    theme,
    variant,
    identity,
    laserDurationSec,
    whiteboardActive,
    safePostSyncMessage,
  ]);

  // 2. DECK_SYNC: emitted ONLY after disk hydration when decks reference actually changes locally
  useEffect(() => {
    if (viewMode === 'present' || !syncChannelRef.current) return;
    if (!diskHydrated) {
      lastSyncedDecksRef.current = decks;
      return;
    }
    if (decks === lastSyncedDecksRef.current) return;
    lastSyncedDecksRef.current = decks;
    safePostSyncMessage({
      type: 'DECK_SYNC',
      senderId: senderIdRef.current,
      payload: {
        decks,
        strokesBySlide: strokesBySlideRef.current,
        whiteboardStrokes: whiteboardStrokesRef.current,
      },
    });
  }, [viewMode, diskHydrated, decks, safePostSyncMessage]);

  // 3. ANIM_SYNC (33ms throttle, bidirectional with signature-based echo suppression)
  useEffect(() => {
    if (!syncChannelRef.current) return;
    const nextPayload = {
      animProgress,
      targetProgress,
      liveLoopPhase: angleRef.current,
      isInspectingKeyframe,
    };
    const nextSig = buildAnimSyncSignature(nextPayload);
    if (!hasMountedAnimSyncRef.current) {
      hasMountedAnimSyncRef.current = true;
      lastSyncedAnimSigRef.current = nextSig;
      return;
    }
    if (nextSig === lastSyncedAnimSigRef.current) return;
    const now = performance.now();
    const isSettled =
      animProgress === 0 || animProgress === 100 || animProgress === targetProgress;
    if (!isSettled && now - lastAnimSyncRef.current < 33) {
      return;
    }
    lastAnimSyncRef.current = now;
    lastSyncedAnimSigRef.current = nextSig;
    safePostSyncMessage({
      type: 'ANIM_SYNC',
      senderId: senderIdRef.current,
      payload: nextPayload,
    });
  }, [viewMode, animProgress, targetProgress, isInspectingKeyframe, safePostSyncMessage]);

  // 4. VIDEO_SYNC: bidirectional synchronized clean video playback state with echo suppression
  useEffect(() => {
    if (!syncChannelRef.current) return;
    const nextSig = buildVideoSyncSignature(videoState, videoFullscreen);
    if (nextSig === lastSyncedVideoSigRef.current) return;
    lastSyncedVideoSigRef.current = nextSig;
    safePostSyncMessage({
      type: 'VIDEO_SYNC',
      senderId: senderIdRef.current,
      payload: { videoState, videoFullscreen },
    });
  }, [videoState, videoFullscreen, safePostSyncMessage]);

  // 5. PEN_SYNC: full bidirectional tool, shape, style, color, width, opacity, smoothing & shortcuts sync
  useEffect(() => {
    if (!syncChannelRef.current) return;
    const payload = {
      activeTool,
      drawingShape,
      penStyle,
      penColor,
      penWidth,
      penOpacity,
      penOpacityByStyle,
      penSmoothing,
      favoritePenPrimary,
      favoritePenSecondary,
      shortcuts,
    };
    const nextSig = buildPenSyncSignature(payload);
    if (nextSig === lastSyncedPenSigRef.current) return;
    lastSyncedPenSigRef.current = nextSig;
    safePostSyncMessage({
      type: 'PEN_SYNC',
      senderId: senderIdRef.current,
      payload,
    });
  }, [
    activeTool,
    drawingShape,
    penStyle,
    penColor,
    penWidth,
    penOpacity,
    penOpacityByStyle,
    penSmoothing,
    favoritePenPrimary,
    favoritePenSecondary,
    shortcuts,
    safePostSyncMessage,
  ]);

  const handleOpenPresentWindow = useCallback(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'present');
    const presentUrl = url.toString();

    let opened: Window | null = null;
    try {
      opened = window.open(presentUrl, 'kroma-deck-present', 'width=1280,height=720');
    } catch {
      opened = null;
    }

    if (!opened || opened.closed) {
      setPopupNotice({
        message:
          'El entorno de vista previa bloqueó la ventana emergente. Al ejecutar la app localmente, la ventana ?view=present se abrirá y sincronizará automáticamente en vivo.',
        presentUrl,
      });
      return;
    }

    setPopupNotice(null);
    // Push initial state snapshot after brief load window
    window.setTimeout(() => {
      safePostSyncMessage({
        type: 'STATE_SNAPSHOT',
        senderId: senderIdRef.current,
        payload: latestSnapshotRef.current,
      });
    }, 350);
  }, [safePostSyncMessage]);

  const currentVisualProgress =
    currentPlaybackMode === 'loop' && !isInspectingKeyframe ? liveLoopPhase : targetProgress;

  // ============================================================================
  // DEDICATED ?view=present MODE: 100% CLEAN FULLSCREEN PRESENTATION MONITOR
  // ============================================================================
  if (viewMode === 'present') {
    return (
      <div className="h-[100dvh] w-[100vw] overflow-hidden relative bg-black select-none">
        <main
          aria-label="Pantalla de Presentación"
          className="w-full h-full relative overflow-hidden"
        >
          <CanvasStage
            slide={currentSlide}
            theme={theme}
            variant={variant}
            identity={identity}
            deckCustomTokens={activeDeck.customTokens}
            animProgress={animProgress}
            liveLoopPhase={liveLoopPhase}
            isInspectingKeyframe={isInspectingKeyframe}
            whiteboardActive={whiteboardActive}
            camera={camera}
            cameraSmooth={cameraSmooth}
            enableCameraControls={true}
            spacePanActive={spacePanActive}
            onCameraChange={handleCameraChange}
            strokes={displayedStrokes}
            liveBus={liveBus}
            laserDurationSec={laserDurationSec}
            activeTool={activeTool}
            penColor={penColor}
            penWidth={penWidth}
            penOpacity={penOpacity}
            penStyle={penStyle}
            penSmoothing={penSmoothing}
            drawingShape={drawingShape}
            editable={false}
            canDragBlocks={false}
            selectedElementId={null}
            allowAnnotationInput={activeTool !== 'none'}
            showAnnotations={true}
            onViewportResize={handleReportPresentViewport}
            videoControls={videoControls}
            isPrimaryVideoStage={false}
            onWheelNavigate={handleWheelNavigate}
            onCommitStroke={handleCommitStroke}
            onLiveStrokeTick={handleLiveStrokeTick}
            onEraseAtPoint={handleEraseAtPoint}
            onLaserHoverTick={handleLaserHoverTick}
            onActiveLaserTick={handleActiveLaserTick}
            onCommitLaserStroke={handleCommitLaserStroke}
          />
        </main>

        {videoFullscreen && primaryVideoConfig && (
          <div
            data-theme={theme}
            data-variant={variant}
            data-identity={identity}
            className="slide-theme-root fixed inset-0 z-50 flex items-center justify-center bg-black"
          >
            <div className="w-full h-full">
              <VideoFramePlayer
                sourceType={primaryVideoConfig.sourceType}
                src={primaryVideoConfig.src}
                assetId={primaryVideoConfig.assetId}
                videoControls={videoControls}
                isPrimaryClock={true}
                loop={primaryVideoConfig.loop}
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  if (isAdminPinLocked) {
    return (
      <AdminPinGate
        expectedPin={adminPin}
        onUnlock={() => {
          markAdminPinUnlockedForSession(adminPin);
          setPinUnlocked(true);
          safePostSyncMessage({
            type: 'REQUEST_STATE',
            senderId: senderIdRef.current,
          });
        }}
      />
    );
  }

  return (
    <>
      <div className="screen-only h-[100dvh] w-[100vw] flex overflow-hidden bg-[#f5f5f5] dark:bg-[#0b0b0c]">
        {/* DEDICATED FULLSCREEN VISUAL EDITOR (keeps Right Presentation monitor 100% pure when not fullscreen) */}
        {fullscreenEditMode ? (
          <div className="w-full h-full flex flex-col overflow-hidden bg-[#f5f5f5] dark:bg-[#0b0b0c]">
            {/* Top Fullscreen Editor Bar (includes Canva Quick-Add Elements Strip) */}
            <header className="min-h-12 px-4 py-1.5 bg-white dark:bg-[#121214] border-b border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono text-xs font-semibold tabular-nums text-neutral-900 dark:text-neutral-100 px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 shrink-0">
                  {String(safeIndex + 1).padStart(2, '0')} / {String(activeDeck.slides.length).padStart(2, '0')}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handlePrev}
                    disabled={!canPrev}
                    className="p-1.5 rounded border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    disabled={!canNext}
                    className="p-1.5 rounded border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleUndoEdit}
                    disabled={!canUndoEdit}
                    title="Deshacer edición (Ctrl+Z)"
                    className="p-1.5 ml-1 rounded border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-35 cursor-pointer"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleRedoEdit}
                    disabled={!canRedoEdit}
                    title="Rehacer edición (Ctrl+Shift+Z)"
                    className="p-1.5 rounded border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-35 cursor-pointer"
                  >
                    <Redo2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Canva Quick Add Strip */}
                <div className="hidden lg:flex items-center gap-1 ml-2 pl-2 border-l border-neutral-200 dark:border-neutral-800">
                  {currentSlide.layout !== 'custom-scene' && (
                    <button
                      type="button"
                      onClick={handleUnlockToFreeScene}
                      title="Convertir a escena libre tipo Canva"
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:opacity-90 cursor-pointer whitespace-nowrap"
                    >
                      <Unlock className="w-3 h-3" />
                      <span>Escena libre</span>
                    </button>
                  )}
                  {(
                    [
                      { type: 'text', label: 'Texto', icon: <Type className="w-3 h-3" /> },
                      { type: 'image', label: 'Imagen', icon: <ImageIcon className="w-3 h-3" /> },
                      { type: 'container', label: 'Caja', icon: <Square className="w-3 h-3" /> },
                      { type: 'svg-graphic', label: 'SVG', icon: <Shapes className="w-3 h-3" /> },
                      { type: 'scene-3d', label: '3D', icon: <Box className="w-3 h-3" /> },
                      { type: 'code-stepper', label: 'Código', icon: <Code2 className="w-3 h-3" /> },
                      { type: 'video', label: 'Video', icon: <Film className="w-3 h-3" /> },
                    ] as { type: CustomElementType; label: string; icon: React.ReactNode }[]
                  ).map((item) => (
                    <button
                      key={item.type}
                      type="button"
                      onClick={() => handleQuickAddElement(item.type)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-2.5 h-2.5 opacity-60" />
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 w-44">
                  <span className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                    {stepIndicator
                      ? `Paso ${stepIndicator.current}/${stepIndicator.total}`
                      : 'Progreso'}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={Math.round(currentVisualProgress)}
                    onChange={(e) => scrubToTarget(Number(e.target.value))}
                    className="flex-1 admin-range"
                  />
                  <span className="text-[11px] font-mono text-neutral-700 dark:text-neutral-300 w-8 text-right tabular-nums">
                    {Math.round(currentVisualProgress)}%
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setFullscreenEditMode(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>Volver a dos paneles (Esc)</span>
                </button>
              </div>
            </header>

            <div className="flex-1 min-h-0 flex overflow-hidden">
              <div className="flex-1 min-w-0 p-6 flex items-center justify-center bg-neutral-200/70 dark:bg-[#080809] overflow-hidden">
                <div className="w-full h-full max-w-[1440px] max-h-full aspect-video rounded-xl overflow-hidden border border-neutral-300 dark:border-neutral-800 shadow-2xl">
                  <CanvasStage
                    slide={currentSlide}
                    theme={theme}
                    variant={variant}
                    identity={identity}
                    deckCustomTokens={activeDeck.customTokens}
                    animProgress={animProgress}
                    liveLoopPhase={liveLoopPhase}
                    isInspectingKeyframe={isInspectingKeyframe}
                    editable={true}
                    canDragBlocks={true}
                    selectedElementId={selectedElementId}
                    multiSelectedIds={multiSelectedIds}
                    croppingElementId={croppingElementId}
                    qaHighlightedMap={qaHighlightedMap}
                    onSelectElement={handleSelectElement}
                    onToggleMultiSelect={handleToggleMultiSelect}
                    onToggleCropElement={setCroppingElementId}
                    allowAnnotationInput={false}
                    showAnnotations={false}
                    videoControls={videoControls}
                    isPrimaryVideoStage={!videoFullscreen}
                    onUpdateSlide={handleUpdateCurrentSlide}
                    onWheelNavigate={handleWheelNavigate}
                  />
                </div>
              </div>

              <div className="w-[370px] shrink-0 border-l border-neutral-200 dark:border-neutral-800 h-full overflow-hidden">
                <EditModeDrawer
                  slide={currentSlide}
                  theme={theme}
                  variant={variant}
                  identity={identity}
                  deckCustomTokens={activeDeck.customTokens}
                  canDeleteSlide={activeDeck.slides.length > 1}
                  activeTab={activeEditTab}
                  onChangeTab={setActiveEditTab}
                  selectedElementId={selectedElementId}
                  multiSelectedIds={multiSelectedIds}
                  croppingElementId={croppingElementId}
                  currentVisualProgress={currentVisualProgress}
                  isInspectingKeyframe={isInspectingKeyframe}
                  visualQaIssues={visualQaIssues}
                  onHoverQaElements={handleHoverQaElements}
                  onAutoFixQa={handleAutoFixQa}
                  onCopyQaFixPrompt={handleCopyQaFixPrompt}
                  onCopyQuickAiPrompt={handleCopyQuickAiPrompt}
                  onSelectElement={handleSelectElement}
                  onToggleCropElement={setCroppingElementId}
                  onUnlockToFreeScene={handleUnlockToFreeScene}
                  onQuickAddElement={handleQuickAddElement}
                  onDuplicateSelectedElement={handleDuplicateSelectedElement}
                  onGroupSelected={handleGroupSelected}
                  onUngroupSelected={handleUngroupSelected}
                  onReorderElementLayer={handleReorderElementLayer}
                  onSaveElementToLibrary={handleSaveElementToLibrary}
                  onSaveSlideAsStandard={handleSaveSlideAsStandard}
                  onImportCustomItems={handleImportCustomLibraryItems}
                  onSaveManimClip={handleSaveManimClip}
                  onOpenLibrary={() => setLibraryOpen(true)}
                  onApplyUniversalTemplate={handleApplyUniversalTemplate}
                  onChangeLayout={handleChangeLayout}
                  onUpdateSlide={handleUpdateCurrentSlide}
                  onResetPositions={handleResetPositions}
                  onReplayEntrance={() => startSlidePlayback(currentSlide, 'forward')}
                  onChangePlaybackMode={handleChangePlaybackMode}
                  onInspectPdfKeyframe={handleInspectPdfKeyframe}
                  onTogglePreviewPdfKeyframe={handleTogglePreviewPdfKeyframe}
                  onDeleteCurrentSlide={handleDeleteCurrentSlide}
                  onCopyAiContext={handleCopyAiContext}
                  onCopyAiDeckContext={handleCopyAiDeckContext}
                  onCopyMasterNewDeckPrompt={handleCopyMasterNewDeckPrompt}
                  onCopyMasterIterateDeckPrompt={handleCopyMasterIterateDeckPrompt}
                  onCopySlideJson={handleCopySlideJson}
                  onOpenPasteSlideJson={() =>
                    setJsonModalState({ open: true, mode: 'paste-slide' })
                  }
                  onExportDeckJson={handleExportDeckJson}
                  onOpenImportJson={() =>
                    setJsonModalState({ open: true, mode: 'import-deck' })
                  }
                  copiedBadge={copiedBadge}
                  canUndoEdit={canUndoEdit}
                  canRedoEdit={canRedoEdit}
                  onUndoEdit={handleUndoEdit}
                  onRedoEdit={handleRedoEdit}
                  fullscreenEditMode={true}
                  onToggleFullscreenEdit={() => setFullscreenEditMode(false)}
                />
              </div>
            </div>
          </div>
        ) : (
          <>
            {(!fullscreenPresentation || viewMode === 'admin') && (
              <div
                className={viewMode === 'admin' ? 'h-full w-full' : 'h-full shrink-0 min-w-[300px]'}
                style={viewMode === 'admin' ? undefined : { width: `${splitPercent}%` }}
              >
                {useMobileAdminUi ? (
                  <MobileAdminLayout
                    orientation={viewportInfo.orientation}
                    syncStatus={syncStatus}
                    copiedShareTarget={copiedShareTarget}
                    onCopyShareUrl={handleCopyShareUrl}
                    onSwitchToDesktop={() => setForceDesktopAdmin(true)}
                    currentSlideNumber={safeIndex + 1}
                    totalSlides={activeDeck.slides.length}
                    currentSlide={currentSlide}
                    canPrev={canPrev}
                    canNext={canNext}
                    stepIndicator={stepIndicator}
                    theme={theme}
                    variant={variant}
                    identity={identity}
                    deckCustomTokens={activeDeck.customTokens}
                    animProgress={animProgress}
                    liveLoopPhase={liveLoopPhase}
                    isInspectingKeyframe={isInspectingKeyframe}
                    activeTool={activeTool}
                    penColor={penColor}
                    penWidth={penWidth}
                    penOpacity={penOpacity}
                    penStyle={penStyle}
                    defaultPenStyle={favoritePenPrimary}
                    penSmoothing={penSmoothing}
                    drawingShape={drawingShape}
                    favoriteColors={favoriteColors}
                    canUndoDrawing={canUndoDrawing}
                    laserDurationSec={laserDurationSec}
                    strokes={displayedStrokes}
                    liveBus={liveBus}
                    camera={camera}
                    spacePanActive={spacePanActive}
                    whiteboardActive={whiteboardActive}
                    whiteboardPageIndex={safeWbPageIndex}
                    whiteboardPageCount={Math.max(1, currentSlideWbSheets.length)}
                    whiteboardAutoSave={whiteboardAutoSave}
                    whiteboardCurrentSheetSaved={whiteboardCurrentSheetSaved}
                    videoControls={videoControls}
                    onPrev={handlePrev}
                    onNext={handleNext}
                    onJumpSlide={handleJumpSlide}
                    onOpenQuickIndex={() => setQuickIndexOpen(true)}
                    onSelectTool={handleSelectTool}
                    onSelectPenColor={setPenColor}
                    onSelectPenWidth={setPenWidth}
                    onSelectPenOpacity={handleSelectPenOpacity}
                    onSelectPenStyle={handleSelectPenStyle}
                    onSelectDrawingShape={setDrawingShape}
                    onUndoDrawing={handleUndoDrawing}
                    onClearStrokes={handleClearStrokes}
                    onCommitStroke={handleCommitStroke}
                    onLiveStrokeTick={handleLiveStrokeTick}
                    onEraseAtPoint={handleEraseAtPoint}
                    onLaserHoverTick={handleLaserHoverTick}
                    onActiveLaserTick={handleActiveLaserTick}
                    onCommitLaserStroke={handleCommitLaserStroke}
                    onCameraChange={handleCameraChange}
                    onZoomStep={handleZoomStep}
                    onResetCamera={handleResetCamera}
                    onToggleWhiteboard={handleToggleWhiteboard}
                    onPrevWhiteboardPage={handlePrevWhiteboardPage}
                    onNextWhiteboardPage={handleNextWhiteboardPage}
                    onAddWhiteboardPage={handleAddWhiteboardPage}
                    onDeleteWhiteboardPage={handleDeleteWhiteboardPage}
                    onToggleWhiteboardAutoSave={handleToggleWhiteboardAutoSave}
                    onUpdateSlide={handleUpdateCurrentSlide}
                    presentViewport={presentViewport}
                  />
                ) : (
                <AdminPanel
                  deckTitle={activeDeck.title}
                  currentSlideNumber={safeIndex + 1}
                  totalSlides={activeDeck.slides.length}
                  currentSlide={currentSlide}
                  nextSlide={nextSlide}
                  canPrev={canPrev}
                  canNext={canNext}
                  canDeleteSlide={activeDeck.slides.length > 1}
                  theme={theme}
                  variant={variant}
                  identity={identity}
                  deckDefaultTheme={activeDeck.defaultTheme}
                  deckDefaultVariant={activeDeck.defaultVariant}
                  deckDefaultIdentity={activeDeck.defaultIdentity}
                  deckCustomTokens={activeDeck.customTokens}
                  themeApplyScope={themeApplyScope}
                  onChangeThemeApplyScope={setThemeApplyScope}
                  hasSlideThemeOverride={Boolean(
                    currentSlide.theme || currentSlide.variant || currentSlide.identity
                  )}
                  onClearSlideThemeOverride={handleClearSlideThemeOverride}
                  animProgress={animProgress}
                  targetProgress={targetProgress}
                  liveLoopPhase={liveLoopPhase}
                  isInspectingKeyframe={isInspectingKeyframe}
                  stepIndicator={stepIndicator}
                  editModeOpen={editModeOpen}
                  activeEditTab={activeEditTab}
                  onChangeEditTab={setActiveEditTab}
                  fullscreenEditMode={fullscreenEditMode}
                  selectedElementId={selectedElementId}
                  multiSelectedIds={multiSelectedIds}
                  croppingElementId={croppingElementId}
                  visualQaIssues={visualQaIssues}
                  qaHighlightedMap={qaHighlightedMap}
                  onHoverQaElements={handleHoverQaElements}
                  onAutoFixQa={handleAutoFixQa}
                  onCopyQaFixPrompt={handleCopyQaFixPrompt}
                  onCopyQuickAiPrompt={handleCopyQuickAiPrompt}
                  pendingExperimentsCount={experiments.length}
                  activeTool={activeTool}
                  defaultDrawingTool={defaultDrawingTool}
                  favoritePenPrimary={favoritePenPrimary}
                  favoritePenSecondary={favoritePenSecondary}
                  penSmoothing={penSmoothing}
                  defaultToast={defaultToast}
                  penColor={penColor}
                  penWidth={penWidth}
                  penOpacity={penOpacity}
                  penStyle={penStyle}
                  drawingShape={drawingShape}
                  favoriteColors={favoriteColors}
                  shortcuts={shortcuts}
                  onOpenShortcuts={() => setShortcutsModalOpen(true)}
                  canUndoDrawing={canUndoDrawing}
                  canRedoDrawing={canRedoDrawing}
                  canUndoEdit={canUndoEdit}
                  canRedoEdit={canRedoEdit}
                  laserDurationSec={laserDurationSec}
                  strokes={displayedStrokes}
                  liveBus={liveBus}
                  camera={camera}
                  spacePanActive={spacePanActive}
                  onCameraChange={handleCameraChange}
                  onZoomStep={handleZoomStep}
                  onResetCamera={handleResetCamera}
                  whiteboardActive={whiteboardActive}
                  whiteboardPageIndex={safeWbPageIndex}
                  whiteboardPageCount={Math.max(1, currentSlideWbSheets.length)}
                  whiteboardAutoSave={whiteboardAutoSave}
                  whiteboardCurrentSheetSaved={whiteboardCurrentSheetSaved}
                  onToggleWhiteboard={handleToggleWhiteboard}
                  onPrevWhiteboardPage={handlePrevWhiteboardPage}
                  onNextWhiteboardPage={handleNextWhiteboardPage}
                  onAddWhiteboardPage={handleAddWhiteboardPage}
                  onDeleteWhiteboardPage={handleDeleteWhiteboardPage}
                  onToggleWhiteboardAutoSave={handleToggleWhiteboardAutoSave}
                  copiedBadge={copiedBadge}
                  videoControls={videoControls}
                  onToggleVideoPlay={handleToggleVideoPlay}
                  onSeekVideo={handleSeekVideo}
                  onStepVideoFrame={handleStepVideoFrame}
                  onChangeVideoFps={handleChangeVideoFps}
                  onChangeVideoVolume={handleChangeVideoVolume}
                  onToggleVideoMute={handleToggleVideoMute}
                  onChangeVideoRate={handleChangeVideoRate}
                  onToggleVideoFullscreen={() => setVideoFullscreen(true)}
                  onPrev={handlePrev}
                  onNext={handleNext}
                  onToggleTheme={handleToggleTheme}
                  onOpenQuickIndex={() => setQuickIndexOpen(true)}
                  onOpenLibrary={() => setLibraryOpen(true)}
                  onOpenExperiments={() => setExperimentsOpen(true)}
                  onOpenExportPdf={() => setExportModal({ open: true, mode: 'pdf' })}
                  onOpenExportVideo={() => setExportModal({ open: true, mode: 'video' })}
                  viewMode={viewMode}
                  popupNotice={popupNotice}
                  onDismissPopupNotice={() => setPopupNotice(null)}
                  onOpenPresentWindow={handleOpenPresentWindow}
                  onSetEditMode={setEditModeOpen}
                  onToggleFullscreenEdit={() => {
                    setEditModeOpen(true);
                    setFullscreenEditMode((v) => !v);
                  }}
                  onExpandPresentation={() => setFullscreenPresentation(true)}
                  onSelectElement={handleSelectElement}
                  onToggleMultiSelect={handleToggleMultiSelect}
                  onToggleCropElement={setCroppingElementId}
                  onUnlockToFreeScene={handleUnlockToFreeScene}
                  onQuickAddElement={handleQuickAddElement}
                  onDuplicateSelectedElement={handleDuplicateSelectedElement}
                  onGroupSelected={handleGroupSelected}
                  onUngroupSelected={handleUngroupSelected}
                  onReorderElementLayer={handleReorderElementLayer}
                  onSaveElementToLibrary={handleSaveElementToLibrary}
                  onSaveSlideAsStandard={handleSaveSlideAsStandard}
                  onImportCustomItems={handleImportCustomLibraryItems}
                  onSaveManimClip={handleSaveManimClip}
                  onApplyUniversalTemplate={handleApplyUniversalTemplate}
                  onChangeVariant={handleChangeVariant}
                  onChangeIdentity={handleChangeIdentity}
                  onChangeLayout={handleChangeLayout}
                  onChangeTargetProgress={scrubToTarget}
                  onScrubProgressDelta={handleScrubProgressDelta}
                  onReplayEntrance={() => startSlidePlayback(currentSlide, 'forward')}
                  onChangePlaybackMode={handleChangePlaybackMode}
                  onInspectPdfKeyframe={handleInspectPdfKeyframe}
                  onTogglePreviewPdfKeyframe={handleTogglePreviewPdfKeyframe}
                  onUpdateSlide={handleUpdateCurrentSlide}
                  onResetPositions={handleResetPositions}
                  onDeleteCurrentSlide={handleDeleteCurrentSlide}
                  onCopyAiContext={handleCopyAiContext}
                  onCopyAiDeckContext={handleCopyAiDeckContext}
                  onCopyMasterNewDeckPrompt={handleCopyMasterNewDeckPrompt}
                  onCopyMasterIterateDeckPrompt={handleCopyMasterIterateDeckPrompt}
                  onCopySlideJson={handleCopySlideJson}
                  onOpenPasteSlideJson={() =>
                    setJsonModalState({ open: true, mode: 'paste-slide' })
                  }
                  onExportDeckJson={handleExportDeckJson}
                  onOpenImportJson={() =>
                    setJsonModalState({ open: true, mode: 'import-deck' })
                  }
                  onSelectTool={handleSelectTool}
                  onSetDefaultDrawingTool={handleSetDefaultDrawingTool}
                  onSetFavoritePenPrimary={handleSetFavoritePenPrimary}
                  onSetFavoritePenSecondary={handleSetFavoritePenSecondary}
                  onChangePenSmoothing={setPenSmoothing}
                  onSelectPenColor={setPenColor}
                  onSelectPenWidth={setPenWidth}
                  onSelectPenOpacity={handleSelectPenOpacity}
                  onSelectPenStyle={handleSelectPenStyle}
                  onSelectDrawingShape={setDrawingShape}
                  onAddFavoriteColor={handleAddFavoriteColor}
                  onUpdateFavoriteColor={handleUpdateFavoriteColor}
                  onRemoveFavoriteColor={handleRemoveFavoriteColor}
                  onResetFavoriteColors={handleResetFavoriteColors}
                  onUndoDrawing={handleUndoDrawing}
                  onRedoDrawing={handleRedoDrawing}
                  onUndoEdit={handleUndoEdit}
                  onRedoEdit={handleRedoEdit}
                  onSelectLaserDuration={setLaserDurationSec}
                  onClearStrokes={handleClearStrokes}
                  onCommitStroke={handleCommitStroke}
                  onLiveStrokeTick={handleLiveStrokeTick}
                  onEraseAtPoint={handleEraseAtPoint}
                  onLaserHoverTick={handleLaserHoverTick}
                  onActiveLaserTick={handleActiveLaserTick}
                  onCommitLaserStroke={handleCommitLaserStroke}
                  syncStatus={syncStatus}
                  copiedShareTarget={copiedShareTarget}
                  onCopyShareUrl={handleCopyShareUrl}
                  adminPin={adminPin}
                  onConfigurePin={handleConfigureAdminPin}
                  canSwitchToTabletMode={viewMode === 'admin' && viewportInfo.isCompactOrCoarse && forceDesktopAdmin}
                  onSwitchToTabletMode={() => setForceDesktopAdmin(false)}
                  presentViewport={presentViewport}
                />
                )}
              </div>
            )}

            {viewMode !== 'admin' && !fullscreenPresentation && (
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Ajustar ancho entre panel Administrador y Presentación"
                onPointerDown={handleResizePointerDown}
                className="w-1 h-full shrink-0 cursor-col-resize bg-neutral-200 dark:bg-neutral-800 hover:bg-neutral-400 dark:hover:bg-neutral-600 active:bg-neutral-600 dark:active:bg-neutral-400 transition-colors"
              />
            )}

            {/* Right Monitor: STRICTLY 100% CLEAN 16:9 Presentation Stage.
                NEVER shows edit borders, drag handles, coordinates, or inline text inputs—even during Edit Mode! */}
            {viewMode !== 'admin' && (
              <main
                aria-label="Pantalla de Presentación"
                className="flex-1 h-full min-w-0 relative overflow-hidden"
              >
                <CanvasStage
                  slide={currentSlide}
                  theme={theme}
                  variant={variant}
                  identity={identity}
                  deckCustomTokens={activeDeck.customTokens}
                  animProgress={animProgress}
                  liveLoopPhase={liveLoopPhase}
                  isInspectingKeyframe={isInspectingKeyframe}
                  whiteboardActive={whiteboardActive}
                  camera={camera}
                  cameraSmooth={cameraSmooth}
                  enableCameraControls={true}
                  spacePanActive={spacePanActive}
                  onCameraChange={handleCameraChange}
                  strokes={displayedStrokes}
                  liveBus={liveBus}
                  laserDurationSec={laserDurationSec}
                  activeTool={activeTool}
                  penColor={penColor}
                  penWidth={penWidth}
                  penOpacity={penOpacity}
                  penStyle={penStyle}
                  penSmoothing={penSmoothing}
                  drawingShape={drawingShape}
                  editable={false}
                  canDragBlocks={false}
                  selectedElementId={null}
                  allowAnnotationInput={true}
                  showAnnotations={true}
                  onViewportResize={handleReportPresentViewport}
                  videoControls={videoControls}
                  isPrimaryVideoStage={!videoFullscreen}
                  onCommitStroke={handleCommitStroke}
                  onLiveStrokeTick={handleLiveStrokeTick}
                  onEraseAtPoint={handleEraseAtPoint}
                  onLaserHoverTick={handleLaserHoverTick}
                  onActiveLaserTick={handleActiveLaserTick}
                  onCommitLaserStroke={handleCommitLaserStroke}
                  onWheelNavigate={handleWheelNavigate}
                />
              </main>
            )}
          </>
        )}

        {/* Video-Only Clean Fullscreen Overlay (ZERO controls on screen; Esc or F exits) */}
        {videoFullscreen && primaryVideoConfig && (
          <div
            data-theme={theme}
            data-variant={variant}
            data-identity={identity}
            className="slide-theme-root fixed inset-0 z-50 flex items-center justify-center bg-black"
          >
            <div className="w-full h-full">
              <VideoFramePlayer
                sourceType={primaryVideoConfig.sourceType}
                src={primaryVideoConfig.src}
                assetId={primaryVideoConfig.assetId}
                videoControls={videoControls}
                isPrimaryClock={true}
                loop={primaryVideoConfig.loop}
              />
            </div>
          </div>
        )}

        {/* Quick Index Modal */}
        <QuickIndexModal
          open={quickIndexOpen}
          courses={courses}
          decks={decks}
          activeDeckId={activeDeck.id}
          activeSlideIndex={safeIndex}
          editModeOpen={editModeOpen}
          theme={theme}
          variant={variant}
          identity={identity}
          jsonCopied={copiedBadge === 'deck'}
          copiedBadge={copiedBadge}
          onSelectDeck={handleSelectDeck}
          onSelectSlide={(idx) => goToSlide(idx, undefined, 'direct')}
          onAddSlide={handleAddSlide}
          onDuplicateSlide={handleDuplicateSlide}
          onDeleteSlideAt={handleDeleteSlideAt}
          onCreateCourse={handleCreateCourse}
          onRenameCourse={handleRenameCourse}
          onCreateDeckInCourse={handleCreateDeckInCourse}
          onDeleteDeck={handleDeleteDeck}
          onAssignDeckCourse={handleAssignDeckCourse}
          onCopyDeckJson={handleCopyDeckJson}
          onCopyMasterNewDeckPrompt={handleCopyMasterNewDeckPrompt}
          onCopyMasterIterateDeckPrompt={handleCopyMasterIterateDeckPrompt}
          onOpenImportJson={() => setJsonModalState({ open: true, mode: 'import-deck' })}
          onResetDecks={handleResetDecks}
          onClose={() => setQuickIndexOpen(false)}
        />

        {/* Biblioteca de Visualizaciones Modal (Plantillas Universales + Mis Estándares + Clips Manim) */}
        <VisualizationLibraryModal
          open={libraryOpen}
          theme={theme}
          variant={variant}
          identity={identity}
          customItems={customLibraryItems}
          manimClips={manimClips}
          onInsertIntoCurrentSlide={handleInsertTemplateIntoCurrentSlide}
          onCreateSlideFromTemplate={handleCreateSlideFromTemplate}
          onInsertCustomItem={handleInsertCustomLibraryItem}
          onCreateSlideFromCustomItem={handleCreateSlideFromCustomLibraryItem}
          onUpdateCustomItem={handleUpdateCustomLibraryItem}
          onDeleteCustomItem={handleDeleteCustomLibraryItem}
          onImportCustomItems={handleImportCustomLibraryItems}
          onInsertManimClip={handleInsertManimClip}
          onCreateSlideFromManimClip={handleCreateSlideFromManimClip}
          onDeleteManimClip={handleDeleteManimClip}
          onClose={() => setLibraryOpen(false)}
        />

        {/* Pruebas (AI Experimental Proposals Inbox) Modal */}
        <ExperimentsInboxModal
          open={experimentsOpen}
          experiments={experiments}
          theme={theme}
          variant={variant}
          identity={identity}
          onApplyExperiment={handleApplyExperiment}
          onDiscardExperiment={handleDiscardExperiment}
          onAddExperiment={handleAddExperiment}
          onRestoreDemoExperiments={handleRestoreDemoExperiments}
          onClose={() => setExperimentsOpen(false)}
        />

        {/* Separated Export Modal (PDF 16:9 / Video .mp4 Remotion) */}
        <ExportModal
          open={exportModal.open}
          mode={exportModal.mode}
          deck={activeDeck}
          theme={theme}
          variant={variant}
          identity={identity}
          whiteboardsBySlide={whiteboardsBySlide}
          onTriggerPdfPrint={handleTriggerPdfPrint}
          onClose={() => setExportModal((s) => ({ ...s, open: false }))}
        />

        {/* Multi-mode JSON Modal (Import Deck / Replace Deck / Replace Slide / Insert Slide) */}
        <DeckJsonModal
          open={jsonModalState.open}
          mode={jsonModalState.mode}
          activeDeckTitle={activeDeck.title}
          onImportDeck={handleImportDeck}
          onReplaceDeck={handleReplaceActiveDeck}
          onReplaceSlide={handleReplaceCurrentSlideJson}
          onInsertSlide={handleInsertSlideJson}
          onClose={() => setJsonModalState((s) => ({ ...s, open: false }))}
        />

        {/* Customizable Keyboard Shortcuts Modal */}
        <ShortcutsModal
          open={shortcutsModalOpen}
          shortcuts={shortcuts}
          onChangeShortcuts={setShortcuts}
          onClose={() => setShortcutsModalOpen(false)}
        />
      </div>

      {/* Dedicated 16:9 PDF Print Output frozen at each slide's exact pdfKeyframe */}
      <PrintView
        deck={activeDeck}
        theme={theme}
        variant={variant}
        identity={identity}
        whiteboardsBySlide={whiteboardsBySlide}
      />
    </>
  );
}
