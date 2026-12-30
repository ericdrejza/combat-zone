import type { EncounterState } from '@core/encounter/types';
import { footprintFitsPolygon } from '@core/layout/engagementPackingCandidates';
import { scoreFlexEngagementLinks } from '@core/layout/flexEngagementSpacingCost';
import { centerGridEngagementIcons } from '@core/layout/centerGridEngagementIcons';
import { centerGridFlexCenterpiece, fitGridFlexAroundCenterpiece } from '@core/layout/fitGridFlexAroundCenterpiece';
import { compareSnappedFlexPlans, type GridFlexScore } from '@core/layout/flexGridCrowding';
import { distance, GEOMETRY_EPSILON } from '@core/layout/polygonGeometry';
import type { LayoutPoint } from '@core/layout/types';
import { gridFlexAnchorSamples } from './gridFlexGoals';
import { footprintFits, nearbyAnchors, snapToGrid } from './gridGeometry';
import type { GridGeometry } from './gridScale';
import type { GridPlacement } from './gridZonePacking';

/** Apply the same centerpiece preference after a local membership repair. */
export function centerRepairedGridFlex(
  encounter: EncounterState, zoneId: string, placements: GridPlacement[], grid: GridGeometry,
  cells: (actor: GridPlacement) => string[], score: (actors: readonly GridPlacement[]) => GridFlexScore
): GridPlacement[] {
  const polygon = encounter.zones.byId[zoneId].polygon;
  const sizeOf = ({ actorId }: GridPlacement) => encounter.actors.byId[actorId].size;
  const constraints = {
    reservedCells: (actor: GridPlacement) => cells(actor).length,
    score,
    linksFor: (actors: GridPlacement[]) => scoreFlexEngagementLinks(encounter, actors),
    nearby: (actor: GridPlacement, point: LayoutPoint) => nearbyAnchors(grid, point, sizeOf(actor), 1),
    accepts: (moved: readonly GridPlacement[], others: readonly GridPlacement[]) => {
      const used = new Set(others.flatMap(cells));
      return moved.every(actor => {
        const entity = encounter.actors.byId[actor.actorId];
        const reserved = cells(actor);
        if (!reserved.length || reserved.some(cell => used.has(cell)) ||
            !footprintFits(actor.point, actor.radius, encounter.canvasSize) ||
            !footprintFitsPolygon(actor.point, actor.radius, polygon, 0, entity.shape) ||
            distance(actor.point, snapToGrid(grid, actor.point, entity.size)) > 1e-5) return false;
        reserved.forEach(cell => used.add(cell));
        return true;
      });
    }
  };
  const nearby = centerGridFlexCenterpiece(encounter, zoneId, placements, constraints);
  if (score(nearby)[10] <= 1) return centerGridEngagementIcons(encounter, zoneId, nearby, grid, score);

  // When a neighboring item blocks the centerpiece, try fitting the other
  // clusters around it, with the same bounded search used by full packing.
  const candidates = fitGridFlexAroundCenterpiece(encounter, zoneId, nearby, {
    ...constraints,
    anchors: gridFlexAnchorSamples(encounter, encounter.zones.byId[zoneId], grid)
  });
  const centered = candidates.reduce((best, candidate) =>
    compareSnappedFlexPlans(score(candidate), score(best), constraints.linksFor(candidate), constraints.linksFor(best)) < -GEOMETRY_EPSILON
      ? candidate : best, nearby);
  const adjusted = centered === nearby ? nearby : centerGridFlexCenterpiece(encounter, zoneId, centered, constraints);
  return centerGridEngagementIcons(encounter, zoneId, adjusted, grid, score);
}
