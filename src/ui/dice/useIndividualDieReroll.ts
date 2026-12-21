import { useEffect, useRef, useState } from "react";
import { useSelector, useStore } from "react-redux";
import type { ChatMessage } from "@core/chat/types";
import type { DiceNode, DiceResult } from "@core/dice/types";
import { blockedDiceFaces, diceFaces } from "@core/dice/individualReroll";
import { rerollDie } from "@core/dice/workerClient";
import { rerollChatDie } from "@store/encounterSlice";
import { isPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import type { RootState } from "@store/store";
import { usePersistence } from "@ui/persistence/PersistenceProvider";
import { rerollWithPresentation } from "./rollWithPresentation";
import type { DieRerollHandler } from "./DiceResultTree";

/** Commit only the selected result, and reject work from a stale encounter or roll. */
export function useIndividualDieReroll(message: ChatMessage, blocked = false, onReopenCheck?: (revisionId: string) => void) {
  const store = useStore<RootState>();
  const session = useSelector((state: RootState) => state.encounterLog.encounterSession);
  const { readOnly } = usePersistence();
  const active = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => active.current?.abort(), [session, message.id]);

  function forResult(result: DiceResult | undefined): DieRerollHandler | undefined {
    if (!result || blocked || busy || readOnly) return;
    const blockedFaces = blockedDiceFaces(result);
    return { canReroll: node => !blockedFaces.has(node), reroll: (node, restoreIndex) => void roll(result, node, restoreIndex) };
  }

  async function roll(result: DiceResult, node: DiceNode, restoreIndex?: number) {
    if (active.current || blocked || !isPersistenceWritable()) return;
    const faceIndex = diceFaces(result).indexOf(node);
    if (faceIndex < 0) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true); setError("");
    try {
      const replacement = await rerollWithPresentation(result, faceIndex, controller.signal, rerollDie, restoreIndex);
      if (controller.signal.aborted || !isPersistenceWritable() || store.getState().encounterLog.encounterSession !== session) return;
      store.dispatch(rerollChatDie({ id: message.id, resultId: result.id, expectedRevision: result.revisionId, roll: replacement }));
      if (!store.getState().encounter.present.chatMessages.byId[message.id]?.rolls?.some(roll => roll.id === replacement.id && roll.revisionId === replacement.revisionId)) throw new Error("This roll is no longer available to reroll.");
      if (result.role === "check" && message.invocation?.phase === "resolved" && replacement.revisionId) onReopenCheck?.(replacement.revisionId);
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Could not reroll die.");
    } finally {
      active.current = null;
      setBusy(false);
    }
  }

  return { forResult, busy, error };
}
