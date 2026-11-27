export type ThemeMode = 'dark' | 'light';

export type StyleVariant =
  | 'standard'
  | 'swiss-editorial'
  | 'blueprint-cad'
  | 'brutalist-terminal'
  | 'zen-canvas';

export type ProjectIdentity =
  | 'core-cs'
  | 'git-github'
  | 'python-core'
  | 'distributed-systems'
  | 'editorial-crimson'
  | 'blueprint-cobalt'
  | 'monochrome-ink'
  | 'sage-botanical'
  | 'ai-violet'
  | 'rust-copper'
  | 'solar-amber'
  | 'quantum-indigo';

export type SlideLayout =
  | 'cover-centered'
  | 'layered-architecture'
  | 'code-memory'
  | 'git-topology'
  | 'open-flow'
  | 'geometry-3d'
  | 'closing-statement'
  | 'custom-scene'
  | 'video-stage';

export type DrawingTool = 'none' | 'pen' | 'laser' | 'eraser' | 'pan';

export type ActiveStrokeStyle =
  | 'cal-1-one-euro'
  | 'cal-2-lazy-brush'
  | 'thin'
  | 'highlighter'
  | 'dashed';

export type StrokeStyle =
  | ActiveStrokeStyle
  // Legacy persisted aliases kept solely for backwards-compatible rendering
  | 'direct'
  | 'fluid'
  | 'cal-3-catmull'
  | 'cal-4-bspline'
  | 'cal-5-post-fit';

export const ACTIVE_STROKE_STYLES: ActiveStrokeStyle[] = [
  'cal-1-one-euro',
  'cal-2-lazy-brush',
  'thin',
  'highlighter',
  'dashed',
];

export const DEFAULT_LAZY_SMOOTHING = 65;
export const DEFAULT_PEN_OPACITY = 1;

export type PenOpacityByStyle = Record<ActiveStrokeStyle, number>;

export function createDefaultPenOpacityByStyle(): PenOpacityByStyle {
  return {
    'cal-1-one-euro': 1,
    'cal-2-lazy-brush': 1,
    thin: 1,
    highlighter: 1,
    dashed: 1,
  };
}

export function normalizeActiveStrokeStyle(style: unknown): ActiveStrokeStyle {
  if (typeof style === 'string' && (ACTIVE_STROKE_STYLES as string[]).includes(style)) {
    return style as ActiveStrokeStyle;
  }
  return 'cal-1-one-euro';
}

export type DrawingShape = 'freehand' | 'line' | 'arrow' | 'rect' | 'ellipse';

export type LaserDurationSec = number;

export interface CameraState {
  zoom: number; // 1.0 .. 4.0
  panX: number; // Logical 1920 offset
  panY: number; // Logical 1080 offset
}

export interface Course {
  id: string;
  name: string;
}

export type AnimationCurve = 'smooth' | 'linear' | 'spring' | 'none';

export type PlaybackMode = 'step-by-step' | 'auto' | 'loop';

export type ElementContainerStyle =
  | 'default'
  | 'solid'
  | 'outline'
  | 'open'
  | 'elevated'
  | 'glass'
  | 'gradient'
  | 'accent-bar'
  | 'technical-frame'
  | 'pill';

export type ElementVisualShadow = 'none' | 'soft' | 'deep' | 'glow';

export interface ElementVisualStyle {
  background?: string;
  gradient?: string;
  borderColor?: string;
  borderWidth?: number;
  shadow?: ElementVisualShadow;
  textColor?: string;
  accentOverride?: string;
  fontWeight?: number | string;
  letterSpacing?: string;
  padding?: number | string;
}

export type SlideBackdropPattern =
  | 'inherit'
  | 'dots'
  | 'grid'
  | 'isometric'
  | 'diagonal'
  | 'none';

export type SlideBackdropGlow = 'none' | 'top-right' | 'bottom-left' | 'center' | 'dual';

export interface SlideBackdropSplitPanel {
  side: 'left' | 'right' | 'top';
  ratio: number; // 0.15 .. 0.75
  tone: 'surface' | 'accent' | 'contrast';
}

export interface SlideBackdrop {
  pattern?: SlideBackdropPattern;
  glow?: SlideBackdropGlow;
  splitPanel?: SlideBackdropSplitPanel;
}

