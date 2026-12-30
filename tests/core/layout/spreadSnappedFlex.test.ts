import { createEncounterState } from '@core/encounter/createEncounterState';
import { getActorRadius } from '@core/layout/actorFootprints';
import { ENGAGEMENT_MINIMUM_CLEARANCE } from '@core/layout/engagementGeometryConstants';
import { getSettledEngagementRouting, settledEngagementsHaveCompleteConnectors } from '@core/layout/engagementPackingConnectors';
import { engagementIconIsSurrounded } from '@core/layout/flexEngagementSpacingCost';
import { distance, isPointInPolygon } from '@core/layout/polygonGeometry';
import { spreadSnappedFlex } from '@core/layout/spreadSnappedFlex';
import { centeredGridFormations } from '@core/movement/gridFlexFormations';
import { createGridFlexContactCost } from '@core/movement/gridFlexContactCost';
import { nearbyAnchors, snapToGrid } from '@core/movement/gridGeometry';
import { GRID_SPACING, resolveGridGeometry } from '@core/movement/gridScale';
import { packGridZone } from '@core/movement/gridZonePacking';
import { actorAnchorCellCenters, anchorKey } from '@core/movement/gridTopology';
import { createActor } from '@entities/actor/actorMutations';
import { createEngagement } from '@entities/engagement/engagementMutations';
import { createZone } from '@entities/zone/zoneMutations';

it.each(['FLEX', 'SEQUENTIAL'] as const)('shortens an isolated participant gap in a %s engagement only when reshaping is allowed', strategy => {
  let encounter = createZone(createEncounterState({ id: 'compact', name: 'Compact' }), {
    id: 'zone', polygon: [{ x: 0, y: 0 }, { x: 512, y: 0 }, { x: 512, y: 512 }, { x: 0, y: 512 }]
  });
  for (const id of ['a', 'b', 'c']) {
    encounter = createActor(encounter, { id, currentZoneId: 'zone', size: 'medium', shape: 'circle' });
  }
  encounter = createEngagement(encounter, {
    id: 'group', parentZoneId: 'zone', participantIds: ['a', 'b', 'c'], layoutStrategy: strategy
  });
  const token = { x: 238, y: 224 };
  const placements = [
    { actorId: 'a', point: { x: 96, y: 224 } },
    { actorId: 'b', point: { x: 160, y: 160 } },
    { actorId: 'c', point: { x: 288, y: 160 } }
  ].map(actor => ({ ...actor, radius: 30, engagementTokenPoint: token }));
  const grid = resolveGridGeometry(encounter.grid);
  const contactCost = createGridFlexContactCost(encounter, grid);
  const result = spreadSnappedFlex(encounter, 'zone', placements, {
    snap: (_actor, point) => snapToGrid(grid, point, 'medium'),
    nearby: (_actor, point) => nearbyAnchors(grid, point, 'medium', 1),
    contactCost,
    accepts: (moving, others) => {
      const keys = [...moving, ...others].flatMap(actor => actorAnchorCellCenters(grid, actor.point, 'medium')).map(anchorKey);
      return new Set(keys).size === keys.length && keys.length === moving.length + others.length;
    }
  });
  expect(result.slice(0, 2).map(actor => actor.point)).toEqual(placements.slice(0, 2).map(actor => actor.point));
  if (strategy === 'FLEX') {
    expect(contactCost(result[1], result[2])).toBeGreaterThan(0);
    expect(distance(result[1].point, result[2].point)).toBe(GRID_SPACING);
  } else {
    expect(result[2].point).toEqual(placements[2].point);
  }
  expect(result[2].engagementTokenPoint).toEqual(result[1].engagementTokenPoint);
  expect(distance(result[1].point, result[2].point)).toBeGreaterThanOrEqual(60 + ENGAGEMENT_MINIMUM_CLEARANCE);
  expect(settledEngagementsHaveCompleteConnectors(encounter, result)).toBe(true);
});

