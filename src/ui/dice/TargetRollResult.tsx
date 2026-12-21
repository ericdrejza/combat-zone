import type { DiceResult } from "@core/dice/types";
import { DiceResultTree, type DieRerollHandler } from "./DiceResultTree";
import { useDicePresentation } from "./dicePreferences";
import { RollFormula } from "./RollFormula";

/** Share column widths with the other effect rows and keep each expression together. */
export function TargetRollResult({ name, result, label, showFormula, onReroll }: { name: string; result: DiceResult; label: string; showFormula: boolean; onReroll?: DieRerollHandler }) {
  const mode = useDicePresentation();
  return <div className="col-span-3 grid grid-cols-subgrid items-center border-t border-canvas-line py-3">
    {showFormula ? <RollFormula formula={result.formula} className="col-span-3" /> : null}
    <span className="min-w-0 break-words">{name}</span>
    <div className="flex min-w-0 overflow-x-auto text-sm text-canvas-muted">
      <div className="mx-auto w-max shrink-0">
        <DiceResultTree node={result.node} image={mode === "images"} onReroll={onReroll} />
      </div>
    </div>
    <span className="min-w-0 break-all text-right text-3xl font-bold" aria-live="polite" aria-label={`${label} ${result.node.value}`}>{result.node.value}</span>
  </div>;
}
