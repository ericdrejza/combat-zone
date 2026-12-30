import type { EncounterState } from '@core/encounter/types';
import { actorFootprintShape } from '@entities/actor/actorFootprintShape';
import { actorLayoutFaction } from '@entities/actor/actorLayoutFaction';
import { GRID_SPACING } from '@core/movement/gridScale';
import type { GridContactCost } from '@core/movement/gridFlexContactCost';
import { ENGAGEMENT_PREFERRED_CLEARANCE, ENGAGEMENT_SPACIOUS_CLEARANCES, ENGAGEMENT_TOKEN_RADIUS } from './engagementGeometryConstants';
import { compareCenteredFormations, compareEngagementLinkScores, ENGAGEMENT_SYMMETRY_WEIGHT, type EngagementLinkScore, type FlexZonePlacement } from './flexEngagementSpacingCost';
import { distance, GEOMETRY_EPSILON } from './polygonGeometry';
import type { LayoutPoint } from './types';
import { createGridFlexCenterCost, type ReservedCellCount } from './gridFlexClusterCenter';

export type GridFlexScore = readonly [
  sideContacts: number, cornerContacts: number, iconAffiliation: number,
  isolatedParticipantGap: number, vertexBalance: number, actorAffiliation: number,
  outsideIconRing: number, clusterClearance: number,
  mixedFactionSides: number, mixedFactionCorners: number,
  centerDistance: number, pairStretch: number, iconCrowding?: number
];

// Icon clearance applies when choosing an icon position, rather than when ranking actor anchors.
const GRID_FLEX_ANCHOR_PRIORITY_COUNT = 12;

export function compareGridFlexScores(a: GridFlexScore, b: GridFlexScore, through = GRID_FLEX_ANCHOR_PRIORITY_COUNT): number {
  for (let index = 0; index < through; index++) {
    const delta = (a[index] ?? 0) - (b[index] ?? 0);
    if (Math.abs(delta) > GEOMETRY_EPSILON) return delta;
  }
  return 0;
}

const GRID_FLEX_AFFILIATION_PRIORITY_COUNT = 3;

function compareClusterSpacing(a: GridFlexScore, b: GridFlexScore): number {
  const clearance = a[7] - b[7];
  return (Math.abs(clearance) > GEOMETRY_EPSILON ? clearance : 0) || a[6] - b[6];
}

function compareFactionContacts(a: GridFlexScore, b: GridFlexScore): number {
  return a[8] - b[8] || a[9] - b[9];
}

function compareCenterRegion(a: GridFlexScore, b: GridFlexScore): number {
  const delta = Math.max(0, a[10] - 1) - Math.max(0, b[10] - 1);
  return Math.abs(delta) > GEOMETRY_EPSILON ? delta : 0;
}

function compareClusterCenter(a: GridFlexScore, b: GridFlexScore): number {
  const delta = a[10] - b[10];
  return Math.abs(delta) > GEOMETRY_EPSILON ? delta : 0;
}

function comparePairStretch(a: GridFlexScore, b: GridFlexScore): number {
  const delta = a[11] - b[11];
  return Math.abs(delta) > GEOMETRY_EPSILON ? delta : 0;
}

/** Allow half a cell of rounding slack across the two preferred spokes. */
export function preferredGridPairSpan(a: FlexZonePlacement, b: FlexZonePlacement): number {
  return a.radius + b.radius + 2 * (ENGAGEMENT_TOKEN_RADIUS + ENGAGEMENT_PREFERRED_CLEARANCE) + GRID_SPACING / 2;
}

export function compareGridFlexCandidates(a: GridFlexScore, b: GridFlexScore): number {
  return compareGridFlexScores(a, b, 1) || comparePairStretch(a, b) || compareCenterRegion(a, b) ||
    compareGridFlexScores(a, b, GRID_FLEX_AFFILIATION_PRIORITY_COUNT) ||
    compareClusterCenter(a, b) || compareClusterSpacing(a, b) || compareFactionContacts(a, b) || compareGridFlexScores(a, b);
}

function compareSnappedFlexStructure(
  a: GridFlexScore, b: GridFlexScore, aLinks: EngagementLinkScore, bLinks: EngagementLinkScore
): number {
  const sides = compareGridFlexScores(a, b, 1);
  if (!aLinks.formationCount || !bLinks.formationCount) return sides;
  const branches = aLinks.formationBranches - bLinks.formationBranches;
  const outside = aLinks.outsideFormations - bLinks.outsideFormations;
  if (branches || sides || outside || aLinks.formationBranches || aLinks.outsideFormations) {
    return branches || sides || outside;
  }
  // A direct and centered layout should still keep every member near a teammate.
  const [, , , aGap] = a;
  const [, , , bGap] = b;
  return aGap - bGap;
}

