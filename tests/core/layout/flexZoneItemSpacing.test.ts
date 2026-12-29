import { createEncounterState } from '@core/encounter/createEncounterState';
import { spreadFlexZoneItems, type FlexZonePlacement } from '@core/layout/flexZoneItemSpacing';
import { footprintFitsPolygon } from '@core/layout/engagementPackingCandidates';
import { settledEngagementsHaveCompleteConnectors } from '@core/layout/engagementPackingConnectors';
import type { LayoutPoint } from '@core/layout/types';
import { actorAnchorCells, anchorKey } from '@core/movement/gridTopology';
import { createActor } from '@entities/actor/actorMutations';
import { createEngagement } from '@entities/engagement/engagementMutations';
import { createZone } from '@entities/zone/zoneMutations';
import { calculateActorPlacementGeometry } from '@ui/canvas/actors/actorPlacementGeometryCalculator';

function fixture(polygon: LayoutPoint[]) {
  const base = createZone(createEncounterState({ id: 'spacing', name: 'Spacing' }), { id: 'zone', polygon });
  const ids = ['a', 'b', 'c', 'd', 'loose'];
  const encounter = ids.reduce((state, id) => createActor(state, {
    id, currentZoneId: 'zone', shape: 'circle', size: 'medium'
  }), base);
  const withFirst = createEngagement(encounter, { id: 'first', parentZoneId: 'zone', participantIds: ['a', 'b'] });
  return createEngagement(withFirst, { id: 'second', parentZoneId: 'zone', participantIds: ['c', 'd'] });
}

function offset(from: LayoutPoint, to: LayoutPoint): LayoutPoint {
  return { x: to.x - from.x, y: to.y - from.y };
}

function minimumItemGap(points: FlexZonePlacement[]): number {
  const units = [[points[0], points[1]], [points[2], points[3]], [points[4]]];
  return Math.min(...units.flatMap((unit, index) => units.slice(index + 1).flatMap(other =>
    unit.flatMap(a => other.map(b => Math.hypot(a.point.x - b.point.x, a.point.y - b.point.y) - a.radius - b.radius))
  )));
}

function vertexGapRange(polygon: LayoutPoint[], points: FlexZonePlacement[]): number {
  const distances = polygon.map(vertex =>
    Math.min(...points.map(({ point, radius }) => Math.hypot(vertex.x - point.x, vertex.y - point.y) - radius))
  );
  return Math.max(...distances) - Math.min(...distances);
}

it('uses spare two-dimensional space to spread whole groups and balance gaps at the polygon vertices', () => {
  const polygon = [{ x: 0, y: 0 }, { x: 850, y: 0 }, { x: 710, y: 420 }, { x: 70, y: 480 }];
  const encounter = fixture(polygon);
  const before = [
    { actorId: 'a', point: { x: 185, y: 152 }, engagementTokenPoint: { x: 237, y: 152 } },
    { actorId: 'b', point: { x: 289, y: 152 }, engagementTokenPoint: { x: 237, y: 152 } },
    { actorId: 'c', point: { x: 185, y: 253 }, engagementTokenPoint: { x: 237, y: 253 } },
    { actorId: 'd', point: { x: 289, y: 253 }, engagementTokenPoint: { x: 237, y: 253 } },
    { actorId: 'loose', point: { x: 374, y: 202 } }
  ].map(actor => ({ ...actor, radius: 30 }));
  const after = spreadFlexZoneItems(encounter, 'zone', before);

  expect(minimumItemGap(after)).toBeGreaterThan(minimumItemGap(before) * 2);
  expect(vertexGapRange(polygon, after)).toBeLessThan(vertexGapRange(polygon, before));
  after.forEach(actor => expect(footprintFitsPolygon(actor.point, actor.radius, polygon, 4)).toBe(true));
  for (const [a, b] of [[0, 1], [2, 3]]) {
    const actorOffset = offset(after[a].point, after[b].point);
    const tokenOffset = offset(after[a].point, after[a].engagementTokenPoint!);
    expect(actorOffset.x).toBeCloseTo(offset(before[a].point, before[b].point).x);
    expect(actorOffset.y).toBeCloseTo(offset(before[a].point, before[b].point).y);
    expect(tokenOffset.x).toBeCloseTo(offset(before[a].point, before[a].engagementTokenPoint!).x);
    expect(tokenOffset.y).toBeCloseTo(offset(before[a].point, before[a].engagementTokenPoint!).y);
    expect(after[a].engagementTokenPoint).toEqual(after[b].engagementTokenPoint);
  }
});

it('retains a dense layout when there is no room to distribute the compound items', () => {
  const polygon = [{ x: 0, y: 0 }, { x: 404, y: 0 }, { x: 404, y: 68 }, { x: 0, y: 68 }];
  const encounter = fixture(polygon);
  const before = [
    { actorId: 'a', point: { x: 34, y: 34 }, engagementTokenPoint: { x: 86, y: 34 } },
    { actorId: 'b', point: { x: 138, y: 34 }, engagementTokenPoint: { x: 86, y: 34 } },
    { actorId: 'c', point: { x: 202, y: 34 }, engagementTokenPoint: { x: 254, y: 34 } },
    { actorId: 'd', point: { x: 306, y: 34 }, engagementTokenPoint: { x: 254, y: 34 } },
    { actorId: 'loose', point: { x: 370, y: 34 } }
  ].map(actor => ({ ...actor, radius: 30 }));
  expect(spreadFlexZoneItems(encounter, 'zone', before)).toBe(before);
});

it.each([false, true])('spreads items across a roomy zone with grid snap %s', snapToGrid => {
  const polygon = [{ x: 0, y: 0 }, { x: 896, y: 0 }, { x: 896, y: 448 }, { x: 0, y: 448 }];
  const encounter = fixture(polygon);
  encounter.movementRules.snapToGrid = snapToGrid;
  const placements = calculateActorPlacementGeometry(encounter);
  const byId = new Map(placements.map(actor => [actor.actorId, actor]));
  const ordered = encounter.actors.allIds.map(id => byId.get(id)!);
  expect(placements).toHaveLength(5);
  expect(minimumItemGap(ordered)).toBeGreaterThan(100);
  expect(settledEngagementsHaveCompleteConnectors(encounter, placements)).toBe(true);
  if (snapToGrid) {
    const cells = placements.flatMap(({ actorId, point }) =>
      actorAnchorCells(encounter, point, encounter.actors.byId[actorId].size).map(({ center }) => anchorKey(center))
    );
    expect(cells).toHaveLength(5);
    expect(new Set(cells).size).toBe(5);
  }
});
