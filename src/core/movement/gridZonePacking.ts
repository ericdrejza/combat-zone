import { actorFootprintShape } from '@entities/actor/actorFootprintShape';
import type { EncounterState } from '@core/encounter/types';
import type { LayoutPoint } from '@core/layout/types';
import { getActorRadius, toNestingActor } from '@core/layout/actorFootprints';
import { GEOMETRY_EPSILON, distanceToPolygonBoundary, isPointInPolygon, getFootprint, isFootprintInsideZone } from '@core/layout/polygonGeometry';
import { DEFAULT_POLYGON_NESTING_SETTINGS, packPolygonActors } from '@core/layout/nesting_ts';
import { getEngagementAwareSplitInput } from '@core/layout/engagementSplitLayout';
import { orderActorsForEngagementPacking } from '@core/layout/engagementPackingOrder';
import { footprintFitsPolygon, getEngagementParticipantCandidateLayouts } from '@core/layout/engagementPackingCandidates';
import { chooseBestEngagementToken, getEngagementTokenCandidates } from '@core/layout/engagementTokenPlacement';
import { routeEngagementConnectors } from '@core/layout/engagementConnectorRouting';
import { engagementFootprintsAreSeparate } from '@core/layout/engagementFootprintGeometry';
import { ENGAGEMENT_TOKEN_RADIUS, ENGAGEMENT_MINIMUM_CLEARANCE, ENGAGEMENT_PREFERRED_CLEARANCE, ENGAGEMENT_SPACIOUS_CLEARANCES } from '@core/layout/engagementGeometryConstants';
import { refineZoneResourceBarPlacement } from '@core/layout/resourceBarPlacement';
import { spreadSnappedFlex } from '@core/layout/spreadSnappedFlex';
import { scoreFlexEngagementLinks } from '@core/layout/flexEngagementSpacingCost';
import { cachedGridZonePacking, type GridZonePacking } from './gridZonePackingCache';
import { assignGridCells } from './gridCellPacking';
import { actorAnchorCellCenters, anchorKey, canvasAnchors, pointDistance, pointOrder } from './gridTopology';
import { footprintFits, nearbyAnchors, snapToGrid } from './gridGeometry';
import { resolveGridGeometry } from './gridScale';
import { settledEngagementsHaveCompleteConnectors } from '@core/layout/engagementPackingConnectors';
import type { EngagementPackedActor } from '@core/layout/engagementPackingTypes';
import { polygonCentroid } from './zoneMembership';
import type { Actor } from '@entities/actor/types';
import { preferredGridZonePositions } from './preferredGridZonePositions';
import { gridFlexAnchorSamples, gridFlexPlacementChoices } from './gridFlexGoals';
import { createGridFlexContactCost } from './gridFlexContactCost';
import { centeredGridFormations } from './gridFlexFormations';
import { centerGridEngagementIcons } from '@core/layout/centerGridEngagementIcons';
import { centerGridFlexCenterpiece, fitGridFlexAroundCenterpiece } from '@core/layout/fitGridFlexAroundCenterpiece';
import { compareSnappedFlexPlans, createGridFlexScore } from '@core/layout/flexGridCrowding';

export type GridPlacement = { actorId: string; point: LayoutPoint; radius: number; sectionPolygon?: LayoutPoint[]; engagementTokenPoint?: LayoutPoint };

export function actorFitsPolygon(actor: Actor, point: LayoutPoint, polygon: LayoutPoint[]) {
  if (actorFootprintShape(actor.shape) === 'rectangle') return isFootprintInsideZone(getFootprint(toNestingActor(actor), point, 0, 48), polygon);
  return isPointInPolygon(point, polygon) && distanceToPolygonBoundary(point, polygon) >= getActorRadius(actor) - 1e-6;
}

/** Discrete packing reserves every anchor cell; artwork may still intersect beyond those cells. */
export function packGridZone(state: EncounterState, zoneId: string): GridZonePacking {
  return cachedGridZonePacking(state, zoneId, () => calculateGridZonePacking(state, zoneId));
}

