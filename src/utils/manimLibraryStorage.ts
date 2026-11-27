import { ManimClipItem } from '../types/presentation';

const MANIM_LIBRARY_STORAGE_KEY = 'kroma_deck_manim_clips_v1';

export const DEFAULT_MANIM_SCENE_CODE = `from manim import *

class KromaScene(Scene):
    def construct(self):
        axes = Axes(
            x_range=[-3, 3, 1],
            y_range=[-1.5, 1.5, 0.5],
            tips=False,
        )
        curve = axes.plot(lambda x: np.sin(x), color=BLUE)
        label = MathTex(r"f(x) = \sin(x)").to_edge(UP)
        self.play(Create(axes), Write(label))
        self.play(Create(curve), run_time=2)
        self.wait(0.8)
`;

export function loadManimLibrary(): ManimClipItem[] {
  try {
    const raw = window.localStorage.getItem(MANIM_LIBRARY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ManimClipItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as ManimClipItem).id === 'string' &&
        typeof (item as ManimClipItem).name === 'string' &&
        typeof (item as ManimClipItem).code === 'string'
    );
  } catch {
    return [];
  }
}

export function saveManimLibrary(items: ManimClipItem[]): void {
  try {
    window.localStorage.setItem(MANIM_LIBRARY_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors safely
  }
}
