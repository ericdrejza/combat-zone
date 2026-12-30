import { reconcileMovementAccounting } from '@core/measurement/movementAccounting';
import { readMovementPreferences } from '@ui/combat_preferences/movementPreferenceStorage';
import type { EncounterState } from '@core/encounter/types';
import { clipCanvasToBackground } from '@core/encounter/clipCanvasToBackground';
import { adjustedSpatialActorIds } from '@core/movement/spatialAdjustment';
import { reconcileZoneVertices } from '@core/movement/zoneVertexSnapping';
import { reconcileMembership } from '@core/movement/reconcileMembership';
import { recordValidatedZoneMove } from './zoneMoveSpatialValidation';
import { MVP_VALIDATORS } from './validators';
import {
  prepareValidatedEncounterChange,
  prepareValidatedEncounterChangeAsync,
  type PrepareValidatedEncounterChangeInput,
  type PreparedValidatedEncounterChange
} from './validatedEncounterChange';

// Route availability is a rendering warning, never an acceptance condition.
// The route worker already reports it after the new geometry is committed.
const ZONE_MOVE_VALIDATORS = MVP_VALIDATORS.filter(validator => validator.id !== 'EdgeRouteDiagnosticValidator');
const CROP_GEOMETRY_ACTIONS = new Set(['canvas.resize', 'background.add', 'background.replace', 'grid.update', 'grid.calibrate', 'grid.completeEdges', 'movement.updateRules']);

/** Resolves browser membership preferences before sending pure state to validation. */
export function prepareValidatedEncounterChangeForRuntime(
  input: PrepareValidatedEncounterChangeInput
): PreparedValidatedEncounterChange | Promise<PreparedValidatedEncounterChange> {
  if (input.nextEncounter.clipBackgroundToFilledGridCells && input.nextEncounter.backgroundImage &&
      CROP_GEOMETRY_ACTIONS.has(input.action.type)) {
    const candidate = input.nextEncounter;
    const clipped = clipCanvasToBackground(candidate).state;
    const lostPlacement = input.action.payload.overflowBehavior === 'clamp' && candidate.actors.allIds.some(id =>
      candidate.actors.byId[id].spatialPosition && !clipped.actors.byId[id].spatialPosition);
    if (!lostPlacement) input = { ...input, nextEncounter: clipped };
  }
  const adjustedActorIds = adjustedSpatialActorIds(input.nextEncounter, input.action.payload.requestedPositions);
  if (adjustedActorIds.length) input = { ...input, action: { ...input.action, payload: { ...input.action.payload, adjustedActorIds } } };
  const next = reconcileMembership(input.currentEncounter, reconcileZoneVertices(input.nextEncounter), input.action);
  const prepare = (nextEncounter: EncounterState | null) => {
    if (!nextEncounter) return { blocked: true, action: input.action, nextEncounter: input.currentEncounter, requiresConfirmation: false,
      validationResult: { valid: false, blocked: true, mode: input.currentEncounter.validationState.mode, messages: [] } } as PreparedValidatedEncounterChange;
    nextEncounter = reconcileMovementAccounting(input.currentEncounter, nextEncounter, input.action, readMovementPreferences());
    const resolved = { ...input, nextEncounter };
    if (input.action.type === 'zone.move' && nextEncounter.movementRules.zoneLocked &&
      !nextEncounter.movementRules.snapToGrid && !input.validators) {
      // Rigid translation preserves Actor packing. Accept the valid placement
      // before another gesture begins; visual settling is independent of history.
      return prepareValidatedEncounterChange({ ...resolved, validators: ZONE_MOVE_VALIDATORS });
    }
    const result = typeof Worker === 'undefined' ? prepareValidatedEncounterChange(resolved) : prepareValidatedEncounterChangeAsync(resolved);
    if (input.action.type !== 'zone.move' || !nextEncounter.movementRules.zoneLocked ||
        !nextEncounter.movementRules.snapToGrid || input.validators) return result;
    const record = (prepared: PreparedValidatedEncounterChange) => {
      if (!prepared.blocked) recordValidatedZoneMove(input.currentEncounter, prepared.nextEncounter);
      return prepared;
    };
    return result instanceof Promise ? result.then(record) : record(result);
  };
  return next instanceof Promise ? next.then(prepare) : prepare(next);
}
