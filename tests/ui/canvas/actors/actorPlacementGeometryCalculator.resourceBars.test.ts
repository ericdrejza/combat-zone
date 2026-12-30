import { createEncounterState } from '@core/encounter/createEncounterState';
import { countCoveredResourceBars } from '@core/layout/resourceBarPlacement';
import { POLYGON_LAYOUT_SETTINGS } from '@core/layout/polygonFlexLayout';
import type { LayoutStrategyId } from '@core/layout/types';
import { actorAnchorCells, anchorKey } from '@core/movement/gridTopology';
import { createActorPlacementCacheKey } from '@ui/canvas/actors/actorPlacementCache';
import { calculateActorPlacementGeometry } from '@ui/canvas/actors/actorPlacementGeometryCalculator';
import { actor, collection, zone } from './actorPlacementGeometryTestSupport';

const zoneId = 'zone';
const focus = { id: 'focus', name: 'Focus', value: 5, maximum: 10 };
const resources = {
  hitPoints: { current: 5, maximum: 10 },
  counters: collection([focus]),
  resourceBars: {
    first: { kind: 'health' as const },
    second: { kind: 'counter' as const, counterId: focus.id }
  }
};

function fixture(layoutStrategy: LayoutStrategyId, width: number, height: number, count: number, snapToGrid = false) {
  const state = createEncounterState({ id: 'bars', name: 'Bars' });
  return {
    ...state,
    movementRules: { ...state.movementRules, snapToGrid },
    zones: collection([{
      ...zone(zoneId, 0),
      layoutStrategy,
      layoutOrientation: 'TOP_BOTTOM' as const,
      polygon: [{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }]
    }]),
    actors: collection(Array.from({ length: count }, (_, index) => ({
      ...actor(String(index), zoneId),
      layoutGroup: index < count / 2 ? 'hero' as const : 'enemy' as const,
      shape: 'rectangle' as const
    })))
  };
}

function occlusions(placements: ReturnType<typeof calculateActorPlacementGeometry>): number {
  return placements.reduce((total, item) => total + placements.reduce(
    (count, other) => other === item ? count : count + countCoveredResourceBars(
      { ...item, barCount: 2 }, { ...other, shape: 'rectangle' }
    ), 0
  ), 0);
}

it.each([
  ['FLEX', false, 152, 284, 8],
  ['FLEX', true, 216, 270, 5],
  ['SEQUENTIAL', false, 152, 220, 4],
  ['SEQUENTIAL', true, 152, 270, 4],
  ['SPLIT_FLEX', false, 152, 320, 4],
  ['SPLIT_FLEX', true, 216, 360, 9],
  ['SPLIT_SEQUENTIAL', false, 152, 320, 4],
  ['SPLIT_SEQUENTIAL', true, 280, 270, 6]
] as const)('keeps resource bars clear where possible with %s and grid snap %s', (strategy, snap, width, height, count) => {
  const baseline = fixture(strategy, width, height, count, snap);
  const before = calculateActorPlacementGeometry(baseline);
  const encounter = {
    ...baseline,
    actors: collection(baseline.actors.allIds.map(id => ({ ...baseline.actors.byId[id], ...resources })))
  };
  const after = calculateActorPlacementGeometry(encounter);

  expect(after.map(placement => placement.actorId)).toEqual(before.map(placement => placement.actorId));
  expect(after).toHaveLength(count);
  if (strategy === 'FLEX' && snap) {
    expect(occlusions(after)).toBe(0);
  } else {
    expect(occlusions(after)).toBeLessThan(occlusions(before));
  }
  if (strategy.startsWith('SPLIT')) {
    after.forEach((placement, index) => {
      expect(placement.sectionPolygon).toBeDefined();
      expect(placement.sectionPolygon).toEqual(before[index].sectionPolygon);
    });
  }
  if (snap) {
    const anchors = after.flatMap(({ actorId, point }) =>
      actorAnchorCells(encounter, point, encounter.actors.byId[actorId].size).map(({ center }) => anchorKey(center))
    );
    expect(anchors).toHaveLength(count);
    expect(new Set(anchors).size).toBe(count);
  }
});

it('keys placement by visible bar count, independently of the counter value', () => {
  const state = fixture('FLEX', 250, 250, 2);
  const key = () => createActorPlacementCacheKey(state, POLYGON_LAYOUT_SETTINGS, 16);
  const baseline = key();
  const first = state.actors.byId['0'];
  first.hitPoints = { current: 8, maximum: 10 };
  const withBar = key();
  expect(withBar).not.toBe(baseline);
  first.hitPoints = { current: 2, maximum: 10 };
  expect(key()).toBe(withBar);
});
