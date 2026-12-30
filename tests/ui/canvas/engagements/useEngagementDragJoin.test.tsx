import { act, renderHook } from '@testing-library/react';
import { createEncounterState } from '@core/encounter/createEncounterState';
import { createEngagement } from '@entities/engagement/engagementMutations';
import { loadEncounterState } from '@store/encounterSlice';
import { store } from '@store/store';
import { actor, collection, zone } from '@tests/ui/canvas/CanvasShell.actorSelection.test-support';
import { resetAppStore } from '@tests/ui/renderApp';
import { useEngagementDrag } from '@ui/canvas/engagements/useEngagementDrag';

beforeEach(resetAppStore);

function fixture() {
  const encounter = createEncounterState({ id: 'token-join', name: 'Token join' });
  const before = createEngagement({
    ...encounter,
    validationState: { ...encounter.validationState, mode: 'STRICT' },
    zones: collection([zone('source-zone', 0, 0, 400, 320), zone('target-zone', 448, 0, 400, 320)]),
    actors: collection([
      actor('a', 'source-zone'), actor('b', 'source-zone'), actor('c', 'target-zone'),
      actor('d', 'target-zone'), actor('e', 'target-zone')
    ])
  }, { id: 'source', parentZoneId: 'source-zone', participantIds: ['a', 'b'] });
  const positions = [{ x: 96, y: 96 }, { x: 224, y: 96 }, { x: 512, y: 160 }, { x: 640, y: 160 }, { x: 768, y: 160 }];
  const placements = before.actors.allIds.map((id, index) => ({ actor: before.actors.byId[id], point: positions[index], radius: 30 }));
  return { before, placements };
}

it('adds only the hit Actor when that Actor is in a different Engagement', () => {
  const { before, placements } = fixture();
  const encounter = createEngagement(before, { id: 'other', parentZoneId: 'target-zone', participantIds: ['c', 'd', 'e'] });
  store.dispatch(loadEncounterState(encounter));
  const { result } = renderHook(() => useEngagementDrag(store.dispatch, encounter, placements));

  act(() => {
    result.current.handleEngagementDragStart('source', { x: 160, y: 96 });
    result.current.handleEngagementDrag(placements[2].point);
  });
  expect(result.current.engagementDrag?.hoverTargetActorId).toBe('c');
  act(() => result.current.handleEngagementDragEnd());

  const { present, past } = store.getState().encounter;
  expect(past).toHaveLength(1);
  expect(present.engagements.byId.source.participantIds).toEqual(['a', 'b', 'c']);
  expect(present.engagements.byId.other.participantIds).toEqual(['d', 'e']);
});

it.each(['existing member', 'unlocked canvas'] as const)('returns without joining over an %s', target => {
  const { before, placements } = fixture();
  const encounter = target === 'unlocked canvas'
    ? { ...before, movementRules: { ...before.movementRules, zoneLocked: false } }
    : before;
  store.dispatch(loadEncounterState(encounter));
  const { result } = renderHook(() => useEngagementDrag(store.dispatch, encounter, placements));
  const point = placements[target === 'existing member' ? 0 : 2].point;
  act(() => {
    result.current.handleEngagementDragStart('source', { x: 160, y: 96 });
    result.current.handleEngagementDrag(point);
  });
  expect(result.current.engagementDrag?.hoverTargetActorId).toBeUndefined();
  act(() => result.current.handleEngagementDragEnd());
  expect(result.current.engagementDrag?.phase).toBe('returning');
  expect(store.getState().encounter.past).toHaveLength(0);
});

it('returns without joining when the source Zone cannot fit the target Actor', () => {
  const { before } = fixture();
  const source = { ...zone('source-zone', 64, 64, 128, 64), autoResize: false };
  const encounter = {
    ...before, movementRules: { ...before.movementRules, snapToGrid: true },
    zones: collection([source, before.zones.byId['target-zone']]),
    actors: collection(before.actors.allIds.map(id => ({ ...before.actors.byId[id], size: 'small' as const })))
  };
  store.dispatch(loadEncounterState(encounter));
  const positions = [{ x: 96, y: 96 }, { x: 160, y: 96 }, { x: 512, y: 160 }, { x: 640, y: 160 }, { x: 768, y: 160 }];
  const placements = encounter.actors.allIds.map((id, index) => ({
    actor: encounter.actors.byId[id], point: positions[index], radius: 18
  }));
  const { result } = renderHook(() => useEngagementDrag(store.dispatch, encounter, placements));
  act(() => {
    result.current.handleEngagementDragStart('source', { x: 128, y: 112 });
    result.current.handleEngagementDrag(positions[2]);
    result.current.handleEngagementDragEnd();
  });
  expect(result.current.engagementDrag?.phase).toBe('returning');
  expect(store.getState().encounter.past).toHaveLength(0);
  expect(store.getState().encounter.present.actors.byId.c.currentZoneId).toBe('target-zone');
});
