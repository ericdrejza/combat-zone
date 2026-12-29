import { actorFootprintShape } from '@entities/actor/actorFootprintShape';
import type { EncounterState } from '@core/encounter/types';
import type { LayoutPoint } from '@core/layout/types';
import { getActorRadius, toNestingActor } from '@core/layout/actorFootprints';
import { distanceToPolygonBoundary, isPointInPolygon, getFootprint, isFootprintInsideZone } from '@core/layout/polygonGeometry';
import { packPolygonActors } from '@core/layout/nesting_ts';
import { getEngagementAwareSplitInput } from '@core/layout/engagementSplitLayout';
import { orderActorsForEngagementPacking } from '@core/layout/engagementPackingOrder';
import { footprintFitsPolygon, getEngagementParticipantCandidateLayouts } from '@core/layout/engagementPackingCandidates';
import { chooseBestEngagementToken, getEngagementTokenCandidates } from '@core/layout/engagementTokenPlacement';
import { routeEngagementConnectors } from '@core/layout/engagementConnectorRouting';
import { engagementFootprintsAreSeparate } from '@core/layout/engagementFootprintGeometry';
import { ENGAGEMENT_TOKEN_RADIUS, ENGAGEMENT_MINIMUM_CLEARANCE, ENGAGEMENT_PREFERRED_CLEARANCE } from '@core/layout/engagementGeometryConstants';
import { refineZoneResourceBarPlacement } from '@core/layout/resourceBarPlacement';
import { spreadFlexZoneItems } from '@core/layout/flexZoneItemSpacing';
import { assignGridCells } from './gridCellPacking';
import { actorAnchorCells, anchorKey, canvasAnchors, pointDistance, pointOrder } from './gridTopology';
import { footprintFits, nearbyAnchors, snapToGrid } from './gridGeometry';
import { resolveGridGeometry } from './gridScale';
import { settledEngagementsHaveCompleteConnectors } from '@core/layout/engagementPackingConnectors';
import type { EngagementPackedActor } from '@core/layout/engagementPackingTypes';
import { polygonCentroid } from './zoneMembership';
import type { Actor } from '@entities/actor/types';
import { preferredGridZonePositions } from './preferredGridZonePositions';

export type GridPlacement = { actorId: string; point: LayoutPoint; radius: number; sectionPolygon?: LayoutPoint[]; engagementTokenPoint?: LayoutPoint };

export function actorFitsPolygon(actor: Actor, point: LayoutPoint, polygon: LayoutPoint[]) {
  if (actorFootprintShape(actor.shape) === 'rectangle') return isFootprintInsideZone(getFootprint(toNestingActor(actor), point, 0, 48), polygon);
  return isPointInPolygon(point, polygon) && distanceToPolygonBoundary(point, polygon) >= getActorRadius(actor) - 1e-6;
}

