import React, { useEffect, useRef } from 'react';
import { Film } from 'lucide-react';
import { VideoControlHandlers, VideoSourceType } from '../types/presentation';
import { useAssetUrl } from '../utils/assetStore';

const SAFE_LOCAL_MANIM_CACHE_RE = /^\/api\/manim\/cache\/[a-f0-9]{16,64}\.mp4$/;

export function isSafeVideoUrl(rawUrl?: string): boolean {
  if (!rawUrl) return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('blob:')) return true;
  if (SAFE_LOCAL_MANIM_CACHE_RE.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

interface VideoFramePlayerProps {
  sourceType: VideoSourceType;
  src?: string;
  assetId?: string;
  videoControls?: VideoControlHandlers;
  /** Only the primary stage (Presentation monitor, or Fullscreen Editor) plays audio & drives ticks */
  isPrimaryClock?: boolean;
  isPrint?: boolean;
  canEdit?: boolean;
  loop?: boolean;
  className?: string;
}

type VideoWithFrameCallback = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: (now: number, meta: { mediaTime: number }) => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

/**
 * Production zero-chrome video player optimized for Manim MP4 animations and local/remote videos.
 * - Uses IndexedDB blob URLs via `assetId` when available.
 * - Uses `preload="auto"`, `requestVideoFrameCallback`, and a non-overlapping seek queue
 *   so frame-by-frame stepping (`,`, `.`, `-1f`, `+1f`) and circular wrap-around remain fluid.
 * - Strictly forbids native browser controls or UI overlays on the projected canvas.
 */
export const VideoFramePlayer: React.FC<VideoFramePlayerProps> = ({
  sourceType,
  src,
  assetId,
  videoControls,
  isPrimaryClock = false,
  isPrint = false,
  canEdit = false,
  loop = true,
  className = '',
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const pendingSeekRef = useRef<number | null>(null);
  const isSeekingRef = useRef(false);

  const resolvedUrl = useAssetUrl(assetId, src);
  const validVideoSrc = isSafeVideoUrl(resolvedUrl) ? resolvedUrl.trim() : null;

  const state = videoControls?.state;
  const isPlaying = Boolean(state?.isPlaying) && !isPrint;
  const currentTime = state?.currentTime ?? 0;
  const playbackRate = state?.playbackRate ?? 1;
  const volume = state?.volume ?? 0.85;
  const muted = state?.muted ?? false;
  const seekVersion = state?.seekVersion ?? 0;

  // Non-overlapping seek scheduler so rapid frame steps never stall video decoders
  const scheduleSeek = (targetTime: number) => {
    const vid = videoRef.current;
    if (!vid || !Number.isFinite(targetTime)) return;
    const maxDur = Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : null;
    const clamped = maxDur !== null ? Math.max(0, Math.min(maxDur - 0.001, targetTime)) : Math.max(0, targetTime);

    if (vid.seeking || isSeekingRef.current) {
      pendingSeekRef.current = clamped;
      return;
    }

    if (Math.abs(vid.currentTime - clamped) <= 0.004) return;

    try {
      isSeekingRef.current = true;
      vid.currentTime = clamped;
    } catch {
      isSeekingRef.current = false;
    }
  };

  // Flush queued seek target immediately on `seeked`
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;

    const handleSeeked = () => {
      isSeekingRef.current = false;
      const queued = pendingSeekRef.current;
      if (queued !== null) {
        pendingSeekRef.current = null;
        if (Math.abs(vid.currentTime - queued) > 0.004) {
          try {
            isSeekingRef.current = true;
            vid.currentTime = queued;
          } catch {
            isSeekingRef.current = false;
          }
        }
      }
    };

    vid.addEventListener('seeked', handleSeeked);
    return () => {
      vid.removeEventListener('seeked', handleSeeked);
      isSeekingRef.current = false;
      pendingSeekRef.current = null;
    };
  }, [validVideoSrc]);

  // Frame-accurate time sync via requestVideoFrameCallback on the primary clock
  useEffect(() => {
    if (!validVideoSrc || !isPrimaryClock || !isPlaying || !videoControls) return;
    const vid = videoRef.current as VideoWithFrameCallback | null;
    if (!vid || typeof vid.requestVideoFrameCallback !== 'function') return;

    let handle = 0;
    let active = true;

    const onFrame = (_now: number, meta: { mediaTime: number }) => {
      if (!active) return;
      const t = Number.isFinite(meta?.mediaTime) ? meta.mediaTime : vid.currentTime;
      videoControls.onTimeTick(t);
      handle = vid.requestVideoFrameCallback!(onFrame);
    };

    handle = vid.requestVideoFrameCallback(onFrame);
    return () => {
      active = false;
      if (handle && typeof vid.cancelVideoFrameCallback === 'function') {
        vid.cancelVideoFrameCallback(handle);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [validVideoSrc, isPrimaryClock, isPlaying]);

  // Synchronize HTML <video> playback, rate, volume, and explicit seeks
  useEffect(() => {
    if (!validVideoSrc) return;
    const vid = videoRef.current;
    if (!vid) return;

    vid.playbackRate = playbackRate;
    vid.volume = volume;
    // Mute non-primary video mirrors so audio never echoes twice
    vid.muted = !isPrimaryClock || muted;

    if (Math.abs(vid.currentTime - currentTime) > (isPlaying ? 0.14 : 0.005)) {
      scheduleSeek(currentTime);
    }

    if (isPlaying) {
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [validVideoSrc, isPlaying, playbackRate, volume, muted, isPrimaryClock, seekVersion]);

  // Keep secondary mirror & paused stage locked tightly during scrubbing or single-frame stepping
  useEffect(() => {
    if (!validVideoSrc) return;
    if (!isPlaying) {
      scheduleSeek(currentTime);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [validVideoSrc, isPlaying, currentTime]);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    videoControls?.onFocusVideo();
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (Math.abs(delta) < 1) return;

    if (e.shiftKey && videoControls) {
      e.preventDefault();
      e.stopPropagation();
      videoControls.onFocusVideo();
      const fps = Math.max(1, videoControls.state.fps || 30);
      const stepSec = delta > 0 ? 1 / fps : -(1 / fps);
      videoControls.onScrubVideoWheel(stepSec);
      return;
    }

    // Non-Shift wheel NEVER alters video playback; if video has focus, stop propagation so wheel doesn't jump slides
    if (videoControls?.videoFocused) {
      e.stopPropagation();
    }
  };

  const sourceHint =
    sourceType === 'manim'
      ? 'Abre Editar → Inspector para escribir código Manim y renderizar el MP4 real.'
      : sourceType === 'url'
        ? 'Abre Editar → Inspector y pega una URL directa (.mp4 / .webm).'
        : 'Abre Editar → Inspector y carga un archivo local (.mp4 / .webm).';

  return (
    <div
      ref={hostRef}
      data-video-frame="true"
      onClick={handleClick}
      onWheel={handleWheel}
      className={`relative w-full h-full overflow-hidden select-none ${className}`}
      style={{
        backgroundColor: 'var(--slide-bg)',
      }}
    >
      {validVideoSrc ? (
        <video
          ref={videoRef}
          src={validVideoSrc}
          preload="auto"
          controls={false}
          playsInline
          loop={loop}
          muted={!isPrimaryClock || muted}
          onLoadedMetadata={(e) => {
            const vid = e.currentTarget;
            if (isPrimaryClock && Number.isFinite(vid.duration) && vid.duration > 0) {
              videoControls?.onReportDuration(vid.duration);
            }
            if (!isPlaying && currentTime > 0) {
              scheduleSeek(currentTime);
            }
          }}
          onTimeUpdate={(e) => {
            if (isPrimaryClock && isPlaying) {
              videoControls?.onTimeTick(e.currentTarget.currentTime);
            }
          }}
          onEnded={() => {
            if (isPrimaryClock && !loop) {
              videoControls?.onEnded();
            }
          }}
          className="w-full h-full object-contain block"
        />
      ) : (
        <div
          className="w-full h-full flex flex-col items-center justify-center gap-4 p-10 text-center"
          style={{
            backgroundColor: 'var(--slide-surface-subtle)',
            color: 'var(--slide-text-muted)',
          }}
        >
          <Film className="w-16 h-16 opacity-55" style={{ color: 'var(--accent)' }} />
          <div className="slide-display-title text-[28px]" style={{ color: 'var(--slide-text-primary)' }}>
            {sourceType === 'manim' ? 'Clip Manim listo para renderizar' : 'Marco de Video sin archivo'}
          </div>
          {canEdit && (
            <p className="slide-body-text text-[20px] max-w-[640px]" style={{ color: 'var(--slide-text-secondary)' }}>
              {sourceHint}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
