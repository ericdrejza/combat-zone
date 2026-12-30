import type { EncounterState } from '@core/encounter/types';
import { settledEngagementsHaveCompleteConnectors } from './engagementPackingConnectors';
import { ENGAGEMENT_MINIMUM_CLEARANCE, ENGAGEMENT_TOKEN_RADIUS } from './engagementGeometryConstants';
import { footprintFitsPolygon } from './engagementPackingCandidates';
import { engagementFootprintsAreSeparate } from './engagementFootprintGeometry';
import type { EngagementLinkScore, FlexZonePlacement } from './flexEngagementSpacingCost';
import { compareGridFlexCandidates, compareGridFlexScores, gridFlexIcons, type GridFlexScore } from './flexGridCrowding';
import { gridFlexClusters, largestGridFlexCluster, type ReservedCellCount } from './gridFlexClusterCenter';
import { polygonCentroid } from '@core/movement/zoneMembership';
import { distance, GEOMETRY_EPSILON } from './polygonGeometry';
import type { LayoutPoint } from './types';

type Constraints = {
  reservedCells: ReservedCellCount;
  score: (actors: readonly FlexZonePlacement[]) => GridFlexScore;
  accepts: (actors: readonly FlexZonePlacement[], others: readonly FlexZonePlacement[]) => boolean;
  anchors: (actor: FlexZonePlacement) => LayoutPoint[];
};

const BEAM_WIDTH = 16;

/** Relocate whole clusters when the main cluster cannot reach the center by itself. */
export function fitGridFlexAroundCenterpiece(
  encounter: EncounterState, zoneId: string, placements: FlexZonePlacement[], grid: Constraints
): FlexZonePlacement[][] {
  const original = grid.score(placements);
  if (original[10] <= 1 || !settledEngagementsHaveCompleteConnectors(encounter, placements)) return [];
  const clusters = gridFlexClusters(encounter, zoneId);
  if (clusters.length < 2) return [];
  const byId = new Map(placements.map(actor => [actor.actorId, { ...actor, shape: encounter.actors.byId[actor.actorId].shape }]));
  const count = (id: string) => byId.has(id) ? grid.reservedCells(byId.get(id)!) : 0;
  const main = largestGridFlexCluster(clusters, count);
  const polygon = encounter.zones.byId[zoneId].polygon;
  const minimum = ENGAGEMENT_MINIMUM_CLEARANCE;
  let ranked = [{ actors: [] as FlexZonePlacement[], score: grid.score([]) }];
  for (const cluster of [main, ...clusters.filter(ids => ids !== main)]) {
    const members = cluster.flatMap(id => byId.get(id) ?? []);
    if (!members.length) continue;
    const anchor = members[0].point;
    const options = grid.anchors(members[0]).flatMap(target => {
      const shift = (point: LayoutPoint) => ({ x: point.x + target.x - anchor.x, y: point.y + target.y - anchor.y });
      const moved = members.map(actor => ({
        ...actor, point: shift(actor.point),
        ...(actor.engagementTokenPoint ? { engagementTokenPoint: shift(actor.engagementTokenPoint) } : {})
      }));
      const icons = gridFlexIcons(moved);
      if (!moved.every(actor => footprintFitsPolygon(actor.point, actor.radius, polygon, 0, actor.shape)) ||
          !icons.every(icon => footprintFitsPolygon(icon.point, ENGAGEMENT_TOKEN_RADIUS, polygon, minimum)) ||
          !grid.accepts(moved, [])) return [];
      return [{ moved, footprints: [...moved, ...icons] }];
    });
    ranked = ranked.flatMap(({ actors }) => {
      const occupied = [...actors, ...gridFlexIcons(actors)];
      return options.flatMap(({ moved, footprints }) => {
        if (!footprints.every(item => occupied.every(other => engagementFootprintsAreSeparate(item, other, minimum))) ||
            !grid.accepts(moved, actors)) return [];
        const next = [...actors, ...moved];
        return [{ actors: next, score: grid.score(next) }];
      });
    }).sort((a, b) => compareGridFlexCandidates(a.score, b.score)).slice(0, BEAM_WIDTH);
    if (!ranked.length) return [];
  }
  return ranked.filter(({ score, actors }) => score[10] < original[10] &&
    settledEngagementsHaveCompleteConnectors(encounter, actors)).map(({ actors }) => {
    const movedById = new Map(actors.map(actor => [actor.actorId, actor]));
    return placements.map(actor => {
      const { point, engagementTokenPoint } = movedById.get(actor.actorId)!;
      return { ...actor, point, ...(engagementTokenPoint ? { engagementTokenPoint } : {}) };
    });
  });
}

