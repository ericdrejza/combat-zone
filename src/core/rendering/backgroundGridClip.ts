import type { BackgroundFrame } from '@core/encounter/backgroundFrame';
import { cellsCrossingUnanchoredEdges } from '@core/movement/gridEdgeCompletion';
import type { GridGeometry } from '@core/movement/gridScale';
import type { LayoutPoint } from '@core/layout/types';
import type { CanvasSize } from '@core/layout/polygonCanvasBounds';
import { gridCellPath } from './gridCellPath';

export type BackgroundGridClip = {
  mediaPath: string;
  grid: { size: CanvasSize; excludedCells: LayoutPoint[][]; partialCells?: string } | null;
};

function rectanglePath(x: number, y: number, right: number, bottom: number): string {
  return right > x && bottom > y ? `M${x},${y}H${right}V${bottom}H${x}Z` : '';
}

/** Keep the anchor and cut at the last grid line inside the media on this axis. */
function trailingClipLine(anchor: number, edge: number, origin: number, spacing: number): number {
  const line = origin + Math.floor((edge - origin) / spacing + 1e-9) * spacing;
  // If the same partial cell crosses both edges, keep its pixels at the anchor.
  if (line < anchor - 1e-7) return edge;
  return Math.max(anchor, Math.min(line, edge));
}

/** Remove cells at the trailing edges while preserving the image’s top-left anchor. */
export function getBackgroundGridClip(grid: GridGeometry, frame: BackgroundFrame): BackgroundGridClip {
  const right = frame.x + frame.width;
  const bottom = frame.y + frame.height;
  if (grid.type === 'square' && !grid.warp && Math.abs(grid.rotation % 90) < 1e-8) {
    const clipRight = trailingClipLine(frame.x, right, grid.origin.x, grid.cellSize);
    const clipBottom = trailingClipLine(frame.y, bottom, grid.origin.y, grid.cellSize);
    const mediaPath = rectanglePath(frame.x, frame.y, clipRight, clipBottom);
    return { mediaPath, grid: mediaPath ? {
      size: { width: clipRight, height: clipBottom }, excludedCells: []
    } : null };
  }
  const excludedCells = cellsCrossingUnanchoredEdges(grid, frame);
  const partialCells = excludedCells.map(cell => gridCellPath(grid, cell)).join('');
  const mediaPath = rectanglePath(frame.x, frame.y, right, bottom) + partialCells;
  // The visible grid retains any overhang on the anchored sides of the media.
  return { mediaPath, grid: { size: { width: right, height: bottom }, partialCells, excludedCells } };
}
