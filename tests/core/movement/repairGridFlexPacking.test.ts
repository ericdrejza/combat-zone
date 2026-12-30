import { createEncounterState } from '@core/encounter/createEncounterState';
import { createEncounterActionRecord } from '@core/history/createEncounterActionRecord';
import { getActorRadius } from '@core/layout/actorFootprints';
import { getSettledEngagementRouting } from '@core/layout/engagementPackingConnectors';
import { distance } from '@core/layout/polygonGeometry';
import { createGridFlexContactCost } from '@core/movement/gridFlexContactCost';
import { GRID_SPACING, resolveGridGeometry } from '@core/movement/gridScale';
import { packGridZone } from '@core/movement/gridZonePacking';
import { storeGridZonePackings } from '@core/movement/gridZonePackingCache';
import { prepareValidatedEncounterChange } from '@core/validation/validatedEncounterChange';
import { createActor, updateActorProperties } from '@entities/actor/actorMutations';
import { createEngagement, engageSelectedActors, joinEngagement, leaveEngagements } from '@entities/engagement/engagementMutations';
import { createZone } from '@entities/zone/zoneMutations';

function arrangement(joiningX: number) {
  let before = createZone(createEncounterState({ id: 'repair', name: 'Repair' }), {
    id: 'zone', polygon: [{ x: 0, y: 0 }, { x: 384, y: 0 }, { x: 384, y: 448 }, { x: 0, y: 448 }]
  });
  before = { ...before, movementRules: { ...before.movementRules, snapToGrid: true, snapZoneVertices: true } };
  const points = {
    north: { x: 160, y: 160 }, east: { x: 224, y: 224 }, south: { x: 160, y: 288 },
    joining: { x: joiningX, y: 224 }, loose: { x: 352, y: 352 }
  };
  for (const id of Object.keys(points)) before = createActor(before, { id, currentZoneId: 'zone', size: 'medium', shape: 'circle' });
  const participants = ['north', 'east', 'south'];
  before = createEngagement(before, { id: 'group', parentZoneId: 'zone', participantIds: participants });
  const placements = Object.entries(points).map(([actorId, point]) => ({
    actorId, point, radius: getActorRadius(before.actors.byId[actorId]),
    ...(participants.includes(actorId) ? { engagementTokenPoint: { x: 160, y: 224 } } : {})
  }));
  expect(getSettledEngagementRouting(before, placements).complete).toBe(true);
  storeGridZonePackings(before, { zone: { fits: true, placements } });
  return { before, placements };
}

function checkJoin(joiningX: number, expectedTravel: number) {
  const { before, placements } = arrangement(joiningX);
  const prepared = prepareValidatedEncounterChange({
    currentEncounter: before,
    nextEncounter: joinEngagement(before, 'group', ['joining']),
    action: createEncounterActionRecord('engagement.join', { actorIds: ['joining'], engagementId: 'group' })
  });
  expect(prepared.blocked).toBe(false);
  const result = packGridZone(prepared.nextEncounter, 'zone');
  expect(result.fits).toBe(true);
  const byId = new Map(result.placements.map(actor => [actor.actorId, actor.point]));
  for (const actor of placements) {
    expect(distance(byId.get(actor.actorId)!, actor.point)).toBe(actor.actorId === 'joining' ? expectedTravel : 0);
  }
  const routing = getSettledEngagementRouting(prepared.nextEncounter, result.placements);
  expect(routing.complete).toBe(true);
  expect(routing.connectorsByEngagementId.group.every(link => !link.viaActorId)).toBe(true);
  expect(routing.connectorsByEngagementId.group).toHaveLength(4);
}

it('keeps every actor on its anchor when an actor already completes the engagement cross', () => {
  checkJoin(96, 0);
});

it('moves only the joining actor and uses the nearest adequate anchor', () => {
  checkJoin(32, GRID_SPACING);
});

