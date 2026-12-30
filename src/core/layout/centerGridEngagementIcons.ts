import type { EncounterState } from '@core/encounter/types';
import { nearbyAnchors, worldToGrid } from '@core/movement/gridGeometry';
import { isSquareTopology } from '@core/movement/gridProjection';
import type { GridGeometry } from '@core/movement/gridScale';
import { actorAnchorCellCenters, anchorKey, pointOrder } from '@core/movement/gridTopology';
import { footprintFitsPolygon } from './engagementPackingCandidates';
import { getSettledEngagementRouting } from './engagementPackingConnectors';
import { engagementFootprintsAreSeparate } from './engagementFootprintGeometry';
import { ENGAGEMENT_MINIMUM_CLEARANCE, ENGAGEMENT_TOKEN_RADIUS } from './engagementGeometryConstants';
import { engagementIconIsSurrounded, type FlexZonePlacement } from './flexEngagementSpacingCost';
import { compareGridFlexScores, gridFlexIcons, type GridFlexScore } from './flexGridCrowding';
import { distance, GEOMETRY_EPSILON } from './polygonGeometry';
import type { LayoutPoint } from './types';

function middleCells(encounter: EncounterState, grid: GridGeometry, members: readonly FlexZonePlacement[]) {
  const square = isSquareTopology(grid.type);
  const occupied = new Set<string>();
  const candidates = new Map<string, { point: LayoutPoint; local: LayoutPoint; adjacent: Set<{ point: LayoutPoint }> }>();
  const centers = members.map(actor => ({ point: worldToGrid(grid, actor.point) }));
  for (const [index, actor] of members.entries()) {
    const cells = actorAnchorCellCenters(grid, actor.point, encounter.actors.byId[actor.actorId].size);
    for (const cell of cells) {
      occupied.add(anchorKey(cell));
      const localCell = worldToGrid(grid, cell);
      for (const point of nearbyAnchors(grid, cell, 'medium', 1)) {
        const local = worldToGrid(grid, point);
        if (!square && distance(local, localCell) > grid.cellSize + 1e-5) continue;
        const key = anchorKey(point);
        let candidate = candidates.get(key);
        if (!candidate) candidates.set(key, candidate = { point, local, adjacent: new Set() });
        candidate.adjacent.add(centers[index]);
      }
    }
  }

  const middle = [...candidates.entries()].flatMap(([key, { point, local, adjacent }]) => {
    if (occupied.has(key) || adjacent.size < 3) return [];
    // In lattice space no open semicircle may contain every nearby member.
    // An exact half turn is valid, as in a T with one side open.
    if (!engagementIconIsSurrounded(local, [...adjacent])) return [];
    const spread = centers.reduce((sum, actor) => sum + (actor.point.x - local.x) ** 2 + (actor.point.y - local.y) ** 2, 0);
    return [{ point, neighbors: adjacent.size, spread }];
  });
  return middle.sort((a, b) => b.neighbors - a.neighbors || a.spread - b.spread || pointOrder(a.point, b.point))
    .map(candidate => candidate.point);
}

/** Derive the icon anchor from the settled participants before using any off-grid offset. */
export function centerGridEngagementIcons(
  encounter: EncounterState, zoneId: string, placements: FlexZonePlacement[], grid: GridGeometry,
  score: (actors: readonly FlexZonePlacement[]) => GridFlexScore
): FlexZonePlacement[] {
  const groups = encounter.engagements.allIds.map(id => encounter.engagements.byId[id]).filter(group =>
    group.parentZoneId === zoneId && group.layoutStrategy === 'FLEX' && group.participantIds.length >= 3);
  if (!groups.length) return placements;
  const polygon = encounter.zones.byId[zoneId].polygon;
  const byId = new Map(placements.map(actor => [actor.actorId, actor]));
  let current = placements;
  for (const group of groups) {
    const ids = new Set(group.participantIds);
    const members = group.participantIds.flatMap(id => byId.get(id) ?? []);
    const original = members[0]?.engagementTokenPoint;
    if (!original || members.length !== group.participantIds.length) continue;
    const centers = middleCells(encounter, grid, members);
    if (!centers.length) continue;
    const obstacles = [
      ...current.map(actor => ({ ...actor, shape: encounter.actors.byId[actor.actorId].shape })),
      ...gridFlexIcons(current.filter(actor => !ids.has(actor.actorId)))
    ];
    const spacing = score(current);
    let before: ReturnType<typeof getSettledEngagementRouting> | undefined;
    for (const center of centers) {
      if (distance(center, original) <= GEOMETRY_EPSILON) break;
      const footprint = { point: center, radius: ENGAGEMENT_TOKEN_RADIUS };
      if (!footprintFitsPolygon(center, footprint.radius, polygon, ENGAGEMENT_MINIMUM_CLEARANCE) ||
          obstacles.some(other => !engagementFootprintsAreSeparate(footprint, other, ENGAGEMENT_MINIMUM_CLEARANCE))) continue;

      const candidate = current.map(actor => ids.has(actor.actorId) ? { ...actor, engagementTokenPoint: center } : actor);
      const centered = score(candidate);
      if (compareGridFlexScores(centered, spacing, 2) > 0 || (centered[12] ?? 0) > (spacing[12] ?? 0) + GEOMETRY_EPSILON) continue;
      const after = getSettledEngagementRouting(encounter, candidate);
      if (!after.complete) continue;
      before ??= getSettledEngagementRouting(encounter, current);
      const branches = (links: (typeof after.connectorsByEngagementId)[string]) => links?.filter(link => link.viaActorId).length ?? 0;
      const priorLinks = before.connectorsByEngagementId;
      if (before.complete && Object.entries(after.connectorsByEngagementId).some(([id, links]) =>
        branches(links) > branches(priorLinks[id]))) continue;
      current = candidate;
      break;
    }
  }
  return current;
}
