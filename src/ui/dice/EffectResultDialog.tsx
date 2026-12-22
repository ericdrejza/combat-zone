import { Pencil, RefreshCw, Undo2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSelector, useStore } from "react-redux";
import type { ChatMessage } from "@core/chat/types";
import type { DiceResult } from "@core/dice/types";
import { outstandingEffectApplications, visibleRolls } from "@core/dice/effectRolls";
import { hasEffectApplication } from "@core/dice/effectReroll";
import { rollFormulas } from "@core/dice/workerClient";
import { rerollChatEffects, returnChatRollToCheck } from "@store/encounterSlice";
import { isPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import type { RootState } from "@store/store";
import { usePersistence } from "@ui/persistence/PersistenceProvider";
import { StatusDialog } from "@ui/panels/status_panel/StatusDialog";
import { DICE_BUTTON, DICE_DEFER_COLOR, DiceIconButton } from "./DiceIconButton";
import { TargetRollResult } from "./TargetRollResult";
import { RollResultValue } from "./RollResultValue";
import { rollWithPresentation } from "./rollWithPresentation";
import { ApplyRollDialog } from "./RollApplicationControls";
import type { RollApplicationPresentation } from "./rollApplicationPresentation";
import { useApplyRollResults } from "./useApplyRollResults";
import { TouchTooltip } from "@ui/toolbar/TouchTooltip";
import { useIndividualDieReroll } from "./useIndividualDieReroll";
import { RollResultHeading } from "./RollResultHeading";
import { useFitDiceRows } from "./useFitDiceRows";
import { RollTargetNames } from "./RollTargetNames";
import { useLocateActor } from "@ui/canvas/locator/useLocateActor";

/** Final result of a Rollable invocation, with optional rerolls before HP application. */
export function EffectResultDialog({ message, results, onClose }: { message: ChatMessage; results: DiceResult[]; onClose: () => void }) {
  const actorLocate = useLocateActor();
  const dialogRef = useRef<HTMLDivElement>(null);
  useFitDiceRows(dialogRef);
  const allEffects = message.rolls?.filter(roll => roll.role === "effect" && !roll.historical) ?? results;
  const displayed = visibleRolls(allEffects).map(item => item.result);
  const result = displayed[0];
  const multiple = displayed.length > 1;
  const commonFormula = displayed.every(roll => roll.formula === result.formula);
  const sharedTargets = message.invocation?.targets.filter(target => message.invocation?.decisions[target.id] !== "miss" && !displayed.some(roll => roll.targetId === target.id)) ?? [];
  const targetsFor = (roll: DiceResult) => roll.targetId
    ? [{ id: roll.targetId, name: roll.assignmentTargetName ?? message.invocation?.targets.find(target => target.id === roll.targetId)?.name ?? "Target" }]
    : sharedTargets;
  const store = useStore<RootState>();
  const encounter = useSelector((state: RootState) => state.encounter.present);
  const [session] = useState(() => store.getState().encounterLog.encounterSession);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [applying, setApplying] = useState(false);
  const [presentation, setPresentation] = useState<RollApplicationPresentation | null>(null);
  const dieReroll = useIndividualDieReroll(message, busy || applying || !!presentation);
  const { readOnly } = usePersistence();
  const effectKind = message.invocation?.rollable.effectKind;
  const applicableResults = results.filter(roll => roll.outcome === "sum");
  const applicationKind = applicableResults.length > 0 && (effectKind === "damage" || effectKind === "healing") ? effectKind : null;
  const outstanding = outstandingEffectApplications(encounter, message);
  const quickTargets = outstanding.flatMap(item => {
    const result = allEffects.find(roll => roll.id === item.resultId);
    return result ? [{ actorId: item.actorId, result, amount: Math.max(0, result.node.value) }] : [];
  });
  const canQuickApply = quickTargets.length > 0 && quickTargets.length === outstanding.length && quickTargets.every(target => Number.isSafeInteger(target.amount));
  const commitApplications = useApplyRollResults(message, session);
  const quickApplying = useRef(false);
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

  async function quickApply() {
    if (!applicationKind || presentation || quickApplying.current || busy || dieReroll.busy || active.current || !isPersistenceWritable()) return;
    if (!canQuickApply) { setApplying(true); return; }
    quickApplying.current = true;
    setBusy(true);
    setError("");
    try {
      const committed = await commitApplications(applicationKind, quickTargets, true, setPresentation);
      if (!committed) setError("Could not apply the result. Check the targets and validation messages.");
    } catch (error) { setError(error instanceof Error ? error.message : "Could not apply result."); }
    finally { quickApplying.current = false; setBusy(false); }
  }

  const defer = () => { if (!busy && !dieReroll.busy) onClose(); };

  if ((applying || presentation) && applicationKind) return <ApplyRollDialog confirmation={presentation ?? undefined} kind={applicationKind} message={message} result={applicableResults[0]} results={applicableResults} initialSelectedIds={message.invocation?.targets.length ? outstanding.map(item => item.actorId) : undefined} onClose={() => setApplying(false)} onDefer={onClose} onApplied={onClose} />;

  return <StatusDialog dialogRef={dialogRef} suspended={actorLocate.locating} title={multiple ? "Effect results" : `Effect result: ${result.node.value}`} titleContent={multiple ? "Effect results" : "Effect result"} headerClassName="!mb-0 !items-center" onClose={defer} compact compactWidth="content" headerActions={<>
    {hasCheck ? <DiceIconButton label="Return to check result" disabled={busy || dieReroll.busy || readOnly || applied} onClick={() => {
      if (active.current || !isPersistenceWritable() || store.getState().encounterLog.encounterSession !== session) return;
      store.dispatch(returnChatRollToCheck({ id: message.id, resultId: results[0].id }));
    }}><Undo2 className="h-4 w-4" /></DiceIconButton> : null}
    <DiceIconButton label="Reroll" disabled={busy || dieReroll.busy || readOnly || applied} onClick={() => void reroll()}><RefreshCw className="h-4 w-4" /></DiceIconButton>
  </>}>
    <RollResultHeading name={message.invocation?.rollable.name} formula={commonFormula ? result.formula : undefined} />
    {multiple ? <div className="my-3 grid grid-cols-[minmax(4rem,1fr)_3rem_minmax(0,max-content)_4rem] gap-x-2">
      {displayed.map(roll => <TargetRollResult key={roll.id} targets={targetsFor(roll)} locateDisabled={busy || dieReroll.busy} onLocate={actorLocate.locate} result={roll} label="Effect result" showFormula={!commonFormula} onReroll={dieReroll.forResult(roll)} />)}
    </div> : <RollResultValue label="Effect result" result={result} onReroll={dieReroll.forResult(result)}
      targetPreview={targetsFor(result).length ? <RollTargetNames targets={targetsFor(result)} locateDisabled={busy || dieReroll.busy} onLocate={actorLocate.locate} /> : undefined} />}
    {error ? <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p> : null}
    {dieReroll.error ? <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">{dieReroll.error}</p> : null}
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-canvas-line pt-3">
        <button type="button" className={`${DICE_BUTTON} ${DICE_DEFER_COLOR}`} disabled={busy || dieReroll.busy} onClick={defer}>Defer</button>
        {applicationKind ? <div className="flex items-stretch" role="group" aria-label={`${applicationKind === "damage" ? "Apply damage" : "Apply healing"} options`}>
          <TouchTooltip label={canQuickApply ? `Apply ${applicationKind}` : "Choose targets or adjust amounts"}>
            <button type="button" className={`${DICE_BUTTON} !rounded-r-none focus-visible:ring-inset`} disabled={busy || dieReroll.busy || readOnly}
              title={canQuickApply ? `Apply ${applicationKind}` : "Choose targets or adjust amounts"} onClick={() => void quickApply()}>Apply {applicationKind}</button>
          </TouchTooltip>
          <DiceIconButton label={`Edit ${applicationKind} application`} className="!rounded-l-none !border-l-0" disabled={busy || dieReroll.busy || readOnly} onClick={() => setApplying(true)}><Pencil className="h-3 w-3" /></DiceIconButton>
        </div> : null}
    </div>
  </StatusDialog>;
}
