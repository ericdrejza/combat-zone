import { getPolygonBounds } from '@core/layout/polygonGeometry';
import { doPolygonsOverlap } from '@core/layout/polygonCollision';
import { isZonePolygonSizeValid } from '@core/layout/zoneSize';
import type { LayoutPoint } from '@core/layout/types';
import { nearestPoint, spatialActorRadius } from '@core/movement/gridGeometry';
import { anchorKey, canvasAnchors } from '@core/movement/gridTopology';
import { isSpatial, placeSpatialActors } from '@core/movement/movementStrategies';
import { snapZonePolygon, translateSnappedZone } from '@core/movement/zoneVertexSnapping';
import { GRID_SPACING } from '@core/movement/gridScale';
import type { Zone } from '@entities/zone/types';
import { actorFitsCanvasCrop, getCanvasCrop, polygonFitsCanvasCrop, type CanvasCrop } from './canvasCrop';
import type { EncounterState } from './types';

function fitZone(state: EncounterState, zone: Zone, crop: CanvasCrop, occupied: LayoutPoint[][]) {
  const bounds = getPolygonBounds(zone.polygon);
  const width = bounds.maxX - bounds.minX, height = bounds.maxY - bounds.minY;
  const maxScale = Math.min(1, crop.size.width / width, crop.size.height / height);
  if (maxScale < 1 && !zone.autoResize) return undefined;

  for (let scale = maxScale; scale >= 0.01; scale *= 0.9) {
    const polygon = scale === 1 ? zone.polygon : zone.polygon.map(point => ({
      x: bounds.minX + (point.x - bounds.minX) * scale,
      y: bounds.minY + (point.y - bounds.minY) * scale
    }));
    const limited = { x: crop.size.width - width * scale, y: crop.size.height - height * scale };
    const x = Math.max(0, Math.min(bounds.minX, limited.x));
    const y = Math.max(0, Math.min(bounds.minY, limited.y));
    const locations = [{ x, y }];
    if (state.movementRules.snapZoneVertices) {
      locations.push({ x: x - GRID_SPACING, y }, { x, y: y - GRID_SPACING },
        { x: x - GRID_SPACING, y: y - GRID_SPACING });
    }
    // A nonrectangular edge can require an additional shift past a clipped cell.
    for (const cell of crop.excludedCells) {
      const edge = getPolygonBounds(cell);
      if (edge.maxX < x || edge.maxY < y || edge.minX > x + width * scale || edge.minY > y + height * scale) continue;
      locations.push({ x: Math.max(0, edge.minX - width * scale), y },
        { x, y: Math.max(0, edge.minY - height * scale) });
    }
    for (const other of occupied) {
      const edge = getPolygonBounds(other);
      locations.push({ x: edge.minX - width * scale, y }, { x: edge.maxX, y },
        { x, y: edge.minY - height * scale }, { x, y: edge.maxY });
    }
    locations.push({ x: 0, y }, { x, y: 0 }, { x: 0, y: 0 });
    for (const point of locations) {
      const shifted = translateSnappedZone(state, { ...zone, polygon }, {
        x: point.x - bounds.minX, y: point.y - bounds.minY
      });
      const candidate = snapZonePolygon(state, { ...zone, polygon: shifted });
      if (isZonePolygonSizeValid(candidate) && polygonFitsCanvasCrop(candidate, crop) &&
          !occupied.some(other => doPolygonsOverlap(candidate, other))) return candidate;
    }
    if (!zone.autoResize) break;
  }
  return undefined;
}

function moveSpatialActors(state: EncounterState, crop: CanvasCrop): EncounterState {
  if (!isSpatial(state)) return state;
  const outside = state.actors.allIds.filter(id => {
    const actor = state.actors.byId[id];
    return actor.spatialPosition && !actorFitsCanvasCrop(actor.spatialPosition, spatialActorRadius(actor), crop);
  });
  if (!outside.length) return state;

  const { snapToGrid, allowOverlap } = state.movementRules;
  const relocating = new Set(outside);
  const occupied = new Set(state.actors.allIds.flatMap(id => {
    const point = state.actors.byId[id].spatialPosition;
    return point && !relocating.has(id) ? [anchorKey(point)] : [];
  }));
  const placements: Record<string, LayoutPoint | null> = {};
  const croppedState = { ...state, canvasSize: crop.size };
  for (const id of outside) {
    const actor = state.actors.byId[id], point = actor.spatialPosition!, radius = spatialActorRadius(actor);
    const nearest = {
      x: Math.max(radius, Math.min(point.x, crop.size.width - radius)),
      y: Math.max(radius, Math.min(point.y, crop.size.height - radius))
    };
    const fits = (candidate: LayoutPoint) => actorFitsCanvasCrop(candidate, radius, crop);
    const candidates = !snapToGrid && fits(nearest) ? [nearest] : canvasAnchors(croppedState, actor.size).filter(candidate =>
      fits(candidate) && (!snapToGrid || allowOverlap || !occupied.has(anchorKey(candidate))));
    const position = candidates.length ? nearestPoint(candidates, point) : null;
    if (position) occupied.add(anchorKey(position));
    placements[id] = position;
  }
  return placeSpatialActors(state, placements, true);
}

/** Crop and relocate as one candidate. The caller validates and commits it atomically. */
export function clipCanvasToBackground(state: EncounterState): { state: EncounterState; error?: string } {
  const enabled = state.clipBackgroundToFilledGridCells ? state : { ...state, clipBackgroundToFilledGridCells: true as const };
  const crop = getCanvasCrop(enabled);
  if (!crop) return { state, error: 'The background must cover at least one grid cell to clip the canvas.' };
  const outside: Zone[] = [], occupied: LayoutPoint[][] = [];
  for (const id of state.zones.allIds) {
    const zone = state.zones.byId[id];
    if (polygonFitsCanvasCrop(zone.polygon, crop)) occupied.push(zone.polygon);
    else outside.push(zone);
  }
  if (!outside.length) return { state: moveSpatialActors(enabled, crop) };
  const byId = { ...state.zones.byId };
  for (const zone of outside) {
    const polygon = fitZone(enabled, zone, crop, occupied);
    if (!polygon) return { state, error: `Zone ${zone.name} cannot fit inside the clipped canvas.` };
    byId[zone.id] = { ...zone, polygon };
    occupied.push(polygon);
  }
  return { state: moveSpatialActors({ ...enabled, zones: { ...state.zones, byId } }, crop) };
}
