import { DiceTotal } from "./DiceTotal";
import { useSelector } from "react-redux";
import type { RootState } from "@store/store";
import { useDicePresentation } from "./dicePreferences";
import type { ChatMessage } from "@core/chat/types";
import { DiceResultTree, type DieRerollHandler } from "./DiceResultTree";
import { RollApplicationControls } from "./RollApplicationControls";
import { RollResolution } from "./RollResolution";
import { useIndividualDieReroll } from "./useIndividualDieReroll";
import { useId, useState } from "react";
import { requestRollResolution } from "./resolutionRequests";
import { Crosshair } from "lucide-react";
import { ChatMessageText } from "./ChatMessageText";
import type { DiceResult, Rollable } from "@core/dice/types";
import { rollTargetReferenceColor } from "./actorReferenceColor";
import { groupLogRollResults, type LogRoll } from "./groupLogRollResults";

function RollTargetReference({ message, target, labelId }: {
  message: ChatMessage; target: { id: string; name: string }; labelId?: string;
}) {
  const { id, name } = target;
  const layoutGroup = useSelector((state: RootState) => state.encounter.present.actors.byId[id]?.layoutGroup);
  const color = rollTargetReferenceColor(id, message.references, layoutGroup);
  return <p id={labelId} className="break-words text-sm font-semibold">
    <ChatMessageText message={name} allowFactionReferences={false}
      references={[{ start: 0, end: name.length, entityId: id, kind: "actor", color }]}
      referenceIcon={<Crosshair aria-hidden="true" className="ml-1 inline-block h-4 w-4 align-text-bottom text-canvas-muted" />} />
  </p>;
}

function effectKindSuffix(kind?: Rollable["effectKind"]) {
  if (kind === "damage") return " · Damage";
  if (kind === "healing") return " · Healing";
  return "";
}

const RESULT_HEADER = "flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm text-canvas-ink";
const RESULT_LABEL = "min-w-0 text-xs text-canvas-muted [overflow-wrap:anywhere]";

function RollResultSection({ message, roll: { source, result }, image, reroll, busy, grouped = false, shared = false }: {
  message: ChatMessage; roll: LogRoll; image: boolean; reroll?: DieRerollHandler; busy: boolean; grouped?: boolean; shared?: boolean;
}) {
  const targetId = result.targetId;
  const targetName = result.assignmentTargetName ?? message.invocation?.targets.find(target => target.id === targetId)?.name;
  const role = result.role === "check" ? "Check" : result.role === "effect" ? "Effect" : undefined;
  const previous = result.historical ? (result.role === "effect" ? "Previous effect" : "Previous result") : undefined;
  const effectKind = message.invocation?.rollable.effectKind;
  const canApply = result.outcome === "sum" && result.role !== "check" && !result.historical
    && message.invocation?.phase !== "pending" && effectKind !== "none";

  return <section aria-label={`Roll result: ${result.formula}`} className={`min-w-0 space-y-1 text-sm text-canvas-ink ${grouped ? "" : "border-t border-canvas-line pt-2"}`}>
    {!grouped && targetId && targetName ? <RollTargetReference message={message} target={{ id: targetId, name: targetName }} /> : null}
    <div className={RESULT_HEADER}>
      {role || previous ? <span className={RESULT_LABEL}>
        {previous ?? (shared ? `Shared ${role?.toLowerCase()}` : role)}
        {result.role === "effect" ? effectKindSuffix(effectKind) : null}
      </span> : null}
      <DiceTotal result={result} invocation={message.invocation} />
    </div>
    <p className="font-mono text-xs text-canvas-muted [overflow-wrap:anywhere]">{result.formula}</p>
    <div className="flex items-end justify-between gap-2">
      <div className="min-w-0"><DiceResultTree node={result.node} image={image} onReroll={reroll} /></div>
      {canApply ? <RollApplicationControls message={message} result={source} disabled={busy} /> : null}
    </div>
    {result.auxiliary?.length ? <div className="text-xs text-canvas-muted">Rule calculations: {result.auxiliary.map((node, index) =>
      <div key={index}><DiceResultTree node={node} image={image} onReroll={reroll} /> = {node.value}</div>)}</div> : null}
    {result.presentationNote ? <p className="text-xs text-canvas-muted">{result.presentationNote}</p> : null}
    {result.capped ? <p className="text-xs text-amber-700 dark:text-amber-400">Extra-roll limit reached; keeping the results so far. Use ~m after a repeating modifier to change its maximum extra rolls, for example d6!~5. See Settings → Dice.</p> : null}
  </section>;
}

