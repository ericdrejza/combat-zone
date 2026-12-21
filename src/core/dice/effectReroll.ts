import type { EncounterHistoryState } from "@core/history/types";
import type { DiceResult } from "./types";

/** Replacing a result must not invalidate an HP application recoverable through undo or redo. */
export function hasEffectApplication(history: EncounterHistoryState, resultId: string): boolean {
  return [history.present, ...history.past.map(entry => entry.snapshot), ...history.future.map(entry => entry.snapshot)]
    .some(state => state.rollApplications.allIds.some(id => state.rollApplications.byId[id].resultId === resultId));
}

/** Keep applied superseded effects and the source of each retained assignment. */
export function historicalEffects(history: EncounterHistoryState, previous: DiceResult[], active: DiceResult[]): DiceResult[] {
  const activeIds = new Set(active.map(roll => roll.id));
  const preserved = new Set(previous.filter(roll => roll.role === "effect" && (roll.historical || hasEffectApplication(history, roll.id))).map(roll => roll.id));
  for (const roll of previous) if (preserved.has(roll.id) && roll.assignmentFor) preserved.add(roll.assignmentFor);
  return previous.filter(roll => preserved.has(roll.id) && !activeIds.has(roll.id)).map(roll => ({ ...roll, historical: true }));
}
