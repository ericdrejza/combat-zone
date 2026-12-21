import type { ChatMessage } from "@core/chat/types";
import type { DiceResult } from "@core/dice/types";
import { hasEffectApplication, historicalEffects } from "@core/dice/effectReroll";
import { rulersEqual } from '@core/measurement/rulerEquality';
import type { PayloadAction } from "@reduxjs/toolkit";
import { createSlice, original } from "@reduxjs/toolkit";

import { createEncounterState } from "@core/encounter/createEncounterState";
import type { EncounterState } from "@core/encounter/types";
import type { EncounterActionRecord } from "@core/history/types";
import { createEncounterHistoryState } from "@core/history/types";

export type CommitEncounterChangePayload = {
  action: EncounterActionRecord;
  nextEncounter: EncounterState;
};

/** Reuse unchanged snapshots while keeping chat outside the historical timeline. */
function retainChat(snapshot: EncounterState, chatMessages: EncounterState["chatMessages"]): EncounterState {
  return snapshot.chatMessages === chatMessages ? snapshot : { ...snapshot, chatMessages };
}

const initialEncounterState = createEncounterState({
  id: "active-encounter",
  name: "Untitled Encounter"
});

const initialState = createEncounterHistoryState(initialEncounterState);

const encounterSlice = createSlice({
  name: "encounter",
  initialState,
  reducers: {
    // Chat is durable but independent of the undo/redo timeline.
    sendChatMessage(state, { payload }: PayloadAction<ChatMessage>) {
      if (state.present.chatMessages.byId[payload.id]) return;
      state.present.chatMessages.byId[payload.id] = payload;
      state.present.chatMessages.allIds.push(payload.id);
    },
    setChatRollDecisions(state, { payload }: PayloadAction<{ id: string; decisions: Record<string, "hit" | "miss">; effectFormulas?: Record<string, string> }>) {
      const invocation = state.present.chatMessages.byId[payload.id]?.invocation;
      if (invocation?.phase !== "pending") return;
      invocation.decisions = payload.decisions;
      if (payload.effectFormulas) {
        if (Object.keys(payload.effectFormulas).length) invocation.effectFormulas = payload.effectFormulas;
        else delete invocation.effectFormulas;
      }
    },
    rerollChatCheck(state, { payload }: PayloadAction<{ id: string; rolls: NonNullable<ChatMessage["rolls"]> }>) {
      const message = state.present.chatMessages.byId[payload.id];
      if (!message || message.invocation?.phase !== "pending") return;
      message.invocation.decisions = {};
      message.rolls = [...payload.rolls, ...(message.rolls ?? []).filter(roll => roll.role !== "check")];
    },
    rerollChatDie(state, { payload }: PayloadAction<{ id: string; resultId: string; expectedRevision?: string; roll: DiceResult }>) {
      const message = state.present.chatMessages.byId[payload.id];
      const previous = message?.rolls?.find(roll => roll.id === payload.resultId);
      const next = payload.roll;
      if (!message || !previous || next.id !== previous.id || previous.revisionId !== payload.expectedRevision || !next.revisionId || next.revisionId === previous.revisionId || previous.formula !== next.formula || previous.role !== next.role || previous.historical !== next.historical || previous.targetId !== next.targetId || previous.assignmentFor !== next.assignmentFor || previous.assignmentTargetName !== next.assignmentTargetName || previous.outcome !== next.outcome) return;
      message.rolls = message.rolls!.map(roll => roll.id === previous.id ? next : roll);
      if (previous.role === "check" && message.invocation) {
        message.invocation.phase = "pending";
        if (previous.targetId) delete message.invocation.decisions[previous.targetId];
        else message.invocation.decisions = {};
      }
    },
    rerollChatEffect(state, { payload }: PayloadAction<{ id: string; resultId: string; roll: DiceResult }>) {
      const message = state.present.chatMessages.byId[payload.id];
      if (message?.invocation?.phase !== "resolved" || hasEffectApplication(original(state)!, payload.resultId)) return;
      const index = message.rolls?.findIndex(roll => roll.id === payload.resultId && roll.role === "effect" && !roll.historical) ?? -1;
      if (index < 0 || payload.roll.role !== "effect" || message.rolls!.some(roll => roll.assignmentFor === payload.resultId)) return;
      message.rolls![index] = payload.roll;
    },
    rerollChatAssignment(state, { payload }: PayloadAction<{ id: string; sourceId: string; roll: DiceResult }>) {
      const message = state.present.chatMessages.byId[payload.id];
      const source = message?.rolls?.find(roll => roll.id === payload.sourceId && !roll.assignmentFor && !roll.historical);
      const roll = payload.roll;
      if (!message || message.invocation?.phase === "pending" || !source || source.role === "check" || source.outcome !== "sum" || roll.outcome !== "sum" || roll.assignmentFor !== source.id || !roll.targetId || !roll.assignmentTargetName || roll.role !== source.role || roll.formula !== source.formula || !state.present.actors.byId[roll.targetId]) return;
      const previous = message.rolls!.find(item => !item.historical && item.assignmentFor === source.id && item.targetId === roll.targetId);
      if (message.rolls!.some(item => item.id === roll.id) || roll.historical) return;
      const preservePrevious = previous && hasEffectApplication(original(state)!, previous.id);
      message.rolls = previous
        ? message.rolls!.map(item => item.id === previous.id ? roll : item)
        : [...message.rolls!, roll];
      if (preservePrevious) message.rolls.push({ ...previous, historical: true });
    },
    rerollChatEffects(state, { payload }: PayloadAction<{ id: string; replacements: Array<{ resultId: string; roll: DiceResult }> }>) {
      const message = state.present.chatMessages.byId[payload.id];
      if (message?.invocation?.phase !== "resolved" || !message.rolls) return;
      const effects = message.rolls.filter(roll => roll.role === "effect" && !roll.historical);
      const replacements = new Map(payload.replacements.map(({ resultId, roll }) => [resultId, roll]));
      const replacementIds = new Set(payload.replacements.map(({ roll }) => roll.id));
      if (effects.length !== replacements.size || effects.length !== replacementIds.size || message.rolls.some(roll => replacementIds.has(roll.id))) return;
      if (effects.some(previous => {
        const replacement = replacements.get(previous.id);
        const parentId = previous.assignmentFor ? replacements.get(previous.assignmentFor)?.id : undefined;
        return !replacement || replacement.role !== "effect" || replacement.formula !== previous.formula || replacement.targetId !== previous.targetId || replacement.assignmentFor !== parentId || hasEffectApplication(original(state)!, previous.id) || message.rolls!.some(roll => roll.historical && roll.assignmentFor === previous.id);
      })) return;
      message.rolls = message.rolls.map(previous => replacements.get(previous.id) ?? previous);
    },
    returnChatRollToCheck(state, { payload }: PayloadAction<{ id: string; resultId: string }>) {
      const message = state.present.chatMessages.byId[payload.id];
      if (message?.invocation?.phase !== "resolved" || !message.invocation.rollable.checkFormula || message.rolls?.some(roll => roll.role === "effect" && !roll.historical && hasEffectApplication(original(state)!, roll.id))) return;
      if (!message.rolls?.some(roll => roll.role === "check") || !message.rolls.some(roll => roll.id === payload.resultId && roll.role === "effect")) return;
      // Preserve the existing rolls while the user revisits their decisions.
      message.invocation.phase = "pending";
    },
    resolveChatRoll(state, { payload }: PayloadAction<{ id: string; invocation: NonNullable<ChatMessage["invocation"]>; rolls: NonNullable<ChatMessage["rolls"]> }>) {
      const message = state.present.chatMessages.byId[payload.id];
      if (!message || message.invocation?.phase !== "pending") return;
      const previous = message.rolls ?? [];
      const active = payload.rolls.map(roll => previous.find(saved => saved.id === roll.id && !saved.historical) ?? roll);
      const historical = historicalEffects(original(state)!, previous, active);
      const resolvedInvocation = { ...payload.invocation };
      delete resolvedInvocation.effectFormulas;
      message.invocation = resolvedInvocation;
      message.rolls = [...previous.filter(roll => roll.role !== "effect"), ...active, ...historical];
    },
    deleteChatMessage(state, { payload }: PayloadAction<string>) {
      if (!state.present.chatMessages.byId[payload]) return;
      delete state.present.chatMessages.byId[payload];
      state.present.chatMessages.allIds = state.present.chatMessages.allIds.filter(id => id !== payload);
    },
    clearChatMessages(state) {
      if (!state.present.chatMessages.allIds.length) return;
      state.present.chatMessages = { byId: {}, allIds: [] };
    },
    commitEncounterChange(
      state,
      { payload }: PayloadAction<CommitEncounterChangePayload>
    ) {
      if (payload.nextEncounter === original(state.present)) return;
      const currentChat = original(state.present)!.chatMessages;
      const nextEncounter = payload.action.validationResult
        ? {
            ...payload.nextEncounter,
            validationState: {
              ...payload.nextEncounter.validationState,
              messages: payload.action.validationResult.messages
            }
          }
        : payload.nextEncounter;

      const last = state.past.at(-1), groupId = payload.action.payload.groupId;
      const groupedAppearance = payload.action.type === 'ruler.appearance' && typeof groupId === 'string'
        && !state.future.length && last?.action.type === payload.action.type && last.action.payload.groupId === groupId;
      if (!groupedAppearance) state.past.push({ action: payload.action, snapshot: state.present });
      state.present = retainChat(nextEncounter, currentChat);
      if (groupedAppearance && last && rulersEqual(last.snapshot.rulers.allIds.map(id => last.snapshot.rulers.byId[id]), nextEncounter.rulers.allIds.map(id => nextEncounter.rulers.byId[id]))) {
        state.past.pop(); state.present = retainChat(original(last.snapshot)!, currentChat);
      }
      state.future = [];
    },
    undoEncounterChange(state) {
      const previousEntry = state.past.pop();

      if (!previousEntry) {
        return;
      }

      state.future.unshift({
        action: previousEntry.action,
        snapshot: state.present
      });
      state.present = retainChat(original(previousEntry.snapshot)!, original(state.present)!.chatMessages);
    },
    redoEncounterChange(state) {
      const nextEntry = state.future.shift();

      if (!nextEntry) {
        return;
      }

      state.past.push({
        action: nextEntry.action,
        snapshot: state.present
      });
      state.present = retainChat(original(nextEntry.snapshot)!, original(state.present)!.chatMessages);
    },
    clearEncounterHistory(state) {
      state.past = [];
      state.future = [];
    },
    loadEncounterState(_state, { payload }: PayloadAction<EncounterState>) {
      return createEncounterHistoryState(payload);
    },
    resetEncounterState() {
      return initialState;
    }
  }
});

export const {
  sendChatMessage,
  resolveChatRoll,
  setChatRollDecisions,
  rerollChatCheck,
  rerollChatDie,
  rerollChatEffect,
  rerollChatEffects,
  rerollChatAssignment,
  returnChatRollToCheck,
  deleteChatMessage,
  clearChatMessages,
  clearEncounterHistory,
  commitEncounterChange,
  loadEncounterState,
  redoEncounterChange,
  resetEncounterState,
  undoEncounterChange
} = encounterSlice.actions;

export default encounterSlice.reducer;
