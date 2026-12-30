import type { EncounterState } from '@core/encounter/types';
import { getActorRadius } from '@core/layout/actorFootprints';
import { actorLayoutFaction } from '@entities/actor/actorLayoutFaction';
import { footprintFitsPolygon } from '@core/layout/engagementPackingCandidates';
import { getSettledEngagementRouting } from '@core/layout/engagementPackingConnectors';
import { engagementFootprintsAreSeparate } from '@core/layout/engagementFootprintGeometry';
import { ENGAGEMENT_MINIMUM_CLEARANCE, ENGAGEMENT_PREFERRED_CLEARANCE, ENGAGEMENT_TOKEN_RADIUS } from '@core/layout/engagementGeometryConstants';
import { getFlexEngagementTokenCandidates } from '@core/layout/engagementTokenPlacement';
import { engagementIconIsSurrounded, scoreFlexEngagementLinks } from '@core/layout/flexEngagementSpacingCost';
import { compareSnappedFlexIconPlans, compareSnappedFlexPlans, createGridFlexScore, preferredGridPairSpan } from '@core/layout/flexGridCrowding';
import { distance, getPolygonBounds } from '@core/layout/polygonGeometry';
import type { LayoutPoint } from '@core/layout/types';
import { centerRepairedGridFlex } from './centerRepairedGridFlex';
import { gridFlexEngagementRepairs, getPriorGridFlexEngagement } from './gridFlexEngagementRepairs';
import { createGridFlexContactCost } from './gridFlexContactCost';
import { footprintFits, nearbyAnchors, snapToGrid } from './gridGeometry';
import { isSquareTopology } from './gridProjection';
import { GRID_SPACING, resolveGridGeometry } from './gridScale';
import { actorAnchorCellCenters, anchorKey, canvasAnchors } from './gridTopology';
import type { GridPlacement } from './gridZonePacking';
import { getGridZonePackings, gridZoneFrameKey, gridZonePackingKey, inheritGridZonePackings, storeGridZonePackings } from './gridZonePackingCache';
import { polygonCentroid } from './zoneMembership';

type Placement = GridPlacement & { shape: EncounterState['actors']['byId'][string]['shape'] };
type Group = EncounterState['engagements']['byId'][string];
const minimum = ENGAGEMENT_MINIMUM_CLEARANCE;
// Membership changes can justify re-forming their own group when the gain is
// larger than small variations from tuning an icon within its cell.
const FORMATION_IMPROVEMENT = 0.025;
const FACTION_FORMATION_TOLERANCE = 0.01;

function actorsInZone(state: EncounterState, zoneId: string) {
  return state.actors.allIds.map(id => state.actors.byId[id]).filter(actor => actor.currentZoneId === zoneId);
}

function groupsInZone(state: EncounterState, zoneId: string) {
  return state.engagements.allIds.map(id => state.engagements.byId[id]).filter(group => group.parentZoneId === zoneId);
}

function sameGroup(a: Group, b?: Group): boolean {
  return b !== undefined && a.layoutStrategy === b.layoutStrategy && a.layoutOrientation === b.layoutOrientation &&
    a.participantIds.length === b.participantIds.length && a.participantIds.every((id, index) => id === b.participantIds[index]);
}

function centerOf(actors: readonly Placement[], fallback: LayoutPoint): LayoutPoint {
  if (!actors.length) return fallback;
  return actors.reduce(({ x, y }, actor) => ({ x: x + actor.point.x / actors.length, y: y + actor.point.y / actors.length }), { x: 0, y: 0 });
}