function gridFlexCenterpieceCandidates(
  encounter: EncounterState, zoneId: string, placements: FlexZonePlacement[],
  grid: Pick<Constraints, 'reservedCells' | 'accepts'> & {
    nearby: (actor: FlexZonePlacement, point: LayoutPoint) => LayoutPoint[];
  }
): FlexZonePlacement[][] {
  const byId = new Map(placements.map(actor => [actor.actorId, { ...actor, shape: encounter.actors.byId[actor.actorId].shape }]));
  const cluster = largestGridFlexCluster(gridFlexClusters(encounter, zoneId), id => {
    const actor = byId.get(id);
    return actor ? grid.reservedCells(actor) : 0;
  });
  const anchor = byId.get(cluster[0]);
  if (!anchor || cluster.some(id => !byId.has(id))) return [];
  const icon = anchor.engagementTokenPoint;
  if (!icon && cluster.length > 1) return [];
  const origin = icon ?? anchor.point;

  const polygon = encounter.zones.byId[zoneId].polygon;
  const center = polygonCentroid(polygon);
  const originalDistance = distance(center, origin);
  if (originalDistance <= GEOMETRY_EPSILON) return [];
  const members = new Set(cluster);
  const others = [...byId.values()].filter(actor => !members.has(actor.actorId));
  const obstacles = [...others, ...gridFlexIcons(others)];
  const target = { x: anchor.point.x + center.x - origin.x, y: anchor.point.y + center.y - origin.y };
  const anchors = [anchor.point, ...grid.nearby(anchor, target).filter(point => distance(point, anchor.point) > GEOMETRY_EPSILON)];
  const candidates = anchors.flatMap(point => {
    const shift = (from: LayoutPoint) => ({ x: from.x + point.x - anchor.point.x, y: from.y + point.y - anchor.point.y });
    const moved = cluster.map(id => {
      const actor = byId.get(id)!;
      return { ...actor, point: shift(actor.point) };
    });
    const travel = distance(point, anchor.point);
    if (travel > GEOMETRY_EPSILON && (!grid.accepts(moved, others) || moved.some(actor =>
      obstacles.some(other => !engagementFootprintsAreSeparate(actor, other, ENGAGEMENT_MINIMUM_CLEARANCE))))) return [];

    if (!icon) {
      const error = distance(point, center);
      if (error >= originalDistance - GEOMETRY_EPSILON) return [];
      return [{ error, travel, placements: placements.map(actor => actor.actorId === anchor.actorId ? moved[0] : actor) }];
    }

    // The icon can use the exact Zone center or sub-cell positions along the way.
    const iconTargets = travel <= GEOMETRY_EPSILON ? Array.from({ length: 8 }, (_, index) => {
      const fraction = index / 8;
      return { x: center.x + (icon.x - center.x) * fraction, y: center.y + (icon.y - center.y) * fraction };
    }) : [center, shift(icon)];
    return iconTargets.flatMap(engagementTokenPoint => {
      const error = distance(center, engagementTokenPoint);
      const footprint = { point: engagementTokenPoint, radius: ENGAGEMENT_TOKEN_RADIUS };
      if (error >= originalDistance - GEOMETRY_EPSILON ||
          !footprintFitsPolygon(engagementTokenPoint, footprint.radius, polygon, ENGAGEMENT_MINIMUM_CLEARANCE) ||
          [...moved, ...obstacles].some(other => !engagementFootprintsAreSeparate(footprint, other, ENGAGEMENT_MINIMUM_CLEARANCE))) return [];
      const fitted = new Map(moved.map(actor => [actor.actorId, { ...actor, engagementTokenPoint }]));
      return [{ error, travel, placements: placements.map(actor => fitted.get(actor.actorId) ?? actor) }];
    });
  });
  return candidates.sort((a, b) => a.error - b.error || a.travel - b.travel).map(candidate => candidate.placements);
}

/** Bring the centerpiece toward the Zone's centroid while keeping its formation and clearance. */
export function centerGridFlexCenterpiece(
  encounter: EncounterState, zoneId: string, placements: FlexZonePlacement[],
  grid: Pick<Constraints, 'reservedCells' | 'accepts' | 'score'> & {
    nearby: (actor: FlexZonePlacement, point: LayoutPoint) => LayoutPoint[];
    linksFor: (actors: FlexZonePlacement[]) => EngagementLinkScore;
  }
): FlexZonePlacement[] {
  const candidates = gridFlexCenterpieceCandidates(encounter, zoneId, placements, grid);
  if (!candidates.length) return placements;
  const originalLinks = grid.linksFor(placements);
  const originalSpacing = grid.score(placements);
  // These normalized costs allow a small variation in spoke lengths when the
  // icon can get closer to center without making the formation uneven.
  const linkTolerance = 0.015;
  return candidates.find(candidate => {
    const links = grid.linksFor(candidate);
    const spacing = grid.score(candidate);
    return Number.isFinite(links.branches) && links.branches <= originalLinks.branches &&
      links.outsideFormations <= originalLinks.outsideFormations &&
      links.shortfall <= originalLinks.shortfall + GEOMETRY_EPSILON &&
      links.imbalance <= originalLinks.imbalance + linkTolerance && links.length <= originalLinks.length + linkTolerance &&
      compareGridFlexScores(spacing, originalSpacing, 3) <= GEOMETRY_EPSILON &&
      (spacing[12] ?? 0) <= (originalSpacing[12] ?? 0) + GEOMETRY_EPSILON &&
      spacing[6] <= originalSpacing[6] &&
      spacing[11] <= originalSpacing[11] + GEOMETRY_EPSILON;
  }) ?? placements;
}