it('reuses anchors when adding a loose actor or an actor leaves a group with enough room', () => {
  const { before, placements } = arrangement(32);
  for (const [after, type, id] of [
    [createActor(before, { id: 'arrival', currentZoneId: 'zone', size: 'medium' }), 'actor.create', 'arrival'],
    [leaveEngagements(before, ['south']), 'engagement.leave', 'south']
  ] as const) {
    const prepared = prepareValidatedEncounterChange({
      currentEncounter: before, nextEncounter: after, action: createEncounterActionRecord(type, { actorId: id })
    });
    expect(prepared.blocked).toBe(false);
    const result = packGridZone(prepared.nextEncounter, 'zone');
    expect(result.placements).toHaveLength(after.actors.allIds.length);
    for (const actor of placements) expect(result.placements.find(item => item.actorId === actor.actorId)?.point).toEqual(actor.point);
    if (id === 'south') expect(result.placements.find(item => item.actorId === id)?.engagementTokenPoint).toBeUndefined();
  }
});

it('chooses the shortest adequate move when the pair can stay centered', () => {
  const { before, placements } = arrangement(32);
  const initial = placements.find(actor => actor.actorId === 'loose')!;
  const joining = placements.find(actor => actor.actorId === 'joining')!;
  const points = [
    { ...initial, point: { x: 224, y: 224 } },
    { ...joining, point: { x: 32, y: 224 } }
  ];
  let state = createZone(createEncounterState({ id: 'new-pair', name: 'New pair' }), before.zones.byId.zone);
  state = { ...state, movementRules: before.movementRules };
  for (const { actorId } of points) state = createActor(state, { id: actorId, currentZoneId: 'zone', size: 'medium', shape: 'circle' });
  storeGridZonePackings(state, { zone: { fits: true, placements: points } });
  const prepared = prepareValidatedEncounterChange({
    currentEncounter: state,
    nextEncounter: createEngagement(state, { id: 'pair', parentZoneId: 'zone', participantIds: ['loose', 'joining'] }),
    action: createEncounterActionRecord('engagement.create', { parentZoneId: 'zone', participantIds: ['loose', 'joining'] })
  });
  expect(prepared.blocked).toBe(false);
  const placementsAfter = packGridZone(prepared.nextEncounter, 'zone').placements;
  const travel = points.map(actor => distance(actor.point, placementsAfter.find(item => item.actorId === actor.actorId)!.point));
  expect(travel.sort((a, b) => a - b)).toEqual([0, GRID_SPACING]);
});

it.each(['STRICT', 'ADVISORY'] as const)('preserves %s semantic validation when reusing anchors', mode => {
  const { before } = arrangement(96);
  before.validationState = { ...before.validationState, mode };
  const prepared = prepareValidatedEncounterChange({
    currentEncounter: before,
    nextEncounter: joinEngagement(before, 'group', ['joining']),
    action: createEncounterActionRecord('engagement.join', { participantIds: ['unknown', 'joining'], engagementId: 'group' })
  });
  expect(prepared.validationResult.messages.some(message => message.code === 'engagement.participantMissing')).toBe(true);
  expect(prepared.blocked).toBe(mode === 'STRICT');
});

it('lets an edited group tighten around a moving icon without shifting unrelated actors', () => {
  const { before, placements } = arrangement(32);
  const revised = placements.map(actor => {
    const points: Record<string, { x: number; y: number }> = {
      north: { x: 96, y: 224 }, east: { x: 224, y: 224 }, south: { x: 160, y: 96 }
    };
    return points[actor.actorId] ? { ...actor, point: points[actor.actorId], engagementTokenPoint: { x: 160, y: 200 } } : actor;
  });
  storeGridZonePackings(before, { zone: { fits: true, placements: revised } });
  const prepared = prepareValidatedEncounterChange({
    currentEncounter: before,
    nextEncounter: leaveEngagements(before, ['south']),
    action: createEncounterActionRecord('engagement.leave', { actorIds: ['south'] })
  });
  expect(prepared.blocked).toBe(false);
  const result = packGridZone(prepared.nextEncounter, 'zone').placements;
  const afterById = new Map(result.map(actor => [actor.actorId, actor]));
  for (const actor of revised.filter(item => ['south', 'loose', 'joining'].includes(item.actorId))) {
    expect(afterById.get(actor.actorId)?.point).toEqual(actor.point);
  }
  expect(distance(afterById.get('north')!.point, afterById.get('east')!.point)).toBe(GRID_SPACING);
  expect(afterById.get('north')!.engagementTokenPoint).not.toEqual(revised[0].engagementTokenPoint);
});

