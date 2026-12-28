import type { ChatMessage } from "@core/chat/types";
import { effectForActor, visibleRolls } from "@core/dice/effectRolls";
import type { DiceResult } from "@core/dice/types";

export type LogRoll = ReturnType<typeof visibleRolls>[number];
type TargetRolls = {
  target: { id: string; name: string };
  rolls: LogRoll[];
  sharedCheck?: DiceResult;
  sharedEffect?: DiceResult;
};

function rollOrder({ result }: LogRoll) {
  if (result.historical) return 2;
  return result.role === "check" ? 0 : 1;
}

/** Keep each saved roll interactive in exactly one place, even when it serves several targets. */
export function groupLogRollResults({ rolls = [], invocation }: ChatMessage) {
  const visible = visibleRolls(rolls);
  if (!invocation?.targets.length || !visible.some(({ result }) => result.role === "check")) {
    return { beforeTargets: visible, targets: [], afterTargets: [] };
  }

  const beforeTargets: LogRoll[] = [];
  const afterTargets: LogRoll[] = [];
  const targets = new Map<string, TargetRolls>(invocation.targets.map(target => [target.id, { target, rolls: [] }]));
  const entries = [...targets.values()];
  const singleTarget = entries.length === 1 ? entries[0] : undefined;
  const effects = rolls.filter(roll => roll.role === "effect");
  const assigned = new Set(visible.flatMap(({ result }) =>
    !result.historical && result.role === "effect" && result.targetId ? [result.targetId] : []));

  for (const roll of visible) {
    const { result } = roll;
    const target = result.targetId ? targets.get(result.targetId) : undefined;
    if (target && result.role) {
      target.rolls.push(roll);
    } else if (result.historical) {
      afterTargets.push(roll);
    } else if (!result.targetId && result.role === "check") {
      if (singleTarget) singleTarget.rolls.push(roll);
      else {
        beforeTargets.push(roll);
        for (const entry of entries) entry.sharedCheck = result;
      }
    } else if (!result.targetId && result.role === "effect") {
      const recipients = entries.filter(({ target }) =>
        invocation.decisions[target.id] === "hit" && effectForActor(effects, target.id)?.id === result.id);
      const eligible = recipients.filter(({ target }) => !assigned.has(target.id));
      const soleTarget = singleTarget ?? (recipients.length === 1 ? eligible[0] : undefined);
      if (soleTarget) soleTarget.rolls.push(roll);
      else {
        beforeTargets.push(roll);
        for (const entry of eligible) entry.sharedEffect = result;
      }
    } else {
      beforeTargets.push(roll);
    }
  }

  return {
    beforeTargets: beforeTargets.sort((a, b) => rollOrder(a) - rollOrder(b)),
    targets: entries.map(entry => ({ ...entry, rolls: entry.rolls.sort((a, b) => rollOrder(a) - rollOrder(b)) })),
    afterTargets,
  };
}
