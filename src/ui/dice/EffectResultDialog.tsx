import { RefreshCw, Undo2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSelector, useStore } from "react-redux";
import type { ChatMessage } from "@core/chat/types";
import type { DiceResult } from "@core/dice/types";
import { visibleRolls } from "@core/dice/effectRolls";
import { hasEffectApplication } from "@core/dice/effectReroll";
import { rollFormulas } from "@core/dice/workerClient";
import { rerollChatEffects, returnChatRollToCheck } from "@store/encounterSlice";
import { isPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import type { RootState } from "@store/store";
import { usePersistence } from "@ui/persistence/PersistenceProvider";
import { StatusDialog } from "@ui/panels/status_panel/StatusDialog";
import { DICE_BUTTON, DICE_DEFER_COLOR, DiceIconButton } from "./DiceIconButton";
import { readResultDetailsView } from "./dicePreferences";
import { TargetRollResult } from "./TargetRollResult";
import { RollResultValue } from "./RollResultValue";
import { rollWithPresentation } from "./rollWithPresentation";
import { ApplyRollDialog } from "./RollApplicationControls";
import { useIndividualDieReroll } from "./useIndividualDieReroll";
import { RollFormula } from "./RollFormula";

/** Final result of a Rollable invocation, with optional rerolls before HP application. */
export function EffectResultDialog({ message, results, onClose }: { message: ChatMessage; results: DiceResult[]; onClose: () => void }) {
  const allEffects = message.rolls?.filter(roll => roll.role === "effect" && !roll.historical) ?? results;
  const displayed = visibleRolls(allEffects).map(item => item.result);
  const result = displayed[0];
  const multiple = displayed.length > 1;
  const commonFormula = displayed.every(roll => roll.formula === result.formula);
  const sharedTargets = message.invocation?.targets.filter(target => message.invocation?.decisions[target.id] !== "miss" && !displayed.some(roll => roll.targetId === target.id)).map(target => target.name) ?? [];
  const store = useStore<RootState>();
  const [session] = useState(() => store.getState().encounterLog.encounterSession);
  const [sumView, setSumView] = useState(() => readResultDetailsView() === "empirical");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [applying, setApplying] = useState(false);
  const dieReroll = useIndividualDieReroll(message, busy || applying);
  const { readOnly } = usePersistence();
  const effectKind = message.invocation?.rollable.effectKind;
  const applicableResults = results.filter(roll => roll.outcome === "sum");
  const applicationKind = applicableResults.length > 0 && (effectKind === "damage" || effectKind === "healing") ? effectKind : null;
  const applied = useSelector((state: RootState) => allEffects.some(roll => hasEffectApplication(state.encounter, roll.id) || message.rolls?.some(previous => previous.historical && previous.assignmentFor === roll.id)));
  const hasCheck = !!message.invocation?.rollable.checkFormula && message.rolls?.some(roll => roll.role === "check");
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  async function reroll() {
    if (active.current || dieReroll.busy || !isPersistenceWritable() || applied) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    try {
      const rolls = await rollWithPresentation(allEffects.map(roll => roll.formula), controller.signal, rollFormulas);
      if (controller.signal.aborted || !isPersistenceWritable() || store.getState().encounterLog.encounterSession !== session) return;
      if (rolls.length !== allEffects.length) throw new Error("Could not reroll effect.");
      const replacements = allEffects.map((previous, index) => ({ resultId: previous.id, roll: { ...rolls[index], role: "effect" as const, ...(previous.targetId ? { targetId: previous.targetId } : {}), ...(previous.assignmentFor ? { assignmentFor: rolls[allEffects.findIndex(roll => roll.id === previous.assignmentFor)].id, assignmentTargetName: previous.assignmentTargetName } : {}) } }));
      store.dispatch(rerollChatEffects({ id: message.id, replacements }));
    } catch (error) {
      if (!controller.signal.aborted) setError(error instanceof Error ? error.message : "Could not reroll effect.");
    } finally {
      active.current = null;
      setBusy(false);
    }
  }

  if (applying && applicationKind) return <ApplyRollDialog kind={applicationKind} message={message} result={applicableResults[0]} results={applicableResults} onClose={() => setApplying(false)} onDefer={onClose} onApplied={onClose} />;

  return <StatusDialog title={multiple ? "Effect results" : `Effect result: ${result.node.value}`} titleContent={multiple ? "Effect results" : "Effect result"} headerClassName="!mb-0 !items-center" onClose={onClose} compact compactWidth={multiple ? "content" : "24rem"} headerActions={<>
    {hasCheck ? <DiceIconButton label="Return to check result" disabled={busy || dieReroll.busy || readOnly || applied} onClick={() => {
      if (active.current || !isPersistenceWritable() || store.getState().encounterLog.encounterSession !== session) return;
      store.dispatch(returnChatRollToCheck({ id: message.id, resultId: results[0].id }));
    }}><Undo2 className="h-4 w-4" /></DiceIconButton> : null}
    <DiceIconButton label="Reroll" disabled={busy || dieReroll.busy || readOnly || applied} onClick={() => void reroll()}><RefreshCw className="h-4 w-4" /></DiceIconButton>
  </>}>
    {multiple ? <div className="my-3 grid grid-cols-[minmax(4rem,1fr)_minmax(0,max-content)_4rem] gap-x-2">
      {commonFormula ? <RollFormula formula={result.formula} className="col-span-3 mb-3" /> : null}
      {displayed.map(roll => <TargetRollResult key={roll.id} name={roll.targetId ? roll.assignmentTargetName ?? message.invocation?.targets.find(target => target.id === roll.targetId)?.name ?? "Target" : sharedTargets.join(", ") || "Shared effect"} result={roll} label="Effect result" showFormula={!commonFormula} onReroll={dieReroll.forResult(roll)} />)}
    </div> : <RollResultValue label="Effect result" result={result} formula={result.formula} sumView={sumView} onChange={setSumView} onReroll={dieReroll.forResult(result)} />}
    {error ? <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p> : null}
    {dieReroll.error ? <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">{dieReroll.error}</p> : null}
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-canvas-line pt-3">
      <button type="button" className={`${DICE_BUTTON} ${DICE_DEFER_COLOR}`} disabled={busy || dieReroll.busy} onClick={onClose}>Defer</button>
      {applicationKind ? <button type="button" className={DICE_BUTTON} disabled={busy || dieReroll.busy || readOnly} onClick={() => setApplying(true)}>{applicationKind === "damage" ? "Apply damage" : "Apply healing"}</button> : null}
    </div>
  </StatusDialog>;
}