it.each(['join', 'group selection'] as const)('fills the open spoke of an existing formation on %s', method => {
  let before = createZone(createEncounterState({ id: 'extend-ring', name: 'Extend ring' }), {
    id: 'zone', polygon: [{ x: 0, y: 0 }, { x: 320, y: 0 }, { x: 320, y: 448 }, { x: 0, y: 448 }]
  });
  before.movementRules = { ...before.movementRules, snapToGrid: true, snapZoneVertices: true };
  const anchors = {
    north: { x: 160, y: 160 }, south: { x: 160, y: 288 }, joining: { x: 288, y: 224 }, loose: { x: 32, y: 352 }
  };
  for (const id of Object.keys(anchors)) before = createActor(before, { id, currentZoneId: 'zone', size: 'medium', shape: 'circle' });
  before = createEngagement(before, { id: 'group', parentZoneId: 'zone', participantIds: ['north', 'south'] });
  const icon = { x: 160, y: 224 };
  storeGridZonePackings(before, { zone: { fits: true, placements: Object.entries(anchors).map(([actorId, point]) => ({
    actorId, point, radius: getActorRadius(before.actors.byId[actorId]),
    ...(['north', 'south'].includes(actorId) ? { engagementTokenPoint: icon } : {})
  })) } });
  const after = method === 'join'
    ? joinEngagement(before, 'group', ['joining'])
    : engageSelectedActors(before, ['north', 'south', 'joining'], () => 'updated');
  const [groupId] = after.engagements.allIds;
  const stretched = packGridZone(before, 'zone').placements.map(actor => actor.actorId === 'loose'
    ? actor : { ...actor, engagementTokenPoint: { x: 212, y: 224 } });
  const stretchedRoutes = getSettledEngagementRouting(after, stretched);
  expect(stretchedRoutes.complete).toBe(true);
  expect(stretchedRoutes.connectorsByEngagementId[groupId].every(link => !link.viaActorId)).toBe(true);
  const prepared = prepareValidatedEncounterChange({
    currentEncounter: before, nextEncounter: after,
    action: createEncounterActionRecord('engagement.join', { actorIds: ['joining'], engagementId: 'group' })
  });
  expect(prepared.blocked).toBe(false);
  const { placements } = packGridZone(prepared.nextEncounter, 'zone');
  const byId = new Map(placements.map(actor => [actor.actorId, actor]));
  expect(byId.get('joining')?.point).toEqual({ x: 224, y: 224 });
  expect(byId.get('north')?.engagementTokenPoint).toEqual(icon);
  for (const id of ['north', 'south', 'loose'] as const) expect(byId.get(id)?.point).toEqual(anchors[id]);
  expect(getSettledEngagementRouting(prepared.nextEncounter, placements).connectorsByEngagementId[groupId]
    .every(link => !link.viaActorId)).toBe(true);
});