export interface CustomTokens {
  bgCanvas?: string;
  bgSurface?: string;
  bgSurfaceSubtle?: string;
  textPrimary?: string;
  textSecondary?: string;
  textMuted?: string;
  accent?: string;
  accentSecondary?: string;
  accentSoft?: string;
  accentBorder?: string;
  borderSubtle?: string;
  borderStrong?: string;
  [cssVarName: string]: string | undefined;
}

export type CustomElementType =
  | 'text'
  | 'container'
  | 'image'
  | 'code-stepper'
  | 'svg-graphic'
  | 'video'
  | 'scene-3d';

export type ImageMask = 'rect' | 'rounded' | 'circle';
export type ImageFit = 'cover' | 'contain';

export interface ImageCrop {
  top: number; // percentage 0..80
  right: number; // percentage 0..80
  bottom: number; // percentage 0..80
  left: number; // percentage 0..80
}

export type VideoSourceType = 'local' | 'url' | 'manim';

export type ManimQuality = 'low' | 'medium' | 'high';

export interface ManimClipItem {
  id: string;
  name: string;
  tags: string[];
  code: string;
  quality: ManimQuality;
  cachedVideoUrl?: string;
  fps?: number;
  createdAt: string;
}

export type Vec3 = [number, number, number];

export interface Scene3DCamera {
  distance?: number;
  fov?: number;
  pitch?: number; // degrees
  yaw?: number; // degrees
}

export type Scene3DPrimitiveType =
  | 'cube'
  | 'sphere'
  | 'cylinder'
  | 'axes'
  | 'grid-plane'
  | 'custom-mesh';

export interface Scene3DLabel {
  text: string;
  pos: Vec3;
  color?: string;
}

export interface Scene3DStyle {
  stroke?: string;
  accent?: string;
  fill?: string;
  textColor?: string;
  strokeWidth?: number;
}

export interface Scene3DObject {
  id: string;
  type: Scene3DPrimitiveType;
  label?: string;
  position?: Vec3;
  rotation?: Vec3; // degrees [rx, ry, rz]
  scale?: Vec3 | number;
  opacity?: number;
  highlighted?: boolean;
  size?: number;
  radius?: number;
  height?: number;
  segments?: number;
  divisions?: number;
  vertices?: Vec3[];
  edges?: [number, number][];
  labels?: Scene3DLabel[];
  style?: Scene3DStyle;
}

export interface Scene3DKeyframeTarget {
  position?: Vec3;
  rotation?: Vec3;
  scale?: Vec3 | number;
  opacity?: number;
  highlighted?: boolean;
}

export interface Scene3DKeyframe {
  progress: number; // 0 .. 100
  objects: Record<string, Scene3DKeyframeTarget>;
  camera?: Partial<Scene3DCamera>;
}

export interface Scene3DConfig {
  camera?: Scene3DCamera;
  objects: Scene3DObject[];
  keyframes?: Scene3DKeyframe[];
  style?: Scene3DStyle;
  autoOrbit?: boolean;
}

export interface BlockOffset {
  x: number;
  y: number;
}

export type BlockOffsets = Record<string, BlockOffset>;

export interface ElementStyleOverride {
  highlighted?: boolean;
  accentColor?: string;
  containerStyle?: ElementContainerStyle;
  visualStyle?: ElementVisualStyle;
  textOffset?: BlockOffset;
}

export interface ConnectorOverride {
  dx1: number;
  dy1: number;
  dx2: number;
  dy2: number;
}

export interface SlideAnimationConfig {
  playbackMode: PlaybackMode;
  durationSec: number; // 0.3 .. 3.0, default 0.9
  curve: AnimationCurve;
  loopActive: boolean; // Kept in sync with playbackMode === 'loop' for schema compatibility
  pdfKeyframe: number; // 0 .. 100
}

export interface LayerItem {
  id: string;
  tag: string;
  title: string;
  description: string;
  highlighted?: boolean;
}

export interface CodeStepItem {
  line: string;
  caption: string;
  refCount: number;
  hasPointerA: boolean;
  hasPointerB: boolean;
  values: string[];
}

export interface CodeDiagramMeta {
  stackTitle: string;
  heapTitle: string;
  varRoleLabel: string;
  varAName: string;
  varBName: string;
  objectHeader: string;
  refCountLabel: string;
  typeLabel: string;
  typeValue: string;
  itemsLabel: string;
  footerRule: string;
}

export interface FlowStageItem {
  number: string;
  title: string;
  description: string;
  highlighted?: boolean;
}

export interface GitTopologyData {
  mainLabel: string;
  featureLabel: string;
  commitLabels: [string, string, string, string, string, string];
  commitNotes: [string, string, string, string, string, string];
  phaseHints: [string, string, string, string];
}

