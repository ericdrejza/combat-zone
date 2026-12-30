import { inheritGridZonePackings } from '@core/movement/gridZonePackingCache';
import type { EncounterHistoryState } from '@core/history/types';
import type { Middleware } from '@reduxjs/toolkit';
import { cancelGridEditing, setCellTracerActive, setActiveTool } from '@interaction/interactionState';
import { zoneMoveHasSpatialValidation } from '@core/validation/zoneMoveSpatialValidation';
import { SpatialValidator } from '@core/movement/spatialValidator';
import { commitEncounterChange, undoEncounterChange, redoEncounterChange } from './encounterSlice';
/** Defense in depth: direct commits cannot bypass structural movement constraints. */
export const movementRulesMiddleware: Middleware<{}, { encounter: EncounterHistoryState; interaction: { cellTracerActive: boolean } }> = api => next => action => {
  const history = api.getState().encounter;
  const before = history.present;
  let source = undoEncounterChange.match(action) ? history.past.at(-1)?.snapshot :
    redoEncounterChange.match(action) ? history.future[0]?.snapshot : before;
  if (commitEncounterChange.match(action)) {
    const { nextEncounter, action: record } = action.payload;
    inheritGridZonePackings(before, nextEncounter);
    source = nextEncounter;
    const alreadyValidated = record.type === 'zone.move' && zoneMoveHasSpatialValidation(before, nextEncounter);
    if (!alreadyValidated && SpatialValidator.validate({ type: record.type, payload: record.payload }, { state: before, nextState: nextEncounter, mode: before.validationState.mode }).blocked) return;
  }
  const result = next(action);
  const current = api.getState().encounter.present;
  if (source && (action as { type?: string }).type !== 'encounter/loadEncounterState') inheritGridZonePackings(source, current);
  if (api.getState().interaction.cellTracerActive && (setActiveTool.match(action) && action.payload !== 'zone' || !current.movementRules.snapZoneVertices || !!current.grid.warp || (action as { type?: string }).type === 'encounter/loadEncounterState')) api.dispatch(setCellTracerActive(false));
  if ((action as { type?: string }).type === 'encounter/loadEncounterState') api.dispatch(cancelGridEditing());
  return result;
};
