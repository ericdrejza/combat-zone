import type { FlexZonePlacement } from '@core/layout/flexEngagementSpacingCost';
import { engagementFootprintsAreSeparate } from '@core/layout/engagementFootprintGeometry';
import { ENGAGEMENT_MINIMUM_CLEARANCE, ENGAGEMENT_PREFERRED_CLEARANCE, ENGAGEMENT_TOKEN_RADIUS } from '@core/layout/engagementGeometryConstants';
import { distance } from '@core/layout/polygonGeometry';
import type { LayoutPoint } from '@core/layout/types';
import type { ActorSize } from '@entities/actor/types';
import { gridAngle, nearbyAnchors } from './gridGeometry';
import type { GridGeometry } from './gridScale';
import { actorAnchorCellCenters, anchorKey } from './gridTopology';

type FormationConstraints = {
  sizeOf: (actor: FlexZonePlacement) => ActorSize;
  actorFits: (actor: FlexZonePlacement) => boolean;
  iconFits: (point: LayoutPoint) => boolean;
};

const fullTurn = 2 * Math.PI;

/** Fill distinct directions around an icon, widening the search for large footprints and groups. */
export function centeredGridFormations(
  grid: GridGeometry, members: readonly FlexZonePlacement[], { sizeOf, actorFits, iconFits }: FormationConstraints
): FlexZonePlacement[][] {
  const token = members[0]?.engagementTokenPoint;
  if (!token || members.length < 2) return [];
  const centroid = members.reduce((center, actor) => ({
    x: center.x + actor.point.x / members.length,
    y: center.y + actor.point.y / members.length
  }), { x: 0, y: 0 });
  const centers = new Map([token, centroid].flatMap(point => nearbyAnchors(grid, point, 'medium', 1))
    .filter(iconFits).map(point => [anchorKey(point), point]));
  const largest = Math.max(...members.map(actor => actor.radius));
  const idealRadius = largest + ENGAGEMENT_TOKEN_RADIUS + ENGAGEMENT_PREFERRED_CLEARANCE;
  const supportingRadius = (largest * 2 + ENGAGEMENT_MINIMUM_CLEARANCE) / (2 * Math.sin(Math.PI / members.length));
  const ring = Math.max(grid.cellSize, idealRadius, supportingRadius);
  const actorOrder = [...members].sort((a, b) => b.radius - a.radius);
  const formations: FlexZonePlacement[][] = [];
  const cellCache = new Map<string, string[]>();
  const cells = (size: ActorSize, point: LayoutPoint) => {
    const key = `${size}:${anchorKey(point)}`;
    let reserved = cellCache.get(key);
    if (!reserved) {
      reserved = actorAnchorCellCenters(grid, point, size).map(anchorKey);
      cellCache.set(key, reserved);
    }
    return reserved;
  };
  for (const center of centers.values()) {
    const icon = { point: center, radius: ENGAGEMENT_TOKEN_RADIUS };
    const choicesBySize = new Map<ActorSize, LayoutPoint[]>();
    const seen = new Set<string>();
    for (const radius of [grid.cellSize, ring, ring + grid.cellSize / 2]) {
      for (let turn = 0; turn < 8; turn++) {
        const firstAngle = gridAngle(grid) + turn * fullTurn / 8;
        const targets = members.map((_, index) => {
          const angle = firstAngle + index * fullTurn / members.length;
          return { x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle) };
        });
        const placed: FlexZonePlacement[] = [];
        const used = new Set<number>();
        const reserved = new Set<string>();
        choicesBySize.clear();
        for (const actor of actorOrder) {
          const size = sizeOf(actor);
          let anchors = choicesBySize.get(size);
          if (!anchors) {
            anchors = [...new Map(targets.flatMap(target => nearbyAnchors(grid, target, size, 1))
              .map(point => [anchorKey(point), point])).values()];
            choicesBySize.set(size, anchors);
          }
          let best: { placement: FlexZonePlacement; slot: number; cost: number; cells: string[] } | undefined;
          for (const point of anchors) {
            const placement = { ...actor, point, engagementTokenPoint: center };
            if (!actorFits(placement) || !engagementFootprintsAreSeparate(placement, icon, ENGAGEMENT_MINIMUM_CLEARANCE) ||
                !placed.every(other => engagementFootprintsAreSeparate(placement, other, ENGAGEMENT_MINIMUM_CLEARANCE))) continue;
            const occupation = cells(size, point);
            if (!occupation.length || occupation.some(key => reserved.has(key))) continue;
            for (const [slot, target] of targets.entries()) {
              if (used.has(slot)) continue;
              const cost = distance(point, target) + distance(point, actor.point) * 0.001;
              if (!best || cost < best.cost) best = { placement, slot, cost, cells: occupation };
            }
          }
          if (!best) break;
          placed.push(best.placement);
          used.add(best.slot);
          best.cells.forEach(key => reserved.add(key));
        }
        if (placed.length !== members.length) continue;
        const key = placed.map(actor => anchorKey(actor.point)).sort().join(';');
        if (seen.has(key)) continue;
        seen.add(key);
        formations.push(placed);
      }
    }
  }
  return formations;
}