it.each([false, true])('keeps the three-member group connected in a 6×7 zone with two pairs and three loose actors (zone snapping %s)', snapZoneVertices => {
  const width = 6 * GRID_SPACING, height = 7 * GRID_SPACING;
  let encounter = createZone(createEncounterState({ id: 'crowded', name: 'Crowded' }), {
    id: 'zone', polygon: [{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }]
  });
  encounter.movementRules = { ...encounter.movementRules, snapToGrid: true, snapZoneVertices };
  const groups = [['a', 'b', 'c'], ['d', 'e'], ['f', 'g']];
  for (const id of [...groups.flat(), 'h', 'i', 'j']) {
    encounter = createActor(encounter, { id, currentZoneId: 'zone', size: 'medium', shape: 'circle' });
  }
  groups.forEach((participantIds, index) => {
    encounter = createEngagement(encounter, { id: String(index), parentZoneId: 'zone', participantIds });
  });
  const result = packGridZone(encounter, 'zone');
  expect(result.fits).toBe(true);
  expect(result.placements).toHaveLength(10);
  expect(settledEngagementsHaveCompleteConnectors(encounter, result.placements)).toBe(true);
  const members = result.placements.filter(actor => groups[0].includes(actor.actorId));
  const grid = resolveGridGeometry(encounter.grid);
  const contact = createGridFlexContactCost(encounter, grid);
  expect(members).toHaveLength(3);
  expect(members.every(actor => members.some(other => actor !== other && contact(actor, other) > 0))).toBe(true);
  const routing = getSettledEngagementRouting(encounter, result.placements);
  expect(routing.connectorsByEngagementId['0'].every(link => link.viaActorId === undefined)).toBe(true);
  expect(isPointInPolygon(members[0].engagementTokenPoint!, members.map(actor => actor.point))).toBe(true);
});

it('reshapes a chained L into three direct spokes around a central cell', () => {
  let encounter = createZone(createEncounterState({ id: 'centered', name: 'Centered' }), {
    id: 'zone', polygon: [{ x: 0, y: 0 }, { x: 384, y: 0 }, { x: 384, y: 384 }, { x: 0, y: 384 }]
  });
  for (const id of ['a', 'b', 'c']) {
    encounter = createActor(encounter, { id, currentZoneId: 'zone', size: 'medium', shape: 'circle' });
  }
  encounter = createEngagement(encounter, { id: 'group', parentZoneId: 'zone', participantIds: ['a', 'b', 'c'] });
  const icon = { x: 168, y: 144 };
  const placements = [
    { actorId: 'a', point: { x: 160, y: 224 } },
    { actorId: 'b', point: { x: 224, y: 224 } },
    { actorId: 'c', point: { x: 160, y: 288 } }
  ].map(actor => ({ ...actor, radius: 30, engagementTokenPoint: icon }));
  const original = getSettledEngagementRouting(encounter, placements);
  expect(original.complete).toBe(true);
  expect(original.connectorsByEngagementId.group.some(link => link.viaActorId !== undefined)).toBe(true);

  const grid = resolveGridGeometry(encounter.grid);
  const result = spreadSnappedFlex(encounter, 'zone', placements, {
    snap: (_actor, point) => snapToGrid(grid, point, 'medium'),
    nearby: (_actor, point) => nearbyAnchors(grid, point, 'medium', 1),
    contactCost: createGridFlexContactCost(encounter, grid),
    centeredFormations: (members, fits) => centeredGridFormations(grid, members, { ...fits, sizeOf: () => 'medium' }),
    accepts: (moving, others) => {
      const keys = [...moving, ...others].flatMap(actor => actorAnchorCellCenters(grid, actor.point, 'medium')).map(anchorKey);
      return new Set(keys).size === keys.length && keys.length === moving.length + others.length;
    }
  });
  const routing = getSettledEngagementRouting(encounter, result);
  expect(routing.complete).toBe(true);
  expect(routing.connectorsByEngagementId.group).toHaveLength(3);
  expect(routing.connectorsByEngagementId.group.every(link => link.viaActorId === undefined)).toBe(true);
  const token = result[0].engagementTokenPoint!;
  expect(isPointInPolygon(token, result.map(actor => actor.point))).toBe(true);
  expect(result.map(actor => distance(token, actor.point))).toEqual([GRID_SPACING, GRID_SPACING, GRID_SPACING]);
});

