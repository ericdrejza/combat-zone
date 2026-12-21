import { useState } from "react";
import { useSelector } from "react-redux";
import type { ChatMessage } from "@core/chat/types";
import { effectForActor } from "@core/dice/effectRolls";
import type { RootState } from "@store/store";
import { usePersistence } from "@ui/persistence/PersistenceProvider";
import { ApplyRollDialog } from "./RollApplicationControls";
import { DICE_BUTTON, DICE_CARD_BUTTON_FEEDBACK } from "./DiceIconButton";

/** Resume an effect using its current unapplied target results. */
export function PendingEffectApplication({ message, disabled }: { message: ChatMessage; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const actors = useSelector((state: RootState) => state.encounter.present.actors);
  const receipts = useSelector((state: RootState) => state.encounter.present.rollApplications);
  const { readOnly } = usePersistence();
  const invocation = message.invocation;
  const kind = invocation?.rollable.effectKind;
  if (invocation?.phase !== "resolved" || !invocation.targets.length || (kind !== "damage" && kind !== "healing")) return null;

  const rolls = (message.rolls ?? []).filter(roll => roll.role === "effect" && !roll.historical);
  const sources = rolls.filter(roll => !roll.assignmentFor);
  const applicable = sources.filter(roll => roll.outcome === "sum");
  if (!applicable.length) return null;

  const targetIds = invocation.targets.filter(target => !invocation.rollable.checkFormula || invocation.decisions[target.id] === "hit").map(target => target.id);
  const outstanding = targetIds.filter(id => {
    if (!actors.byId[id]?.hitPoints) return false;
    const source = effectForActor(sources, id);
    if (source?.outcome !== "sum") return false;
    const result = rolls.find(roll => roll.assignmentFor === source.id && roll.targetId === id) ?? source;
    return !receipts.allIds.some(receiptId => {
      const receipt = receipts.byId[receiptId];
      return receipt.actorId === id && receipt.resultId === result.id && receipt.kind === kind;
    });
  });

  return <>
    {outstanding.length ? <div role="group" aria-label="Remaining effect application" className="mt-2">
      <button type="button" className={`${DICE_BUTTON} ${DICE_CARD_BUTTON_FEEDBACK}`} disabled={readOnly || disabled} onClick={() => setOpen(true)}>
        {kind === "damage" ? "Apply Damage" : "Apply Healing"}
      </button>
    </div> : null}
    {open ? <ApplyRollDialog kind={kind} message={message} result={applicable[0]} results={applicable}
      initialSelectedIds={outstanding} onClose={() => setOpen(false)} /> : null}
  </>;
}
