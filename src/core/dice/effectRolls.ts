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