it.each(['small', 'medium'] as const)('searches for centered formations for two fours and a three in a snapped 6×7 zone (%s actors)', size => {
  let encounter = createZone(createEncounterState({ id: 'crowded-crosses', name: 'Crowded crosses' }), {
    id: 'zone', polygon: [{ x: 0, y: 0 }, { x: 384, y: 0 }, { x: 384, y: 448 }, { x: 0, y: 448 }]
  });
  encounter.movementRules = { ...encounter.movementRules, snapToGrid: true, snapZoneVertices: true };
  const groups = [['a', 'b', 'c', 'd'], ['e', 'f', 'g', 'h'], ['i', 'j', 'k']];
  for (const id of groups.flat()) {
    encounter = createActor(encounter, { id, currentZoneId: 'zone', size, shape: 'circle' });
  }
  groups.forEach((participantIds, index) => {
    encounter = createEngagement(encounter, { id: String(index), parentZoneId: 'zone', participantIds });
  });
  const result = packGridZone(encounter, 'zone');
  const routing = getSettledEngagementRouting(encounter, result.placements);
  expect(result.fits).toBe(true);
  expect(result.placements).toHaveLength(11);
  expect(routing.complete).toBe(true);
  const centered = groups.map(group => {
    const participants = result.placements.filter(actor => group.includes(actor.actorId));
    return engagementIconIsSurrounded(participants[0].engagementTokenPoint!, participants);
  });
  const direct = groups.map((_, index) => routing.connectorsByEngagementId[String(index)].filter(link => !link.viaActorId).length);
  if (size === 'small') {
    expect({ centered, direct }).toEqual({ centered: [true, true, true], direct: [4, 4, 3] });
  } else {
    // Medium footprints cannot use the perimeter here. Keep a complete
    // layout even when the two crosses and a T cannot all fit.
    expect(centered.filter(Boolean).length).toBeGreaterThanOrEqual(2);
    expect(direct.filter(count => count === 4).length).toBeGreaterThanOrEqual(1);
    expect(direct.reduce((total, count) => total + count, 0)).toBeGreaterThanOrEqual(10);
  }
});

