import { createEncounterState } from '@core/encounter/createEncounterState';
import { getSettledEngagementRouting } from '@core/layout/engagementPackingConnectors';
import { ENGAGEMENT_PREFERRED_CLEARANCE, ENGAGEMENT_TOKEN_RADIUS } from '@core/layout/engagementGeometryConstants';
import { compareEngagementLinkScores, flexEngagementLinkCost, scoreFlexEngagementLinks } from '@core/layout/flexEngagementSpacingCost';
import { spreadSnappedFlex } from '@core/layout/spreadSnappedFlex';
import { createGridFlexContactCost } from '@core/movement/gridFlexContactCost';
import { resolveGridGeometry } from '@core/movement/gridScale';
import { distance } from '@core/layout/polygonGeometry';
import { createActor } from '@entities/actor/actorMutations';
import { createEngagement } from '@entities/engagement/engagementMutations';
import { createZone } from '@entities/zone/zoneMutations';
import { calculateActorPlacementGeometry } from '@ui/canvas/actors/actorPlacementGeometryCalculator';

function fixture(actorIds: string[]) {
  const base = createZone(createEncounterState({ id: 'links', name: 'Links' }), {
    id: 'zone', polygon: [{ x: 0, y: 0 }, { x: 384, y: 0 }, { x: 384, y: 256 }, { x: 0, y: 256 }]
  });
  const actors = actorIds.reduce((state, id) => createActor(state, {
    id, currentZoneId: 'zone', size: 'medium', shape: 'circle'
  }), base);
  return createEngagement(actors, { id: 'first', parentZoneId: 'zone', participantIds: ['a', 'b'] });
}

it('favors direct spokes and lengths closest to the preferred gap for their endpoints', () => {
  const encounter = fixture(['a', 'b']);
  const token = { x: 96, y: 96 };
  const radius = 30;
  const ideal = radius + ENGAGEMENT_TOKEN_RADIUS + ENGAGEMENT_PREFERRED_CLEARANCE;
  const actorGap = radius * 2 + ENGAGEMENT_PREFERRED_CLEARANCE;
  const actors = (a: {x: number; y: number}, b: {x: number; y: number}) => [a, b].map((point, index) => ({
    actorId: index ? 'b' : 'a', radius, point, engagementTokenPoint: token
  }));
  const idealSpokes = actors({ x: token.x + ideal, y: token.y }, { x: token.x, y: token.y + ideal });
  const longSpokes = actors({ x: token.x + 100, y: token.y }, { x: token.x, y: token.y + 100 });
  const shortSpokes = actors({ x: token.x + ideal - 4, y: token.y }, { x: token.x - ideal + 4, y: token.y });
  const unevenSpokes = actors({ x: token.x + ideal - 6, y: token.y }, { x: token.x - ideal - 6, y: token.y });
  const chain = actors({ x: token.x + ideal, y: token.y }, { x: token.x + ideal + actorGap, y: token.y });
  const chainRouting = getSettledEngagementRouting(encounter, chain);
  expect(chainRouting.complete).toBe(true);
  expect(chainRouting.connectorsByEngagementId.first.some(link => link.viaActorId === 'a')).toBe(true);
  const idealCost = flexEngagementLinkCost(encounter, idealSpokes);
  expect(idealCost).toBeLessThan(flexEngagementLinkCost(encounter, shortSpokes));
  expect(idealCost).toBeLessThan(flexEngagementLinkCost(encounter, unevenSpokes));
  expect(idealCost).toBeLessThan(flexEngagementLinkCost(encounter, longSpokes));
  expect(flexEngagementLinkCost(encounter, longSpokes)).toBeLessThan(flexEngagementLinkCost(encounter, chain));
});

it('keeps snapped engagement icons closer to their own participants than nearby outsiders when room permits', () => {
  const encounter = createEngagement(fixture(['a', 'b', 'c', 'd', 'loose']), {
    id: 'second', parentZoneId: 'zone', participantIds: ['c', 'd']
  });
  encounter.movementRules.snapToGrid = true;
  const placements = calculateActorPlacementGeometry(encounter);
  expect(placements).toHaveLength(5);
  const routing = getSettledEngagementRouting(encounter, placements);
  expect(routing.complete).toBe(true);
  for (const engagement of Object.values(encounter.engagements.byId)) {
    const members = placements.filter(actor => engagement.participantIds.includes(actor.actorId));
    const outsiders = placements.filter(actor => !engagement.participantIds.includes(actor.actorId));
    const token = members[0].engagementTokenPoint!;
    const furthestMember = Math.max(...members.map(actor => distance(token, actor.point)));
    expect(outsiders.every(actor => distance(token, actor.point) > furthestMember)).toBe(true);
    expect(routing.connectorsByEngagementId[engagement.id].every(link => link.viaActorId === undefined)).toBe(true);
  }
});

