import { createEncounterState } from '@core/encounter/createEncounterState';
import { spreadFlexZoneItems, type FlexZonePlacement } from '@core/layout/flexZoneItemSpacing';
import { footprintFitsPolygon } from '@core/layout/engagementPackingCandidates';
import { settledEngagementsHaveCompleteConnectors } from '@core/layout/engagementPackingConnectors';
import type { LayoutPoint } from '@core/layout/types';
import { actorAnchorCells, anchorKey } from '@core/movement/gridTopology';
import { createGridFlexContactCost } from '@core/movement/gridFlexContactCost';
import { distance } from '@core/layout/polygonGeometry';
import { GRID_SPACING, resolveGridGeometry } from '@core/movement/gridScale';
import { reconcileZoneVertices, zoneSnappingValid } from '@core/movement/zoneVertexSnapping';
import { engagementFootprintsAreSeparate } from '@core/layout/engagementFootprintGeometry';
import { ENGAGEMENT_PREFERRED_CLEARANCE, ENGAGEMENT_SPACIOUS_CLEARANCES, ENGAGEMENT_TOKEN_RADIUS } from '@core/layout/engagementGeometryConstants';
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

function sixBySevenZone(inset = 0): LayoutPoint[] {
  const right = 6 * GRID_SPACING - inset;
  const bottom = 7 * GRID_SPACING - inset;
  return [{ x: inset, y: inset }, { x: right, y: inset }, { x: right, y: bottom }, { x: inset, y: bottom }];
}

it.each([0, 4])('spreads loose actors onto perimeter cells only when their footprints fit (inset %i)', inset => {
  const polygon = sixBySevenZone(inset);
  let encounter = createZone(createEncounterState({ id: 'loose', name: 'Loose' }), { id: 'zone', polygon });
  for (let index = 0; index < 8; index++) {
    encounter = createActor(encounter, { id: String(index), currentZoneId: 'zone', size: 'medium' });
  }
  encounter.movementRules.snapToGrid = true;
  const placements = calculateActorPlacementGeometry(encounter);
  expect(placements).toHaveLength(8);
  const points = placements.map(actor => actor.point);
  expect(new Set(points.map(anchorKey)).size).toBe(placements.length);
  placements.forEach(actor => expect(footprintFitsPolygon(actor.point, actor.radius, polygon)).toBe(true));
  const distanceFromPerimeter = (point: LayoutPoint) =>
    Math.min(point.x, point.y, 6 * GRID_SPACING - point.x, 7 * GRID_SPACING - point.y);
  if (!inset) {
    expect(points.some(point => distanceFromPerimeter(point) === GRID_SPACING / 2)).toBe(true);
    const minGap = Math.min(...placements.flatMap((actor, index) => placements.slice(index + 1).map(other =>
      Math.hypot(actor.point.x - other.point.x, actor.point.y - other.point.y) - actor.radius - other.radius
    )));
    expect(minGap).toBeGreaterThanOrEqual(16);
  } else {
    expect(points.every(point => distanceFromPerimeter(point) > GRID_SPACING / 2)).toBe(true);
  }
});

it.each([
  { columns: 2, rows: 2, count: 2, expectedCornerPairs: 1 },
  { columns: 5, rows: 4, count: 5, expectedCornerPairs: 0 }
])('ranks separated cells above corners and corners above sides in a $columns×$rows zone', ({ columns, rows, count, expectedCornerPairs }) => {
  const right = columns * GRID_SPACING, bottom = rows * GRID_SPACING;
  const polygon = [{ x: 0, y: 0 }, { x: right, y: 0 }, { x: right, y: bottom }, { x: 0, y: bottom }];
  let encounter = createZone(createEncounterState({ id: 'corner-spacing', name: 'Corner spacing' }), { id: 'zone', polygon });
  encounter.movementRules = { ...encounter.movementRules, snapToGrid: true, snapZoneVertices: true };
  for (let index = 0; index < count; index++) {
    encounter = createActor(encounter, { id: String(index), currentZoneId: 'zone', shape: 'circle', size: 'medium' });
  }
  const placements = calculateActorPlacementGeometry(encounter);
  expect(placements).toHaveLength(count);
  const points = placements.map(placement => placement.point);
  const pairOffsets = points.flatMap((a, index) => points.slice(index + 1).map(b => ({
    dx: Math.abs(a.x - b.x), dy: Math.abs(a.y - b.y)
  })));
  expect(pairOffsets.some(({ dx, dy }) => dx + dy === GRID_SPACING)).toBe(false);
  expect(pairOffsets.filter(({ dx, dy }) => dx === GRID_SPACING && dy === GRID_SPACING)).toHaveLength(expectedCornerPairs);
  expect(points.some(({ x, y }) => Math.min(x, y, right - x, bottom - y) === GRID_SPACING / 2)).toBe(true);
  expect(new Set(points.map(anchorKey)).size).toBe(count);
  expect(placements.every(actor => footprintFitsPolygon(actor.point, actor.radius, polygon))).toBe(true);
});

