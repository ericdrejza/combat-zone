import type { EncounterHistoryState } from "@core/history/types";

/** Replacing a result must not invalidate an HP application recoverable through undo or redo. */
export function hasEffectApplication(history: EncounterHistoryState, resultId: string): boolean {
  return [history.present, ...history.past.map(entry => entry.snapshot), ...history.future.map(entry => entry.snapshot)]
    .some(state => state.rollApplications.allIds.some(id => state.rollApplications.byId[id].resultId === resultId));
}
