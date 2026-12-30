import { act, fireEvent, screen } from '@testing-library/react';
import { createEncounterState } from '@core/encounter/createEncounterState';
import type { EncounterState } from '@core/encounter/types';
import { createEncounterActionRecord } from '@core/history/createEncounterActionRecord';
import { createActor, deleteActor, updateActorProperties } from '@entities/actor/actorMutations';
import { createEngagement } from '@entities/engagement/engagementMutations';
import { createZone, updateZonePolygon, updateZoneProperties } from '@entities/zone/zoneMutations';
import { selectEntity, setActiveTool } from '@interaction/interactionState';
import { commitEncounterChange, loadEncounterState, redoEncounterChange, undoEncounterChange } from '@store/encounterSlice';
import { store } from '@store/store';
import { renderApp } from '@tests/ui/renderApp';

const tightPolygon = [{ x: 0, y: 0 }, { x: 300, y: 0 }, { x: 300, y: 100 }, { x: 0, y: 100 }];

function selectZone(id: string) {
  act(() => store.dispatch(selectEntity({ entityType: 'zone', ids: [id] })));
}

function showZone(mode: 'ADVISORY' | 'STRICT', split: boolean) {
  renderApp();
  let state = createZone(createEncounterState({ id: 'layout-availability', name: 'Layout availability' }), {
    id: 'tight', shape: 'rectangle', polygon: tightPolygon,
    layoutStrategy: split ? 'SPLIT_FLEX' : 'FLEX', layoutOrientation: split ? 'LEFT_RIGHT' : 'TOP_BOTTOM'
  });
  state = createZone(state, { id: 'other', polygon: tightPolygon.map(point => ({ x: point.x + 400, y: point.y })) });
  state = createActor(state, { id: 'hero-one', currentZoneId: 'tight', layoutGroup: 'hero' });
  state = createActor(state, { id: 'hero-two', currentZoneId: 'tight', layoutGroup: 'hero' });
  state = createActor(state, { id: 'enemy-one', currentZoneId: 'tight', layoutGroup: 'enemy' });
  state.validationState.mode = mode;
  act(() => {
    store.dispatch(loadEncounterState(state));
    store.dispatch(setActiveTool('zone'));
  });
  selectZone('tight');
  return state;
}

function editSnapshot(action: string, edit: (state: EncounterState) => EncounterState) {
  act(() => store.dispatch(commitEncounterChange({
    action: createEncounterActionRecord(action), nextEncounter: edit(store.getState().encounter.present)
  })));
}

it('explains a rejected split orientation and allows a retry after enabling auto-resize', async () => {
  const initial = showZone('ADVISORY', true);
  const topBottom = () => screen.getByRole('radio', { name: 'Top to bottom' });
  fireEvent.click(topBottom());
  expect(topBottom()).toBeDisabled();
  expect(topBottom()).toHaveAccessibleDescription('This layout is not currently supported with the current contents of this zone.');
  expect(screen.getByRole('radio', { name: 'Left to right', checked: true })).toBeEnabled();
  expect(store.getState().encounter.present).toBe(initial);
  expect(store.getState().encounter.past).toHaveLength(0);

  const tooltipTarget = topBottom().parentElement!;
  fireEvent.pointerDown(tooltipTarget, { pointerType: 'touch', pointerId: 1, button: 0 });
  expect(await screen.findByRole('tooltip')).toHaveTextContent('This layout is not currently supported with the current contents of this zone.');
  fireEvent.pointerUp(tooltipTarget, { pointerType: 'touch', pointerId: 1, button: 0 });

  fireEvent.pointerDown(screen.getByRole('button', { name: 'Enable automatic zone resizing' }), { pointerType: 'mouse', button: 0, isPrimary: true });
  fireEvent.click(screen.getByRole('button', { name: 'Enable automatic zone resizing' }));
  expect(topBottom()).toBeEnabled();
  fireEvent.click(topBottom());
  const accepted = store.getState().encounter.present;
  expect(accepted.zones.byId.tight.layoutOrientation).toBe('TOP_BOTTOM');
  expect(accepted.zones.byId.tight.polygon).not.toEqual(tightPolygon);
  expect(store.getState().encounter.past).toHaveLength(2);
  act(() => store.dispatch(undoEncounterChange()));
  expect(store.getState().encounter.present.zones.byId.tight.polygon).toEqual(tightPolygon);
  expect(topBottom()).toBeEnabled();
  act(() => store.dispatch(redoEncounterChange()));
  expect(store.getState().encounter.present).toEqual(accepted);
});

it('remembers only the rejected strategy for that zone until packing inputs change', () => {
  showZone('STRICT', false);
  const splitFlex = () => screen.getByRole('radio', { name: 'SPLIT_FLEX' });
  fireEvent.click(splitFlex());
  expect(splitFlex()).toBeDisabled();
  expect(screen.getByRole('radio', { name: 'SPLIT_SEQUENTIAL' })).toBeEnabled();
  expect(store.getState().encounter.past).toHaveLength(0);

  selectZone('other');
  expect(splitFlex()).toBeEnabled();
  editSnapshot('zone.updateProperties', state => updateZoneProperties(state, 'tight', { colorFill: '#123456' }));
  selectZone('tight');
  expect(splitFlex()).toBeDisabled();

  const changes: Array<[string, (state: EncounterState) => EncounterState]> = [
    ['actor.updateProperties', state => updateActorProperties(state, 'hero-one', { size: 'small' })],
    ['engagement.create', state => createEngagement(state, { id: 'melee', parentZoneId: 'tight', participantIds: ['hero-one', 'enemy-one'] })],
    ['zone.reshape', state => updateZonePolygon(state, 'tight', tightPolygon.map(point => ({ x: point.x, y: point.y * 3 })))],
    ['actor.delete', state => deleteActor(state, 'hero-two')]
  ];
  for (const [action, edit] of changes) {
    selectZone('other');
    editSnapshot(action, edit);
    selectZone('tight');
    expect(splitFlex()).toBeEnabled();
    act(() => store.dispatch(undoEncounterChange()));
    selectZone('tight');
    expect(splitFlex()).toBeEnabled();
    fireEvent.click(splitFlex());
    expect(splitFlex()).toBeDisabled();
  }
});