it('can move both members to make a newly formed centerpiece when a shorter repair leaves it at the edge', () => {
  const { before, placements } = arrangement(32);
  let state = createZone(createEncounterState({ id: 'center-new-pair', name: 'Center new pair' }), before.zones.byId.zone);
  state = { ...state, movementRules: before.movementRules };
  const points = [
    { ...placements.find(actor => actor.actorId === 'loose')!, point: { x: 224, y: 352 } },
    { ...placements.find(actor => actor.actorId === 'joining')!, point: { x: 32, y: 352 } }
  ];
  for (const { actorId } of points) state = createActor(state, { id: actorId, currentZoneId: 'zone', size: 'medium', shape: 'circle' });
  storeGridZonePackings(state, { zone: { fits: true, placements: points } });
  const prepared = prepareValidatedEncounterChange({
    currentEncounter: state,
    nextEncounter: createEngagement(state, { id: 'pair', parentZoneId: 'zone', participantIds: ['loose', 'joining'] }),
    action: createEncounterActionRecord('engagement.create', { parentZoneId: 'zone', participantIds: ['loose', 'joining'] })
  });
  expect(prepared.blocked).toBe(false);
  const result = packGridZone(prepared.nextEncounter, 'zone').placements;
  expect(distance(result[0].engagementTokenPoint!, { x: 192, y: 224 })).toBeLessThanOrEqual(GRID_SPACING);
  for (const actor of points) expect(result.find(item => item.actorId === actor.actorId)?.point).not.toEqual(actor.point);
});

it.each(['membership edit', 'disposition edit'] as const)('swaps only two members to group like factions after a %s', edit => {
  let before = createZone(createEncounterState({ id: 'repair-factions', name: 'Repair factions' }), {
    id: 'zone', polygon: [{ x: 0, y: 0 }, { x: 320, y: 0 }, { x: 320, y: 448 }, { x: 0, y: 448 }]
  });
  before.movementRules = { ...before.movementRules, snapToGrid: true, snapZoneVertices: true };
  const participants = ['enemy-north', 'enemy-south', 'hero'];
  if (edit === 'disposition edit') participants.push('ally');
  const entries = [
    ['enemy-north', 'enemy', 160, 160], ['enemy-south', 'enemy', 160, 288],
    ['hero', 'hero', 224, 224], ['ally', 'ally', 96, 224], ['loose', 'neutral', 288, 352]
  ] as const;
  for (const [id, layoutGroup] of entries) {
    const faction = id === 'enemy-south' && edit === 'disposition edit' ? 'hero' : layoutGroup;
    before = createActor(before, { id, currentZoneId: 'zone', size: 'medium', shape: 'circle', layoutGroup: faction });
  }
  before = createEngagement(before, { id: 'group', parentZoneId: 'zone', participantIds: participants });
  const icon = { x: 160, y: 224 };
  const original = entries.map(([actorId, , x, y]) => ({
    actorId, point: { x, y }, radius: getActorRadius(before.actors.byId[actorId]),
    ...(participants.includes(actorId) ? { engagementTokenPoint: icon } : {})
  }));
  storeGridZonePackings(before, { zone: { fits: true, placements: original } });
  const prepared = prepareValidatedEncounterChange({
    currentEncounter: before,
    nextEncounter: edit === 'membership edit' ? joinEngagement(before, 'group', ['ally'])
      : updateActorProperties(before, 'enemy-south', { layoutGroup: 'enemy' }),
    action: edit === 'membership edit' ? createEncounterActionRecord('engagement.join', { actorIds: ['ally'], engagementId: 'group' })
      : createEncounterActionRecord('actor.updateProperties', { actorId: 'enemy-south', properties: { layoutGroup: 'enemy' } })
  });
  expect(prepared.blocked).toBe(false);
  const after = prepared.nextEncounter;
  const { placements } = packGridZone(after, 'zone');
  const byId = new Map(placements.map(actor => [actor.actorId, actor]));
  const contact = createGridFlexContactCost(after, resolveGridGeometry(after.grid));
  expect(contact(byId.get('enemy-north')!, byId.get('enemy-south')!)).toBe(1);
  expect(contact(byId.get('hero')!, byId.get('ally')!)).toBe(1);
  expect(placements.map(actor => actor.point)).toEqual(expect.arrayContaining(original.map(actor => actor.point)));
  expect(original.filter(actor => distance(actor.point, byId.get(actor.actorId)!.point) > 0)).toHaveLength(2);
  expect(byId.get('loose')?.point).toEqual({ x: 288, y: 352 });
  expect(byId.get('hero')?.engagementTokenPoint).toEqual(icon);
});
