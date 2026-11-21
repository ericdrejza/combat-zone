import type { CanvasSize } from '@core/layout/polygonCanvasBounds';
import { footprintFits, nearbyAnchors, nearestPoint, spatialActorRadius } from '@core/movement/gridGeometry';
import { resolveGridGeometry } from '@core/movement/gridScale';
import { anchorKey, canvasAnchors } from '@core/movement/gridTopology';
import { isSpatial, placeSpatialActors } from '@core/movement/movementStrategies';
import { overflowingSpatialActorIds, unplaceOverflowingSpatialActors } from './backgroundResizeOverflow';
import { resizeEncounterCanvas } from './canvasSizeMutations';
import type { EncounterState } from './types';

/** The image keeps its native size. Only saved positions outside the completed canvas need moving. */
export function resizeCanvasToBackground(encounter: EncounterState, canvasSize: CanvasSize, zoneScale: number): EncounterState {
  const resized = resizeEncounterCanvas(encounter, { canvasSize, zoneScale, overflowBehavior: 'clamp' });
  // Zone-bound actors get their on-screen positions from the resized Zone.
  if (!isSpatial(resized)) return unplaceOverflowingSpatialActors(resized);
  const outside = new Set(overflowingSpatialActorIds(resized));
  if (!outside.size) return resized;

  const canvas = resized.canvasSize;
  const grid = resolveGridGeometry(resized.grid);
  const { allowOverlap, snapToGrid } = resized.movementRules;
  const occupied = new Set(resized.actors.allIds.flatMap(id => {
    const position = resized.actors.byId[id].spatialPosition;
    return !outside.has(id) && position ? [anchorKey(position)] : [];
  }));

  const points = Object.fromEntries([...outside].map(id => {
    const actor = resized.actors.byId[id];
    const original = encounter.actors.byId[id].spatialPosition!;
    const radius = spatialActorRadius(actor);
    if (radius * 2 > Math.min(canvas.width, canvas.height)) return [id, null];
    const proportional = {
      x: original.x * canvas.width / encounter.canvasSize.width,
      y: original.y * canvas.height / encounter.canvasSize.height
    };
    const clamped = {
      x: Math.max(radius, Math.min(canvas.width - radius, proportional.x)),
      y: Math.max(radius, Math.min(canvas.height - radius, proportional.y))
    };
    if (!snapToGrid) return [id, clamped];

    const fits = (point: typeof clamped) => footprintFits(point, radius, canvas) &&
      (allowOverlap || !occupied.has(anchorKey(point)));
    const nearby = nearbyAnchors(grid, clamped, actor.size, 3).filter(fits);
    const available = nearby.length ? nearby : canvasAnchors(resized, actor.size).filter(fits);
    if (!available.length) return [id, null];
    const position = nearestPoint(available, proportional);
    occupied.add(anchorKey(position));
    return [id, position];
  }));
  return placeSpatialActors(resized, points, true);
}
