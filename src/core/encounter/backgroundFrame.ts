import type { CanvasSize } from '@core/layout/polygonCanvasBounds';
import type { EncounterBackgroundImage } from './types';

/** Intrinsic asset dimensions remain separate from its optional canvas coverage. */
export type BackgroundFrame = CanvasSize & { x: number; y: number };
export function getBackgroundFrame(background: EncounterBackgroundImage | null, canvas: CanvasSize): BackgroundFrame {
  return background?.frame ?? { ...canvas, x: 0, y: 0 };
}
export function validBackgroundFrame(value: unknown, canvas: CanvasSize): value is BackgroundFrame {
  if (!value || typeof value !== 'object') return false;
  const frame = value as BackgroundFrame;
  return [frame.x, frame.y, frame.width, frame.height].every(Number.isFinite) &&
    frame.x >= 0 && frame.y >= 0 && frame.width > 0 && frame.height > 0 &&
    frame.x + frame.width <= canvas.width + 1e-7 && frame.y + frame.height <= canvas.height + 1e-7;
}

/** The media fits inside its coverage at the same top-left origin as the resize. */
export function getBackgroundMediaFrame(background: EncounterBackgroundImage | null, canvas: CanvasSize): BackgroundFrame {
  const frame = getBackgroundFrame(background, canvas);
  if (!background) return frame;
  const scale = Math.min(frame.width / background.width, frame.height / background.height);
  return { ...frame, width: background.width * scale, height: background.height * scale };
}