it('can move an icon away from unrelated cell contact without moving its snapped participants', () => {
  const encounter = fixture(['a', 'b', 'loose']);
  const grid = resolveGridGeometry(encounter.grid);
  const contactCost = createGridFlexContactCost(encounter, grid);
  const icon = { x: 160, y: 128 };
  const placements = [
    { actorId: 'a', point: { x: 96, y: 96 }, radius: 30, engagementTokenPoint: icon },
    { actorId: 'b', point: { x: 96, y: 160 }, radius: 30, engagementTokenPoint: icon },
    { actorId: 'loose', point: { x: 224, y: 160 }, radius: 30 }
  ];
  const next = spreadSnappedFlex(encounter, 'zone', placements, {
    contactCost,
    snap: actor => actor.point,
    nearby: () => [],
    accepts: () => false
  });
  expect(contactCost(placements[2], { point: icon })).toBe(2);
  expect(contactCost(next[2], { point: next[0].engagementTokenPoint! })).toBe(0);
  expect(next.map(actor => actor.point)).toEqual(placements.map(actor => actor.point));
  expect(next[0].engagementTokenPoint).toEqual(next[1].engagementTokenPoint);
  expect(getSettledEngagementRouting(encounter, next).complete).toBe(true);
});

it('ranks equal spokes above a short and long spoke with the same average length', () => {
  const encounter = fixture(['a', 'b']);
  const withIconAt = (x: number) => [96, 224].map((actorX, index) => ({
    actorId: index ? 'b' : 'a', radius: 30,
    point: { x: actorX, y: 96 }, engagementTokenPoint: { x, y: 96 }
  }));
  const balanced = scoreFlexEngagementLinks(encounter, withIconAt(160));
  const uneven = scoreFlexEngagementLinks(encounter, withIconAt(178));
  expect(compareEngagementLinkScores(balanced, uneven)).toBeLessThan(0);
  expect(balanced.imbalance).toBe(0);
  expect(uneven.imbalance).toBeGreaterThan(0);
});

it('places an unsnapped icon at equal, ideal distances when the midpoint is too close to the actors', () => {
  const encounter = fixture(['a', 'b']);
  const placements = [96, 160].map((x, index) => ({
    actorId: index ? 'b' : 'a', radius: 30,
    point: { x, y: 96 }, engagementTokenPoint: { x: 110, y: 142 }
  }));
  const result = spreadSnappedFlex(encounter, 'zone', placements, {
    contactCost: () => 0, snap: actor => actor.point, nearby: () => [], accepts: () => false
  });
  const token = result[0].engagementTokenPoint!;
  const ideal = 30 + ENGAGEMENT_TOKEN_RADIUS + ENGAGEMENT_PREFERRED_CLEARANCE;
  expect(result.map(actor => actor.point)).toEqual(placements.map(actor => actor.point));
  expect(token).toEqual(result[1].engagementTokenPoint);
  for (const actor of result) expect(distance(token, actor.point)).toBeCloseTo(ideal);
  expect(getSettledEngagementRouting(encounter, result).complete).toBe(true);
});

it('prefers spokes at or above the target length to equally balanced shorter spokes', () => {
  const encounter = fixture(['a', 'b']);
  const token = { x: 160, y: 160 };
  const ideal = 30 + ENGAGEMENT_TOKEN_RADIUS + ENGAGEMENT_PREFERRED_CLEARANCE;
  const scoreAt = (offset: number) => scoreFlexEngagementLinks(encounter, [offset, -offset].map((x, index) => ({
    actorId: index ? 'b' : 'a', radius: 30, point: { x: token.x + x, y: token.y }, engagementTokenPoint: token
  })));
  const longer = scoreAt(ideal + 8);
  const shorter = scoreAt(ideal - 4);
  expect(longer.shortfall).toBe(0);
  expect(shorter.shortfall).toBeGreaterThan(0);
  expect(compareEngagementLinkScores(longer, shorter)).toBeLessThan(0);
});

it('slightly prefers a symmetrical formation with equally long direct links', () => {
  const participantIds = ['c', 'd', 'e', 'f'];
  const encounter = createEngagement(fixture(['a', 'b', ...participantIds]), {
    id: 'four', parentZoneId: 'zone', participantIds
  });
  const token = { x: 160, y: 128 };
  const scoreAt = (angles: number[], length: number) => scoreFlexEngagementLinks(encounter, angles.map((angle, index) => ({
    actorId: participantIds[index], radius: 30, engagementTokenPoint: token,
    point: { x: token.x + length * Math.cos(angle * Math.PI / 180), y: token.y + length * Math.sin(angle * Math.PI / 180) }
  })));
  const cross = scoreAt([0, 90, 180, 270], 58);
  const asymmetric = scoreAt([0, 79, 177, 264], 58);
  const stretchedCross = scoreAt([0, 90, 180, 270], 90);
  expect(cross.branches).toBe(0);
  expect(asymmetric.branches).toBe(0);
  expect(compareEngagementLinkScores(cross, asymmetric)).toBeLessThan(0);
  expect(compareEngagementLinkScores(asymmetric, stretchedCross)).toBeLessThan(0);
});
