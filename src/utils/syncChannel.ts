import {
  ActiveStrokeStyle,
  CameraState,
  Deck,
  DrawingShape,
  DrawingTool,
  LaserDurationSec,
  LaserPoint,
  LaserStroke,
  PenOpacityByStyle,
  ProjectIdentity,
  Stroke,
  StyleVariant,
  ThemeMode,
  VideoPlaybackState,
} from '../types/presentation';
import { ShortcutConfig } from './shortcuts';

export const SYNC_CHANNEL_NAME = 'kroma-deck-sync';
export const ADMIN_PIN_STORAGE_KEY = 'kroma_deck_admin_pin_v1';
export const ADMIN_PIN_UNLOCKED_SESSION_KEY = 'kroma_deck_admin_pin_unlocked_v1';

export type AppViewMode = 'split' | 'admin' | 'present';
export type SyncTransportStatus = 'local' | 'network';

export function getAppViewMode(): AppViewMode {
  if (typeof window === 'undefined') return 'split';
  const param = new URLSearchParams(window.location.search).get('view');
  if (param === 'admin') return 'admin';
  if (param === 'present') return 'present';
  return 'split';
}

export function isLocalhostOrigin(): boolean {
  if (typeof window === 'undefined') return true;
  const host = window.location.hostname.toLowerCase();
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '[::1]' ||
    host === ''
  );
}

export function getConfiguredAdminPin(): string {
  if (typeof window === 'undefined') return '';
  try {
    const fromSession = window.sessionStorage.getItem(ADMIN_PIN_STORAGE_KEY);
    if (fromSession && /^\d{4,6}$/.test(fromSession.trim())) {
      return fromSession.trim();
    }
    const fromLocal = window.localStorage.getItem(ADMIN_PIN_STORAGE_KEY);
    if (fromLocal && /^\d{4,6}$/.test(fromLocal.trim())) {
      return fromLocal.trim();
    }
  } catch {
    // Ignore storage errors
  }
  return '';
}