function SharedRollTotal({ result, decision, effectKind }: {
  result: DiceResult; decision?: "hit" | "miss"; effectKind?: Rollable["effectKind"];
}) {
  return <div className={RESULT_HEADER}>
    <span className={RESULT_LABEL}>{result.role === "check" ? "Shared check" : `Shared effect${effectKindSuffix(effectKind)}`}</span>
    <div className="flex min-w-0 flex-wrap items-baseline gap-x-1 font-semibold">
      <DiceTotal result={result} />
      {decision ? <span>· <span>{decision === "hit" ? "Success" : "Failure"}</span></span> : null}
    </div>
  </div>;
}

function logRollKey({ source }: LogRoll) {
  return !source.historical && source.assignmentFor ? `${source.assignmentFor}:${source.targetId}` : source.id;
}

export function DiceMessageResults({ message }: { message: ChatMessage }) {
  const mode = useDicePresentation();
  const groupId = useId();
  const [reopenedCheck, setReopenedCheck] = useState<string>();
  const dieReroll = useIndividualDieReroll(message, false, revision => {
    if (!requestRollResolution(message.id)) setReopenedCheck(revision);
  });
  const receipts = useSelector((s: RootState) => s.encounter.present.rollApplications);
  const applied = new Set(receipts.allIds.map(id => receipts.byId[id]).filter(receipt => message.rolls?.some(result => result.id === receipt.resultId)).map(receipt => receipt.actorId)).size;
  const { beforeTargets, targets, afterTargets } = groupLogRollResults(message);
  const renderRoll = (roll: LogRoll, grouped = false, shared = false) =>
    <RollResultSection key={logRollKey(roll)} message={message} roll={roll} image={mode === "images"}
      reroll={dieReroll.forResult(roll.result)} busy={dieReroll.busy} grouped={grouped} shared={shared} />;

  return <div className="mt-2 space-y-2" aria-live="polite">
    {beforeTargets.map(roll => renderRoll(roll, false, targets.length > 1 && !!roll.result.role && !roll.result.targetId))}
    {targets.map(({ target, rolls, sharedCheck, sharedEffect }, index) => {
      const labelId = `${groupId}-${index}`;
      const decision = message.invocation?.phase === "resolved" ? message.invocation.decisions[target.id] : undefined;
      const current = rolls.filter(({ result }) => !result.historical);
      const previous = rolls.filter(({ result }) => result.historical);
      return <section key={target.id} aria-labelledby={labelId} className="min-w-0 space-y-2 border-t border-canvas-line pt-2">
        <RollTargetReference message={message} target={target} labelId={labelId} />
        <div className="space-y-3">
          {sharedCheck ? <SharedRollTotal result={sharedCheck} decision={decision} /> : null}
          {current.map(roll => renderRoll(roll, true))}
          {sharedEffect ? <SharedRollTotal result={sharedEffect} effectKind={message.invocation?.rollable.effectKind} /> : null}
          {decision === "miss" ? <p className="text-xs text-canvas-muted">No effect</p> : null}
          {previous.map(roll => renderRoll(roll, true))}
        </div>
      </section>;
    })}
    {afterTargets.map(roll => renderRoll(roll))}
    {dieReroll.error ? <p role="alert" className="text-sm text-red-600 dark:text-red-400">{dieReroll.error}</p> : null}
    {applied ? <p className="pt-2 text-center text-xs text-canvas-muted">Applied to {applied} target{applied === 1 ? "" : "s"}</p> : null}
    {message.invocation ? <RollResolution message={message} reopenedCheck={reopenedCheck} disabled={dieReroll.busy} /> : null}
  </div>;
}
