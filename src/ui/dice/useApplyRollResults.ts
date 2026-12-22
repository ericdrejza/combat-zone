import { useStore } from "react-redux";
import type { ChatMessage } from "@core/chat/types";
import type { DiceResult, RollApplication } from "@core/dice/types";
import { outstandingEffectApplications } from "@core/dice/effectRolls";
import { healthRequestsForActor } from "@entities/audio/audioTriggerRequests";
import type { RollApplicationPresentation } from "./rollApplicationPresentation";
import { applyRollResult } from "@entities/actor/rollableMutations";
import type { RootState } from "@store/store";
import { useCombatPreferences } from "@ui/combat_preferences/CombatPreferenceProvider";
import { useStatusActions } from "@ui/status/useStatusActions";

export type RollApplicationDraft = { actorId: string; result: DiceResult; amount: number };

/** Both Apply entry points commit HP and receipts together against the current roll revisions. */
export function useApplyRollResults(message: ChatMessage, session: number) {
  const store = useStore<RootState>();
  const { rules } = useCombatPreferences();
  const commit = useStatusActions();
  return (kind: RollApplication["kind"], targets: RollApplicationDraft[], onlyUnapplied = false, onPresentation?: (presentation: RollApplicationPresentation) => void) => {
    const applications = targets.map(({ actorId, result, amount }) => ({ id: crypto.randomUUID(), resultId: result.id, actorId, kind, amount }));
    const revisions = new Map(targets.map(({ result }) => [result.id, result.revisionId]));
    return commit("actor.adjustRollHitPoints", { applications, rules, ...(onPresentation ? { presentHealthSequence: true } : {}), ...(message.invocation ? { sourceActorId: message.invocation.actorId, sourceActorName: message.invocation.actorName } : {}) }, state => applyRollResult(state, applications, rules), () => {
      const current = store.getState();
      const currentMessage = current.encounter.present.chatMessages.byId[message.id];
      if (current.encounterLog.encounterSession !== session || !currentMessage || currentMessage.invocation?.phase === "pending") return false;
      if (!applications.every(application => currentMessage.rolls?.some(roll => !roll.historical && roll.id === application.resultId && roll.revisionId === revisions.get(application.resultId)))) return false;
      if (!onlyUnapplied) return true;
      const outstanding = outstandingEffectApplications(current.encounter.present, currentMessage);
      return applications.every(application => outstanding.some(item => item.actorId === application.actorId && item.resultId === application.resultId));
    }, onPresentation ? (before, after, action) => {
      onPresentation(applications.flatMap(({ id, actorId }) => {
        const previous = before.actors.byId[actorId]?.hitPoints;
        const current = after.actors.byId[actorId]?.hitPoints;
        if (!previous || !current || !after.rollApplications.byId[id]) return [];
        return [{ actorId, before: previous, after: current, audio: healthRequestsForActor(before, after, action, actorId) }];
      }));
    } : undefined);
  };
}