function calculateGridZonePacking(state: EncounterState, zoneId: string): GridZonePacking {
  const zone = state.zones.byId[zoneId];
  if (!zone) return { fits: false, placements: [] };
  const actors = orderActorsForEngagementPacking(state, state.actors.allIds.map(id => state.actors.byId[id]).filter(actor => actor.currentZoneId === zoneId));
  if (!actors.length) return { fits: true, placements: [] };
  const split = zone.layoutStrategy.startsWith('SPLIT') ? getEngagementAwareSplitInput(state, zoneId) : undefined;
  const grid = resolveGridGeometry(state.grid);
  const contactCost = createGridFlexContactCost(state, grid);
  const preferredBorderGap = DEFAULT_POLYGON_NESTING_SETTINGS.preferredBorderSpacing;
  const cellKeys = new Map<string, string[]>();
  const cellsFor = (actorId: string, point: LayoutPoint) => {
    const size = state.actors.byId[actorId].size;
    const key = `${size}:${anchorKey(point)}`;
    const cached = cellKeys.get(key);
    if (cached) return cached;
    const cells = actorAnchorCellCenters(grid, point, size).map(anchorKey);
    cellKeys.set(key, cells);
    return cells;
  };
  const anchorFitCache = new Map<LayoutPoint[], Map<string, boolean>>();
  const canUseAnchor = (actor: Actor, point: LayoutPoint, polygon: LayoutPoint[]) => {
    let cached = anchorFitCache.get(polygon);
    if (!cached) anchorFitCache.set(polygon, cached = new Map());
    const key = `${actor.size}:${actor.shape}:${anchorKey(point)}`;
    let fits = cached.get(key);
    if (fits === undefined) {
      fits = footprintFits(point, getActorRadius(actor), state.canvasSize) && actorFitsPolygon(actor, point, polygon) &&
        pointDistance(snapToGrid(grid, point, actor.size), point) <= 1e-5;
      cached.set(key, fits);
    }
    return fits;
  };
  const cellsAreAvailable = (moving: readonly EngagementPackedActor[], others: readonly EngagementPackedActor[]) => {
    const occupied = new Set(others.flatMap(other => cellsFor(other.actorId, other.point)));
    return moving.every(({ actorId, point, sectionPolygon }) => {
      const actor = state.actors.byId[actorId];
      if (!canUseAnchor(actor, point, sectionPolygon ?? zone.polygon)) return false;
      const cells = cellsFor(actorId, point);
      if (!cells.length || cells.some(cell => occupied.has(cell))) return false;
      cells.forEach(cell => occupied.add(cell));
      return true;
    });
  };
  const reservedCells = ({ actorId, point }: GridPlacement) => cellsFor(actorId, point).length;
  const score = createGridFlexScore(state, zoneId, contactCost, reservedCells);
  const linkScores = new WeakMap<GridPlacement[], ReturnType<typeof scoreFlexEngagementLinks>>();
  const linksFor = (placements: GridPlacement[]) => {
    let links = linkScores.get(placements);
    if (!links) {
      links = scoreFlexEngagementLinks(state, placements);
      linkScores.set(placements, links);
    }
    return links;
  };
  const comparePlans = (a: GridPlacement[], b: GridPlacement[], spacingA = score(a), spacingB = score(b)) =>
    compareSnappedFlexPlans(spacingA, spacingB, linksFor(a), linksFor(b));
  const settle = (attached: GridPlacement[]) => {
    const spread = spreadSnappedFlex(state, zoneId, attached, {
      snap: ({ actorId }, point) => snapToGrid(grid, point, state.actors.byId[actorId].size),
      nearby: ({ actorId }, point) => nearbyAnchors(grid, point, state.actors.byId[actorId].size, 1),
      contactCost, reservedCells,
      centeredFormations: (members, fits) => centeredGridFormations(grid, members, {
        ...fits, sizeOf: actor => state.actors.byId[actor.actorId].size
      }),
      accepts: cellsAreAvailable
    });
    return refineZoneResourceBarPlacement(state, zoneId, spread, {
      candidates: ({ actorId, point }) => nearbyAnchors(grid, point, state.actors.byId[actorId].size, 1)
        .sort((a, b) => pointDistance(a, point) - pointDistance(b, point) || pointOrder(a, b)),
      accepts: (actor, others) => cellsAreAvailable([actor], others),
      ...(zone.layoutStrategy === 'FLEX' ? {
        acceptsLayout: (before: GridPlacement[], after: GridPlacement[]) => comparePlans(after, before) <= GEOMETRY_EPSILON
      } : {})
    });
  };
  const centerClusters = (placements: GridPlacement[]) => {
    const alternatives = fitGridFlexAroundCenterpiece(state, zoneId, placements, {
      reservedCells, score, accepts: cellsAreAvailable, anchors: gridFlexAnchorSamples(state, zone, grid)
    });
    const centered = alternatives.reduce((current, candidate) =>
      comparePlans(candidate, current) < -GEOMETRY_EPSILON ? candidate : current, placements);
    const adjusted = centerGridFlexCenterpiece(state, zoneId, centered, {
      reservedCells, accepts: cellsAreAvailable, score, linksFor,
      nearby: ({ actorId }, point) => nearbyAnchors(grid, point, state.actors.byId[actorId].size, 1)
    });
    return centerGridEngagementIcons(state, zoneId, adjusted, grid, score);
  };
  const engagements = state.engagements.allIds.map(id => state.engagements.byId[id])
    .filter(engagement => engagement.parentZoneId === zoneId);
  const hasAllTokens = (placements: GridPlacement[]) => engagements.every(engagement =>
    engagement.participantIds.every(actorId => placements.some(p => p.actorId === actorId && p.engagementTokenPoint)));

  if (zone.layoutStrategy === 'FLEX') {
    const footprint = (actor: GridPlacement) => ({ ...actor, shape: state.actors.byId[actor.actorId].shape });
    const contacts = (placements: GridPlacement[], gap: number) => {
      const footprints = placements.map(footprint);
      return footprints.reduce((count, actor, index) => count + footprints.slice(index + 1).filter(other =>
        !engagementFootprintsAreSeparate(actor, other, gap)).length, 0);
    };
    const seeded = new Set<string>();
    const finishFlex = (anchors: GridPlacement[]) => {
      const key = anchors.map(({ point }) => anchorKey(point)).join('|');
      if (seeded.has(key)) return undefined;
      seeded.add(key);
      const attached = attachFixedEngagementTokens(state, anchors);
      if (!hasAllTokens(attached) || !settledEngagementsHaveCompleteConnectors(state, attached)) return undefined;
      const placements = settle(attached);
      return { placements, spacing: score(placements) };
    };
    const tryFlex = (borderGap: number, engagementGap?: number, engagementInset?: number) => {
      const choices = gridFlexPlacementChoices(state, zone, actors, grid, borderGap, engagementGap, engagementInset);
      if (choices.some(points => points.length === 0)) return undefined;
      const nearest = choices.map(points => points[0]);
      if (cellsAreAvailable(nearest, []) && !contacts(nearest, ENGAGEMENT_MINIMUM_CLEARANCE)) {
        const settled = finishFlex(nearest);
        if (settled) return settled;
      }
      // Rounding several goals to the same cell need not discard the spread.
      // Place actors with fewer options first, keeping the retry bounded.
      const placed: GridPlacement[] = [];
      for (const points of [...choices].sort((a, b) => a.length - b.length)) {
        const occupiedFootprints = placed.map(footprint);
        const next = points.find(point => {
          const candidate = footprint(point);
          return occupiedFootprints.every(other => engagementFootprintsAreSeparate(
            candidate, other, ENGAGEMENT_SPACIOUS_CLEARANCES[0]
          )) && cellsAreAvailable([point], placed);
        });
        if (!next) return undefined;
        placed.push(next);
      }
      const byId = new Map(placed.map(actor => [actor.actorId, actor]));
      return finishFlex(actors.map(actor => byId.get(actor.id)!));
    };
    const plans = [tryFlex(0, undefined, 0), tryFlex(preferredBorderGap)];
    if (engagements.length) plans.push(tryFlex(0), tryFlex(0, ENGAGEMENT_PREFERRED_CLEARANCE));
    const preferred = plans.reduce((best, candidate) => {
      if (!candidate || !best) return best ?? candidate;
      return comparePlans(candidate.placements, best.placements, candidate.spacing, best.spacing) < -GEOMETRY_EPSILON
        ? candidate : best;
    });
    if (preferred) return { fits: true, placements: centerClusters(preferred.placements) };
  }

  // A small planning footprint obtains layout goals and section partitions. Real token
  // containment is checked below; it must not impose continuous-layout clearance.
  const layout = packPolygonActors({ actors: (split?.actors ?? actors.map(toNestingActor)).map(actor => ({ ...actor, radius: Math.min(actor.radius, 12) })),
    layoutStrategy: zone.layoutStrategy, layoutOrientation: zone.layoutOrientation, polygon: zone.polygon, splitSectionOrder: split?.splitSectionOrder });
  const sections = new Map(layout.splitSections?.map(section => [section.id, section.polygon]));
  const sectionIds = new Map(split?.actors.map(actor => [actor.id, actor.splitSectionId]));
  const goals = new Map(Object.entries(layout.placements));
  for (const engagement of engagements) {
    const members = engagement.participantIds.flatMap(id => state.actors.byId[id]?.currentZoneId === zoneId ? [state.actors.byId[id]] : []);
    if (!members.length) continue;
    const section = sections.get(`engagement-${engagement.id}`) ?? zone.polygon;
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
    const cellCandidates = candidates.map((points, index) => points.map(point => ({
      point,
      // Most roomy layouts accept their preferred anchors. Resolve reservations
      // only when the solver inspects a candidate.
      get cells() { return cellsFor(actors[index].id, point); }
    })));
    positions = assignGridCells(cellCandidates);
  }
  if (!positions) return { fits: false, placements: [] };
  const placements = actors.map((actor, index) => ({ actorId: actor.id, point: positions.get(index)!, radius: getActorRadius(actor),
    ...(sections.get(sectionIds.get(actor.id) ?? '') ? { sectionPolygon: sections.get(sectionIds.get(actor.id) ?? '') } : {}) }));
  const attached = attachFixedEngagementTokens(state, placements);
  if (!hasAllTokens(attached)) return { fits: false, placements: [] };
  const settled = settle(attached);
  return { fits: true, placements: zone.layoutStrategy === 'FLEX' ? centerClusters(settled) : settled };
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
