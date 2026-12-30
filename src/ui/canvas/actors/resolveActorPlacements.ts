import { getGridZonePackings } from '@core/movement/gridZonePackingCache';
import type { EncounterState } from '@core/encounter/types';
import { POLYGON_LAYOUT_SETTINGS } from '@core/layout/polygonFlexLayout';
import { getActorRenderPlacements, type ActorRenderPlacement } from './actorCanvasLayout';
import { createActorPlacementCacheKey, getCachedActorPlacementGeometry } from './actorPlacementCache';
import { FLEX_ZONE_EDGE_GAP } from './actorFlexLayout';
import { requestActorPlacementComputation, subscribeToActorPlacementWorker } from './actorPlacementWorkerClient';

/** Resolve the exact source layout before deriving a subsequent geometry edit. */
export function resolveActorPlacements(encounter: EncounterState): ActorRenderPlacement[] | Promise<ActorRenderPlacement[]> {
  if (!encounter.movementRules.zoneLocked) return getActorRenderPlacements(encounter);
  const key = createActorPlacementCacheKey(encounter, POLYGON_LAYOUT_SETTINGS, FLEX_ZONE_EDGE_GAP);
  const read = (): ActorRenderPlacement[] | undefined => {
    const packings = getGridZonePackings(encounter);
    const geometry = encounter.movementRules.snapToGrid
      ? encounter.zones.allIds.every(id => packings?.[id])
        ? encounter.zones.allIds.flatMap(id => packings![id].placements)
        : undefined
      : getCachedActorPlacementGeometry(key);
    return geometry?.flatMap(({ actorId, ...item }) => {
      const actor = encounter.actors.byId[actorId];
      return actor ? [{ actor, ...item }] : [];
    });
  };
  const cached = read();
  if (cached) return cached;
  // Request before subscribing so the synchronous non-worker fallback stays synchronous.
  requestActorPlacementComputation(encounter, POLYGON_LAYOUT_SETTINGS, {
    isolateFallback: encounter.movementRules.snapToGrid
  });
  const immediate = read();
  if (immediate) return immediate;
  return new Promise(resolve => {
    const unsubscribe = subscribeToActorPlacementWorker(() => {
      const placements = read();
      if (placements) { unsubscribe(); resolve(placements); }
    });
  });
}
