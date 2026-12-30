import type { EncounterState } from '@core/encounter/types';
import { resolvedResourceBars } from '@entities/actor/resourceBars';
import type { GridPlacement } from './gridZonePacking';

export type GridZonePacking = { fits: boolean; placements: GridPlacement[] };
export type GridZonePackings = Record<string, GridZonePacking>;

const bySnapshot = new WeakMap<EncounterState, GridZonePackings>();
const canonical = new Map<string, GridZonePacking>();
const CACHE_LIMIT = 48;

export function gridZoneFrameKey(state: EncounterState, zoneId: string): string {
  const zone = state.zones.byId[zoneId];
  const { type, origin, rotation, isometricAngle, warp } = state.grid;
  return JSON.stringify([
    state.movementRules.zoneLocked, type, origin, rotation, isometricAngle, warp,
    state.canvasSize.width, state.canvasSize.height, zone?.polygon,
    zone?.rotation, zone?.layoutStrategy, zone?.layoutOrientation
  ]);
}

export function gridZonePackingKey(state: EncounterState, zoneId: string): string {
  return JSON.stringify([
    state.id, zoneId, gridZoneFrameKey(state, zoneId),
    state.actors.allIds.flatMap(id => {
      const actor = state.actors.byId[id];
      return actor.currentZoneId === zoneId
        ? [[id, actor.size, actor.shape, actor.layoutGroup, resolvedResourceBars(actor).length]]
        : [];
    }),
    state.engagements.allIds.flatMap(id => {
      const group = state.engagements.byId[id];
      return group.parentZoneId === zoneId
        ? [[id, group.participantIds, group.layoutStrategy, group.layoutOrientation]]
        : [];
    })
  ]);
}

export function getGridZonePackings(state: EncounterState): GridZonePackings | undefined {
  return bySnapshot.get(state);
}

export function storeGridZonePackings(state: EncounterState, packings: GridZonePackings): void {
  let stored = bySnapshot.get(state);
  if (!stored) {
    stored = Object.create(null) as GridZonePackings;
    bySnapshot.set(state, stored);
  }
  Object.assign(stored, packings);
}

/** Carry session placements across snapshot copies and edits that leave a Zone's layout inputs intact. */
export function inheritGridZonePackings(source: EncounterState, target: EncounterState): void {
  if (source === target || !target.movementRules.zoneLocked || !target.movementRules.snapToGrid) return;
  const stored = bySnapshot.get(source);
  if (!stored) return;
  const sameInputs = source.actors === target.actors && source.engagements === target.engagements &&
    source.zones === target.zones && source.grid === target.grid && source.canvasSize === target.canvasSize &&
    source.movementRules.zoneLocked === target.movementRules.zoneLocked;
  for (const [id, packing] of Object.entries(stored)) {
    if (!bySnapshot.get(target)?.[id] && target.zones.byId[id] &&
        (sameInputs || gridZonePackingKey(source, id) === gridZonePackingKey(target, id))) {
      storeGridZonePackings(target, { [id]: packing });
    }
  }
}

/** A fresh layout can be shared across validators, resize probes, and identical inputs. */
export function cachedGridZonePacking(state: EncounterState, zoneId: string, calculate: () => GridZonePacking): GridZonePacking {
  const stored = bySnapshot.get(state)?.[zoneId];
  if (stored) return stored;
  const key = gridZonePackingKey(state, zoneId);
  let packing = canonical.get(key);
  if (!packing) {
    packing = calculate();
    if (canonical.size >= CACHE_LIMIT) canonical.delete(canonical.keys().next().value!);
    canonical.set(key, packing);
  }
  storeGridZonePackings(state, { [zoneId]: packing });
  return packing;
}
