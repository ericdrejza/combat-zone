import { visibleRolls } from "@core/dice/effectRolls";
import { DiceTotal } from "./DiceTotal";
import { useSelector } from "react-redux";
import type { RootState } from "@store/store";
import { useDicePresentation } from "./dicePreferences";
import type { ChatMessage } from "@core/chat/types";
import { DiceResultTree } from "./DiceResultTree";
import { RollApplicationControls } from "./RollApplicationControls";
import { RollResolution } from "./RollResolution";
import { PendingEffectApplication } from "./PendingEffectApplication";
import { useIndividualDieReroll } from "./useIndividualDieReroll";
import { useState } from "react";
import { requestRollResolution } from "./resolutionRequests";

export function DiceMessageResults({ message }: { message: ChatMessage }) {
  const mode = useDicePresentation();
  const [reopenedCheck, setReopenedCheck] = useState<string>();
  const dieReroll = useIndividualDieReroll(message, false, revision => {
    if (!requestRollResolution(message.id)) setReopenedCheck(revision);
  });
  const receipts = useSelector((s: RootState) => s.encounter.present.rollApplications);
  const applied = new Set(receipts.allIds.map(id => receipts.byId[id]).filter(receipt => message.rolls?.some(result => result.id === receipt.resultId)).map(receipt => receipt.actorId)).size;
  return <div className="space-y-2" aria-live="polite">{visibleRolls(message.rolls ?? []).map(({ source, result }) => <section key={!source.historical && source.assignmentFor ? `${source.assignmentFor}:${source.targetId}` : source.id} aria-label={`Roll result: ${result.formula}`} className="mt-2 min-w-0 border-t border-canvas-line pt-2 text-canvas-ink">
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        {result.targetId ? <p className="break-words text-sm font-semibold">{result.assignmentTargetName ?? message.invocation?.targets.find(target => target.id === result.targetId)?.name}</p> : null}
        <p className="break-words font-mono text-xs">{result.formula}</p>
      </div>
      {result.role || result.historical ? <span className="shrink-0 text-right text-xs text-canvas-muted">{result.role === "check" ? "Check" : result.role === "effect" ? "Effect" : null}{result.historical ? <span className="block">{result.role === "effect" ? "Previous effect" : "Previous result"}</span> : null}</span> : null}
    </div>
    <div className="my-1"><DiceResultTree node={result.node} image={mode === "images"} onReroll={dieReroll.forResult(result)} /></div>
    {result.auxiliary?.length ? <div className="text-xs text-canvas-muted">Rule calculations: {result.auxiliary.map((node, i) => <div key={i}><DiceResultTree node={node} image={mode === "images"} onReroll={dieReroll.forResult(result)} /> = {node.value}</div>)}</div> : null}
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
    <DiceTotal result={result} invocation={message.invocation} />
    {result.outcome === "sum" && result.role !== "check" && !result.historical && message.invocation?.phase !== "pending" && message.invocation?.rollable.effectKind !== "none" ? <RollApplicationControls message={message} result={source} disabled={dieReroll.busy} /> : null}
    </div>
    {result.presentationNote ? <p className="text-xs text-canvas-muted">{result.presentationNote}</p> : null}
    {result.capped ? <p className="text-xs text-amber-700 dark:text-amber-400">Extra-roll limit reached; keeping the results so far. Use ~m after a repeating modifier to change its maximum extra rolls, for example d6!~5. See Settings → Dice.</p> : null}
  </section>)}{dieReroll.error ? <p role="alert" className="text-sm text-red-600 dark:text-red-400">{dieReroll.error}</p> : null}{message.invocation ? <RollResolution message={message} reopenedCheck={reopenedCheck} /> : null}{applied ? <p className="pt-2 text-center text-xs text-canvas-muted">Applied to {applied} target{applied === 1 ? "" : "s"}</p> : null}{message.invocation?.phase === "resolved" && message.invocation.targets.length > 0 ? <PendingEffectApplication message={message} disabled={dieReroll.busy} /> : null}</div>;
}
