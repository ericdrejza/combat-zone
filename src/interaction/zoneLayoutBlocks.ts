import type { EncounterState } from '@core/encounter/types';
import { getBackgroundMediaFrame } from '@core/encounter/backgroundFrame';
import { toNestingActor } from '@core/layout/actorFootprints';
import type { ValidationMessage } from '@core/validation/types';
import { resolvedResourceBars } from '@entities/actor/resourceBars';
import type { Zone } from '@entities/zone/types';

export type ZoneLayoutChoice = Zone['layoutStrategy'] | Zone['layoutOrientation'];
export type ZoneLayoutBlocks = Record<string, { inputs: string; choices: ZoneLayoutChoice[] }>;

const layoutFitErrors = new Set([
  'layout.gridZoneNoSpace', 'layout.polygonFlexNoSpace', 'layout.engagementNoSpace',
  'layout.engagementEntityOverlap', 'layout.engagementConnectorMissing'
]);

export function hasZoneLayoutFitError(messages: ValidationMessage[], zoneId: string): boolean {
  return messages.some(message => message.severity === 'error' && layoutFitErrors.has(message.code) &&
    message.references?.some(reference => reference.kind === 'zone' && reference.entityId === zoneId));
}

/** Describe inputs to packing and expansion without tying retries to cosmetic edits. */
export function zoneLayoutInputs(encounter: EncounterState, zone: Zone): string {
  const { grid, movementRules, canvasSize, backgroundImage } = encounter;
  const cropped = encounter.clipBackgroundToFilledGridCells && backgroundImage;
  return JSON.stringify([
    zone.shape, zone.rotation ?? 0, zone.polygon, zone.autoResize ?? false, zone.layoutStrategy, zone.layoutOrientation,
    encounter.actors.allIds.flatMap(id => {
      const actor = encounter.actors.byId[id];
      return actor?.currentZoneId === zone.id ? [[toNestingActor(actor), resolvedResourceBars(actor).length]] : [];
    }),
    encounter.engagements.allIds.flatMap(id => {
      const engagement = encounter.engagements.byId[id];
      return engagement?.parentZoneId === zone.id
        ? [[id, engagement.participantIds, engagement.layoutStrategy, engagement.layoutOrientation]] : [];
    }),
    movementRules.zoneLocked, movementRules.snapToGrid, movementRules.snapZoneVertices,
    movementRules.snapToGrid || movementRules.snapZoneVertices || cropped
      ? [grid.type, grid.origin, grid.rotation, grid.isometricAngle, grid.warp] : null,
    movementRules.snapToGrid || zone.autoResize ? canvasSize : null,
    zone.autoResize && cropped ? getBackgroundMediaFrame(backgroundImage, canvasSize) : null,
    zone.autoResize ? encounter.zones.allIds.filter(id => id !== zone.id).map(id => encounter.zones.byId[id].polygon) : null
  ]);
}

export function reconcileZoneLayoutBlocks(blocks: ZoneLayoutBlocks, encounter: EncounterState): void {
  for (const [id, block] of Object.entries(blocks)) {
    const zone = encounter.zones.byId[id];
    if (!zone || block.inputs !== zoneLayoutInputs(encounter, zone)) delete blocks[id];
  }
}