export function compareSnappedFlexPlans(
  a: GridFlexScore, b: GridFlexScore, aLinks: EngagementLinkScore, bLinks: EngagementLinkScore,
  spacingOrder = compareGridFlexScores(a, b), nearbyParticipantOrder = 0
): number {
  const shortfall = aLinks.formationShortfall - bLinks.formationShortfall;
  const localOrder = nearbyParticipantOrder && (compareGridFlexScores(a, b, GRID_FLEX_AFFILIATION_PRIORITY_COUNT) || nearbyParticipantOrder);
  return compareSnappedFlexStructure(a, b, aLinks, bLinks) || comparePairStretch(a, b) || localOrder || compareCenterRegion(a, b) ||
    compareGridFlexScores(a, b, GRID_FLEX_AFFILIATION_PRIORITY_COUNT) ||
    (Math.abs(shortfall) > GEOMETRY_EPSILON ? shortfall : 0) ||
    compareClusterCenter(a, b) || compareClusterSpacing(a, b) || compareFactionContacts(a, b) ||
    (spacingOrder && (spacingOrder + ENGAGEMENT_SYMMETRY_WEIGHT * (aLinks.symmetry - bLinks.symmetry))) ||
    compareEngagementLinkScores(aLinks, bLinks);
}

/** Once anchors are fixed, keep clearance and balanced spokes ahead of small icon shifts. */
export function compareSnappedFlexIconPlans(
  a: GridFlexScore, b: GridFlexScore, aLinks: EngagementLinkScore, bLinks: EngagementLinkScore
): number {
  const crowding = (a[12] ?? 0) - (b[12] ?? 0);
  return compareSnappedFlexStructure(a, b, aLinks, bLinks) || comparePairStretch(a, b) ||
    compareGridFlexScores(a, b, GRID_FLEX_AFFILIATION_PRIORITY_COUNT) ||
    (Math.abs(crowding) > GEOMETRY_EPSILON ? crowding : 0) ||
    compareEngagementLinkScores(aLinks, bLinks) || compareSnappedFlexPlans(a, b, aLinks, bLinks);
}

const closerCost = (preferred: number, unrelated: number): number =>
  preferred < unrelated ? 0 : 1 + (preferred - unrelated) / Math.max(preferred, 1);