it.each([
  ['square', 4], ['square', 8], ['hex-flat', 6], ['hex-pointy', 9], ['isometric', 5]
] as const)('forms direct spokes around the icon on a %s grid with %s participants', (type, count) => {
  const isChainedCross = type === 'square' && count === 4;
  const size = isChainedCross ? 'medium' : 'small';
  const ids = Array.from({ length: count }, (_, i) => `actor-${i}`);
  let encounter = createZone(createEncounterState({ id: 'formation', name: 'Formation' }), {
    id: 'zone', polygon: [{ x: 0, y: 0 }, { x: 832, y: 0 }, { x: 832, y: 832 }, { x: 0, y: 832 }]
  });
  encounter.grid = { ...encounter.grid, type };
  for (const id of ids) {
    encounter = createActor(encounter, { id, currentZoneId: 'zone', size, shape: 'circle' });
  }
  encounter = createEngagement(encounter, { id: 'group', parentZoneId: 'zone', participantIds: ids });
  const grid = resolveGridGeometry(encounter.grid);
  const icon = isChainedCross ? { x: 224, y: 160 } : snapToGrid(grid, { x: 160, y: 352 }, 'medium');
  const crookedCross = [{ x: 160, y: 160 }, { x: 160, y: 224 }, { x: 96, y: 224 }, { x: 160, y: 288 }];
  const placements = ids.map((actorId, index) => ({
    actorId, radius: getActorRadius(encounter.actors.byId[actorId]), engagementTokenPoint: icon,
    point: isChainedCross ? crookedCross[index]
      : snapToGrid(grid, { x: 224 + (index % 3) * 64, y: 352 + Math.floor(index / 3) * 128 }, size)
  }));
  if (isChainedCross) {
    const original = getSettledEngagementRouting(encounter, placements);
    expect(original.complete).toBe(true);
    expect(original.connectorsByEngagementId.group.some(link => link.viaActorId)).toBe(true);
  }
  const result = spreadSnappedFlex(encounter, 'zone', placements, {
    snap: (_actor, point) => snapToGrid(grid, point, size),
    nearby: (_actor, point) => nearbyAnchors(grid, point, size, 1),
    contactCost: createGridFlexContactCost(encounter, grid),
    centeredFormations: (members, fits) => centeredGridFormations(grid, members, { ...fits, sizeOf: () => size }),
    accepts: (moving, others) => {
      const keys = [...moving, ...others].flatMap(actor => actorAnchorCellCenters(grid, actor.point, size)).map(anchorKey);
      return new Set(keys).size === keys.length && keys.length === moving.length + others.length;
    }
  });
  const routing = getSettledEngagementRouting(encounter, result);
  expect(routing.complete).toBe(true);
  expect(routing.connectorsByEngagementId.group.filter(link => !link.viaActorId)).toHaveLength(count);
  const token = result[0].engagementTokenPoint!;
  expect(engagementIconIsSurrounded(token, result)).toBe(true);
  if (type === 'square' && count === 8) {
    expect(result.every(({ point }) => Math.max(Math.abs(point.x - token.x), Math.abs(point.y - token.y)) <= GRID_SPACING)).toBe(true);
  }
  if (isChainedCross) {
    const offsets = result.map(({ point }) => ({ x: point.x - token.x, y: point.y - token.y }));
    expect(offsets).toEqual(expect.arrayContaining([
      { x: 0, y: -64 }, { x: 0, y: 64 }, { x: -64, y: 0 }, { x: 64, y: 0 }
    ]));
  }
});

it('uses fitting perimeter anchors to separate a stacked engagement from a loose actor', () => {
  let encounter = createZone(createEncounterState({ id: 'perimeter', name: 'Perimeter' }), {
    id: 'zone', polygon: [{ x: 0, y: 0 }, { x: 384, y: 0 }, { x: 384, y: 448 }, { x: 0, y: 448 }]
  });
  for (const id of ['a', 'b', 'c', 'loose']) {
    encounter = createActor(encounter, { id, currentZoneId: 'zone', size: 'small', shape: 'circle' });
  }
  encounter = createEngagement(encounter, { id: 'group', parentZoneId: 'zone', participantIds: ['a', 'b', 'c'] });
  const icon = { x: 288, y: 224 };
  const radius = getActorRadius(encounter.actors.byId.a);
  const placements = [
    ...['a', 'b', 'c'].map((actorId, index) => ({
      actorId, radius, point: { x: 224, y: 160 + index * 64 }, engagementTokenPoint: icon
    })),
    { actorId: 'loose', radius, point: { x: 224, y: 352 } }
  ];
  const grid = resolveGridGeometry(encounter.grid);
  const contact = createGridFlexContactCost(encounter, grid);
  expect(contact(placements[2], placements[3])).toBe(2);
  const result = spreadSnappedFlex(encounter, 'zone', placements, {
    snap: (_actor, point) => snapToGrid(grid, point, 'small'),
    nearby: (_actor, point) => nearbyAnchors(grid, point, 'small', 1),
    contactCost: contact,
    centeredFormations: (members, fits) => centeredGridFormations(grid, members, { ...fits, sizeOf: () => 'small' }),
    accepts: (moving, others) => {
      const keys = [...moving, ...others].map(actor => anchorKey(actor.point));
      return new Set(keys).size === keys.length;
    }
  });
  const outsider = result[3];
  expect(result.slice(0, 3).every(actor => !contact(actor, outsider))).toBe(true);
  expect(result.some(({ point }) => point.x === 32 || point.x === 352)).toBe(true);
  expect(settledEngagementsHaveCompleteConnectors(encounter, result)).toBe(true);
});

