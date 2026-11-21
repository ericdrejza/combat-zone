import { distanceToPolygonBoundary, isPointInPolygon, segmentsIntersect } from '@core/layout/polygonGeometry';
import { isPointWithinCanvas, isPolygonWithinCanvas, type CanvasSize } from '@core/layout/polygonCanvasBounds';
import { doPolygonsOverlap } from '@core/layout/polygonCollision';
import type { LayoutPoint } from '@core/layout/types';
import { footprintFits } from '@core/movement/gridGeometry';
import { resolveGridGeometry } from '@core/movement/gridScale';
import { getBackgroundGridClip, type BackgroundGridClip } from '@core/rendering/backgroundGridClip';
import { getBackgroundMediaFrame } from './backgroundFrame';
import type { EncounterState } from './types';

const clips = new WeakMap<EncounterState['grid'], {
  background: NonNullable<EncounterState['backgroundImage']>;
  canvas: CanvasSize;
  clip: BackgroundGridClip;
}>();
export function getEncounterCanvasClip(state: EncounterState): BackgroundGridClip | undefined {
  const background = state.backgroundImage;
  if (!state.clipBackgroundToFilledGridCells || !background) return undefined;
  const cached = clips.get(state.grid);
  if (cached?.background === background && cached.canvas === state.canvasSize) return cached.clip;
  const clip = getBackgroundGridClip(resolveGridGeometry(state.grid), getBackgroundMediaFrame(background, state.canvasSize));
  clips.set(state.grid, { background, canvas: state.canvasSize, clip });
  return clip;
}

export type CanvasCrop = NonNullable<BackgroundGridClip['grid']>;

/** The canvas and overlay share the same trailing bounds and cell geometry. */
export function getCanvasCrop(state: EncounterState): CanvasCrop | null | undefined {
  return getEncounterCanvasClip(state)?.grid;
}

/** Cameras scroll within the crop's bounding rectangle even when the edge is jagged. */
export function getCanvasNavigationSize(state: EncounterState): CanvasSize {
  return getCanvasCrop(state)?.size ?? state.canvasSize;
}

const tolerance = 1e-6;
const pointInside = (point: LayoutPoint, polygon: LayoutPoint[]) =>
  isPointInPolygon(point, polygon) && distanceToPolygonBoundary(point, polygon) > tolerance;

export function pointFitsCanvasCrop(point: LayoutPoint, crop: CanvasCrop): boolean {
  return isPointWithinCanvas(point, crop.size) && !crop.excludedCells.some(cell => pointInside(point, cell));
}

export function actorFitsCanvasCrop(point: LayoutPoint, radius: number, crop: CanvasCrop): boolean {
  return footprintFits(point, radius, crop.size) && !crop.excludedCells.some(cell =>
    isPointInPolygon(point, cell) || distanceToPolygonBoundary(point, cell) < radius - tolerance);
}

export function polygonFitsCanvasCrop(polygon: LayoutPoint[], crop: CanvasCrop): boolean {
  return isPolygonWithinCanvas(polygon, crop.size) && !crop.excludedCells.some(cell => overlapsCellInterior(polygon, cell));
}

/** Contact with a clipped cell boundary is allowed, including along slanted grid lines. */
function overlapsCellInterior(polygon: LayoutPoint[], cell: LayoutPoint[]) {
  if (!doPolygonsOverlap(polygon, cell)) return false;
  const center = cell.reduce((sum, point) => ({
    x: sum.x + point.x / cell.length, y: sum.y + point.y / cell.length
  }), { x: 0, y: 0 });
  const edgeInside = (shape: LayoutPoint[], other: LayoutPoint[]) => shape.some((point, index) => {
    const next = shape[(index + 1) % shape.length];
    return pointInside(point, other) || pointInside({ x: (point.x + next.x) / 2, y: (point.y + next.y) / 2 }, other);
  });
  return pointInside(center, polygon) || edgeInside(polygon, cell) || edgeInside(cell, polygon) ||
    polygon.some((a, i) => cell.some((b, j) => segmentsIntersect(a, polygon[(i + 1) % polygon.length], b, cell[(j + 1) % cell.length])));
}