export interface ClosingData {
  eyebrow: string;
  statement: string;
  takeaways: string[];
  reference: string;
}

export interface Geometry3DData {
  eyebrow: string;
  caption: string;
  metricA: string;
  metricB: string;
  solidType: 'icosahedron' | 'octa-cube';
}

export interface VideoStageData {
  sourceType: VideoSourceType;
  src?: string;
  assetId?: string;
  filename?: string;
  caption?: string;
  showHeader?: boolean;
  frameWidth?: number; // Logical px (640..1760)
  frameHeight?: number; // Logical px (360..920)
  loop?: boolean;
  fps?: number;
  manimCode?: string;
  manimQuality?: ManimQuality;
  manimClipName?: string;
}

export interface VideoPlaybackState {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  fps: number;
  volume: number; // 0 .. 1
  muted: boolean;
  playbackRate: number;
  seekVersion: number; // Increments on explicit seeks/steps so <video> elements stay locked in sync
}

export interface VideoControlHandlers {
  state: VideoPlaybackState;
  videoFocused: boolean;
  onFocusVideo: () => void;
  onReportDuration: (duration: number) => void;
  onTimeTick: (time: number) => void;
  onEnded: () => void;
  onScrubVideoWheel: (deltaSec: number) => void;
}

export interface CustomCodeStep {
  line: string;
  annotation?: string;
}

export interface CustomSceneElement {
  id: string;
  type: CustomElementType;
  label?: string;
  x: number; // Logical 1920 coordinate
  y: number; // Logical 1080 coordinate
  w: number; // Logical width
  h: number; // Logical height
  rotation?: number; // Free rotation in degrees
  zIndex?: number; // Explicit layer order
  opacity?: number; // 0 .. 1
  borderRadius?: number; // Optional explicit corner radius in px
  revealStep?: number; // Optional 1-based reveal step in step-by-step mode
  locked?: boolean; // Prevents accidental drag/resize/rotation in Edit Mode
  groupId?: string; // Shared group identifier for coordinated multi-element movement
  isBackground?: boolean; // Marks decorative background shapes ignored by QA overlap linter
  assetId?: string; // Lightweight reference to binary asset stored in IndexedDB
  // text / container properties
  title?: string;
  content?: string;
  fontSize?: number;
  align?: 'left' | 'center' | 'right';
  highlighted?: boolean;
  accentColor?: string;
  containerStyle?: ElementContainerStyle;
  visualStyle?: ElementVisualStyle;
  // image properties (upload, paste Ctrl+V, URL, interactive crop & mask)
  imageSrc?: string;
  imageAlt?: string;
  imageFit?: ImageFit;
  imageMask?: ImageMask;
  crop?: ImageCrop;
  imageZoom?: number; // 1 .. 3
  imageOffsetX?: number; // 0 .. 100 focal X%
  imageOffsetY?: number; // 0 .. 100 focal Y%
  // code-stepper properties
  filename?: string;
  steps?: CustomCodeStep[];
  // svg-graphic properties
  svg?: string;
  // video / Manim properties
  videoSourceType?: VideoSourceType;
  videoSrc?: string;
  videoFilename?: string;
  videoFps?: number;
  manimCode?: string;
  manimQuality?: ManimQuality;
  manimClipName?: string;
  // declarative 3D scene properties
  scene3d?: Scene3DConfig;
}

export type CustomLibraryItemKind = 'element' | 'slide-standard';

export interface CustomLibraryItem {
  id: string;
  kind: CustomLibraryItemKind;
  name: string;
  category: string;
  summary?: string;
  createdAt: string;
  element?: CustomSceneElement;
  slide?: Slide;
}

export interface Slide {
  id: string;
  layout: SlideLayout;
  title: string;
  subtitle: string;
  badge?: string;
  notes: string;
  /** Optional per-slide visual overrides (inherit active Deck defaults when omitted) */
  theme?: ThemeMode;
  variant?: StyleVariant;
  identity?: ProjectIdentity;
  /** Optional layered backdrop (patterns, atmospheric glow, asymmetric split panel) */
  backdrop?: SlideBackdrop;
  /** Optional custom CSS palette overrides for this slide */
  customTokens?: CustomTokens;
  blockOffsets?: BlockOffsets;
  elementStyles?: Record<string, ElementStyleOverride>;
  connectorOverrides?: Record<string, ConnectorOverride>;
  animation?: SlideAnimationConfig;
  layers?: LayerItem[];
  codeFilename?: string;
  codeSteps?: CodeStepItem[];
  codeDiagram?: CodeDiagramMeta;
  gitData?: GitTopologyData;
  stages?: FlowStageItem[];
  closingData?: ClosingData;
  geometry3dData?: Geometry3DData;
  videoData?: VideoStageData;
  elements?: CustomSceneElement[];
}

