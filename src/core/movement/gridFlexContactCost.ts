import type { EncounterState } from '@core/encounter/types';
import type { LayoutPoint } from '@core/layout/types';
import { nearbyAnchors, worldToGrid } from './gridGeometry';
import { isSquareTopology } from './gridProjection';
import type { GridGeometry } from './gridScale';
import { actorAnchorCellCenters, anchorKey, pointDistance } from './gridTopology';

export type GridContactCost = (
  actor: { actorId: string; point: LayoutPoint },
  other: { actorId?: string; point: LayoutPoint }
) => 0 | 1 | 2;

/** Compare contacts in lattice coordinates, where rotation and warp cannot change who touches. */
export function createGridFlexContactCost(state: EncounterState, grid: GridGeometry): GridContactCost {
  const square = isSquareTopology(grid.type);
  const cache = new Map<string, LayoutPoint[]>();
  function cellsFor({ actorId, point }: Parameters<GridContactCost>[1]) {
    const size = actorId === undefined ? undefined : state.actors.byId[actorId].size;
    const key = `${size}:${anchorKey(point)}`;
    const cached = cache.get(key);
    if (cached) return cached;
    // An unsnapped icon is assigned to the cell containing its center, including
    // both cells on an edge or all incident cells at a vertex.
    const centers = size ? actorAnchorCellCenters(grid, point, size) : iconCellCenters(grid, point);
    const cells = centers.map(center => {
      const { x, y } = worldToGrid(grid, center);
      const q = x / (grid.cellSize * (square ? 1 : Math.sqrt(3) / 2));
      return square
        ? { x: Math.round(q - 0.5), y: Math.round(y / grid.cellSize - 0.5) }
        : { x: Math.round(q), y: Math.round(y / grid.cellSize - q / 2) };
    });
    cache.set(key, cells);
    return cells;
  }
  return (actor, other) => {
    let contact: 0 | 1 = 0;
    for (const a of cellsFor(actor)) for (const b of cellsFor(other)) {
      const dx = a.x - b.x, dy = a.y - b.y;
      const steps = square ? Math.abs(dx) + Math.abs(dy) : Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dx + dy));
      if (steps <= 1) return 2;
      if (square && Math.abs(dx) === 1 && Math.abs(dy) === 1) contact = 1;
    }
    return contact;
  };
}

function iconCellCenters(grid: GridGeometry, point: LayoutPoint): LayoutPoint[] {
  const local = worldToGrid(grid, point);
  const cells = nearbyAnchors(grid, point, 'medium', 1).map(center => ({
    center, distance: pointDistance(local, worldToGrid(grid, center))
  }));
  const nearest = Math.min(...cells.map(cell => cell.distance));
  return cells.filter(cell => cell.distance <= nearest + 1e-5).map(cell => cell.center);
}