it('reassigns touching actors in a cross so heroes and allies touch across a corner', () => {
  let encounter = createZone(createEncounterState({ id: 'faction-cross', name: 'Faction cross' }), {
    id: 'zone', polygon: [{ x: 0, y: 0 }, { x: 384, y: 0 }, { x: 384, y: 384 }, { x: 0, y: 384 }]
  });
  const ids = ['hero', 'ally', 'enemy-one', 'enemy-two'];
  const factions = ['hero', 'ally', 'enemy', 'enemy'] as const;
  ids.forEach((id, index) => {
    encounter = createActor(encounter, { id, currentZoneId: 'zone', size: 'medium', layoutGroup: factions[index] });
  });
  encounter = createEngagement(encounter, { id: 'group', parentZoneId: 'zone', participantIds: ids });
  const icon = { x: 160, y: 160 };
  const placements = [{ x: 96, y: 160 }, { x: 224, y: 160 }, { x: 160, y: 96 }, { x: 160, y: 224 }]
    .map((point, index) => ({ actorId: ids[index], point, engagementTokenPoint: icon, radius: 30 }));
  const contact = createGridFlexContactCost(encounter, resolveGridGeometry(encounter.grid));
  expect(contact(placements[0], placements[1])).toBe(0);
  expect(contact(placements[2], placements[3])).toBe(0);
  const result = spreadSnappedFlex(encounter, 'zone', placements, {
    snap: actor => actor.point, nearby: () => [], contactCost: contact, accepts: () => true
  });
  expect(contact(result[0], result[1])).toBe(1);
  expect(contact(result[2], result[3])).toBe(1);
  expect(result.map(actor => anchorKey(actor.point)).sort()).toEqual(placements.map(actor => anchorKey(actor.point)).sort());
  expect(result.every(actor => distance(actor.point, actor.engagementTokenPoint!) === GRID_SPACING)).toBe(true);
  const connectors = getSettledEngagementRouting(encounter, result).connectorsByEngagementId.group;
  expect(connectors.filter(link => !link.viaActorId)).toHaveLength(4);
});

it('uses the outside arm of a cross to replace chains with four direct links', () => {
  let encounter = createZone(createEncounterState({ id: 'perimeter-cross', name: 'Perimeter cross' }), {
    id: 'zone', polygon: [{ x: 0, y: 0 }, { x: 192, y: 0 }, { x: 192, y: 448 }, { x: 0, y: 448 }]
  });
  encounter.movementRules = { ...encounter.movementRules, snapToGrid: true, snapZoneVertices: true };
  const ids = ['a', 'b', 'c', 'd'];
  for (const id of ids) {
    encounter = createActor(encounter, { id, currentZoneId: 'zone', size: 'medium', shape: 'circle' });
  }
  encounter = createEngagement(encounter, { id: 'group', parentZoneId: 'zone', participantIds: ids });
  const result = packGridZone(encounter, 'zone');
  expect(result.fits).toBe(true);
  expect(result.placements).toHaveLength(4);
  const routing = getSettledEngagementRouting(encounter, result.placements);
  expect(routing.complete).toBe(true);
  expect(routing.connectorsByEngagementId.group.filter(link => !link.viaActorId)).toHaveLength(4);
  const icon = result.placements[0].engagementTokenPoint!;
  expect(engagementIconIsSurrounded(icon, result.placements)).toBe(true);
  const offsets = result.placements.map(({ point }) => ({ x: point.x - icon.x, y: point.y - icon.y }));
  expect(offsets).toEqual(expect.arrayContaining([
    { x: -64, y: 0 }, { x: 64, y: 0 }, { x: 0, y: -64 }, { x: 0, y: 64 }
  ]));
});