/** Reuse an adequate settled layout for small membership edits before considering a full repack. */
export function reuseGridFlexPackings(before: EncounterState, after: EncounterState): void {
  if (!before.movementRules.zoneLocked || !before.movementRules.snapToGrid ||
      !after.movementRules.zoneLocked || !after.movementRules.snapToGrid) return;
  inheritGridZonePackings(before, after);
  const previous = getGridZonePackings(before);
  if (!previous) return;
  for (const [zoneId, packing] of Object.entries(previous)) {
    if (!packing.fits || !packing.placements.length || getGridZonePackings(after)?.[zoneId] ||
        after.zones.byId[zoneId]?.layoutStrategy !== 'FLEX' ||
        gridZoneFrameKey(before, zoneId) !== gridZoneFrameKey(after, zoneId) ||
        gridZonePackingKey(before, zoneId) === gridZonePackingKey(after, zoneId)) continue;
    const placements = repairGridFlexPacking(before, after, zoneId, packing.placements);
    if (placements) storeGridZonePackings(after, { [zoneId]: { fits: true, placements } });
  }
}

function repairGridFlexPacking(
  before: EncounterState, after: EncounterState, zoneId: string, previous: GridPlacement[]
): GridPlacement[] | undefined {
  const actors = actorsInZone(after, zoneId);
  const oldById = new Map(previous.map(actor => [actor.actorId, actor]));
  const incoming = actors.filter(actor => !oldById.has(actor.id));
  if (incoming.length > 1 || actors.some(actor => {
    const old = before.actors.byId[actor.id];
    return oldById.has(actor.id) && (old.size !== actor.size || old.shape !== actor.shape);
  })) return;

  const reassignedFaction = new Set(actors.filter(actor => {
    const old = before.actors.byId[actor.id];
    return oldById.has(actor.id) && actorLayoutFaction(old.layoutGroup) !== actorLayoutFaction(actor.layoutGroup);
  }).map(actor => actor.id));
  const groups = groupsInZone(after, zoneId);
  const changed = groups.filter(group => !sameGroup(group, before.engagements.byId[group.id]) ||
    group.participantIds.some(id => reassignedFaction.has(id)));
  if (changed.length > 1 || changed.some(group => group.layoutStrategy !== 'FLEX' ||
      before.engagements.byId[group.id]?.layoutOrientation !== undefined &&
      before.engagements.byId[group.id].layoutOrientation !== group.layoutOrientation)) return;
  if (!incoming.length && actors.length === previous.length && !changed.length && groups.length === groupsInZone(before, zoneId).length) return;

  const active = changed[0];
  const activeIds = new Set(active?.participantIds);
  const previousMembers = active ? getPriorGridFlexEngagement(before, active, zoneId)?.participantIds ?? [] : [];
  const originalIcon = oldById.get(previousMembers[0])?.engagementTokenPoint;
  const joiningIds = new Set(previousMembers.length ? [...activeIds].filter(id => !previousMembers.includes(id)) : []);
  const fixedGroups = groups.filter(group => group !== active);
  const fixedByActor = new Map(fixedGroups.flatMap(group => group.participantIds.map(id => [id, group.id] as const)));
  const stationary: Placement[] = actors.flatMap(actor => {
    const old = oldById.get(actor.id);
    return old ? [{
      actorId: actor.id, point: old.point, radius: old.radius, shape: actor.shape,
      ...(fixedByActor.has(actor.id) ? { engagementTokenPoint: old.engagementTokenPoint } : {})
    }] : [];
  });
  const polygon = after.zones.byId[zoneId].polygon;
  const zoneCenter = polygonCentroid(polygon);
  const grid = resolveGridGeometry(after.grid);
  const contact = createGridFlexContactCost(after, grid);
  const square = isSquareTopology(grid.type);
  const previousContacts = originalIcon ? previousMembers.map(id => {
    const member = oldById.get(id);
    return member ? contact(member, { point: originalIcon }) : 0;
  }) : [];
  const hasRoomInRing = previousContacts.length > 0 && previousContacts.length < (square ? 8 : 6) &&
    previousContacts.every(kind => kind > 0);
  const cardinalPattern = square && activeIds.size >= 3 && activeIds.size <= 4 && previousContacts.length >= 2 &&
    previousContacts.every(kind => kind === 2);
  const [oldSides] = createGridFlexScore(before, zoneId, createGridFlexContactCost(before, grid))(previous);
  const oldRoutes = getSettledEngagementRouting(before, previous).connectorsByEngagementId;
  const fixedIcons = fixedGroups.flatMap(group => {
    const point = oldById.get(group.participantIds[0])?.engagementTokenPoint;
    return point ? [{ point, radius: ENGAGEMENT_TOKEN_RADIUS }] : [];
  });
  if (fixedIcons.length !== fixedGroups.length) return;
  const reservations = new Map<string, string[]>();
  const cells = (actor: GridPlacement) => {
    const size = after.actors.byId[actor.actorId].size;
    const key = `${size}:${anchorKey(actor.point)}`;
    let cached = reservations.get(key);
    if (!cached) {
      cached = actorAnchorCellCenters(grid, actor.point, size).map(anchorKey);
      reservations.set(key, cached);
    }
    return cached;
  };
  const score = createGridFlexScore(after, zoneId, contact, actor => cells(actor).length);
  const centerPiece = (placements: Placement[]) => centerRepairedGridFlex(after, zoneId, placements, grid, cells, score);
  const region = getPolygonBounds(polygon);
  const arrivalAnchors = incoming[0] ? canvasAnchors(after, incoming[0].size, region) : [];

  const tryAnchors = (id: string, fixed: Placement[], origin: LayoutPoint) => {
    const actor = after.actors.byId[id];
    const target = activeIds.has(id) ? centerOf(fixed.filter(member => activeIds.has(member.actorId)), origin) : origin;
    const obstacles = [...fixed, ...fixedIcons];
    const occupied = new Set(fixed.flatMap(cells));
    const radius = getActorRadius(actor);
    const local = [
      ...nearbyAnchors(grid, target, actor.size, 2),
      ...nearbyAnchors(grid, origin, actor.size, 1)
    ];
    const anchors = incoming[0]?.id === id ? [...local, ...arrivalAnchors] : local;
    return [...new Map(anchors.map(point => [anchorKey(point), point])).values()]
      .sort((a, b) => distance(a, target) - distance(b, target) || distance(a, origin) - distance(b, origin))
      .flatMap(point => {
        const candidate = { actorId: id, point, radius, shape: actor.shape };
        const reservation = cells(candidate);
        if (!reservation.length || reservation.some(key => occupied.has(key)) ||
            !footprintFits(point, radius, after.canvasSize) || !footprintFitsPolygon(point, radius, polygon, 0, actor.shape) ||
            obstacles.some(other => !engagementFootprintsAreSeparate(candidate, other, minimum))) return [];
        return [candidate];
      }).slice(0, 24);
  };

  type Ranked = {
    placements: Placement[];
    spacing: ReturnType<typeof score>;
    links: ReturnType<typeof scoreFlexEngagementLinks>;
    formationCost: number;
    missingRing: number;
    movedCount: number;
    travel: number;
  };
  const result: { best?: Ranked; stable?: Ranked } = {};
  function consider(placements: Placement[], travel: number, movedCount: number) {
    const best = result.best;
    const icon = active && placements.find(actor => activeIds.has(actor.actorId))?.engagementTokenPoint;
    // An icon on a cell boundary must not turn a distant new participant
    // into a neighbor by shifting away from the group's existing T or cross.
    const ringCenter = hasRoomInRing ? originalIcon : icon;
    const missingRing = icon && ringCenter ? placements.filter(actor => joiningIds.has(actor.actorId) &&
      (!contact(actor, { point: icon }) || contact(actor, { point: ringCenter }) < (cardinalPattern ? 2 : 1))).length : 0;
    if (best && (missingRing > best.missingRing || (missingRing === best.missingRing &&
        (movedCount > best.movedCount || (movedCount === best.movedCount && travel > best.travel + 1e-5))))) return;
    const spacing = score(placements);
    if (spacing[0] > oldSides || spacing[11] > 1e-5) return;
    const routing = getSettledEngagementRouting(after, placements);
    if (!routing.complete) return;
    const routes = routing.connectorsByEngagementId;
    if (active && routes[active.id]?.filter(link => !link.viaActorId).length !== active.participantIds.length) return;
    if (fixedGroups.some(group => (routes[group.id]?.filter(link => link.viaActorId).length ?? Infinity) >
      (oldRoutes[group.id]?.filter(link => link.viaActorId).length ?? 0))) return;
    const links = scoreFlexEngagementLinks(after, placements, routing);
    const groupLinks = active ? scoreFlexEngagementLinks(after, placements, {
      complete: true, connectorsByEngagementId: { [active.id]: routes[active.id] }
    }) : undefined;
    const outerMembers = icon && activeIds.size >= 3 ? placements.filter(actor =>
      activeIds.has(actor.actorId) && !contact(actor, { point: icon })).length : 0;
    const formationCost = groupLinks
      ? outerMembers + 2 * groupLinks.shortfall + 2 * groupLinks.imbalance + groupLinks.length : 0;
    const stable = result.stable;
    if (stable) {
      const factionOrder = spacing[8] - stable.spacing[8] || spacing[9] - stable.spacing[9];
      const betterFactionContact = factionOrder < 0 && formationCost <= stable.formationCost + FACTION_FORMATION_TOLERANCE;
      const betterFormation = formationCost <= stable.formationCost - FORMATION_IMPROVEMENT;
      if (spacing[0] > stable.spacing[0] || missingRing > stable.missingRing ||
          (missingRing === stable.missingRing && !betterFormation && !betterFactionContact)) return;
    }
    const sameAnchors = best && placements.every((actor, index) =>
      best.placements[index]?.actorId === actor.actorId && best.placements[index]?.point === actor.point);
    const rank = best ? (sameAnchors ? compareSnappedFlexIconPlans : compareSnappedFlexPlans)(spacing, best.spacing, links, best.links) : -1;
    if (!best || missingRing < best.missingRing || movedCount < best.movedCount || travel < best.travel - 1e-5 || rank < -1e-5) {
      result.best = { placements, spacing, links, formationCost, missingRing, movedCount, travel };
    }
  }

  function fitIcon(placements: Placement[], travel: number, movedCount: number) {
    if (!active) { consider(placements, travel, movedCount); return; }
    const members = placements.filter(actor => activeIds.has(actor.actorId));
    if (members.length !== active.participantIds.length || members.length < 2) return;
    if (members.length === 2 && distance(members[0].point, members[1].point) > preferredGridPairSpan(members[0], members[1])) return;
    const center = centerOf(members, zoneCenter);
    const seed = members[0].engagementTokenPoint;
    const candidates = [...(originalIcon ? [originalIcon] : []), ...(seed ? [seed] : []),
      snapToGrid(grid, center, 'medium'), ...getFlexEngagementTokenCandidates(members, polygon, seed ?? center)];
    const tested = new Set<string>();
    for (const point of candidates) {
      const key = anchorKey(point);
      if (tested.has(key)) continue;
      tested.add(key);
      const icon = { point, radius: ENGAGEMENT_TOKEN_RADIUS };
      if (!footprintFitsPolygon(point, icon.radius, polygon, minimum) ||
          [...placements, ...fixedIcons].some(other => !engagementFootprintsAreSeparate(icon, other, minimum)) ||
          (members.length >= 3 && !engagementIconIsSurrounded(point, members)) ||
          (members.length <= 4 && members.some(member => distance(member.point, point) >
            member.radius + icon.radius + ENGAGEMENT_PREFERRED_CLEARANCE + GRID_SPACING / 2))) continue;
      consider(placements.map(actor => activeIds.has(actor.actorId) ? { ...actor, engagementTokenPoint: point } : actor), travel, movedCount);
    }
  }

  function readBest(): Placement[] | undefined {
    return result.best?.placements;
  }

  const added = incoming[0];
  if (!added) fitIcon(stationary, 0, 0);
  else for (const placement of tryAnchors(added.id, stationary, zoneCenter)) fitIcon([...stationary, placement], 0, 0);
  const stable = result.best;
  if (stable) {
    const activeSpacing = score(stable.placements.filter(actor => activeIds.has(actor.actorId)));
    const mixedFactions = activeSpacing[8] || activeSpacing[9];
    if (!stable.missingRing && stable.formationCost < FORMATION_IMPROVEMENT && !mixedFactions) {
      return centerPiece(stable.placements);
    }
    result.stable = stable;
    result.best = undefined;
  }

  function moveOne(movable: Placement[]) {
    for (const actor of movable) {
      const others = stationary.filter(other => other !== actor);
      for (const moved of tryAnchors(actor.actorId, others, actor.point)) {
        const travel = distance(actor.point, moved.point);
        if (travel < 1e-5 || (!joiningIds.size && travel > (result.best?.travel ?? Infinity) + 1e-5)) continue;
        const placements = [...others, moved];
        if (!added) fitIcon(placements, travel, 1);
        else for (const placement of tryAnchors(added.id, placements, zoneCenter).slice(0, 8)) {
          fitIcon([...placements, placement], travel, 1);
        }
      }
    }
    return result.best?.placements;
  }

  const members = stationary.filter(actor => activeIds.has(actor.actorId));
  moveOne(members.filter(actor => joiningIds.has(actor.actorId)));
  if (!result.best || result.best.missingRing) moveOne(members.filter(actor => !joiningIds.has(actor.actorId)));
  const adjusted = readBest();
  if (adjusted && !result.best?.missingRing) return centerPiece(adjusted);

  // Re-form the edited group around its own icon while all unrelated Actors
  // and icons remain fixed. The shared radial search also supports larger groups.
  if (active && !added && members.length >= 2) {
    const others = stationary.filter(actor => !activeIds.has(actor.actorId));
    const center = centerOf(members, zoneCenter);
    const alternatives = gridFlexEngagementRepairs({
      encounter: after, grid, polygon, contact, obstacles: [...others, ...fixedIcons],
      occupied: new Set(others.flatMap(cells)), cells
    }, members.map(actor => ({ ...actor, engagementTokenPoint: originalIcon ?? center })));
    const settledMembers = stable?.placements.filter(actor => activeIds.has(actor.actorId));
    function tryFormations(formations: Placement[][]) {
      const nearby = formations.flatMap(moved => {
        const distances = moved.map(actor => distance(actor.point, oldById.get(actor.actorId)!.point));
        const movedCount = distances.filter(travel => travel > 1e-5).length;
        return movedCount ? [{ moved, movedCount, travel: distances.reduce((total, travel) => total + travel, 0) }] : [];
      }).sort((a, b) => a.movedCount - b.movedCount || a.travel - b.travel);
      for (const { moved, travel, movedCount } of nearby.slice(0, 24)) fitIcon([...others, ...moved], travel, movedCount);
    }
    if (settledMembers) tryFormations(alternatives.factionSwaps(settledMembers));
    if (!result.best || result.best.missingRing) tryFormations(alternatives.formations());
    const bestFormation = readBest();
    if (bestFormation) return centerPiece(bestFormation);
  }
  if (adjusted) return centerPiece(adjusted);
  if (stable) return centerPiece(stable.placements);

  // When an adequate plan truly needs more space, try moving a loose Actor
  // before handing the Zone back to full packing.
  const repaired = moveOne(stationary.filter(actor => !activeIds.has(actor.actorId) && !fixedByActor.has(actor.actorId)));
  return repaired ? centerPiece(repaired) : undefined;
}
