import {
  CameraState,
  DEFAULT_CAMERA,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  MAX_CAMERA_ZOOM,
  MIN_CAMERA_ZOOM,
} from '../types/presentation';

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return MIN_CAMERA_ZOOM;
  const clamped = Math.max(MIN_CAMERA_ZOOM, Math.min(MAX_CAMERA_ZOOM, zoom));
  return Math.round(clamped * 1000) / 1000;
}

/**
 * Clamps zoom to [1.0, 4.0] and constrains (panX, panY) in logical 1920x1080 units
 * so the zoomed stage never drifts off-screen or exposes empty borders.
 */
export function clampCamera(camera: CameraState): CameraState {
  const zoom = clampZoom(camera.zoom);
  if (zoom <= 1.0005) {
    return { ...DEFAULT_CAMERA };
  }
  const maxPanX = (LOGICAL_WIDTH * 0.5) * (zoom - 1);
  const maxPanY = (LOGICAL_HEIGHT * 0.5) * (zoom - 1);
  const panX = Math.max(-maxPanX, Math.min(maxPanX, Number.isFinite(camera.panX) ? camera.panX : 0));
  const panY = Math.max(-maxPanY, Math.min(maxPanY, Number.isFinite(camera.panY) ? camera.panY : 0));
  return {
    zoom,
    panX: Math.round(panX * 100) / 100,
    panY: Math.round(panY * 100) / 100,
  };
}

export function isDefaultCamera(camera: CameraState): boolean {
  return (
    Math.abs(camera.zoom - 1) < 0.001 &&
    Math.abs(camera.panX) < 0.1 &&
    Math.abs(camera.panY) < 0.1
  );
}

/**
 * Zooms toward an exact client cursor point inside a CanvasStage container.
 * Uses the same origin-center transform model:
 *   screen = containerCenter + baseScale * (logicalOffset * zoom + pan)
 */
export function zoomCameraAtClientPoint(
  current: CameraState,
  targetZoom: number,
  clientX: number,
  clientY: number,
  containerRect: DOMRect,
  baseScale: number
): CameraState {
  const safeScale = Math.max(0.01, baseScale);
  const nextZoom = clampZoom(targetZoom);
  if (nextZoom <= 1.0005) {
    return { ...DEFAULT_CAMERA };
  }

  const centerX = containerRect.left + containerRect.width * 0.5;
  const centerY = containerRect.top + containerRect.height * 0.5;

  // Cursor position in un-zoomed logical-center space
  const vx = (clientX - centerX) / safeScale;
  const vy = (clientY - centerY) / safeScale;

  const prevZoom = Math.max(MIN_CAMERA_ZOOM, current.zoom);
  const ox = (vx - current.panX) / prevZoom;
  const oy = (vy - current.panY) / prevZoom;

  const nextPanX = vx - ox * nextZoom;
  const nextPanY = vy - oy * nextZoom;

  return clampCamera({
    zoom: nextZoom,
    panX: nextPanX,
    panY: nextPanY,
  });
}

/**
 * Translates camera pan by a screen-pixel drag delta, scaled into logical 1920x1080 units.
 */
export function panCameraByScreenDelta(
  startCamera: CameraState,
  deltaClientX: number,
  deltaClientY: number,
  baseScale: number
): CameraState {
  if (startCamera.zoom <= 1.0005) {
    return { ...DEFAULT_CAMERA };
  }
  const safeScale = Math.max(0.01, baseScale);
  return clampCamera({
    zoom: startCamera.zoom,
    panX: startCamera.panX + deltaClientX / safeScale,
    panY: startCamera.panY + deltaClientY / safeScale,
  });
}

/**
 * Steps zoom smoothly by discrete increments (e.g. +25% / -25%) keeping viewport center stable.
 */
export function stepCameraZoom(current: CameraState, deltaZoom: number): CameraState {
  const nextZoom = clampZoom(Math.round((current.zoom + deltaZoom) * 4) / 4);
  if (nextZoom <= 1.0005) {
    return { ...DEFAULT_CAMERA };
  }
  const ratio = nextZoom / Math.max(MIN_CAMERA_ZOOM, current.zoom);
  return clampCamera({
    zoom: nextZoom,
    panX: current.panX * ratio,
    panY: current.panY * ratio,
  });
}