export interface Deck {
  id: string;
  title: string;
  subtitle: string;
  defaultTheme?: ThemeMode;
  defaultVariant: StyleVariant;
  defaultIdentity: ProjectIdentity;
  /** Optional custom CSS palette overrides shared across the deck */
  customTokens?: CustomTokens;
  courseId?: string;
  courseName?: string;
  slides: Slide[];
}

export interface ExperimentProposal {
  id: string;
  title: string;
  ruleChallenged: string;
  rationale: string;
  createdAt: string;
  slide: Slide;
}

export interface StrokePoint {
  x: number; // Logical 1920 space
  y: number; // Logical 1080 space
  pressure: number; // 0.25 .. 1.0
  t: number;
  v?: number; // Smoothed logical velocity (px/ms) for damped pressure calculation
}

export interface Stroke {
  id: string;
  color: string;
  baseWidth: number;
  /** Stroke opacity (0.1 .. 1.0). Defaults to 1.0 (100% solid). */
  opacity?: number;
  style?: StrokeStyle;
  shape?: DrawingShape;
  /** Optional smoothing intensity (0..100) used by Calígrafo 2 (Lazy Brush) */
  smoothing?: number;
  points: StrokePoint[];
}

export interface WhiteboardSheet {
  id: string;
  strokes: Stroke[];
  saved: boolean;
}

export interface LaserPoint {
  x: number;
  y: number;
  t: number;
}

export interface LaserStroke {
  id: string;
  points: LaserPoint[];
  createdAt: number;
  completedAt: number | null;
  durationMs: number;
}

export const LOGICAL_WIDTH = 1920;
export const LOGICAL_HEIGHT = 1080;

export const MIN_CAMERA_ZOOM = 1;
export const MAX_CAMERA_ZOOM = 4;
export const DEFAULT_CAMERA: CameraState = { zoom: 1, panX: 0, panY: 0 };

export const DEFAULT_DARK_PEN_COLOR = '#F4F4F6';
export const DEFAULT_LIGHT_PEN_COLOR = '#0F172A';

export const LASER_DURATIONS: LaserDurationSec[] = [1, 2, 3, 5];

export const DEFAULT_AUTO_LOOP_DURATION_SEC = 5.0;
export const DEFAULT_STEP_DURATION_SEC = 0.55;

export const DEFAULT_SLIDE_ANIMATION: SlideAnimationConfig = {
  playbackMode: 'auto',
  durationSec: DEFAULT_AUTO_LOOP_DURATION_SEC,
  curve: 'smooth',
  loopActive: false,
  pdfKeyframe: 100,
};

export const PLAYBACK_MODES: { id: PlaybackMode; label: string; hint: string }[] = [
  { id: 'step-by-step', label: 'Paso a paso', hint: 'Avanza 0% → pasos → 100% por clic/flecha' },
  { id: 'auto', label: 'Entrada auto', hint: 'Anima 0% → 100% al entrar' },
  { id: 'loop', label: 'Bucle continuo', hint: 'Rotación/flujo orbital constante' },
];

export const ANIMATION_CURVES: { id: AnimationCurve; label: string }[] = [
  { id: 'smooth', label: 'Suave' },
  { id: 'linear', label: 'Lineal' },
  { id: 'spring', label: 'Física Spring' },
  { id: 'none', label: 'Sin animación' },
];

export const STYLE_VARIANTS: {
  id: StyleVariant;
  label: string;
  spec: string;
  defaultIdentity: ProjectIdentity;
}[] = [
  {
    id: 'standard',
    label: 'Standard',
    spec: 'Inter · 32px · r8',
    defaultIdentity: 'core-cs',
  },
  {
    id: 'swiss-editorial',
    label: 'Swiss Editorial',
    spec: 'Newsreader · Papel · r2',
    defaultIdentity: 'editorial-crimson',
  },
  {
    id: 'blueprint-cad',
    label: 'Blueprint CAD',
    spec: 'Space Grotesk · 64/16 · r0',
    defaultIdentity: 'blueprint-cobalt',
  },
  {
    id: 'brutalist-terminal',
    label: 'Brutalist Terminal',
    spec: 'Archivo Black · Binario · r0',
    defaultIdentity: 'monochrome-ink',
  },
  {
    id: 'zen-canvas',
    label: 'Zen Canvas',
    spec: 'Plus Jakarta · Puntos 48px · r14',
    defaultIdentity: 'sage-botanical',
  },
];