it('keeps engagements separated and links balanced in a snapped 6×7 zone', () => {
  const encounter = fixture(sixBySevenZone());
  encounter.movementRules.snapToGrid = true;
  const placements = calculateActorPlacementGeometry(encounter);
  expect(placements).toHaveLength(5);
  expect(settledEngagementsHaveCompleteConnectors(encounter, placements)).toBe(true);
  const byId = new Map(placements.map(actor => [actor.actorId, actor]));
  const contact = createGridFlexContactCost(encounter, resolveGridGeometry(encounter.grid));
  const loose = byId.get('loose')!;
  for (const [first, second] of [['a', 'b'], ['c', 'd']]) {
    const a = byId.get(first)!;
    const b = byId.get(second)!;
    const token = a.engagementTokenPoint!;
    const preferred = a.radius + ENGAGEMENT_TOKEN_RADIUS + ENGAGEMENT_PREFERRED_CLEARANCE;
    expect(token).toEqual(b.engagementTokenPoint);
    expect(distance(token, a.point)).toBeCloseTo(distance(token, b.point));
    expect(distance(token, a.point)).toBeGreaterThanOrEqual(preferred - 1e-6);
    expect(contact(a, loose)).toBe(0);
    expect(contact(b, loose)).toBe(0);
    expect(contact(loose, { point: token })).toBe(0);
  }
  expect(minimumItemGap(encounter.actors.allIds.map(id => byId.get(id)!))).toBeGreaterThan(16);
});

it('separates adjacent engagements while retaining balanced links', () => {
  const edge = 5 * GRID_SPACING;
  const polygon = [{ x: 0, y: 0 }, { x: edge, y: 0 }, { x: edge, y: edge }, { x: 0, y: edge }];
  const encounter = fixture(polygon);
  encounter.movementRules.snapToGrid = true;
  const placements = calculateActorPlacementGeometry(encounter);
  expect(placements).toHaveLength(5);
  const byId = new Map(placements.map(actor => [actor.actorId, actor]));
  const ordered = encounter.actors.allIds.map(id => byId.get(id)!);
  expect(minimumItemGap(ordered)).toBeGreaterThan(16);
  expect(settledEngagementsHaveCompleteConnectors(encounter, placements)).toBe(true);
  for (const [first, second] of [['a', 'b'], ['c', 'd']]) {
    const a = byId.get(first)!;
    const b = byId.get(second)!;
    expect(a.engagementTokenPoint).toEqual(b.engagementTokenPoint);
    expect(distance(a.engagementTokenPoint!, a.point)).toBeCloseTo(distance(b.engagementTokenPoint!, b.point));
  }
  const cells = placements.flatMap(({ actorId, point }) =>
    actorAnchorCells(encounter, point, encounter.actors.byId[actorId].size).map(({ center }) => anchorKey(center))
  );
  expect(cells).toHaveLength(5);
  expect(new Set(cells).size).toBe(5);
});

it.each([
  { shape: 'rectangle', rightAtBottom: 316, count: 11, groups: 1 },
  { shape: 'polygon', rightAtBottom: 192, count: 4, groups: 2 }
] as const)('avoids crowding after snapping $shape Zone vertices and actors', ({ shape, rightAtBottom, count, groups }) => {
  const polygon = [{ x: 4, y: 4 }, { x: 316, y: 4 }, { x: rightAtBottom, y: 316 }, { x: 4, y: 316 }];
  let encounter = createZone(createEncounterState({ id: 'both-snapped', name: 'Both snapped' }), { id: 'zone', polygon, shape });
  encounter.movementRules = { ...encounter.movementRules, snapToGrid: true, snapZoneVertices: true };
  encounter = reconcileZoneVertices(encounter);
  const zone = encounter.zones.byId.zone;
  expect(zone.polygon).not.toEqual(polygon);
  expect(zoneSnappingValid(encounter, zone)).toBe(true);
  for (let index = 0; index < count; index++) {
    encounter = createActor(encounter, { id: String(index), currentZoneId: zone.id, shape: 'circle', size: 'medium' });
  }
  for (let index = 0; index < groups; index++) {
    encounter = createEngagement(encounter, {
      id: `group-${index}`, parentZoneId: zone.id, participantIds: [String(index * 2), String(index * 2 + 1)]
    });
  }
  const placements = calculateActorPlacementGeometry(encounter);
  expect(placements).toHaveLength(count);
  expect(settledEngagementsHaveCompleteConnectors(encounter, placements)).toBe(true);
  for (const [index, actor] of placements.entries()) {
    expect(footprintFitsPolygon(actor.point, actor.radius, zone.polygon)).toBe(true);
    for (const other of placements.slice(index + 1)) {
      expect(engagementFootprintsAreSeparate(actor, other, ENGAGEMENT_SPACIOUS_CLEARANCES[0])).toBe(true);
    }
  }
  const cells = placements.flatMap(({ point }) => actorAnchorCells(encounter, point, 'medium').map(({ center }) => anchorKey(center)));
  expect(cells).toHaveLength(count);
  expect(new Set(cells).size).toBe(count);
});