it('moves one engaged actor into the free outer column when its group cannot shift', () => {
  let encounter = createZone(createEncounterState({ id: 'outer-column', name: 'Outer column' }), {
    id: 'zone', polygon: [{ x: 0, y: 0 }, { x: 384, y: 0 }, { x: 384, y: 448 }, { x: 0, y: 448 }]
  });
  for (const id of ['a', 'b', 'loose']) {
    encounter = createActor(encounter, { id, currentZoneId: 'zone', size: 'medium', shape: 'circle' });
  }
  encounter = createEngagement(encounter, { id: 'group', parentZoneId: 'zone', participantIds: ['a', 'b'] });
  const icon = { x: 280, y: 160 };
  const placements = [
    { actorId: 'a', point: { x: 288, y: 224 }, engagementTokenPoint: icon, radius: 30 },
    { actorId: 'b', point: { x: 288, y: 96 }, engagementTokenPoint: icon, radius: 30 },
    { actorId: 'loose', point: { x: 224, y: 224 }, radius: 30 }
  ];
  const right = { x: 352, y: 224 };
  const contact = createGridFlexContactCost(encounter, resolveGridGeometry(encounter.grid));
  expect(contact(placements[0], placements[2])).toBe(2);
  expect(settledEngagementsHaveCompleteConnectors(encounter, placements)).toBe(true);
  const result = spreadSnappedFlex(encounter, 'zone', placements, {
    contactCost: contact,
    snap: actor => actor.point,
    nearby: actor => actor.actorId === 'a' ? [right] : [],
    accepts: moving => moving.length === 1 && moving[0].actorId === 'a'
  });
  expect(result[0].point).toEqual(right);
  expect(contact(result[0], result[2])).toBe(0);
  expect(getSettledEngagementRouting(encounter, result).connectorsByEngagementId.group.filter(link => !link.viaActorId))
    .toHaveLength(2);
});

it.each(['medium', 'small'] as const)('centers a large cluster and keeps pairs compact in the crowded 6×7 setup (%s actors)', size => {
  let encounter = createZone(createEncounterState({ id: 'centerpiece', name: 'Centerpiece' }), {
    id: 'zone', polygon: [{ x: 0, y: 0 }, { x: 384, y: 0 }, { x: 384, y: 448 }, { x: 0, y: 448 }]
  });
  encounter.movementRules = { ...encounter.movementRules, snapToGrid: true, snapZoneVertices: true };
  const groups = [['a', 'b', 'c'], ['d', 'e', 'f'], ['g', 'h'], ['i', 'j']];
  for (const id of [...groups.flat(), 'loose-one', 'loose-two']) {
    encounter = createActor(encounter, { id, currentZoneId: 'zone', size, shape: 'circle' });
  }
  groups.forEach((participantIds, index) => {
    encounter = createEngagement(encounter, { id: String(index), parentZoneId: 'zone', participantIds });
  });
  const result = packGridZone(encounter, 'zone');
  expect(result.fits).toBe(true);
  expect(result.placements).toHaveLength(12);
  const routes = getSettledEngagementRouting(encounter, result.placements);
  expect(routes.complete).toBe(true);
  const center = { x: 192, y: 224 };
  const main = result.placements.filter(actor => groups[0].includes(actor.actorId));
  expect(distance(main[0].engagementTokenPoint!, center)).toBeLessThanOrEqual(GRID_SPACING);
  for (const [index, group] of groups.entries()) {
    if (group.length !== 2) continue;
    const [a, b] = result.placements.filter(actor => group.includes(actor.actorId));
    expect(routes.connectorsByEngagementId[String(index)].every(link => !link.viaActorId)).toBe(true);
    expect(distance(a.point, b.point)).toBeLessThanOrEqual(2 * GRID_SPACING);
  }
});

