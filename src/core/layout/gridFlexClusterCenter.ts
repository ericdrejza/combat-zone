import type { EncounterState } from '@core/encounter/types';
import { resolveGridGeometry } from '@core/movement/gridScale';
import { actorAnchorCellCenters } from '@core/movement/gridTopology';
import { polygonCentroid } from '@core/movement/zoneMembership';
import type { FlexZonePlacement } from './flexEngagementSpacingCost';
import { distance } from './polygonGeometry';

export type ReservedCellCount = (actor: FlexZonePlacement) => number;

/** Engagements and loose actors use the same stable order when cell counts tie. */
export function gridFlexClusters(encounter: EncounterState, zoneId: string): string[][] {
  const clusters = encounter.engagements.allIds.flatMap(id => {
    const group = encounter.engagements.byId[id];
    return group.parentZoneId === zoneId ? [group.participantIds] : [];
  });
  const engaged = new Set(clusters.flat());
  for (const id of encounter.actors.allIds) {
    if (!engaged.has(id) && encounter.actors.byId[id].currentZoneId === zoneId) clusters.push([id]);
  }

  return clusters;
}

export function largestGridFlexCluster(clusters: readonly string[][], cellCount: (id: string) => number): string[] {
  let largest: string[] = [], largestSize = 0;
  for (const cluster of clusters) {
    const size = cluster.reduce((sum, id) => sum + cellCount(id), 0);
    if (size <= largestSize) continue;
    largest = cluster;
    largestSize = size;
  }
  return largest;
}

/** Center the cluster that occupies the most actor cells on the current grid. */
export function createGridFlexCenterCost(
  encounter: EncounterState, zoneId: string, reservedCells?: ReservedCellCount
): (actors: ReadonlyMap<string, FlexZonePlacement>) => number {
  const zoneCenter = polygonCentroid(encounter.zones.byId[zoneId].polygon);
  const grid = resolveGridGeometry(encounter.grid);
  const count = reservedCells ?? (actor =>
    actorAnchorCellCenters(grid, actor.point, encounter.actors.byId[actor.actorId].size).length);
  const clusters = gridFlexClusters(encounter, zoneId);
  return actors => {
    const weights = new Map([...actors].map(([id, actor]) => [id, Math.max(1, count(actor))]));
    const largest = largestGridFlexCluster(clusters, id => weights.get(id) ?? 0);
    let cells = 0, x = 0, y = 0;
    for (const id of largest) {
      const actor = actors.get(id);
      if (!actor) continue;
      const weight = weights.get(id)!;
      cells += weight;
      x += weight * actor.point.x;
      y += weight * actor.point.y;
    }
    return cells ? distance(zoneCenter, { x: x / cells, y: y / cells }) / grid.cellSize : 0;
  };
}
