import { act, screen, waitFor } from '@testing-library/react';
import { createEncounterState } from '@core/encounter/createEncounterState';
import { createEncounterActionRecord } from '@core/history/createEncounterActionRecord';
import { getActorRadius } from '@core/layout/actorFootprints';
import { packGridZone } from '@core/movement/gridZonePacking';
import { storeGridZonePackings } from '@core/movement/gridZonePackingCache';
import { prepareValidatedEncounterChangeForRuntime } from '@core/validation/runtimeEncounterChange';
import { createActor } from '@entities/actor/actorMutations';
import { createEngagement, joinEngagement } from '@entities/engagement/engagementMutations';
import { createZone } from '@entities/zone/zoneMutations';
import { commitEncounterChange, loadEncounterState, redoEncounterChange, undoEncounterChange } from '@store/encounterSlice';
import { store } from '@store/store';
import { getCanvas, renderApp } from '@tests/ui/renderApp';

vi.unmock('motion/react');

it('slides existing actors and Engagement icons to their repaired placements and restores the layout on undo and redo', async () => {
  renderApp();
  let before = createZone(createEncounterState({ id: 'packing-slide', name: 'Packing slide' }), {
    id: 'zone', polygon: [{ x: 0, y: 0 }, { x: 384, y: 0 }, { x: 384, y: 448 }, { x: 0, y: 448 }]
  });
  before.movementRules = { ...before.movementRules, snapToGrid: true, snapZoneVertices: true };
  const points = {
    north: { x: 160, y: 160 }, east: { x: 224, y: 224 }, south: { x: 160, y: 288 },
    joining: { x: 32, y: 224 }, loose: { x: 352, y: 352 }
  };
  for (const id of Object.keys(points)) before = createActor(before, { id, currentZoneId: 'zone', size: 'medium', shape: 'circle' });
  const participantIds = ['north', 'east', 'south'];
  before = createEngagement(before, { id: 'group', parentZoneId: 'zone', participantIds });
  const placements = Object.entries(points).map(([actorId, point]) => ({
    actorId, point, radius: getActorRadius(before.actors.byId[actorId]),
    ...(participantIds.includes(actorId) ? { engagementTokenPoint: { x: 145, y: 224 } } : {})
  }));
  storeGridZonePackings(before, { zone: { fits: true, placements } });
  act(() => store.dispatch(loadEncounterState(before)));

  const canvas = getCanvas();
  const actor = canvas.querySelector<SVGElement>('[data-entity-id="joining"]')!;
  const loose = canvas.querySelector<SVGElement>('[data-entity-id="loose"]')!;
  const icon = screen.getByLabelText('Crossed swords').parentNode as SVGGElement;
  const position = (element: SVGElement) => Number(element.style.transform.match(/translateX\(([-.\d]+)px\)/)?.[1] ?? 0);
  const start = [position(actor), position(icon), position(loose)];
  expect(start).toEqual([32, 145, 352]);

  const prepared = await prepareValidatedEncounterChangeForRuntime({
    currentEncounter: before, nextEncounter: joinEngagement(before, 'group', ['joining']),
    action: createEncounterActionRecord('engagement.join', { actorIds: ['joining'], engagementId: 'group' })
  });
  expect(prepared.blocked).toBe(false);
  const packing = packGridZone(prepared.nextEncounter, 'zone');
  const target = [packing.placements.find(item => item.actorId === 'joining')!.point.x,
    packing.placements.find(item => item.actorId === 'east')!.engagementTokenPoint!.x];
  expect(target[0]).toBe(96);
  expect(target[1]).toBeGreaterThan(start[1]);

  const frames: number[][] = [];
  const observer = new MutationObserver(() => frames.push([position(actor), position(icon), position(loose)]));
  observer.observe(canvas, { attributes: true, subtree: true, attributeFilter: ['style'] });
  try {
    act(() => store.dispatch(commitEncounterChange({ action: prepared.action, nextEncounter: prepared.nextEncounter })));
    await waitFor(() => {
      expect(position(actor)).toBeCloseTo(target[0]);
      expect(position(icon)).toBeCloseTo(target[1]);
    });
    expect(frames.some(frame => frame[0] > start[0] + 1 && frame[0] < target[0] - 1)).toBe(true);
    expect(frames.some(frame => frame[1] > start[1] + 1 && frame[1] < target[1] - 1)).toBe(true);
    expect(frames.every(frame => frame[2] === start[2])).toBe(true);
  } finally {
    observer.disconnect();
  }

  act(() => store.dispatch(undoEncounterChange()));
  await waitFor(() => {
    expect(position(actor)).toBeCloseTo(start[0]);
    expect(position(icon)).toBeCloseTo(start[1]);
  });
  act(() => store.dispatch(redoEncounterChange()));
  await waitFor(() => {
    expect(position(actor)).toBeCloseTo(target[0]);
    expect(position(icon)).toBeCloseTo(target[1]);
  });
});
