import { newlyLaunchedRolls } from "./resolutionRequests";
import { Dices, Pencil, RefreshCw, RotateCcw, Undo2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSelector, useStore } from "react-redux";
import type { RootState } from "@store/store";
import type { ChatMessage } from "@core/chat/types";
import { rerollChatCheck, resolveChatRoll, sendChatMessage, setChatRollDecisions } from "@store/encounterSlice";
import { isPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import { rollFormulas } from "@core/dice/workerClient";
import { usePersistence } from "@ui/persistence/PersistenceProvider";
import { StatusDialog } from "@ui/panels/status_panel/StatusDialog";
import { TouchTooltip } from "@ui/toolbar/TouchTooltip";
import { RollResultValue } from "./RollResultValue";
import { readResultDetailsView } from "./dicePreferences";
import { EffectResultDialog } from "./EffectResultDialog";
import { DICE_BUTTON, DICE_INPUT, DiceIconButton } from "./DiceIconButton";
import { rollWithPresentation } from "./rollWithPresentation";

const DEFER_COLOR = "!border-blue-300 bg-blue-50 enabled:text-blue-700 enabled:hover:!bg-blue-100 dark:!border-blue-800 dark:bg-blue-950 dark:enabled:text-blue-300 dark:enabled:hover:!bg-blue-900";
const FAILURE_COLOR = "!border-red-300 bg-red-50 enabled:text-red-700 enabled:hover:!bg-red-100 dark:!border-red-800 dark:bg-red-950 dark:enabled:text-red-300 dark:enabled:hover:!bg-red-900";
const SUCCESS_COLOR = "!border-green-300 bg-green-50 enabled:text-green-700 enabled:hover:!bg-green-100 dark:!border-green-800 dark:bg-green-950 dark:enabled:text-green-300 dark:enabled:hover:!bg-green-900";

/** Only freshly launched rolls open automatically; saved pending rolls resume explicitly. */
export function RollResolution({ message }: { message: ChatMessage }) {
  const session = useSelector((s: RootState) => s.encounterLog.encounterSession);
  const [open, setOpen] = useState(() => newlyLaunchedRolls.has(message.id) ? { id: message.id, session } : null);
  const openMessage = useSelector((s: RootState) => open?.session === session ? s.encounter.present.chatMessages.byId[open.id] : undefined);
  useEffect(() => { newlyLaunchedRolls.delete(message.id); }, [message.id]);
  const { readOnly } = usePersistence();
  const openCheck = (id: string) => setOpen({ id, session });
  return <>
    {message.invocation?.phase === "pending" ? <div className="mt-2"><button type="button" className={DICE_BUTTON} disabled={readOnly} onClick={() => openCheck(message.id)}>Resolve Success / Failure</button></div> : null}
    {openMessage ? <ActiveRollDialog message={openMessage} onClose={() => setOpen(null)} onNextCheck={openCheck} /> : null}
  </>;
}

/** A successful check advances to its effect result; failed checks have no effect dialog. */
export function ActiveRollDialog({ message, onClose, onNextCheck }: { message: ChatMessage; onClose: () => void; onNextCheck: (id: string) => void }) {
  if (message.invocation?.phase === "pending") return <ResolutionDialog message={message} onClose={onClose} onNextCheck={onNextCheck} />;
  const effect = message.rolls?.find(result => result.role === "effect");
  return effect ? <EffectResultDialog messageId={message.id} result={effect} onClose={onClose} /> : null;
}
export function ResolutionDialog({ message, onClose, onNextCheck }: { message: ChatMessage; onClose: () => void; onNextCheck: (id: string) => void }) {
  const invocation = message.invocation!;
  const store = useStore<RootState>();
  const [session] = useState(store.getState().encounterLog.encounterSession);
  const [decisions, setDecisions] = useState(invocation.decisions);
  const [formula, setFormula] = useState(invocation.rollable.effectFormula);
  const [sumView, setSumView] = useState(() => readResultDetailsView() === "empirical");
  const [editTarget, setEditTarget] = useState<string | null>(null);
  const edit = editTarget !== null;
  const editDecisions = editTarget === null ? decisions : { ...decisions, [editTarget]: "hit" as const };
  const [busy, setBusy] = useState(false);
  const { readOnly } = usePersistence();
  const disabled = busy || readOnly;
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const targets = invocation.targets.length ? invocation.targets : [{ id: "untargeted", name: "Check" }];
  async function finish(next = decisions) {
    if (active.current || !isPersistenceWritable() || targets.some(t => !next[t.id])) return;
    const controller = new AbortController(); active.current = controller; setBusy(true); setError("");
    try {
      const hit = targets.some(t => next[t.id] === "hit");
      const rolls = hit ? await rollWithPresentation([formula], controller.signal, rollFormulas) : [];
      const current = store.getState();
      if (controller.signal.aborted || !isPersistenceWritable() || current.encounterLog.encounterSession !== session || current.encounter.present.chatMessages.byId[message.id]?.invocation?.phase !== "pending") return;
      rolls.forEach(r => { r.role = "effect"; });
      store.dispatch(resolveChatRoll({ id: message.id, invocation: { ...invocation, decisions: next, phase: "resolved" }, rolls }));
      if (!rolls.length) onClose();
    } catch (error) { setError(error instanceof Error ? error.message : "Could not resolve roll."); }
    finally { active.current = null; setBusy(false); }
  }
  async function rerollCheck(defer = false) {
    if (active.current || !isPersistenceWritable()) return false;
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
        store.dispatch(sendChatMessage({ ...message, id, timestamp: Date.now(), rolls, invocation: { ...invocation, decisions: {} } }));
        onNextCheck(id);
        setFormula(invocation.rollable.effectFormula);
      } else {
        store.dispatch(rerollChatCheck({ id: message.id, rolls }));
      }
      setDecisions({});
      return true;
    } catch (error) { setError(error instanceof Error ? error.message : "Could not reroll check."); return false; }
    finally { active.current = null; setBusy(false); }
  }
  function decide(id: string, value: "hit" | "miss") {
    if (active.current || !isPersistenceWritable()) return;
    const next = { ...decisions, [id]: value }; setDecisions(next);
    store.dispatch(setChatRollDecisions({ id: message.id, decisions: next }));
    // A single target resolves and rolls its effect immediately on success.
    if (targets.length === 1) void finish(next);
  }
  const checkResult = message.rolls?.find(result => result.role === "check");
  const attackResult = checkResult?.node.value;
  const title = edit ? "Edit effect roll" : invocation.checkRollMode === "perTarget" ? "Check results" : "Check result";
  return <StatusDialog title={edit || invocation.checkRollMode === "perTarget" ? title : title + ": " + (attackResult ?? "—")} titleContent={title} headerClassName={edit ? "" : "!mb-0 !items-center"} onClose={onClose} cancelOnBackdrop compact compactWidth="24rem" headerActions={!edit ? <DiceIconButton label="Reroll" disabled={disabled} onClick={() => void rerollCheck()}><RefreshCw className="h-4 w-4" /></DiceIconButton> : undefined}>
    {edit ? <><label>Effect roll<input className={`${DICE_INPUT} mt-2`} aria-label="Effect roll" value={formula} disabled={disabled} onChange={e => setFormula(e.target.value)} /></label>
      <div className="mt-3 flex items-center justify-between gap-2">
        <DiceIconButton label="Back" disabled={disabled} onClick={() => setEditTarget(null)}><Undo2 className="h-4 w-4" /></DiceIconButton>
        <DiceIconButton label="Revert to original" disabled={disabled || formula === invocation.rollable.effectFormula} onClick={() => setFormula(invocation.rollable.effectFormula)}><RotateCcw className="h-4 w-4" /></DiceIconButton>
        <DiceIconButton label="Roll" disabled={disabled || !formula.trim() || targets.some(t => !editDecisions[t.id])} onClick={() => void finish(editDecisions)}><Dices className="h-4 w-4" /></DiceIconButton>
      </div>
    </> : <>
      {invocation.checkRollMode !== "perTarget" ? <RollResultValue label="Check result" result={checkResult} formula={invocation.rollable.checkFormula} sumView={sumView} onChange={setSumView} /> : null}
      {targets.map(t => <div className={`flex flex-wrap items-center justify-between gap-2 ${invocation.checkRollMode === "perTarget" ? "my-2" : ""}`} key={t.id}>
        {t.id !== "untargeted" ? <>
          <span className="min-w-0 break-words">{t.name}</span>
          {invocation.checkRollMode === "perTarget" ? <span className="mx-3 text-3xl font-bold" aria-live="polite" aria-label={`Check result ${message.rolls?.find(result => result.role === "check" && result.targetId === t.id)?.node.value}`}>{message.rolls?.find(result => result.role === "check" && result.targetId === t.id)?.node.value}</span> : null}
        </> : null}
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          {t.id === "untargeted" ? <div className="flex items-stretch" role="group" aria-label="Defer">
            <button type="button" className={`${DICE_BUTTON} ${DEFER_COLOR} !rounded-r-none`} disabled={disabled} onClick={onClose}>Defer</button>
            <DiceIconButton className={`${DEFER_COLOR} !rounded-l-none !border-l-0`} label="Defer and roll again" disabled={disabled} onClick={() => void rerollCheck(true)}><Dices className="h-4 w-4" /></DiceIconButton>
          </div> : null}
          <TouchTooltip label="Do not roll effect dice"><button type="button" title="Do not roll effect dice" className={`${DICE_BUTTON} ${FAILURE_COLOR} ${decisions[t.id] === "miss" ? "enabled:ring-2 enabled:ring-red-500" : ""}`} disabled={disabled} aria-pressed={decisions[t.id] === "miss"} onClick={() => decide(t.id, "miss")}>Failure</button></TouchTooltip>
          <div className="flex items-stretch" role="group" aria-label={`Success ${t.name}`}>
            <TouchTooltip label="Roll effect dice"><button type="button" title="Roll effect dice" data-dialog-initial-focus={t.id === targets[0].id || undefined} className={`${DICE_BUTTON} ${SUCCESS_COLOR} !rounded-r-none ${decisions[t.id] === "hit" ? "enabled:ring-2 enabled:ring-green-500" : ""}`} disabled={disabled} aria-pressed={decisions[t.id] === "hit"} onClick={() => decide(t.id, "hit")}>Success</button></TouchTooltip>
            <DiceIconButton className={`${SUCCESS_COLOR} !rounded-l-none !border-l-0`} label={`Edit effect roll for ${t.name}`} disabled={disabled} onClick={() => setEditTarget(t.id)}><Pencil className="h-3 w-3" /></DiceIconButton>
          </div>
        </div>
      </div>)}
      {targets.length > 1 ? <div className="mt-3 flex justify-end"><button type="button" className={DICE_BUTTON} disabled={disabled || targets.some(t => !decisions[t.id])} onClick={() => void finish()}>Resolve targets</button></div> : null}
    </>}
    {error ? <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p> : null}
  </StatusDialog>;
}