export function setConfiguredAdminPin(pin: string): void {
  if (typeof window === 'undefined') return;
  const cleaned = pin.replace(/\D/g, '').slice(0, 6);
  try {
    if (cleaned.length >= 4) {
      window.sessionStorage.setItem(ADMIN_PIN_STORAGE_KEY, cleaned);
      window.localStorage.setItem(ADMIN_PIN_STORAGE_KEY, cleaned);
    } else {
      window.sessionStorage.removeItem(ADMIN_PIN_STORAGE_KEY);
      window.localStorage.removeItem(ADMIN_PIN_STORAGE_KEY);
      window.sessionStorage.removeItem(ADMIN_PIN_UNLOCKED_SESSION_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function isAdminPinUnlockedForSession(pin: string): boolean {
  if (!pin || isLocalhostOrigin()) return true;
  if (typeof window === 'undefined') return true;
  try {
    return window.sessionStorage.getItem(ADMIN_PIN_UNLOCKED_SESSION_KEY) === pin;
  } catch {
    return false;
  }
}

export function markAdminPinUnlockedForSession(pin: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(ADMIN_PIN_UNLOCKED_SESSION_KEY, pin);
  } catch {
    // Ignore storage errors
  }
}

export interface SyncStateSnapshot {
  decks: Deck[];
  activeDeckId: string;
  activeSlideIndex: number;
  theme: ThemeMode;
  variant: StyleVariant;
  identity: ProjectIdentity;
  animProgress: number;
  targetProgress: number;
  liveLoopPhase: number;
  isInspectingKeyframe: boolean;
  laserDurationSec: LaserDurationSec;
  activeTool?: DrawingTool;
  drawingShape?: DrawingShape;
  penStyle?: ActiveStrokeStyle;
  penColor?: string;
  penWidth: number;
  penOpacity?: number;
  penOpacityByStyle?: PenOpacityByStyle;
  penSmoothing?: number;
  favoritePenPrimary?: ActiveStrokeStyle;
  favoritePenSecondary?: ActiveStrokeStyle;
  shortcuts?: ShortcutConfig;
  strokesBySlide: Record<string, Stroke[]>;
  whiteboardActive: boolean;
  whiteboardStrokes: Stroke[];
  camera: CameraState;
  videoState: VideoPlaybackState;
  videoFullscreen: boolean;
}

/**
 * Real-time sync protocol across PC Admin, ?view=present, and LAN Mobile Admin:
 * - Separated lightweight messages prevent full deck cloning on high-frequency events:
 *   - STATE_SNAPSHOT: initial full sync in response to REQUEST_STATE
 *   - NAV_SYNC: immediate slide/deck/theme/variant/identity/whiteboard navigation
 *   - DECK_SYNC: sent ONLY when slides/decks are edited by the user
 *   - STROKES_SYNC: lightweight bidirectional stroke sync (slide or whiteboard) on commit/erase/clear/undo/redo
 *   - PEN_SYNC: lightweight bidirectional penWidth sync across PC Admin, ?view=present, and Mobile
 *   - ANIM_SYNC: throttled (33ms) progress sync without cloning decks
 *   - CAMERA_SYNC: throttled (33ms) during pan, immediate on release/zoom/reset
 *   - LIVE_STROKE_TICK: throttled (33ms) live stroke mutated directly on SVG DOM refs
 *   - LASER_TICK: throttled (33ms) hover trail, active laser, or committed fading laser
 *   - VIDEO_SYNC: video playback state sync
 */
export type SyncMessage =
  | {
      type: 'REQUEST_STATE';
      senderId: string;
      _seq?: number;
    }
  | {
      type: 'STATE_SNAPSHOT';
      senderId: string;
      _seq?: number;
      payload: SyncStateSnapshot;
    }
  | {
      type: 'NAV_SYNC';
      senderId: string;
      _seq?: number;
      payload: {
        activeDeckId: string;
        activeSlideIndex: number;
        theme: ThemeMode;
        variant: StyleVariant;
        identity: ProjectIdentity;
        laserDurationSec: LaserDurationSec;
        whiteboardActive: boolean;
      };
    }
  | {
      type: 'DECK_SYNC';
      senderId: string;
      _seq?: number;
      payload: {
        decks: Deck[];
        strokesBySlide: Record<string, Stroke[]>;
        whiteboardStrokes: Stroke[];
      };
    }
  | {
      type: 'STROKES_SYNC';
      senderId: string;
      _seq?: number;
      payload: {
        slideId: string;
        strokes: Stroke[];
        whiteboard: boolean;
      };
    }
  | {
      type: 'ANIM_SYNC';
      senderId: string;
      _seq?: number;
      payload: {
        animProgress: number;
        targetProgress: number;
        liveLoopPhase: number;
        isInspectingKeyframe: boolean;
      };
    }
  | {
      type: 'CAMERA_SYNC';
      senderId: string;
      _seq?: number;
      payload: {
        zoom: number;
        panX: number;
        panY: number;
        smooth?: boolean;
      };
    }
  | {
      type: 'LIVE_STROKE_TICK';
      senderId: string;
      _seq?: number;
      payload: {
        slideId: string;
        stroke: Stroke | null;
      };
    }
  | {
      type: 'LASER_TICK';
      senderId: string;
      _seq?: number;
      payload: {
        hoverPoints?: LaserPoint[];
        activeLaser?: LaserStroke | null;
        committedLaser?: LaserStroke;
        clear?: boolean;
      };
    }
  | {
      type: 'VIDEO_SYNC';
      senderId: string;
      _seq?: number;
      payload: {
        videoState: VideoPlaybackState;
        videoFullscreen: boolean;
      };
    }
  | {
      type: 'PEN_SYNC';
      senderId: string;
      _seq?: number;
      payload: {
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
      };
    }
  | {
      type: 'REQUEST_VIEWPORT';
      senderId: string;
      _seq?: number;
    }
  | {
      type: 'VIEWPORT_SYNC';
      senderId: string;
      _seq?: number;
      payload: {
        width: number;
        height: number;
      };
    };

export function createSyncChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return null;
  }
  try {
    return new BroadcastChannel(SYNC_CHANNEL_NAME);
  } catch {
    return null;
  }
}

export interface DualSyncTransport {
  postMessage: (msg: SyncMessage) => void;
  subscribe: (handler: (msg: SyncMessage) => void) => () => void;
  onStatusChange: (handler: (status: SyncTransportStatus) => void) => () => void;
  getStatus: () => SyncTransportStatus;
  close: () => void;
}

const WS_INITIAL_BACKOFF_MS = 1500;
const WS_MAX_BACKOFF_MS = 30000;
const WS_MAX_COLD_FAILURES = 4;
const SEEN_DEDUP_CAPACITY = 96;

/**
 * Dual-transport sync layer:
 * 1. Keeps `BroadcastChannel("kroma-deck-sync")` active for zero-latency local tab sync.
 * 2. Runs an optional WebSocket client in parallel to `/ws-sync` with silent fallback
 *    (zero blocking console errors if the host does not expose `/ws-sync`) and
 *    exponential-backoff reconnection.
 * 3. Attaches `senderId` + monotonic `_seq` and maintains a ring buffer to eliminate
 *    duplicate deliveries or echo loops between BroadcastChannel and WebSocket.
 */
export function createDualSyncTransport(localSenderId: string): DualSyncTransport {
  const bc = createSyncChannel();
  const messageListeners = new Set<(msg: SyncMessage) => void>();
  const statusListeners = new Set<(status: SyncTransportStatus) => void>();

  let status: SyncTransportStatus = 'local';
  let closed = false;
  let ws: WebSocket | null = null;
  let reconnectTimer: number | null = null;
  let backoffMs = WS_INITIAL_BACKOFF_MS;
  let everConnected = false;
  let coldFailures = 0;
  let outgoingSeq = 0;

  // Bounded deduplication ring buffer for `(senderId, _seq)` across dual transports
  const seenKeys: string[] = [];
  const seenSet = new Set<string>();

  const rememberAndCheckDuplicate = (msg: SyncMessage): boolean => {
    if (typeof msg._seq !== 'number') return false;
    const key = `${msg.senderId}:${msg._seq}`;
    if (seenSet.has(key)) return true;
    seenSet.add(key);
    seenKeys.push(key);
    if (seenKeys.length > SEEN_DEDUP_CAPACITY) {
      const oldest = seenKeys.shift();
      if (oldest) seenSet.delete(oldest);
    }
    return false;
  };

  const setStatus = (next: SyncTransportStatus) => {
    if (status === next) return;
    status = next;
    statusListeners.forEach((fn) => {
      try {
        fn(status);
      } catch {
        // Ignore listener errors
      }
    });
  };

  const dispatchIncoming = (msg: SyncMessage | null | undefined) => {
    if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;
    if (msg.senderId === localSenderId) return;
    if (rememberAndCheckDuplicate(msg)) return;
    messageListeners.forEach((fn) => {
      try {
        fn(msg);
      } catch {
        // Ignore handler errors
      }
    });
  };

  const onBcMessage = (event: MessageEvent<SyncMessage>) => {
    dispatchIncoming(event.data);
  };

  if (bc) {
    bc.addEventListener('message', onBcMessage);
  }

  const clearReconnectTimer = () => {
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  };

  const canAttemptWebSocket = (): boolean => {
    if (typeof window === 'undefined' || typeof WebSocket === 'undefined') return false;
    const proto = window.location.protocol;
    if (proto !== 'http:' && proto !== 'https:') return false;
    if (!window.location.host) return false;
    return true;
  };

  const scheduleReconnect = () => {
    if (closed || !canAttemptWebSocket()) return;
    if (!everConnected && coldFailures >= WS_MAX_COLD_FAILURES) {
      return;
    }
    clearReconnectTimer();
    const jitter = Math.round(Math.random() * 400);
    const delay = Math.min(WS_MAX_BACKOFF_MS, backoffMs) + jitter;
    backoffMs = Math.min(WS_MAX_BACKOFF_MS, Math.round(backoffMs * 2));
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = null;
      connectWebSocket();
    }, delay);
  };

  const connectWebSocket = () => {
    if (closed || !canAttemptWebSocket()) return;
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws-sync`;

    try {
      const socket = new WebSocket(wsUrl);
      ws = socket;

      socket.onopen = () => {
        if (closed || ws !== socket) {
          try {
            socket.close();
          } catch {
            // ignore
          }
          return;
        }
        everConnected = true;
        coldFailures = 0;
        backoffMs = WS_INITIAL_BACKOFF_MS;
        setStatus('network');
      };

      socket.onmessage = (event) => {
        if (closed || typeof event.data !== 'string') return;
        try {
          const parsed = JSON.parse(event.data) as SyncMessage;
          dispatchIncoming(parsed);
        } catch {
          // Ignore malformed payloads silently
        }
      };

      socket.onerror = () => {
        // Silent fallback: preview or static hosts may not expose /ws-sync
      };

      socket.onclose = () => {
        if (ws === socket) {
          ws = null;
        }
        setStatus('local');
        if (!closed) {
          if (!everConnected) {
            coldFailures += 1;
          }
          scheduleReconnect();
        }
      };
    } catch {
      ws = null;
      setStatus('local');
      if (!everConnected) {
        coldFailures += 1;
      }
      scheduleReconnect();
    }
  };

  const handleOnline = () => {
    if (closed) return;
    if (!ws || ws.readyState === WebSocket.CLOSED) {
      coldFailures = 0;
      backoffMs = WS_INITIAL_BACKOFF_MS;
      connectWebSocket();
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('online', handleOnline);
    connectWebSocket();
  }

  return {
    postMessage: (msg: SyncMessage) => {
      if (closed) return;
      outgoingSeq += 1;
      const stamped: SyncMessage = {
        ...msg,
        senderId: msg.senderId || localSenderId,
        _seq: outgoingSeq,
      };

      if (bc) {
        try {
          bc.postMessage(stamped);
        } catch {
          // Ignore closed BroadcastChannel or non-cloneable payload errors safely
        }
      }

      if (ws && ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(JSON.stringify(stamped));
        } catch {
          // Fallback silently to BroadcastChannel
        }
      }
    },

    subscribe: (handler: (msg: SyncMessage) => void) => {
      messageListeners.add(handler);
      return () => {
        messageListeners.delete(handler);
      };
    },

    onStatusChange: (handler: (next: SyncTransportStatus) => void) => {
      statusListeners.add(handler);
      return () => {
        statusListeners.delete(handler);
      };
    },

    getStatus: () => status,

    close: () => {
      closed = true;
      clearReconnectTimer();
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleOnline);
      }
      if (bc) {
        bc.removeEventListener('message', onBcMessage);
        try {
          bc.close();
        } catch {
          // ignore
        }
      }
      if (ws) {
        try {
          ws.onopen = null;
          ws.onmessage = null;
          ws.onerror = null;
          ws.onclose = null;
          ws.close();
        } catch {
          // ignore
        }
        ws = null;
      }
      messageListeners.clear();
      statusListeners.clear();
    },
  };
}