/** Discrete packing reserves every anchor cell; artwork may still intersect beyond those cells. */
export function packGridZone(state: EncounterState, zoneId: string): { fits: boolean; placements: GridPlacement[] } {
  const zone = state.zones.byId[zoneId];
  if (!zone) return { fits: false, placements: [] };
  const actors = orderActorsForEngagementPacking(state, state.actors.allIds.map(id => state.actors.byId[id]).filter(actor => actor.currentZoneId === zoneId));
  if (!actors.length) return { fits: true, placements: [] };
  const split = zone.layoutStrategy.startsWith('SPLIT') ? getEngagementAwareSplitInput(state, zoneId) : undefined;
  // A small planning footprint obtains layout goals and section partitions. Real token
  // containment is checked below; it must not impose continuous-layout clearance.
  const layout = packPolygonActors({ actors: (split?.actors ?? actors.map(toNestingActor)).map(actor => ({ ...actor, radius: Math.min(actor.radius, 12) })),
    layoutStrategy: zone.layoutStrategy, layoutOrientation: zone.layoutOrientation, polygon: zone.polygon, splitSectionOrder: split?.splitSectionOrder });
  const sections = new Map(layout.splitSections?.map(section => [section.id, section.polygon]));
  const sectionIds = new Map(split?.actors.map(actor => [actor.id, actor.splitSectionId]));
  const goals = new Map(Object.entries(layout.placements));
  for (const id of state.engagements.allIds) {
    const engagement = state.engagements.byId[id];
    if (engagement.parentZoneId !== zoneId) continue;
    const members = engagement.participantIds.flatMap(id => state.actors.byId[id]?.currentZoneId === zoneId ? [state.actors.byId[id]] : []);
    if (!members.length) continue;
    const section = sections.get(`engagement-${id}`) ?? zone.polygon;
    const baseline = members.flatMap(actor => goals.has(actor.id) ? [goals.get(actor.id)!] : []);
    const center = baseline.length ? { x: baseline.reduce((sum, p) => sum + p.x, 0) / baseline.length, y: baseline.reduce((sum, p) => sum + p.y, 0) / baseline.length } : polygonCentroid(section);
    const targets = getEngagementParticipantCandidateLayouts(center, members.map(getActorRadius), engagement.layoutOrientation, engagement.layoutStrategy, ENGAGEMENT_PREFERRED_CLEARANCE, ENGAGEMENT_TOKEN_RADIUS)[0];
    members.forEach((actor, i) => goals.set(actor.id, targets[i]));
  }
  const anchorsBySize = new Map<string, LayoutPoint[]>();
  const goalFor = (actor: Actor) => goals.get(actor.id) ?? polygonCentroid(sections.get(sectionIds.get(actor.id) ?? '') ?? zone.polygon);
  const anchorFits = (actor: Actor, point: LayoutPoint) => footprintFits(point, getActorRadius(actor), state.canvasSize) &&
    actorFitsPolygon(actor, point, sections.get(sectionIds.get(actor.id) ?? '') ?? zone.polygon);
  let positions = preferredGridZonePositions(state, actors, goalFor, anchorFits);
  if (!positions) {
    const candidates = actors.map(actor => {
      let anchors = anchorsBySize.get(actor.size);
      if (!anchors) { anchors = canvasAnchors(state, actor.size); anchorsBySize.set(actor.size, anchors); }
      const goal = goalFor(actor);
      return anchors.filter(point => anchorFits(actor, point))
        .sort((a, b) => pointDistance(a, goal) - pointDistance(b, goal) || pointOrder(a, b));
    });
    const cellKeysBySize = new Map<string, Map<string, string[]>>();
    const cellCandidates = candidates.map((points, index) => {
      const size = actors[index].size;
      if (!cellKeysBySize.has(size)) cellKeysBySize.set(size, new Map());
      const cache = cellKeysBySize.get(size)!;
      return points.map(point => {
        // Most roomy layouts accept their preferred anchors. Resolve reservations
        // only when the solver inspects a candidate, retaining the per-size cache.
        return { point, get cells() {
          const key = anchorKey(point);
          let cells = cache.get(key);
          if (!cells) { cells = actorAnchorCells(state, point, size).map(cell => anchorKey(cell.center)); cache.set(key, cells); }
          return cells;
        } };
      });
    });
    positions = assignGridCells(cellCandidates);
  }
  if (!positions) return { fits: false, placements: [] };
  const placements = actors.map((actor, index) => ({ actorId: actor.id, point: positions.get(index)!, radius: getActorRadius(actor),
    ...(sections.get(sectionIds.get(actor.id) ?? '') ? { sectionPolygon: sections.get(sectionIds.get(actor.id) ?? '') } : {}) }));
  const attached = attachFixedEngagementTokens(state, placements);
  const fits = state.engagements.allIds.every(id => state.engagements.byId[id].parentZoneId !== zoneId ||
    state.engagements.byId[id].participantIds.every(actorId => attached.some(p => p.actorId === actorId && p.engagementTokenPoint)));
  if (!fits) return { fits: false, placements: [] };

  const grid = resolveGridGeometry(state.grid);
  const cellsFor = (actorId: string, point: LayoutPoint) =>
    actorAnchorCells(state, point, state.actors.byId[actorId].size).map(({ center }) => anchorKey(center));
  const cellsAreAvailable = (moving: readonly EngagementPackedActor[], others: readonly EngagementPackedActor[]) => {
    const occupied = new Set(others.flatMap(other => cellsFor(other.actorId, other.point)));
    return moving.every(({ actorId, point }) => {
      const actor = state.actors.byId[actorId];
      if (!anchorFits(actor, point) || pointDistance(snapToGrid(grid, point, actor.size), point) > 1e-5) return false;
      const cells = cellsFor(actorId, point);
      if (!cells.length || cells.some(cell => occupied.has(cell))) return false;
      cells.forEach(cell => occupied.add(cell));
      return true;
    });
  };
  const spread = spreadFlexZoneItems(state, zoneId, attached, {
    snap: ({ actorId }, point) => snapToGrid(grid, point, state.actors.byId[actorId].size),
    accepts: cellsAreAvailable
  });
  const spaced = spread === attached || settledEngagementsHaveCompleteConnectors(state, spread) ? spread : attached;
  const cellAwarePlacements = refineZoneResourceBarPlacement(state, zoneId, spaced, {
    candidates: ({ actorId, point }) => nearbyAnchors(grid, point, state.actors.byId[actorId].size, 1)
      .sort((a, b) => pointDistance(a, point) - pointDistance(b, point) || pointOrder(a, b)),
    accepts: (actor, others) => cellsAreAvailable([actor], others)
  });
  return { fits, placements: cellAwarePlacements };
}

