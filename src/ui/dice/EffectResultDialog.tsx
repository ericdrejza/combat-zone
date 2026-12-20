import { RefreshCw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSelector, useStore } from "react-redux";
import type { DiceResult } from "@core/dice/types";
import { hasEffectApplication } from "@core/dice/effectReroll";
import { rollFormulas } from "@core/dice/workerClient";
import { rerollChatEffect } from "@store/encounterSlice";
import { isPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import type { RootState } from "@store/store";
import { usePersistence } from "@ui/persistence/PersistenceProvider";
import { StatusDialog } from "@ui/panels/status_panel/StatusDialog";
import { DiceIconButton } from "./DiceIconButton";
import { readResultDetailsView } from "./dicePreferences";
import { RollResultValue } from "./RollResultValue";
import { rollWithPresentation } from "./rollWithPresentation";

/** Final result of a Rollable invocation, with optional rerolls before HP application. */
export function EffectResultDialog({ messageId, result, onClose }: { messageId: string; result: DiceResult; onClose: () => void }) {
  const store = useStore<RootState>();
  const [session] = useState(() => store.getState().encounterLog.encounterSession);
  const [sumView, setSumView] = useState(() => readResultDetailsView() === "empirical");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { readOnly } = usePersistence();
  const applied = useSelector((state: RootState) => hasEffectApplication(state.encounter, result.id));
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  async function reroll() {
    if (active.current || !isPersistenceWritable() || applied) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    try {
      const [roll] = await rollWithPresentation([result.formula], controller.signal, rollFormulas);
      if (controller.signal.aborted || !isPersistenceWritable() || store.getState().encounterLog.encounterSession !== session) return;
      if (!roll) throw new Error("Could not reroll effect.");
      store.dispatch(rerollChatEffect({ id: messageId, resultId: result.id, roll: { ...roll, role: "effect" } }));
    } catch (error) {
      if (!controller.signal.aborted) setError(error instanceof Error ? error.message : "Could not reroll effect.");
    } finally {
      active.current = null;
      setBusy(false);
    }
  }

  return <StatusDialog title={`Effect result: ${result.node.value}`} titleContent="Effect result" headerClassName="!mb-0 !items-center" onClose={onClose} cancelOnBackdrop compact compactWidth="24rem" headerActions={<>
    <DiceIconButton label="Reroll" disabled={busy || readOnly || applied} onClick={() => void reroll()}><RefreshCw className="h-4 w-4" /></DiceIconButton>
    <DiceIconButton label="Close dialog" data-dialog-initial-focus="true" onClick={onClose}><X className="h-4 w-4" /></DiceIconButton>
  </>}>
    <RollResultValue label="Effect result" result={result} formula={result.formula} sumView={sumView} onChange={setSumView} />
    {error ? <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p> : null}
  </StatusDialog>;
}
