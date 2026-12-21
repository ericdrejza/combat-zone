import { useEffect, useRef, type RefObject } from "react";
import { useStore } from "react-redux";
import type { RootState } from "@store/store";
import { isPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import type { ReferencePick } from "@core/dice/canvasReferencePick";
import { logEntityReferencePick } from "@core/dice/logEntityReferencePick";
import { LOG_REFERENCE_PICK_EVENT, type LogReferencePick } from "./useSelectLogReference";

/** A Log reference click can also complete the draft's current unfinished reference. */
export function useLogReferencePick({ inputRef, draft, caret, bindings, enabled, onPick }: {
  inputRef: RefObject<HTMLTextAreaElement>; draft: string; caret: number; bindings: Record<string, string>;
  enabled: boolean; onPick: (pick: ReferencePick) => void;
}) {
  const store = useStore<RootState>();
  const latest = useRef({ draft, caret, bindings, enabled, onPick });
  latest.current = { draft, caret, bindings, enabled, onPick };
  useEffect(() => {
    const handle = (event: Event) => {
      const input = inputRef.current;
      const current = latest.current;
      if (!input || input.closest('[hidden]') || !current.enabled || !isPersistenceWritable()) return;
      const { kind, id } = (event as CustomEvent<LogReferencePick>).detail;
      const pick = logEntityReferencePick(store.getState().encounter.present, current.draft, current.caret, current.bindings, kind, id);
      if (pick) current.onPick(pick);
    };
    window.addEventListener(LOG_REFERENCE_PICK_EVENT, handle);
    return () => window.removeEventListener(LOG_REFERENCE_PICK_EVENT, handle);
  }, [inputRef, store]);
}
