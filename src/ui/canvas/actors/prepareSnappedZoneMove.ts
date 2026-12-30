import type { EncounterState } from '@core/encounter/types';
import { distance, GEOMETRY_EPSILON } from '@core/layout/polygonGeometry';
import { POLYGON_LAYOUT_SETTINGS } from '@core/layout/polygonFlexLayout';
import { translateSnappedZone } from '@core/movement/zoneVertexSnapping';
import type { ActorRenderPlacement } from './actorCanvasLayout';
import { createActorPlacementCacheKey } from './actorPlacementCache';
import { FLEX_ZONE_EDGE_GAP } from './actorFlexLayout';
import { cacheActorRenderPlacementsForZoneMove } from './actorPlacementTranslation';
import { resolveActorPlacements } from './resolveActorPlacements';

const placementKey = (state: EncounterState) =>
  createActorPlacementCacheKey(state, POLYGON_LAYOUT_SETTINGS, FLEX_ZONE_EDGE_GAP);

/** Rigid lattice moves preserve every reservation and connector. Prepare any other layout before committing. */
export function prepareSnappedZoneMove(
  source: EncounterState, requested: EncounterState, accepted: EncounterState,
  zoneId: string, placements: ActorRenderPlacement[]
): void | Promise<unknown> {
  const zone = source.zones.byId[zoneId];
  const target = accepted.zones.byId[zoneId];
  const offset = { x: target.polygon[0].x - zone.polygon[0].x, y: target.polygon[0].y - zone.polygon[0].y };
  if (!source.grid.warp && placementKey(requested) === placementKey(accepted)) {
    const snapped = translateSnappedZone(
      { ...source, movementRules: { ...source.movementRules, snapZoneVertices: true } }, zone, offset
    );
    if (snapped.length === target.polygon.length &&
        snapped.every((point, index) => distance(point, target.polygon[index]) < GEOMETRY_EPSILON) &&
        cacheActorRenderPlacementsForZoneMove(accepted, placements, zoneId, offset, source)) return;
  }
  const packed = resolveActorPlacements(accepted);
  if (packed instanceof Promise) return packed;
}
