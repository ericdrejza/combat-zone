import type { GridGeometry } from '@core/movement/gridScale';
import { useMemo } from 'react';
import type { EncounterState } from '@core/encounter/types';
import { completedBoundaryCells } from '@core/movement/gridEdgeCompletion';
import { gridCellPath } from '@core/rendering/gridCellPath';
import { getGridCoverage } from '@core/movement/gridCoverage';

/** A union of the original map and whole perimeter cells hides newly exposed fragments. */
export function CompletedGridClip({ id, grid, encounter }: { id: string; grid: GridGeometry; encounter: EncounterState }) {
  const coverage = getGridCoverage(encounter);
  const straight = grid.type === 'square' && !grid.warp && Math.abs(grid.rotation % 90) < 1e-8;
  const path = useMemo(() => straight ? '' : completedBoundaryCells(grid, coverage).map(cell => gridCellPath(grid, cell)).join(''),
    [straight, grid, coverage.x, coverage.y, coverage.width, coverage.height]);
  return <clipPath id={id} clipPathUnits="userSpaceOnUse">
    {straight ? <rect width={encounter.canvasSize.width} height={encounter.canvasSize.height} /> : <>
      <rect x={coverage.x} y={coverage.y} width={coverage.width} height={coverage.height} />
      <path d={path} />
    </>}
  </clipPath>;
}
