import { clampZoom } from '@ui/canvas/canvasViewportMath';
import type { CanvasSize } from '@core/layout/polygonCanvasBounds';
import type { LayoutPoint } from '@core/layout/types';

export type PlayerRegion = CanvasSize & LayoutPoint;

/** Includes the centered blank space when a canvas does not overflow an axis. */
export function visibleCanvasRegion(canvas: CanvasSize, size: CanvasSize, zoom: number, left: number, top: number): PlayerRegion {
  return {
    x: (left - Math.max(0, (size.width - canvas.width * zoom) / 2)) / zoom,
    y: (top - Math.max(0, (size.height - canvas.height * zoom) / 2)) / zoom,
    width: size.width / zoom, height: size.height / zoom
  };
}

export function clampPlayerRegion(region: PlayerRegion, canvas: CanvasSize): PlayerRegion {
  const clamp = (start: number, length: number, total: number) => length >= total
    ? (total - length) / 2 : Math.max(0, Math.min(total - length, start));
  return { ...region, x: clamp(region.x, region.width, canvas.width), y: clamp(region.y, region.height, canvas.height) };
}

/** Expand the visible region around its center to fill a target viewport without stretching. */
export function expandPlayerRegionToAspect(region: PlayerRegion, size: CanvasSize): PlayerRegion {
  const targetAspect = size.width / size.height;
  const regionAspect = region.width / region.height;
  if (regionAspect < targetAspect) {
    const width = region.height * targetAspect;
    return { ...region, x: region.x - (width - region.width) / 2, width };
  }
  const height = region.width / targetAspect;
  return { ...region, y: region.y - (height - region.height) / 2, height };
}

/** Fit the region into any display without changing the region or its aspect ratio. */
export function playerFrame(region: PlayerRegion, size: CanvasSize) {
  const scale = Math.min(size.width / region.width, size.height / region.height);
  return { scale, x: (size.width - region.width * scale) / 2, y: (size.height - region.height * scale) / 2 };
}

export function playerRegionCenter(region: PlayerRegion): LayoutPoint {
  return { x: region.x + region.width / 2, y: region.y + region.height / 2 };
}

export function centeredPlayerRegion(center: LayoutPoint, size: CanvasSize): PlayerRegion {
  return { ...size, x: center.x - size.width / 2, y: center.y - size.height / 2 };
}

/** Convert a client point through the display and logical frame letterboxes. */
export function projectPlayerPoint(point: LayoutPoint, bounds: DOMRect, region: PlayerRegion, size: CanvasSize) {
  const outer = playerFrame({ x: 0, y: 0, ...size }, bounds);
  const inner = playerFrame(region, size);
  const scale = outer.scale * inner.scale || 1;
  return {
    scale,
    x: region.x + (point.x - bounds.left - outer.x - inner.x * outer.scale) / scale,
    y: region.y + (point.y - bounds.top - outer.y - inner.y * outer.scale) / scale
  };
}

export function getPlayerFitZoom(frame: CanvasSize, canvas: CanvasSize, axis?: 'width' | 'height'): number {
  return clampZoom(axis ? frame[axis] / canvas[axis] : Math.min(frame.width / canvas.width, frame.height / canvas.height));
}
