import { CLOUD_RECORD_SCHEMA_VERSION, validateEncounter } from '@combat-zone/firebase-api';
import { clipCanvasToBackground } from '@core/encounter/clipCanvasToBackground';
import { actorFitsCanvasCrop, getCanvasCrop, pointFitsCanvasCrop, polygonFitsCanvasCrop } from '@core/encounter/canvasCrop';
import { createEncounterState } from '@core/encounter/createEncounterState';
import { ZONELESS_ACTOR_ZONE_ID } from '@core/encounter/types';
import { createEncounterActionRecord } from '@core/history/createEncounterActionRecord';
import { assertEncounterState, migrateEncounterState, parseExportEnvelope } from '@core/persistence/envelope';
import { InMemoryWorkspaceRepository } from '@core/persistence/memoryRepository';
import { prepareValidatedEncounterChange } from '@core/validation/validatedEncounterChange';
import { createActor } from '@entities/actor/actorMutations';
import { createZone } from '@entities/zone/zoneMutations';
import { movementRulesFor } from '@tests/core/movement/ruleFixtures';

function encounter() {
  const state = createEncounterState({ id: 'clipped', name: 'Clipped map' });
  state.canvasSize = { width: 320, height: 256 };
  state.movementRules = { ...movementRulesFor('free'), snapZoneVertices: false };
  state.backgroundImage = {
    source: { kind: 'url', url: 'https://example.com/map.png' },
    width: 233, height: 201, name: 'Map', mediaType: 'image/png',
    frame: { x: 0, y: 0, width: 233, height: 201 }
  };
  return state;
}

it('relocates overflowing actors and unplaces only actors with no fitting footprint', () => {
  let state = createActor(encounter(), { id: 'small', size: 'small', currentZoneId: ZONELESS_ACTOR_ZONE_ID });
  state = createActor(state, { id: 'large', size: 'xLarge', currentZoneId: ZONELESS_ACTOR_ZONE_ID });
  state.backgroundImage!.height = 150;
  state.backgroundImage!.frame!.height = 150;
  state.actors.byId.small.spatialPosition = { x: 260, y: 180 };
  state.actors.byId.large.spatialPosition = { x: 150, y: 140 };
  const clip = clipCanvasToBackground(state);
  expect(clip.error).toBeUndefined();
  const crop = getCanvasCrop(clip.state)!;
  expect(clip.state.actors.byId.small.spatialPosition).toEqual({ x: 169.5, y: 105.5 });
  expect(actorFitsCanvasCrop(clip.state.actors.byId.small.spatialPosition!, 22.5, crop)).toBe(true);
  expect(clip.state.actors.byId.large.spatialPosition).toBeUndefined();
});

it('names an oversized zone and resizes it only when automatic resizing is enabled', () => {
  const state = createZone(encounter(), { id: 'hall', name: 'Great hall', shape: 'rectangle', autoResize: false, polygon: [
    { x: 0, y: 20 }, { x: 288, y: 20 }, { x: 288, y: 164 }, { x: 0, y: 164 }
  ] });
  expect(clipCanvasToBackground(state)).toEqual({ state, error: 'Zone Great hall cannot fit inside the clipped canvas.' });
  state.zones.byId.hall.autoResize = true;
  const clip = clipCanvasToBackground(state);
  expect(clip.error).toBeUndefined();
  expect(clip.state.zones.byId.hall.polygon).not.toEqual(state.zones.byId.hall.polygon);
  expect(polygonFitsCanvasCrop(clip.state.zones.byId.hall.polygon, getCanvasCrop(clip.state)!)).toBe(true);
});

it.each(['square', 'hex-flat', 'hex-pointy', 'isometric'] as const)('uses the trailing cell boundary for an irregular %s grid', type => {
  const state = encounter();
  state.grid.type = type;
  state.grid.rotation = 17;
  if (type === 'hex-flat') state.grid.warp = { type: 'bilinear', x: [0, 1, 0.1, 0.0001], y: [0, 0.05, 1, 0.0001] };
  const clip = clipCanvasToBackground(state);
  expect(clip.error).toBeUndefined();
  const crop = getCanvasCrop(clip.state)!;
  expect(pointFitsCanvasCrop({ x: 3, y: 3 }, crop)).toBe(true);
  expect(crop.excludedCells.some(cell => {
    const point = {
      x: cell.reduce((sum, p) => sum + p.x, 0) / cell.length,
      y: cell.reduce((sum, p) => sum + p.y, 0) / cell.length
    };
    return point.x < crop.size.width && point.y < crop.size.height && !pointFitsCanvasCrop(point, crop);
  })).toBe(true);
});

it.each(['ADVISORY', 'STRICT'] as const)('accepts a fitted crop and blocks later placement outside it in %s', mode => {
  const state = encounter();
  state.validationState.mode = mode;
  const clipped = clipCanvasToBackground(state).state;
  expect(prepareValidatedEncounterChange({
    currentEncounter: state, nextEncounter: clipped, action: createEncounterActionRecord('canvas.clipBackground')
  }).blocked).toBe(false);
  const invalid = createZone(clipped, { id: 'outside', polygon: [
    { x: 230, y: 50 }, { x: 290, y: 50 }, { x: 290, y: 110 }, { x: 230, y: 110 }
  ] });
  const prepared = prepareValidatedEncounterChange({
    currentEncounter: clipped, nextEncounter: invalid, action: createEncounterActionRecord('zone.create', { zoneId: 'outside' })
  });
  expect(prepared.blocked).toBe(true);
  expect(prepared.validationResult.messages).toEqual(expect.arrayContaining([expect.objectContaining({ code: 'canvas.zoneOutsideBounds' })]));
});

it('migrates earlier encounters unclipped and round trips the per-encounter setting in recovery and export', async () => {
  const state = encounter();
  const migrated = migrateEncounterState({ ...state, schemaVersion: 37 });
  expect(migrated).toEqual(state);
  const clipped = clipCanvasToBackground(state).state;
  const repository = new InMemoryWorkspaceRepository();
  await repository.createEncounter(clipped);
  await repository.saveRecoveryDraft(clipped);
  expect((await repository.getRecoveryDraft())?.state).toEqual(clipped);
  const envelope = parseExportEnvelope(JSON.parse(JSON.stringify(await repository.exportEncounter(state.id))));
  expect(envelope).toMatchObject({ kind: 'encounter-export', encounter: clipped });
  const cloud = validateEncounter({ schemaVersion: CLOUD_RECORD_SCHEMA_VERSION, encounterId: state.id, folderId: null, assetIds: [], state: clipped });
  expect(cloud.state.clipBackgroundToFilledGridCells).toBe(true);
  expect(() => assertEncounterState({ ...clipped, clipBackgroundToFilledGridCells: 'true' })).toThrow('clipBackgroundToFilledGridCells');
});
