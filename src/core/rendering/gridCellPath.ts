import type { LayoutPoint } from '@core/layout/types';
import { cellBoundarySegments } from '@core/movement/gridEdgeCompletion';
import type { GridGeometry } from '@core/movement/gridScale';

export function gridCellPath(grid: GridGeometry, points: LayoutPoint[]): string {
  const segments = cellBoundarySegments(grid, points);
  const first = segments[0].start;
  return `M${first.x},${first.y}${segments.map(({ control, end }) => `Q${control.x},${control.y} ${end.x},${end.y}`).join('')}Z`;
}