it('compacts a pair spanning most of the zone instead of spreading it to the edges', () => {
  let encounter = createZone(createEncounterState({ id: 'long-pair', name: 'Long pair' }), {
    id: 'zone', polygon: [{ x: 0, y: 0 }, { x: 512, y: 0 }, { x: 512, y: 384 }, { x: 0, y: 384 }]
  });
  for (const id of ['a', 'b']) {
    encounter = createActor(encounter, { id, currentZoneId: 'zone', size: 'medium', shape: 'circle' });
  }
  encounter = createEngagement(encounter, { id: 'group', parentZoneId: 'zone', participantIds: ['a', 'b'] });
  const grid = resolveGridGeometry(encounter.grid);
  const points = [32, 416].map((x, index) => ({
    actorId: index ? 'b' : 'a', radius: 30, point: { x, y: 160 }, engagementTokenPoint: { x: 224, y: 160 }
  }));
  const result = spreadSnappedFlex(encounter, 'zone', points, {
    snap: (_actor, point) => snapToGrid(grid, point, 'medium'),
    nearby: (_actor, point) => nearbyAnchors(grid, point, 'medium', 1),
    contactCost: createGridFlexContactCost(encounter, grid),
    accepts: (moving, others) => {
      const positions = [...moving, ...others].map(actor => anchorKey(actor.point));
      return new Set(positions).size === positions.length;
    }
  });
  expect(distance(result[0].point, result[1].point)).toBeLessThanOrEqual(2 * GRID_SPACING);
  expect(getSettledEngagementRouting(encounter, result).connectorsByEngagementId.group.filter(link => !link.viaActorId))
    .toHaveLength(2);
});

it('centers a cross on its middle cell when the Zone center is offset', () => {
  let encounter = createZone(createEncounterState({ id: 'exact-icon-center', name: 'Exact icon center' }), {
    id: 'zone', polygon: [{ x: 6, y: 6 }, { x: 454, y: 6 }, { x: 454, y: 454 }, { x: 6, y: 454 }]
  });
  encounter.movementRules = { ...encounter.movementRules, snapToGrid: true, snapZoneVertices: false };
  const participantIds = ['a', 'b', 'c', 'd'];
  for (const id of participantIds) {
    encounter = createActor(encounter, { id, currentZoneId: 'zone', size: 'medium', shape: 'circle' });
  }
  encounter = createEngagement(encounter, { id: 'group', parentZoneId: 'zone', participantIds });
  const result = packGridZone(encounter, 'zone');
  expect(result.fits).toBe(true);
  const center = { x: 224, y: 224 };
  expect(result.placements.map(actor => actor.engagementTokenPoint)).toEqual(participantIds.map(() => center));
  expect(result.placements.map(actor => actor.point)).toEqual(expect.arrayContaining([
    { x: 224, y: 160 }, { x: 224, y: 288 }, { x: 160, y: 224 }, { x: 288, y: 224 }
  ]));
  const routes = getSettledEngagementRouting(encounter, result.placements);
  expect(routes.complete).toBe(true);
  expect(routes.connectorsByEngagementId.group.every(link => !link.viaActorId)).toBe(true);
});

it('places eight one-cell Actors around their exact middle cell even when the Zone center is offset', () => {
  let encounter = createZone(createEncounterState({ id: 'centered-ring', name: 'Centered ring' }), {
    id: 'zone', polygon: [{ x: 4, y: 0 }, { x: 196, y: 0 }, { x: 196, y: 192 }, { x: 4, y: 192 }]
  });
  encounter.movementRules = { ...encounter.movementRules, snapToGrid: true };
  const participantIds = Array.from({ length: 8 }, (_, i) => `ring-${i}`);
  for (const id of participantIds) {
    encounter = createActor(encounter, { id, currentZoneId: 'zone', size: 'small', shape: 'circle' });
  }
  encounter = createEngagement(encounter, { id: 'group', parentZoneId: 'zone', participantIds });
  const { fits, placements } = packGridZone(encounter, 'zone');
  expect(fits).toBe(true);
  const center = { x: 96, y: 96 };
  expect(placements.every(actor => actor.engagementTokenPoint?.x === center.x && actor.engagementTokenPoint.y === center.y)).toBe(true);
  const grid = resolveGridGeometry(encounter.grid);
  const ring = nearbyAnchors(grid, center, 'medium', 1).filter(point => distance(point, center) > 0);
  expect(placements.map(actor => anchorKey(actor.point)).sort()).toEqual(ring.map(anchorKey).sort());
  const routes = getSettledEngagementRouting(encounter, placements);
  expect(routes.complete).toBe(true);
  expect(routes.connectorsByEngagementId.group.filter(link => !link.viaActorId)).toHaveLength(8);
});
