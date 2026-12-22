import type { ChatMessage } from "@core/chat/types";
import type { EncounterState } from "@core/encounter/types";
import type { DiceResult, RollInvocation } from "./types";

type EffectPlan = { formula: string; targetId?: string };

/** Shared effects cover unedited successful targets. Individual formulas always have their own roll. */
export function planEffects(invocation: RollInvocation, decisions: RollInvocation["decisions"], formulas: Record<string, string>, existing: DiceResult[]): EffectPlan[] {
  const sharedFormula = existing.find(roll => !roll.targetId)?.formula ?? invocation.rollable.effectFormula;
  const targets = invocation.targets.length ? invocation.targets : [{ id: "untargeted" }];
  const plans: EffectPlan[] = [];
  for (const target of targets) {
    if (decisions[target.id] !== "hit") continue;
    const previous = existing.find(roll => roll.targetId === target.id);
    const formula = formulas[target.id] ?? previous?.formula ?? sharedFormula;
    const individual = invocation.targets.length > 1 && (invocation.effectRollMode === "perTarget" || formula !== sharedFormula);
    if (individual) plans.push({ formula, targetId: target.id });
    else if (!plans.some(plan => !plan.targetId)) plans.push({ formula });
  }
  return plans;
}

export function effectForActor(results: DiceResult[], actorId: string): DiceResult | undefined {
  return results.find(roll => !roll.historical && !roll.assignmentFor && roll.targetId === actorId) ?? results.find(roll => !roll.historical && !roll.assignmentFor && !roll.targetId);
}

/** A scoped assignment supersedes its target's displayed roll while a shared source remains visible. */
export function visibleRolls(rolls: DiceResult[]): Array<{ source: DiceResult; result: DiceResult }> {
  return rolls.filter(roll => roll.historical || !roll.assignmentFor || !rolls.some(source => !source.historical && source.id === roll.assignmentFor && source.targetId === roll.targetId))
    .map(source => ({ source, result: source.historical ? source : rolls.find(roll => !roll.historical && roll.assignmentFor === source.id && roll.targetId === source.targetId) ?? source }));
}

/** Current eligible target effects without an application receipt. */
export function outstandingEffectApplications(state: EncounterState, message: ChatMessage) {
  const invocation = message.invocation;
  const kind = invocation?.rollable.effectKind;
  if (invocation?.phase !== "resolved" || (kind !== "damage" && kind !== "healing")) return [];
  const rolls = (message.rolls ?? []).filter(roll => roll.role === "effect" && !roll.historical);
  return invocation.targets.flatMap(target => {
    if (!state.actors.byId[target.id]?.hitPoints || (invocation.rollable.checkFormula && invocation.decisions[target.id] !== "hit")) return [];
    const source = effectForActor(rolls, target.id);
    if (source?.outcome !== "sum") return [];
    const result = rolls.find(roll => roll.assignmentFor === source.id && roll.targetId === target.id) ?? source;
    const applied = state.rollApplications.allIds.some(id => {
      const receipt = state.rollApplications.byId[id];
      return receipt.actorId === target.id && receipt.resultId === result.id && receipt.kind === kind;
    });
    return applied ? [] : [{ actorId: target.id, resultId: result.id }];
  });
}
