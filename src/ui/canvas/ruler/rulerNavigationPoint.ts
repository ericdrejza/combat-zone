import type { EncounterState } from "@core/encounter/types";
import type { LockedRuler } from "@core/measurement/types";
import { measureArea, rulerSnapEnabled } from "@core/measurement/areaGeometry";
import { measureRoute, projectPolyline } from "@core/measurement/distance";
import { resolveGridGeometry } from "@core/movement/gridScale";
import { worldToGrid } from "@core/movement/gridGeometry";
import { readMovementPreferences } from "@ui/combat_preferences/movementPreferenceStorage";
import { readCanvasPreferences } from "@ui/canvas_preferences/canvasPreferenceStorage";

/** Center the rendered measurement, including projected area and snapped path geometry. */
export function rulerNavigationPoint(encounter: EncounterState, ruler?: LockedRuler) {
  if (!ruler?.points.length) return undefined;
  const { points, options } = ruler;
  const policy = readMovementPreferences().diagonalCost;
  const grid = resolveGridGeometry(encounter.grid);
  const outlines = options.shape === "path"
    ? projectPolyline(encounter.grid, measureRoute(encounter.grid, points, rulerSnapEnabled(encounter, options), policy).points.map(point => worldToGrid(grid, point)))
    : measureArea(encounter, points[0], points[points.length - 1], options, policy, false, readCanvasPreferences().rulerCellCoverage).outlines.flat();
  const positions = outlines.length ? outlines : points;
  return {
    x: (Math.min(...positions.map(point => point.x)) + Math.max(...positions.map(point => point.x))) / 2,
    y: (Math.min(...positions.map(point => point.y)) + Math.max(...positions.map(point => point.y))) / 2
  };
}
