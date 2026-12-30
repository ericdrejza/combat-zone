import { createEncounterState } from '@core/encounter/createEncounterState';
import { createGridFlexCenterCost } from '@core/layout/gridFlexClusterCenter';
import { compareGridFlexCandidates, compareGridFlexScores, compareSnappedFlexIconPlans, compareSnappedFlexPlans, createGridFlexScore, type GridFlexScore } from '@core/layout/flexGridCrowding';
import { scoreFlexEngagementLinks, type EngagementLinkScore } from '@core/layout/flexEngagementSpacingCost';
import type { LayoutPoint } from '@core/layout/types';
import { createGridFlexContactCost } from '@core/movement/gridFlexContactCost';
import { resolveGridGeometry } from '@core/movement/gridScale';
import { createActor } from '@entities/actor/actorMutations';
import { createEngagement } from '@entities/engagement/engagementMutations';
import { createZone } from '@entities/zone/zoneMutations';

function actor(actorId: string, x: number, y: number, engagementTokenPoint?: LayoutPoint) {
  return { actorId, point: { x, y }, radius: 30, engagementTokenPoint };
}

function fixture() {
  let state = createZone(createEncounterState({ id: 'spacing', name: 'Spacing' }), {
    id: 'zone', polygon: [{ x: 0, y: 0 }, { x: 512, y: 0 }, { x: 512, y: 512 }, { x: 0, y: 512 }]
  });
  for (const id of ['a', 'b', 'loose']) {
    state = createActor(state, { id, currentZoneId: 'zone', size: 'medium' });
  }
  state = createEngagement(state, { id: 'group', parentZoneId: 'zone', participantIds: ['a', 'b'] });
  return state;
}

it('compares each spacing priority before considering any lower priority', () => {
  const baseline: GridFlexScore = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
  for (const index of baseline.keys()) {
    const improved: [...GridFlexScore] = [...baseline];
    improved.fill(10, index + 1);
    improved[index] = 0;
    expect(compareGridFlexScores(improved, baseline)).toBeLessThan(0);
  }
});

it('counts unrelated icon side and corner contacts while excluding its participants', () => {
  const state = fixture();
  const score = createGridFlexScore(state, 'zone', createGridFlexContactCost(state, resolveGridGeometry(state.grid)));
  const contacts = (icon: LayoutPoint) => score([
    actor('a', 32, 96, icon), actor('b', 32, 160, icon), actor('loose', 224, 96)
  ]).slice(0, 2);
  expect(contacts({ x: 160, y: 96 })).toEqual([1, 0]);
  expect(contacts({ x: 160, y: 160 })).toEqual([0, 1]);
  // At a grid edge, the icon touches the lattice from either side of the edge.
  expect(contacts({ x: 128, y: 96 })).toEqual([1, 0]);
  expect(contacts({ x: 96, y: 96 })).toEqual([0, 0]);
});

it('scores icon affiliation, vertex balance, and participant cohesion from actual distances', () => {
  const score = createGridFlexScore(fixture(), 'zone', () => 0);
  const placements = (token: LayoutPoint, outsider: LayoutPoint) => [
    actor('a', 128, 128, token), actor('b', 256, 128, token), actor('loose', outsider.x, outsider.y)
  ];
  const centered = { x: 192, y: 128 };
  const distant = { x: 192, y: 384 };
  expect(score(placements(centered, distant))[2]).toBe(0);
  expect(score(placements({ x: 192, y: 300 }, distant))[2]).toBeGreaterThan(0);
  expect(score(placements(centered, { x: 192, y: 224 }))[5]).toBeGreaterThan(score(placements(centered, distant))[5]);
  const balance = (x: number, y: number) => score([actor('a', x, y), actor('b', 64, 64)])[4];
  expect(balance(448, 448)).toBeGreaterThan(balance(256, 256));
});

