import { createEncounterActionRecord } from "@core/history/createEncounterActionRecord";
import type { Middleware } from "@reduxjs/toolkit";

import type { EncounterHistoryState } from "@core/history/types";
import {
  createCommittedEncounterLogEntry,
  formatCommittedEncounterAction
} from "@core/logging/formatEncounterLogEntry";
import type { EncounterLogEntry } from "@core/logging/types";
import { formatWithLogReferences } from "@core/logging/logReferences";
import {
  sendChatMessage, deleteChatMessage, clearChatMessages,
  commitEncounterChange,
  redoEncounterChange,
  undoEncounterChange
} from "./encounterSlice";
import { appendEncounterLogEntry } from "./encounterLogSlice";

type StateWithEncounter = {
  encounter: EncounterHistoryState;
};

/** Captures every successful history commit without coupling mutation callers to logging. */
export const encounterLogMiddleware: Middleware<unknown, StateWithEncounter> =
  (storeApi) => (next) => (action) => {
    const chatType = sendChatMessage.match(action) ? "chat.send"
      : deleteChatMessage.match(action) ? "chat.delete"
      : clearChatMessages.match(action) ? "chat.clear" : null;
    if (chatType) {
      const before = storeApi.getState().encounter.present;
      const result = next(action);
      const after = storeApi.getState().encounter.present;
      if (before !== after) storeApi.dispatch(appendEncounterLogEntry(
        createCommittedEncounterLogEntry(createEncounterActionRecord(chatType), { before, after })
      ));
      return result;
    }
    const isCommit = commitEncounterChange.match(action);
    const isRulerCommit = isCommit && action.payload.action.type.startsWith('ruler.');
    const isUndo = undoEncounterChange.match(action);
    const isRedo = redoEncounterChange.match(action);
    if (!isCommit && !isUndo && !isRedo) {
      return next(action);
    }

    const historyBefore = storeApi.getState().encounter;
    const before = historyBefore.present;
    const historicalAction = isUndo
      ? historyBefore.past[historyBefore.past.length - 1]?.action
      : isRedo
        ? historyBefore.future[0]?.action
        : undefined;
    const result = next(action);
    const historyAfter = storeApi.getState().encounter;
    const after = historyAfter.present;

    if (historyAfter === historyBefore) return result;
    if (isRulerCommit && action.payload.action.payload.groupId && historyAfter.past.length <= historyBefore.past.length) return result;

    if ((isUndo || isRedo) && !historicalAction) {
      return result;
    }

    if (historicalAction) {
      const operation = isUndo ? "undo" : "redo";
      const timestamp = Date.now();
      const formatted = formatWithLogReferences((render) => `${isUndo ? "Undid" : "Redid"}: ${formatCommittedEncounterAction(historicalAction, isUndo ? { before: after, after: before } : { before, after }, render)}`,
        isUndo ? { before: after, after: before } : { before, after });
      const logEntry: EncounterLogEntry = {
        actionId: historicalAction.id,
        actionType: `history.${operation}`,
        category: "encounter",
        id: `${historicalAction.id}:${operation}:${timestamp}`,
        kind: "history",
        message: formatted.message,
        ...(formatted.references.length ? { references: formatted.references } : {}),
        timestamp
      };
      storeApi.dispatch(appendEncounterLogEntry(logEntry));
      return result;
    }

    if (!isCommit) {
      return result;
    }

    storeApi.dispatch(
      appendEncounterLogEntry(
        createCommittedEncounterLogEntry(action.payload.action, {
          before,
          after
        })
      )
    );
    return result;
  };
