import type { DiceResult } from "@core/dice/types";
import { DiceResultTree, type DieRerollHandler } from "./DiceResultTree";
import { useDicePresentation } from "./dicePreferences";

/** Display the evaluated terms beneath the total, with optional individual rerolls. */
export function RollResultDetails({ result, onReroll }: { result?: DiceResult; onReroll?: DieRerollHandler }) {
  const mode = useDicePresentation();
  if (!result) return null;
  return <div className="flex w-full min-w-0 justify-center text-center text-sm text-canvas-muted" aria-live="polite">
    <div data-dice-fit="0" className="dice-effect-expression w-full min-w-0">
      <div data-dice-expression className="mx-auto w-max max-w-full"><DiceResultTree node={result.node} image={mode === "images"} onReroll={onReroll} /></div>
    </div>
  </div>;
}