export const PROJECT_IDENTITIES: {
  id: ProjectIdentity;
  label: string;
  swatch: string;
  secondarySwatch?: string;
}[] = [
  { id: 'core-cs', label: 'core-cs', swatch: '#38BDF8' },
  { id: 'editorial-crimson', label: 'editorial-crimson', swatch: '#E11D48' },
  { id: 'blueprint-cobalt', label: 'blueprint-cobalt', swatch: '#60A5FA' },
  { id: 'monochrome-ink', label: 'monochrome-ink', swatch: '#E4E4E7', secondarySwatch: '#27272A' },
  { id: 'sage-botanical', label: 'sage-botanical', swatch: '#2DD4BF' },
  { id: 'git-github', label: 'git-github', swatch: '#F05032' },
  { id: 'python-core', label: 'python-core', swatch: '#38BDF8', secondarySwatch: '#FACC15' },
  { id: 'distributed-systems', label: 'distributed-systems', swatch: '#10B981' },
  { id: 'ai-violet', label: 'ai-violet', swatch: '#A78BFA', secondarySwatch: '#22D3EE' },
  { id: 'rust-copper', label: 'rust-copper', swatch: '#FB923C' },
  { id: 'solar-amber', label: 'solar-amber', swatch: '#FBBF24' },
  { id: 'quantum-indigo', label: 'quantum-indigo', swatch: '#818CF8', secondarySwatch: '#34D399' },
];

export const SLIDE_LAYOUT_META: {
  id: SlideLayout;
  label: string;
  animatable: boolean;
}[] = [
  { id: 'cover-centered', label: 'Portada Centrada', animatable: true },
  { id: 'layered-architecture', label: 'Arquitectura en Capas', animatable: true },
  { id: 'code-memory', label: 'Código + Memoria', animatable: true },
  { id: 'git-topology', label: 'Topología Git', animatable: true },
  { id: 'open-flow', label: 'Flujo Abierto (4 Etapas)', animatable: true },
  { id: 'geometry-3d', label: 'Geometría 3D · Keyframe', animatable: true },
  { id: 'video-stage', label: 'Escenario Video (Manim)', animatable: false },
  { id: 'closing-statement', label: 'Cierre Editorial', animatable: true },
  { id: 'custom-scene', label: 'Escena Libre (Custom)', animatable: true },
];

export const PEN_COLORS = [
  { id: 'light-ink', value: DEFAULT_DARK_PEN_COLOR, label: 'Blanco' },
  { id: 'dark-ink', value: DEFAULT_LIGHT_PEN_COLOR, label: 'Negro' },
  { id: 'red', value: '#EF4444', label: 'Rojo' },
  { id: 'sky', value: '#38BDF8', label: 'Cian' },
  { id: 'amber', value: '#FACC15', label: 'Ámbar' },
  { id: 'emerald', value: '#10B981', label: 'Esmeralda' },
];

export const DEFAULT_COURSES: Course[] = [
  { id: 'course-sistemas', name: 'Sistemas y Arquitectura' },
  { id: 'course-diseno', name: 'Diseño y Producto' },
  { id: 'course-general', name: 'General' },
];

export const DEFAULT_FAVORITE_PEN_COLORS: string[] = [
  '#FFFFFF',
  '#111827',
  '#EF4444',
  '#FACC15',
  '#10B981',
  '#38BDF8',
  '#8B5CF6',
  '#EC4899',
];

export const ELEMENT_ACCENT_SWATCHES = [
  { label: 'Cian', value: '#38BDF8' },
  { label: 'Cobalto', value: '#60A5FA' },
  { label: 'Carmesí', value: '#E11D48' },
  { label: 'Coral', value: '#F05032' },
  { label: 'Cobre', value: '#FB923C' },
  { label: 'Ámbar', value: '#FACC15' },
  { label: 'Esmeralda', value: '#10B981' },
  { label: 'Salvia', value: '#2DD4BF' },
  { label: 'Violeta', value: '#A78BFA' },
  { label: 'Índigo', value: '#818CF8' },
];