/** A later spacing preference cannot trade away a higher-priority improvement. */
export function createGridFlexScore(
  encounter: EncounterState, zoneId: string, contact: GridContactCost, reservedCells?: ReservedCellCount
): (actors: readonly FlexZonePlacement[]) => GridFlexScore {
  const polygon = encounter.zones.byId[zoneId].polygon;
  const groups = encounter.engagements.allIds.map(id => encounter.engagements.byId[id])
    .filter(group => group.parentZoneId === zoneId);
  const flexible = groups.filter(group => group.layoutStrategy === 'FLEX');
  const pairs = flexible.filter(group => group.participantIds.length === 2);
  const centerCost = createGridFlexCenterCost(encounter, zoneId, reservedCells);
  const compactIds = new Set(flexible.filter(group => group.participantIds.length >= 3).flatMap(group => group.participantIds));
  const factions = new Map(flexible.flatMap(group => group.participantIds.flatMap(id => {
    const actor = encounter.actors.byId[id];
    return actor ? [[id, actorLayoutFaction(actor.layoutGroup)] as const] : [];
  })));
  const rectangles = new Set(encounter.actors.allIds.filter(id =>
    actorFootprintShape(encounter.actors.byId[id].shape) === 'rectangle'));
  const groupByActor = new Map(groups.flatMap(group => group.participantIds.map(id => [id, group.id] as const)));
  function areRelated(a: string, b: string) {
    const group = groupByActor.get(a);
    return group !== undefined && groupByActor.get(b) === group;
  }

  const vertexDistances = new WeakMap<LayoutPoint, number>();
  const vertexDistance = (point: LayoutPoint) => {
    let nearest = vertexDistances.get(point);
    if (nearest === undefined) {
      nearest = polygon.reduce((best, vertex) => Math.min(best, distance(point, vertex)), Infinity);
      vertexDistances.set(point, nearest);
    }
    return nearest;
  };

  return actors => {
    const byId = new Map(actors.map(actor => [actor.actorId, actor]));
    const pairStretch = pairs.reduce((cost, group) => {
      const a = byId.get(group.participantIds[0]), b = byId.get(group.participantIds[1]);
      const icon = a?.engagementTokenPoint;
      if (!a || !b || !icon) return cost;
      const spokeLength = distance(icon, a.point) + distance(icon, b.point);
      return cost + Math.max(0, spokeLength - preferredGridPairSpan(a, b));
    }, 0);
    const icons = groups.flatMap(group => {
      const point = byId.get(group.participantIds[0])?.engagementTokenPoint;
      return point ? [{ groupId: group.id, point, closestOutsider: Infinity }] : [];
    });
    const iconByGroup = new Map(icons.map(icon => [icon.groupId, icon]));
    const nearestUnrelated = actors.map(() => Infinity);
    const nearestRelated = actors.map(() => Infinity);
    const hasRelatedNeighbor = actors.map(() => false);
    const nearestByCluster = new Map<string | FlexZonePlacement, number>();
    const clusterOf = (actor: FlexZonePlacement) => groupByActor.get(actor.actorId) ?? actor;
    function recordClusterGap(a: string | FlexZonePlacement, b: string | FlexZonePlacement, gap: number) {
      nearestByCluster.set(a, Math.min(nearestByCluster.get(a) ?? Infinity, gap));
      nearestByCluster.set(b, Math.min(nearestByCluster.get(b) ?? Infinity, gap));
    }
    let sides = 0, corners = 0, mixedSides = 0, mixedCorners = 0, iconCrowding = 0;
    function countContact(actor: FlexZonePlacement, other: Parameters<GridContactCost>[1]) {
      const kind = contact(actor, other);
      sides += Number(kind === 2);
      corners += Number(kind === 1);
    }
    for (const [i, actor] of actors.entries()) {
      for (let j = i + 1; j < actors.length; j++) {
        const other = actors[j];
        const gap = distance(actor.point, other.point);
        const related = areRelated(actor.actorId, other.actorId);
        const nearest = related ? nearestRelated : nearestUnrelated;
        nearest[i] = Math.min(nearest[i], gap);
        nearest[j] = Math.min(nearest[j], gap);
        if (!related) {
          countContact(actor, other);
          recordClusterGap(clusterOf(actor), clusterOf(other), gap - actor.radius - other.radius);
        } else if (factions.has(actor.actorId)) {
          const kind = contact(actor, other);
          if (kind && compactIds.has(actor.actorId)) {
            hasRelatedNeighbor[i] = true;
            hasRelatedNeighbor[j] = true;
          }
          if (factions.get(actor.actorId) !== factions.get(other.actorId)) {
            mixedSides += Number(kind === 2);
            mixedCorners += Number(kind === 1);
          }
        }
      }
      for (const icon of icons) {
        if (icon.groupId === groupByActor.get(actor.actorId)) continue;
        countContact(actor, icon);
        const centerGap = distance(actor.point, icon.point);
        icon.closestOutsider = Math.min(icon.closestOutsider, centerGap);
        const footprintGap = rectangles.has(actor.actorId)
          ? Math.hypot(Math.max(0, Math.abs(actor.point.x - icon.point.x) - actor.radius),
            Math.max(0, Math.abs(actor.point.y - icon.point.y) - actor.radius))
          : centerGap - actor.radius;
        iconCrowding += Math.max(0, ENGAGEMENT_SPACIOUS_CLEARANCES[0] + ENGAGEMENT_TOKEN_RADIUS - footprintGap);
      }
    }
    let iconAffiliation = 0, participantGap = 0, vertexBalance = 0, actorAffiliation = 0;
    let outsideIconRing = 0;
    for (const [i, actor] of actors.entries()) {
      const neighbor = Math.min(nearestUnrelated[i], nearestRelated[i]);
      if (Number.isFinite(neighbor)) {
        const vertex = vertexDistance(actor.point);
        vertexBalance += ((vertex - neighbor) / Math.max(vertex + neighbor, 1)) ** 2;
      }
      const icon = actor.engagementTokenPoint;
      if (!icon) continue;
      const iconDistance = distance(actor.point, icon);
      if (compactIds.has(actor.actorId) && !contact(actor, { point: icon })) outsideIconRing++;
      iconAffiliation += closerCost(iconDistance, nearestUnrelated[i]);
      const group = groupByActor.get(actor.actorId);
      const closestOutsider = group === undefined ? Infinity : iconByGroup.get(group)?.closestOutsider ?? Infinity;
      iconAffiliation += closerCost(iconDistance, closestOutsider);
      if (Number.isFinite(nearestRelated[i])) {
        actorAffiliation += closerCost(nearestRelated[i], nearestUnrelated[i]);
        if (compactIds.has(actor.actorId) && !hasRelatedNeighbor[i]) participantGap += nearestRelated[i];
      }
    }
    // Weight close neighbors most and give each engagement the same weight as a loose actor.
    const clusterClearance = [...nearestByCluster.values()].reduce((sum, gap) => sum + 1 / Math.max(gap, 1), 0);
    return [sides, corners, iconAffiliation, participantGap, vertexBalance / Math.max(actors.length, 1),
      actorAffiliation, outsideIconRing, clusterClearance, mixedSides, mixedCorners, centerCost(byId), pairStretch, iconCrowding];
  };
}

/** Settled placements share one icon position per Engagement. */
export function gridFlexIcons(actors: readonly FlexZonePlacement[]) {
  const tokens = new Map<string, LayoutPoint>();
  for (const { engagementTokenPoint: point } of actors) {
    if (point) tokens.set(`${point.x}:${point.y}`, point);
  }
  return [...tokens.values()].map(point => ({ point, radius: ENGAGEMENT_TOKEN_RADIUS }));
}
