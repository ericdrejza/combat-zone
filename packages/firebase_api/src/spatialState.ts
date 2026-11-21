import { ApiContractValidationError } from './errors.js';

/** Schema 18 adds optional bilinear alignment; older spatial documents remain readable. */
export function validateSpatialState(state: Record<string, unknown>): void {
  const fail = () => { throw new ApiContractValidationError('Encounter spatial configuration is invalid.'); };
  const grid = state.grid as Record<string, unknown> | null;
  const origin = grid?.origin as Record<string, unknown> | null;
  const version = typeof state.schemaVersion === 'number' ? state.schemaVersion : 0;
  if (state.clipBackgroundToFilledGridCells !== undefined && (version < 38 || state.clipBackgroundToFilledGridCells !== true)) fail();
  const rules = state.movementRules as Record<string, unknown> | null;
  const validRules = !!rules && ['zoneLocked', 'snapToGrid', 'snapZoneVertices', 'allowOverlap', 'trimTokens'].every(key => typeof rules[key] === 'boolean') && !(rules.zoneLocked && rules.allowOverlap) && !(rules.trimTokens && !rules.snapToGrid);
  if (((version >= 22) ? !validRules : !['zone', 'grid', 'free'].includes(String(state.movementStrategy))) ||
    !grid || !['square', 'hex-pointy', 'hex-flat', ...(version >= 23 ? ['isometric'] : [])].includes(String(grid.type)) ||
    typeof grid.cellSize !== 'number' || !Number.isFinite(grid.cellSize) || grid.cellSize <= 0 ||
    !origin || typeof origin.x !== 'number' || !Number.isFinite(origin.x) || typeof origin.y !== 'number' || !Number.isFinite(origin.y) ||
    typeof grid.rotation !== 'number' || !Number.isFinite(grid.rotation) || typeof grid.visible !== 'boolean' ||
    typeof grid.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(grid.color) ||
    typeof grid.opacity !== 'number' || !Number.isFinite(grid.opacity) || grid.opacity < 0 || grid.opacity > 1) fail();
  if (grid?.isometricAngle !== undefined && (version < 24 || typeof grid.isometricAngle !== 'number' || !Number.isFinite(grid.isometricAngle) || grid.isometricAngle < 1 || grid.isometricAngle > 45)) fail();
  if (version >= 28) {
    const totals = (state.initiativeTracker as Record<string, unknown> | null)?.movement;
    const actorIds = Object.keys((state.actors as { byId: object }).byId);
    if (!grid || !['solid', 'dashed', 'dotted', 'crosshair'].includes(String(grid.lineStyle)) ||
      !Number.isSafeInteger(grid.distancePerCell) || (grid.distancePerCell as number) <= 0 ||
      typeof grid.distanceUnit !== 'string' || !grid.distanceUnit.trim() || (totals !== undefined && (!totals || typeof totals !== 'object' || Array.isArray(totals)))) fail();
    for (const [id, value] of Object.entries((totals ?? {}) as object)) {
      const total = value as { distance: number; diagonals: number };
      if (!actorIds.includes(id) || !total || typeof total.distance !== 'number' || !Number.isFinite(total.distance) || total.distance < 0 ||
        !Number.isSafeInteger(total.diagonals) || total.diagonals < 0) fail();
    }
    for (const actor of Object.values((state.actors as { byId: Record<string, Record<string, unknown>> }).byId)) {
      if (actor.movementLimit !== undefined && (typeof actor.movementLimit !== 'number' || !Number.isFinite(actor.movementLimit) || actor.movementLimit < 0)) fail();
    }
  }
  const actors = state.actors as { byId: Record<string, Record<string, unknown>> };
  if (grid?.warp !== undefined) {
    const warp = grid.warp as Record<string, unknown> | null;
    if (version < 18 || !warp || warp.type !== 'bilinear' ||
      ![warp.x, warp.y].every(values => Array.isArray(values) && values.length === 4 && values.every(value => typeof value === 'number' && Number.isFinite(value)))) fail();
  }
  if (state.gridCoverage !== undefined) {
    const coverage = state.gridCoverage as { x: number; y: number; width: number; height: number } | null;
    const canvas = state.canvasSize as { width: number; height: number };
    if (version < 20 || state.backgroundImage !== null || !coverage || !canvas ||
        ![coverage.x, coverage.y, coverage.width, coverage.height].every(value => typeof value === 'number' && Number.isFinite(value)) ||
        coverage.x < 0 || coverage.y < 0 || coverage.width <= 0 || coverage.height <= 0 ||
        coverage.x + coverage.width > canvas.width + 1e-7 || coverage.y + coverage.height > canvas.height + 1e-7) fail();
  }
  const background = state.backgroundImage as Record<string, unknown> | null;
  if (background?.frame !== undefined) {
    const frame = background.frame as Record<string, unknown> | null;
    const canvas = state.canvasSize as { width: number; height: number };
    if (version < 19 || !frame || !canvas ||
        ![frame.x, frame.y, frame.width, frame.height].every(value => typeof value === 'number' && Number.isFinite(value)) ||
        (frame.x as number) < 0 || (frame.y as number) < 0 || (frame.width as number) <= 0 || (frame.height as number) <= 0 ||
        (frame.x as number) + (frame.width as number) > canvas.width + 1e-7 ||
        (frame.y as number) + (frame.height as number) > canvas.height + 1e-7) fail();
  }
  for (const actor of Object.values(actors.byId)) {
    if (actor.shape === 'transparent' && version < 25) fail();
    if (actor.spatialPosition === undefined) continue;
    const point = actor.spatialPosition as Record<string, unknown> | null;
    if (!point || typeof point.x !== 'number' || !Number.isFinite(point.x) || typeof point.y !== 'number' || !Number.isFinite(point.y)) fail();
  }
}
