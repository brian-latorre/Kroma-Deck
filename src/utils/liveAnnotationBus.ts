import { LaserPoint, LaserStroke, Stroke } from '../types/presentation';

export interface LiveAnnotationSubscriber {
  onLiveStroke: (stroke: Stroke | null) => void;
  onLaserHover: (points: LaserPoint[]) => void;
  onActiveLaser: (stroke: LaserStroke | null) => void;
  onPersistentLaserAdded: (stroke: LaserStroke) => void;
  onClearTransients: () => void;
}

/**
 * Ref-based zero-re-render pub/sub bus for real-time strokes, hover laser trails,
 * and fading persistent laser strokes. Keeps React completely idle during pointermove
 * and 60fps laser fading, synchronizing multiple local AnnotationLayers (Admin + Split Present)
 * as well as remote BroadcastChannel ticks directly into SVG DOM refs.
 */
export class LiveAnnotationBus {
  public liveStroke: Stroke | null = null;
  public laserHoverPoints: LaserPoint[] = [];
  public activeLaser: LaserStroke | null = null;
  public persistentLasers: LaserStroke[] = [];

  private subscribers = new Set<LiveAnnotationSubscriber>();

  subscribe(sub: LiveAnnotationSubscriber): () => void {
    this.subscribers.add(sub);
    return () => {
      this.subscribers.delete(sub);
    };
  }

  setLiveStroke(stroke: Stroke | null): void {
    this.liveStroke = stroke;
    this.subscribers.forEach((s) => s.onLiveStroke(stroke));
  }

  setLaserHoverPoints(points: LaserPoint[]): void {
    this.laserHoverPoints = points;
    this.subscribers.forEach((s) => s.onLaserHover(points));
  }

  setActiveLaser(stroke: LaserStroke | null): void {
    this.activeLaser = stroke;
    this.subscribers.forEach((s) => s.onActiveLaser(stroke));
  }

  addPersistentLaser(stroke: LaserStroke): void {
    this.persistentLasers.push(stroke);
    this.subscribers.forEach((s) => s.onPersistentLaserAdded(stroke));
  }

  prunePersistentLasers(now: number, fadeMs: number): void {
    if (this.persistentLasers.length === 0) return;
    this.persistentLasers = this.persistentLasers.filter(
      (ls) => ls.completedAt === null || now - ls.completedAt < ls.durationMs + fadeMs
    );
  }

  clearTransients(): void {
    this.liveStroke = null;
    this.laserHoverPoints = [];
    this.activeLaser = null;
    this.persistentLasers = [];
    this.subscribers.forEach((s) => s.onClearTransients());
  }
}
