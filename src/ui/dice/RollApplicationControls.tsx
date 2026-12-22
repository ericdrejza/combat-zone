import { ApplyRollActorPicker, APPLY_FACTIONS } from "./ApplyRollActorPicker";
import { RollApplicationAmount } from "./RollApplicationAmount";
import { TouchTooltip } from "@ui/toolbar/TouchTooltip";
import { HeartMinus, HeartPlus, Undo2, UsersRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSelector, useStore } from "react-redux";
import type { RootState } from "@store/store";
import type { ChatMessage } from "@core/chat/types";
import type { DiceResult } from "@core/dice/types";
import { rerollChatAssignment } from "@store/encounterSlice";
import { effectForActor } from "@core/dice/effectRolls";
import { rollFormulas } from "@core/dice/workerClient";
import { isPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import { rollWithPresentation } from "./rollWithPresentation";
import { usePersistence } from "@ui/persistence/PersistenceProvider";
import { ConfirmStatusDialog, StatusDialog } from "@ui/panels/status_panel/StatusDialog";
import { DICE_BUTTON, DICE_CARD_BUTTON_FEEDBACK, DICE_DEFER_COLOR, DiceIconButton } from "./DiceIconButton";
import { previewDiceTarget } from "./MentionSuggestions";
import { useLocateActor } from "@ui/canvas/locator/useLocateActor";
import type { RollApplicationPresentation } from "./rollApplicationPresentation";
import { useRollApplicationPresentation } from "./useRollApplicationPresentation";
import { useApplyRollResults } from "./useApplyRollResults";
import { requestRollApplication } from "./resolutionRequests";

export function RollApplicationControls({ message, result, disabled = false }: { message: ChatMessage; result: DiceResult; disabled?: boolean }) {
  const [kind, setKind] = useState<"healing" | "damage" | null>(null);
  const { readOnly } = usePersistence();
  const effectKind = result.role === "effect" ? message.invocation?.rollable.effectKind : undefined;
  if (message.invocation?.rollable.effectKind === "none") return null;
  const openApplication = (kind: "damage" | "healing") => {
    if (!requestRollApplication(message.id, { kind, result })) setKind(kind);
  };
  return <div className="flex flex-wrap items-center gap-2">
    {(!effectKind || effectKind === "damage") ? <DiceIconButton className={DICE_CARD_BUTTON_FEEDBACK} label="Apply Damage" disabled={readOnly || disabled} onClick={() => openApplication("damage")}><HeartMinus className="h-4 w-4" /></DiceIconButton> : null}
    {(!effectKind || effectKind === "healing") ? <DiceIconButton className={DICE_CARD_BUTTON_FEEDBACK} label="Apply Healing" disabled={readOnly || disabled} onClick={() => openApplication("healing")}><HeartPlus className="h-4 w-4" /></DiceIconButton> : null}
    {kind ? <ApplyRollDialog key={kind} kind={kind} message={message} result={result} onClose={() => setKind(null)} /> : null}
  </div>;
}
export function ApplyRollDialog({ kind, message, result, results = [result], initialSelectedIds, confirmation, onClose, onDefer = onClose, onApplied = onClose }: { kind: "healing" | "damage"; message: ChatMessage; result: DiceResult; results?: DiceResult[]; initialSelectedIds?: string[]; confirmation?: RollApplicationPresentation; onClose: () => void; onDefer?: () => void; onApplied?: () => void }) {
  const [presentation, setPresentation] = useState(confirmation);
  const sequence = useRollApplicationPresentation(presentation);
  const actorLocate = useLocateActor();
  const encounter = useSelector((s: RootState) => s.encounter.present);
  const session = useSelector((s: RootState) => s.encounterLog.encounterSession);
  const store = useStore<RootState>();
  const [initialSession] = useState(session);
  const [grouped, setGrouped] = useState(true);
  const currentRolls = (encounter.chatMessages.byId[message.id]?.rolls ?? message.rolls ?? []).filter(roll => !roll.historical);
  const sources = results.map(roll => currentRolls.find(item => item.id === (roll.assignmentFor ?? roll.id)) ?? roll);
  const sourceFor = (id: string) => effectForActor(sources, id) ?? sources[0];
  const assignmentFor = (id: string) => currentRolls.find(roll => roll.assignmentFor === sourceFor(id).id && roll.targetId === id);
  const resultFor = (id: string) => assignmentFor(id) ?? sourceFor(id);
  const invocation = message.invocation;
  const scoped = !!invocation?.targets.length || !!result.targetId || results.length > 1;
  const successfulTargets = invocation?.targets.filter(target => !invocation.rollable.checkFormula || invocation.decisions[target.id] === "hit") ?? [];
  const matchingTargets = successfulTargets.filter(target => {
    if (!effectForActor(sources, target.id)) return false;
    const individual = currentRolls.find(roll => roll.role === "effect" && !roll.assignmentFor && roll.targetId === target.id);
    return !individual || sources.some(source => source.id === individual.id);
  });
  const available = scoped ? new Set(result.assignmentFor && result.targetId ? [result.targetId] : matchingTargets.map(target => target.id)) : undefined;
  const [selected, setSelected] = useState(() => confirmation ? new Set(confirmation.map(item => item.actorId)) : initialSelectedIds ? new Set(initialSelectedIds) : available ?? new Set(successfulTargets.map(target => target.id)));
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [completed, setCompleted] = useState(!!confirmation);
  const [error, setError] = useState("");
  const completionButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (completed) completionButton.current?.focus(); }, [completed]);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => () => previewDiceTarget(null), []);
  const { readOnly } = usePersistence();
  const commitApplications = useApplyRollResults(message, initialSession);
  const label = kind === "damage" ? "Apply damage" : "Apply healing";
  const factions = APPLY_FACTIONS;
  const confirmedIds = presentation ? new Set(presentation.map(item => item.actorId)) : undefined;
  const actors = encounter.actors.allIds.filter(id => confirmedIds ? confirmedIds.has(id) : !available || available.has(id)).map(id => encounter.actors.byId[id]).sort((a, b) => (!grouped ? 0 : factions.indexOf(a.layoutGroup) - factions.indexOf(b.layoutGroup)) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const eligible = actors.filter(a => selected.has(a.id) && a.hitPoints);
  const unavailableTargets = presentation ? [] : invocation?.targets.filter(target => available?.has(target.id) && !encounter.actors.byId[target.id]) ?? [];
  const originalAmount = (id: string) => Math.max(0, resultFor(id).node.value);
  const value = (id: string) => amounts[id] ?? String(originalAmount(id));
  const valid = eligible.length > 0 && eligible.every(a => value(a.id).trim() && Number.isSafeInteger(Number(value(a.id))) && Number(value(a.id)) >= 0);
  const appliedActors = new Set(encounter.rollApplications.allIds.map(id => encounter.rollApplications.byId[id]).filter(receipt => receipt.resultId === resultFor(receipt.actorId).id).map(receipt => receipt.actorId));
  const prior = eligible.some(actor => appliedActors.has(actor.id));
  async function rerollAmount(id: string) {
    if (active.current || busy || !isPersistenceWritable()) return;
    const source = sourceFor(id);
    const controller = new AbortController();
    active.current = controller;
    setBusy(true); setError("");
    try {
      const [roll] = await rollWithPresentation([resultFor(id).formula], controller.signal, rollFormulas);
      if (controller.signal.aborted || !isPersistenceWritable() || store.getState().encounterLog.encounterSession !== initialSession) return;
      if (!roll) throw new Error("Could not reroll amount.");
      const actor = store.getState().encounter.present.actors.byId[id];
      if (!actor) return;
      store.dispatch(rerollChatAssignment({ id: message.id, sourceId: source.id, roll: { ...roll, ...(source.role ? { role: source.role } : {}), targetId: id, assignmentFor: source.id, assignmentTargetName: actor.name } }));
      if (!store.getState().encounter.present.chatMessages.byId[message.id]?.rolls?.some(item => item.id === roll.id)) throw new Error("Could not save the rerolled amount.");
      setAmounts(previous => { const next = { ...previous }; delete next[id]; return next; });
    } catch (error) {
      if (!controller.signal.aborted) setError(error instanceof Error ? error.message : "Could not reroll amount.");
    } finally {
      active.current = null;
      setBusy(false);
    }
  }
  async function apply() {
    if (!valid || busy || readOnly || completed) return;
    setBusy(true); setError(""); setConfirm(false);
    const applications = eligible.map(a => ({ actorId: a.id, result: resultFor(a.id), amount: Number(value(a.id)) }));
    try {
      const applied = await commitApplications(kind, applications, false, setPresentation);
      if (applied) { setCompleted(true); setEditing(null); }
      else setError("Could not apply the result. Check the targets and validation messages.");
    } catch (error) { setError(error instanceof Error ? error.message : "Could not apply result."); }
    finally { setBusy(false); }
  }
  return <StatusDialog suspended={actorLocate.locating} title={label} onClose={completed ? sequence.running ? sequence.skip : onApplied : onClose} headerActions={<>
    {!completed ? <DiceIconButton label="Back" className="h-9 w-9" disabled={busy} onClick={onClose}><Undo2 aria-hidden="true" className="h-4 w-4" /></DiceIconButton> : null}
    <TouchTooltip label="Group by faction"><button type="button" aria-label="Group by faction" title="Group by faction" aria-pressed={grouped} disabled={busy || readOnly || sequence.running} onClick={() => setGrouped(value => !value)}
    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border focus-visible:ring-2 focus-visible:ring-canvas-ink disabled:cursor-not-allowed disabled:text-canvas-muted disabled:opacity-40 ${grouped ? "border-canvas-ink bg-canvas-ink text-canvas-on-ink enabled:hover:bg-canvas-ink/80" : "border-canvas-line enabled:hover:bg-canvas-surface"}`}><UsersRound aria-hidden="true" className="h-4 w-4" /></button></TouchTooltip></>}>
    {unavailableTargets.length ? <p className="mb-2 text-sm text-canvas-muted">Unavailable targets: {unavailableTargets.map(target => target.name).join(", ")}</p> : null}
    <ApplyRollActorPicker applied={appliedActors} actors={actors} grouped={grouped} selected={selected} disabled={busy || readOnly || completed} listRef={sequence.listRef} presentation={presentation ? { health: sequence.health, activeActorId: sequence.activeActorId, kind } : undefined} locateDisabled={busy || confirm || sequence.running} onLocate={(id, button) => { previewDiceTarget(null); actorLocate.locate(id, button); }}
      onToggle={id => setSelected(previous => { const next = new Set(previous); if (next.has(id)) next.delete(id); else next.add(id); return next; })}
      renderAmount={actor => <RollApplicationAmount name={actor.name} value={value(actor.id)} original={originalAmount(actor.id)} editing={editing === actor.id} disabled={busy || readOnly || completed}
        onReroll={() => void rerollAmount(actor.id)} onChange={amount => setAmounts(previous => ({ ...previous, [actor.id]: Number(amount) < 0 ? "0" : amount }))} onEdit={() => setEditing(previous => previous === actor.id ? null : actor.id)} />} />
    {!completed && !valid && eligible.length ? <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">Enter a whole-number amount for each target.</p> : null}
    {error ? <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p> : null}
    <div className="mt-4 flex justify-between gap-2 border-t border-canvas-line pt-3">{completed ? <><p role="status" className="self-center text-sm font-medium">{kind === "damage" ? "Damage applied" : "Healing applied"}</p><button className={DICE_BUTTON} type="button" ref={completionButton} autoFocus data-dialog-initial-focus={true} onClick={sequence.running ? sequence.skip : onApplied}>{sequence.running ? "Skip" : "Close"}</button></> : <><button className={`${DICE_BUTTON} ${DICE_DEFER_COLOR}`} type="button" disabled={busy} onClick={onDefer}>Defer</button><button className={DICE_BUTTON} type="button" disabled={!valid || busy || readOnly} onClick={() => prior ? setConfirm(true) : void apply()}>{label}</button></>}</div>
    {confirm ? <ConfirmStatusDialog cancelOnBackdrop={false} title="Apply this result again?" confirmLabel={label} onClose={() => setConfirm(false)} onConfirm={() => void apply()}><p>This result has already been applied to at least one selected actor.</p></ConfirmStatusDialog> : null}
  </StatusDialog>;
}
