import { useSelector } from "react-redux";
import type { ChatMessage } from "@core/chat/types";
import { outstandingEffectApplications } from "@core/dice/effectRolls";
import type { RootState } from "@store/store";
import { usePersistence } from "@ui/persistence/PersistenceProvider";
import { DICE_BUTTON, DICE_CARD_BUTTON_FEEDBACK } from "./DiceIconButton";

/** Resume the effect result before choosing how to apply its outstanding rolls. */
export function PendingEffectApplication({ message, disabled, onResolve }: { message: ChatMessage; disabled: boolean; onResolve: () => void }) {
  const encounter = useSelector((state: RootState) => state.encounter.present);
  const { readOnly } = usePersistence();
  const outstanding = outstandingEffectApplications(encounter, message);
  const count = new Set(outstanding.map(item => item.resultId)).size;
  if (!count) return null;
  return <div role="group" aria-label="Remaining effect application" className="mt-2 flex justify-center">
    <button type="button" className={`${DICE_BUTTON} ${DICE_CARD_BUTTON_FEEDBACK}`} disabled={readOnly || disabled} onClick={onResolve}>
      {count === 1 ? "Resolve effect" : "Resolve effects"}
    </button>
  </div>;
}