it('prefers Hero–Ally and Enemy–Enemy side contact to mixed-faction side contact within an engagement', () => {
  let state = createZone(createEncounterState({ id: 'factions', name: 'Factions' }), {
    id: 'zone', polygon: [{ x: 0, y: 0 }, { x: 384, y: 0 }, { x: 384, y: 384 }, { x: 0, y: 384 }]
  });
  const ids = ['hero', 'ally', 'first-enemy', 'second-enemy'];
  const factions = ['hero', 'ally', 'enemy', 'enemy'] as const;
  ids.forEach((id, index) => {
    state = createActor(state, { id, size: 'medium', layoutGroup: factions[index], currentZoneId: 'zone' });
  });
  state = createEngagement(state, { id: 'group', parentZoneId: 'zone', participantIds: ids });
  const score = createGridFlexScore(state, 'zone', createGridFlexContactCost(state, resolveGridGeometry(state.grid)));
  const token = { x: 160, y: 64 };
  const [a, b, c, d] = [[96, 160], [160, 160], [96, 224], [160, 224]];
  const layout = (points: number[][]) => score(points.map(([x, y], index) => actor(ids[index], x, y, token)));
  const together = layout([a, b, c, d]);
  const mixed = layout([a, d, b, c]);
  expect(compareGridFlexCandidates(together, mixed)).toBeLessThan(0);
});

it('ranks a direct formation ahead of a chain even when it adds an unrelated side contact', () => {
  const direct: EngagementLinkScore = {
    branches: 0, formationCount: 1, formationBranches: 0, outsideFormations: 0,
    formationShortfall: 0, shortfall: 0, imbalance: 0, length: 0, symmetry: 0
  };
  const chained = { ...direct, branches: 1, formationBranches: 1, outsideFormations: 1 };
  const separate: GridFlexScore = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const sideContact: GridFlexScore = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const asymmetric = { ...direct, symmetry: 0.1 };
  expect(compareSnappedFlexPlans(sideContact, separate, direct, chained)).toBeLessThan(0);
  expect(compareSnappedFlexPlans(sideContact, separate, direct, asymmetric)).toBeGreaterThan(0);
  expect(compareSnappedFlexPlans(separate, separate, direct, asymmetric)).toBeLessThan(0);
});

it('uses reserved cells to prefer a large loose actor at the center over a three-member engagement', () => {
  let state = createZone(createEncounterState({ id: 'reserved', name: 'Reserved' }), {
    id: 'zone', polygon: [{ x: 0, y: 0 }, { x: 512, y: 0 }, { x: 512, y: 512 }, { x: 0, y: 512 }]
  });
  for (const id of ['a', 'b', 'c', 'large']) {
    state = createActor(state, { id, size: id === 'large' ? 'large' : 'medium', currentZoneId: 'zone' });
  }
  state = createEngagement(state, { id: 'group', parentZoneId: 'zone', participantIds: ['a', 'b', 'c'] });
  const centerCost = createGridFlexCenterCost(state, 'zone');
  const cluster = [actor('a', 96, 160), actor('b', 160, 96), actor('c', 224, 160)];
  const layout = (x: number, y: number) =>
    new Map([...cluster, actor('large', x, y)].map(placement => [placement.actorId, placement]));
  expect(centerCost(layout(256, 256))).toBe(0);
  expect(centerCost(layout(384, 384))).toBeGreaterThan(0);
});

it('balances direct links between fixed Actors while protecting an unrelated Actor’s space', () => {
  const state = fixture();
  const score = createGridFlexScore(state, 'zone', () => 0);
  const layout = (token: LayoutPoint, outsider: LayoutPoint) => [
    actor('a', 160, 224, token), actor('b', 288, 224, token), actor('loose', outsider.x, outsider.y)
  ];
  const compare = (a: ReturnType<typeof layout>, b: ReturnType<typeof layout>) =>
    compareSnappedFlexIconPlans(score(a), score(b), scoreFlexEngagementLinks(state, a), scoreFlexEngagementLinks(state, b));
  const distant = { x: 224, y: 384 };
  expect(compare(layout({ x: 224, y: 224 }, distant), layout({ x: 234, y: 224 }, distant))).toBeLessThan(0);
  const outsider = { x: 224, y: 160 };
  const crowded = layout({ x: 224, y: 217 }, outsider);
  const clear = layout({ x: 234, y: 244 }, outsider);
  expect(score(crowded)[12]).toBeGreaterThan(0);
  expect(score(clear)[12]).toBe(0);
  expect(compare(clear, crowded)).toBeLessThan(0);
});
