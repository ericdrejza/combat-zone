import type { EncounterState } from "@core/encounter/types";
import type { Rollable, RollApplication } from "@core/dice/types";
import { parseDiceFormula } from "@core/dice/parser";
import { validRollable } from "@combat-zone/firebase-api";
import { adjustHitPoints } from "./statusMutations";
import type { CombatRules } from "./actorResources";

export function saveRollables(state: EncounterState, actorId: string, entries: Rollable[]): EncounterState {
  const actor = state.actors.byId[actorId];
  if (!actor) return state;
  if (new Set(entries.map(r => r.id)).size !== entries.length || entries.some(r => !validRollable(r))) throw new Error("Rollables require a name and an effect roll.");
  const normalized = entries.map(r => {
    const previous = actor.rollables?.byId[r.id];
    if (r.audioGroupId && !actor.audioGroupIds?.includes(r.audioGroupId)) {
      if (previous?.audioGroupId !== r.audioGroupId || previous?.audioCueId !== r.audioCueId) throw new Error("Choose a sound group assigned to this Actor.");
      if (JSON.stringify(previous) !== JSON.stringify(r)) return { ...r, audioGroupId: null, audioCueId: null };
    }
    return r;
  });
  for (const r of normalized) {
    if (r.checkFormula) parseDiceFormula(r.checkFormula);
    parseDiceFormula(r.effectFormula);
    if (r.audioGroupId && state.audioCueGroups.byId[r.audioGroupId]?.section !== "actor") throw new Error("Choose an Actor audio group.");
    if (r.audioCueId) {
      const cue = state.audioCues.byId[r.audioCueId];
      if (!cue || cue.placement.groupId !== r.audioGroupId || cue.type !== "effect") throw new Error("Choose an audio cue from the selected sound group.");
    }
  }
  const rollables = { allIds: normalized.map(r => r.id), byId: Object.fromEntries(normalized.map(r => [r.id, r])) };
  if (JSON.stringify(actor.rollables ?? { allIds: [], byId: {} }) === JSON.stringify(rollables)) return state;
  return { ...state, actors: { ...state.actors, byId: { ...state.actors.byId, [actorId]: { ...actor, rollables } } } };
}

/** HP and receipts share one snapshot, so undo cannot leave an already-applied marker behind. */
export function applyRollResult(state: EncounterState, applications: RollApplication[], rules: CombatRules): EncounterState {
  let next = state;
  for (const receipt of applications) {
    if (state.rollApplications.byId[receipt.id]) continue;
    if (!Number.isSafeInteger(receipt.amount) || receipt.amount < 0) throw new Error("Enter a nonnegative whole-number amount.");
    if (!state.actors.byId[receipt.actorId]?.hitPoints) continue;
    if (receipt.amount > 0) next = adjustHitPoints(next, [receipt.actorId], receipt.kind === "damage" ? -receipt.amount : receipt.amount, rules);
    next = { ...next, rollApplications: { byId: { ...next.rollApplications.byId, [receipt.id]: receipt }, allIds: [...next.rollApplications.allIds, receipt.id] } };
  }
  return next;
}
