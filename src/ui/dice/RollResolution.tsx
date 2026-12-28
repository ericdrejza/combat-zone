import { newlyLaunchedRolls, requestRollResolution } from "./resolutionRequests";
import { Dices, Pencil, RefreshCw, RotateCcw, Undo2 } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { useSelector, useStore } from "react-redux";
import type { RootState } from "@store/store";
import type { ChatMessage } from "@core/chat/types";
import type { DiceResult } from "@core/dice/types";
import { rerollChatCheck, resolveChatRoll, sendChatMessage, setChatRollDecisions } from "@store/encounterSlice";
import { isPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import { effectForActor, planEffects } from "@core/dice/effectRolls";
import { rollFormulas } from "@core/dice/workerClient";
import { usePersistence } from "@ui/persistence/PersistenceProvider";
import { StatusDialog } from "@ui/panels/status_panel/StatusDialog";
import { parseDiceFormula } from "@core/dice/parser";
import { CheckDecisionButton, MODIFIED_SUCCESS_OUTLINE, SUCCESS_COLOR } from "./CheckDecisionButton";
import { DiceResultTree } from "./DiceResultTree";
import { RollResultValue } from "./RollResultValue";
import { useDicePresentation } from "./dicePreferences";
import { EffectResultDialog } from "./EffectResultDialog";
import { DICE_BUTTON, DICE_CARD_BUTTON_FEEDBACK, DICE_DEFER_COLOR, DICE_INPUT, DiceIconButton } from "./DiceIconButton";
import { rollWithPresentation } from "./rollWithPresentation";
import { useIndividualDieReroll } from "./useIndividualDieReroll";
import { RollResultHeading } from "./RollResultHeading";
import { PendingEffectApplication } from "./PendingEffectApplication";
import { useFitDiceRows } from "./useFitDiceRows";
import { RollTargetNames } from "./RollTargetNames";
import { useLocateActor } from "@ui/canvas/locator/useLocateActor";

// An inset ring keeps the shared edge visible next to the adjacent icon button.
const SPLIT_BUTTON_FOCUS = "ring-inset enabled:focus:!border-canvas-ink enabled:focus:ring-2 enabled:focus:!ring-canvas-ink";

/** Only freshly launched rolls open automatically; saved pending rolls resume explicitly. */
export function RollResolution({ message, reopenedCheck, disabled = false }: { message: ChatMessage; reopenedCheck?: string; disabled?: boolean }) {
  const session = useSelector((s: RootState) => s.encounterLog.encounterSession);
  const [open, setOpen] = useState(() => newlyLaunchedRolls.has(message.id) ? { id: message.id, session } : null);
  const lastOpenedCheck = useRef<string>();
  const openMessage = useSelector((s: RootState) => open?.session === session ? s.encounter.present.chatMessages.byId[open.id] : undefined);
  useEffect(() => { newlyLaunchedRolls.delete(message.id); }, [message.id]);
  useEffect(() => {
    if (!reopenedCheck || lastOpenedCheck.current === reopenedCheck) return;
    lastOpenedCheck.current = reopenedCheck;
    newlyLaunchedRolls.delete(message.id);
    setOpen({ id: message.id, session });
  }, [reopenedCheck, message.id, session]);
  const { readOnly } = usePersistence();
  const openResult = (id: string) => {
    if (!requestRollResolution(id)) { newlyLaunchedRolls.delete(id); setOpen({ id, session }); }
  };
  return <>
    {message.invocation?.phase === "pending" ? <div className="mt-2 flex justify-center"><button type="button" className={`${DICE_BUTTON} ${DICE_CARD_BUTTON_FEEDBACK}`} disabled={readOnly || disabled} onClick={() => openResult(message.id)}>{message.invocation.checkRollMode === "perTarget" ? "Resolve checks" : "Resolve check"}</button></div> : null}
    {message.invocation?.phase === "resolved" ? <PendingEffectApplication message={message} disabled={disabled} onResolve={() => openResult(message.id)} /> : null}
    {openMessage && open ? <ActiveRollDialog message={openMessage} onClose={() => setOpen(null)} onNextCheck={id => setOpen({ id, session })} /> : null}
  </>;
}

/** A successful check advances to its effect result; failed checks have no effect dialog. */
export function ActiveRollDialog({ message, onClose, onNextCheck }: { message: ChatMessage; onClose: () => void; onNextCheck: (id: string) => void }) {
  if (message.invocation?.phase === "pending") return <ResolutionDialog message={message} onClose={onClose} onNextCheck={onNextCheck} />;
  const effects = message.rolls?.filter(result => result.role === "effect" && !result.assignmentFor && !result.historical) ?? [];
  return effects.length ? <EffectResultDialog message={message} results={effects} onClose={onClose} /> : null;
}
export function ResolutionDialog({ message, onClose, onNextCheck }: { message: ChatMessage; onClose: () => void; onNextCheck: (id: string) => void }) {
  const invocation = message.invocation!;
  const actorLocate = useLocateActor();
  const dialogRef = useRef<HTMLDivElement>(null);
  useFitDiceRows(dialogRef);
  const store = useStore<RootState>();
  const [session] = useState(store.getState().encounterLog.encounterSession);
  const [decisions, setDecisions] = useState(invocation.decisions);
  useEffect(() => setDecisions(invocation.decisions), [invocation.decisions]);
  const existingEffects = message.rolls?.filter(result => result.role === "effect" && !result.assignmentFor && !result.historical) ?? [];
  const formulas = invocation.effectFormulas ?? {};
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const dicePresentation = useDicePresentation();
  const [editTarget, setEditTarget] = useState<string | null>(null);
  const edit = editTarget !== null;
  const rows = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<string | null>(null);
  const resolveButton = useRef<HTMLButtonElement>(null);
  const focusResolve = useRef(false);
  useLayoutEffect(() => {
    if (edit) return;
    if (focusResolve.current) {
      resolveButton.current?.focus();
      focusResolve.current = false;
      returnFocus.current = null;
      return;
    }
    if (!returnFocus.current) return;
    const row = Array.from(rows.current?.querySelectorAll<HTMLElement>("[data-check-target]") ?? []).find(element => element.dataset.checkTarget === returnFocus.current);
    row?.querySelector<HTMLButtonElement>('[data-decision="hit"]')?.focus();
    returnFocus.current = null;
  }, [edit, decisions]);
  const originalFormula = invocation.rollable.effectFormula;
  const retainedFormula = (id: string) => existingEffects.find(roll => roll.targetId === id)?.formula ?? existingEffects.find(roll => !roll.targetId)?.formula ?? originalFormula;
  const committedFormula = (id: string) => formulas[id] ?? retainedFormula(id);
  const formula = editTarget === null ? originalFormula : drafts[editTarget] ?? committedFormula(editTarget);
  function setFormula(value: string) {
    if (editTarget !== null) setDrafts(previous => ({ ...previous, [editTarget]: value }));
  }
  const [busy, setBusy] = useState(false);
  const dieReroll = useIndividualDieReroll(message, busy || edit);
  const { readOnly } = usePersistence();
  const disabled = busy || dieReroll.busy || readOnly;
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const targets = invocation.targets.length ? invocation.targets : [{ id: "untargeted", name: "Check" }];
  async function finish(next = decisions, effectFormulas = formulas) {
    if (active.current || dieReroll.busy || !isPersistenceWritable() || targets.some(t => !next[t.id])) return;
    const controller = new AbortController(); active.current = controller; setBusy(true); setError("");
    try {
      const plans = planEffects(invocation, next, effectFormulas, existingEffects);
      if (plans.length > 20) throw new Error("Roll at most 20 separate effects at once.");
      const retained = plans.map(plan => existingEffects.find(roll => roll.targetId === plan.targetId && roll.formula === plan.formula));
      const newPlans = plans.filter((_, index) => !retained[index]);
      const rolled = newPlans.length ? await rollWithPresentation(newPlans.map(plan => plan.formula), controller.signal, rollFormulas) : [];
      if (rolled.length !== newPlans.length) throw new Error("Could not roll all effects.");
      let nextRoll = 0;
      const rolls: DiceResult[] = plans.map((plan, index) => retained[index] ?? { ...rolled[nextRoll++], role: "effect", ...(plan.targetId ? { targetId: plan.targetId } : {}) });
      const current = store.getState();
      const currentMessage = current.encounter.present.chatMessages.byId[message.id];
      if (controller.signal.aborted || !isPersistenceWritable() || current.encounterLog.encounterSession !== session || currentMessage?.invocation?.phase !== "pending") return;
      if (message.rolls?.filter(roll => roll.role === "check").some(previous => !currentMessage.rolls?.some(roll => roll.id === previous.id && roll.revisionId === previous.revisionId))) throw new Error("The check changed while rolling effects. Review its new result.");
      const assignments = currentMessage.rolls?.filter(roll => !roll.historical && roll.assignmentFor && roll.targetId && effectForActor(rolls, roll.targetId)?.id === roll.assignmentFor && next[roll.targetId] !== "miss") ?? [];
      const resolvedInvocation = { ...invocation, decisions: next, phase: "resolved" as const };
      store.dispatch(resolveChatRoll({ id: message.id, invocation: resolvedInvocation, rolls: [...rolls, ...assignments] }));
      if (!rolls.length) onClose();
    } catch (error) { setError(error instanceof Error ? error.message : "Could not resolve roll."); }
    finally { active.current = null; setBusy(false); }
  }
  async function rerollCheck(defer = false) {
    if (active.current || dieReroll.busy || !isPersistenceWritable()) return false;
    const controller = new AbortController(); active.current = controller; setBusy(true); setError("");
    try {
      const formulas = invocation.checkRollMode === "perTarget" ? targets.map(() => invocation.rollable.checkFormula || invocation.rollable.effectFormula) : [invocation.rollable.checkFormula || invocation.rollable.effectFormula];
      const rolls = await rollWithPresentation(formulas, controller.signal, rollFormulas);
      const current = store.getState();
      if (controller.signal.aborted || !isPersistenceWritable() || current.encounterLog.encounterSession !== session || current.encounter.present.chatMessages.byId[message.id]?.invocation?.phase !== "pending") return false;
      rolls.forEach((roll, index) => { roll.role = "check"; if (invocation.checkRollMode === "perTarget") roll.targetId = targets[index].id; });
      if (defer) {
        // Preserve the deferred result and adjudicate the new check in this dialog.
        const id = crypto.randomUUID();
        const nextInvocation = { ...invocation, decisions: {} };
        delete nextInvocation.effectFormulas;
        store.dispatch(sendChatMessage({ ...message, id, timestamp: Date.now(), rolls, invocation: nextInvocation }));
        onNextCheck(id);
        setDrafts({});
      } else {
        store.dispatch(rerollChatCheck({ id: message.id, rolls }));
      }
      setDecisions({});
      return true;
    } catch (error) { setError(error instanceof Error ? error.message : "Could not reroll check."); return false; }
    finally { active.current = null; setBusy(false); }
  }
  function completesWithKeyboard(next: typeof decisions, event: MouseEvent<HTMLButtonElement>) {
    return event.detail === 0 && targets.length > 1 && targets.some(target => !decisions[target.id]) && targets.every(target => next[target.id]);
  }
  function decide(id: string, value: "hit" | "miss", event: MouseEvent<HTMLButtonElement>, index: number) {
    if (active.current || !isPersistenceWritable()) return;
    const next = { ...decisions, [id]: value };
    if (completesWithKeyboard(next, event)) focusResolve.current = true;
    else advanceFocus(event.currentTarget, index, event.detail === 0);
    setDecisions(next);
    store.dispatch(setChatRollDecisions({ id: message.id, decisions: next }));
    // A single target resolves and rolls its effect immediately on success.
    if (targets.length === 1) void finish(next);
  }
  function saveEffectFormula(event: MouseEvent<HTMLButtonElement>) {
    if (editTarget === null || active.current || !isPersistenceWritable()) return;
    try { parseDiceFormula(formula); }
    catch (error) { setError(error instanceof Error ? error.message : "Invalid effect roll."); return; }
    setError("");
    const next = { ...decisions, [editTarget]: "hit" as const };
    const nextFormulas = { ...formulas };
    if (formula === retainedFormula(editTarget)) delete nextFormulas[editTarget];
    else nextFormulas[editTarget] = formula;
    if (targets.length === 1) { void finish(next, nextFormulas); return; }
    setDecisions(next);
    store.dispatch(setChatRollDecisions({ id: message.id, decisions: next, effectFormulas: nextFormulas }));
    if (completesWithKeyboard(next, event)) focusResolve.current = true;
    else returnFocus.current = editTarget;
    setEditTarget(null);
  }
  function navigateOptions(event: KeyboardEvent<HTMLDivElement>) {
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
    const button = event.target as HTMLButtonElement;
    const position = buttons.indexOf(button);
    if (position < 0) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      buttons[position + (event.key === "ArrowLeft" ? -1 : 1)]?.focus();
    }
  }
  function advanceFocus(button: HTMLButtonElement, index: number, keyboard: boolean) {
    if (!keyboard || index + 1 >= targets.length) return;
    const rows = button.closest('[role="dialog"]')?.querySelectorAll('[data-check-options]');
    rows?.[index + 1]?.querySelector<HTMLButtonElement>(`[data-decision="${button.dataset.decision}"]`)?.focus();
  }
  const checkResult = message.rolls?.find(result => result.role === "check");
  const attackResult = checkResult?.node.value;
  const singleTarget = targets.length === 1;
  const resolveLabel = planEffects(invocation, decisions, formulas, existingEffects).length > 1 ? "Resolve effects" : "Resolve effect";
  const title = edit ? "Edit effect roll" : invocation.checkRollMode === "perTarget" ? "Check results" : "Check result";
  const deferGroup = <div className="flex items-stretch" role="group" aria-label="Defer">
    <button type="button" className={`${DICE_BUTTON} ${DICE_DEFER_COLOR} ${SPLIT_BUTTON_FOCUS} !rounded-r-none`} disabled={busy || dieReroll.busy} onClick={onClose}>Defer</button>
    <DiceIconButton className={`${DICE_DEFER_COLOR} !rounded-l-none !border-l-0`} label="Defer and roll again" disabled={disabled} onClick={() => void rerollCheck(true)}><Dices className="h-4 w-4" /></DiceIconButton>
  </div>;
  const errors = <>
    {error ? <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p> : null}
    {dieReroll.error ? <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">{dieReroll.error}</p> : null}
  </>;
  return <StatusDialog dialogRef={dialogRef} suspended={actorLocate.locating} title={edit || invocation.checkRollMode === "perTarget" ? title : title + ": " + (attackResult ?? "—")} titleContent={title} headerClassName={edit ? "" : "!mb-0 !items-center"} onClose={onClose} compact compactWidth="content" headerActions={!edit ? <DiceIconButton label="Reroll" disabled={disabled} onClick={() => void rerollCheck()}><RefreshCw className="h-4 w-4" /></DiceIconButton> : undefined}>
    {edit ? <><label>Effect roll<input className={`${DICE_INPUT} mt-2`} aria-label="Effect roll" value={formula} disabled={disabled} onChange={e => setFormula(e.target.value)} /></label>
      <div className="mt-3 flex items-center justify-between gap-2">
        <DiceIconButton label="Back" disabled={disabled} onClick={() => setEditTarget(null)}><Undo2 className="h-4 w-4" /></DiceIconButton>
        <DiceIconButton label="Revert to original" disabled={disabled || formula === invocation.rollable.effectFormula} onClick={() => setFormula(invocation.rollable.effectFormula)}><RotateCcw className="h-4 w-4" /></DiceIconButton>
        <DiceIconButton label={targets.length > 1 ? "Save modified effect roll" : "Roll"} disabled={disabled || !formula.trim()} onClick={saveEffectFormula}><Dices className="h-4 w-4" /></DiceIconButton>
      </div>
    </> : <>
      <RollResultHeading name={invocation.rollable.name} formula={checkResult?.formula ?? invocation.rollable.checkFormula} />
      {invocation.checkRollMode !== "perTarget" ? <RollResultValue label="Check result" result={checkResult} onReroll={dieReroll.forResult(checkResult)} separateTargetRows={!singleTarget}
        targetPreview={singleTarget && invocation.targets.length ? <RollTargetNames targets={invocation.targets} locateDisabled={busy || dieReroll.busy} onLocate={actorLocate.locate} /> : undefined} /> : null}
      {!singleTarget && invocation.checkRollMode !== "perTarget" ? <hr className="my-4 border-canvas-line" /> : null}
      {singleTarget ? errors : null}
      <div ref={rows}>{targets.map((t, index) => {
        const modified = decisions[t.id] === "hit" && committedFormula(t.id) !== originalFormula;
        const independent = invocation.checkRollMode === "perTarget";
        const targetResult = independent ? message.rolls?.find(result => result.role === "check" && result.targetId === t.id) : undefined;
        return <div data-check-target={t.id} className={`flex flex-wrap items-center justify-between gap-2 ${singleTarget ? "mt-4 border-t border-canvas-line pt-3" : "my-3 gap-y-3"} ${invocation.checkRollMode === "perTarget" ? "border-t border-canvas-line pt-3" : ""}`} key={t.id}>
        {!singleTarget ? independent
          ? <div data-dice-fit="4" data-dice-fit-balanced className="dice-check-fit grid w-full grid-cols-[minmax(0,1fr)_3rem_minmax(0,1fr)] items-center gap-2">
              <RollTargetNames targets={[t]} columns locateDisabled={busy || dieReroll.busy} onLocate={actorLocate.locate} />
              <div className="dice-fit-expression dice-effect-expression min-w-0 text-right text-sm text-canvas-muted"><div data-dice-expression className="ml-auto w-max max-w-full">{targetResult ? <DiceResultTree node={targetResult.node} image={dicePresentation === "images"} onReroll={dieReroll.forResult(targetResult)} /> : null}</div></div>
            </div>
          : <RollTargetNames targets={[t]} locateDisabled={busy || dieReroll.busy} onLocate={actorLocate.locate} /> : null}
        <div data-check-options className={`w-full items-center gap-2 ${independent ? "grid grid-cols-[auto_minmax(0,1fr)_auto]" : "flex flex-wrap justify-between"}`} onKeyDown={navigateOptions}>
          {singleTarget ? deferGroup : null}
          <div className={singleTarget ? "ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2" : "contents"}>
            <CheckDecisionButton decision="miss" selected={decisions[t.id] === "miss"} disabled={disabled} onClick={event => decide(t.id, "miss", event, index)} />
            {independent ? <span className="min-w-0 break-all text-center text-3xl font-bold" aria-live="polite" aria-label={`Check result ${targetResult?.node.value ?? "—"}`}>{targetResult?.node.value ?? "—"}</span> : null}
            <div className={`flex min-w-0 flex-wrap items-center justify-end gap-2 ${independent ? "max-w-[min(12rem,45vw)]" : singleTarget ? "ml-auto max-w-full" : "ml-auto flex-1 basis-[9rem]"}`}>
              {modified ? <span className="min-w-0 max-w-full break-words font-mono text-xs text-canvas-muted">* {committedFormula(t.id)}</span> : null}
              <div className={`flex shrink-0 items-stretch ${modified ? MODIFIED_SUCCESS_OUTLINE : ""}`} role="group" aria-label={`Success ${t.name}`}>
                <CheckDecisionButton decision="hit" selected={decisions[t.id] === "hit"} modified={modified} initialFocus={t.id === targets[0].id} disabled={disabled} onClick={event => decide(t.id, "hit", event, index)} />
                <DiceIconButton className={`${SUCCESS_COLOR} !rounded-l-none !border-l-0`} label={`Edit effect roll for ${t.name}`} disabled={disabled} onClick={() => { setError(""); setEditTarget(t.id); }}><Pencil className="h-3 w-3" /></DiceIconButton>
              </div>
            </div>
          </div>
        </div>
      </div>; })}</div>
      {!singleTarget ? <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-canvas-line pt-3">
        {deferGroup}
        <button ref={resolveButton} type="button" className={DICE_BUTTON} disabled={disabled || targets.some(t => !decisions[t.id])} onClick={() => void finish()}>{resolveLabel}</button>
      </div> : null}
    </>}
    {edit || !singleTarget ? errors : null}
  </StatusDialog>;
}