/** Engagement visuals follow accepted points without repacking authoritative anchors. */
export function attachFixedEngagementTokens(state: EncounterState, placements: GridPlacement[]): GridPlacement[] {
  const byId = new Map(placements.map(placement => [placement.actorId, placement]));
  const tokens = new Map<string, LayoutPoint>();
  const acceptedTokens: { actorId: string; point: LayoutPoint; radius: number }[] = [];
  for (const id of state.engagements.allIds) {
    const engagement = state.engagements.byId[id];
    const members = engagement.participantIds.flatMap(actorId => byId.has(actorId) ? [byId.get(actorId)!] : []);
    if (!members.length) continue;
    let token: LayoutPoint | undefined = { x: members.reduce((sum, member) => sum + member.point.x, 0) / members.length, y: members.reduce((sum, member) => sum + member.point.y, 0) / members.length };
    if (state.movementRules.zoneLocked) {
      const polygon = members[0].sectionPolygon ?? state.zones.byId[engagement.parentZoneId]?.polygon;
      const participants = members.map(member => ({ ...member, shape: state.actors.byId[member.actorId].shape }));
      const obstacles = placements.filter(member => state.actors.byId[member.actorId].currentZoneId === engagement.parentZoneId).map(member => ({ ...member, shape: state.actors.byId[member.actorId].shape }));
      const routingObstacles = [...obstacles, ...acceptedTokens];
      let firstFit: LayoutPoint | undefined;
      const usableTokens = function* () {
        if (!polygon) return;
        let remaining = 24;
        for (const point of getEngagementTokenCandidates(participants, polygon)) {
          const footprint = { point, radius: ENGAGEMENT_TOKEN_RADIUS };
          if (!footprintFitsPolygon(point, footprint.radius, polygon, ENGAGEMENT_MINIMUM_CLEARANCE) ||
              !routingObstacles.every(obstacle => engagementFootprintsAreSeparate(footprint, obstacle, ENGAGEMENT_MINIMUM_CLEARANCE))) continue;
          firstFit ??= point;
          yield point;
          if (--remaining === 0) break;
        }
      };
      const preferred = chooseBestEngagementToken(usableTokens(), participants.length, point => {
        const routes = routeEngagementConnectors(point, participants, { obstacles: routingObstacles });
        return routes.length === participants.length
          ? routes.filter(({ viaActorId }) => viaActorId === undefined).length
          : undefined;
      });
      token = preferred?.point ?? firstFit;
    }
    if (!token) continue;
    acceptedTokens.push({ actorId: `engagement-token:${id}`, point: token, radius: ENGAGEMENT_TOKEN_RADIUS });
    for (const member of members) tokens.set(member.actorId, token);
  }
  return placements.map(placement => ({ ...placement, ...(tokens.has(placement.actorId) ? { engagementTokenPoint: tokens.get(placement.actorId)! } : {}) }));
}
