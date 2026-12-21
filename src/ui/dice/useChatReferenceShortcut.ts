import { useLayoutEffect, type RefObject } from "react";
import { useStore } from "react-redux";
import type { RootState } from "@store/store";
import { isPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import { canvasReferencePick, type ReferencePick } from "@core/dice/canvasReferencePick";
import { useChatReferenceKey, useChatReferenceRequest } from "./ChatReferenceShortcutProvider";

/** Start a reference from the workspace without stealing text or dialog input. */
export function useChatReferenceShortcut({ inputRef, draft, enabled, onPick }: {
  inputRef: RefObject<HTMLTextAreaElement>; draft: string; enabled: boolean;
  onPick: (pick: ReferencePick) => void;
}) {
  const store = useStore<RootState>();
  const request = useChatReferenceRequest();
  function insert() {
    const input = inputRef.current;
    if (!input || input.closest('[hidden]') || !enabled || !isPersistenceWritable()) return false;
    const text = `${draft}${draft && !/[\s\[,]$/.test(draft) ? " " : ""}@`;
    const state = store.getState();
    const { selectedEntityType: kind, selectedIds } = state.interaction.selection;
    const pick = selectedIds.length === 1 && (kind === "actor" || kind === "zone" || kind === "engagement")
      ? canvasReferencePick(state.encounter.present, text, text.length, kind, selectedIds[0]) : null;
    onPick(pick ?? { text, caret: text.length, bindings: {} });
    input.focus();
    return true;
  }
  useChatReferenceKey(!request && enabled, insert);
  // A request can arrive before the selected tab or drawer mounts its composer.
  useLayoutEffect(() => {
    if (!request?.requested || inputRef.current?.closest('[hidden]')) return;
    insert();
    request.consume();
  });
}
