import type { DiceResult, RollInvocation } from "@core/dice/types";
import { DiceResultTree, type DieRerollHandler } from "./DiceResultTree";
import { useDicePresentation } from "./dicePreferences";
import { RollFormula } from "./RollFormula";
import { RollTargetNames } from "./RollTargetNames";

/** Share column widths with the other effect rows and keep each expression together. */
export function TargetRollResult({ targets, result, label, showFormula, onReroll, onLocate, locateDisabled }: { targets: RollInvocation["targets"]; result: DiceResult; label: string; showFormula: boolean; onReroll?: DieRerollHandler; onLocate: (id: string, button: HTMLButtonElement) => void; locateDisabled: boolean }) {
  const mode = useDicePresentation();
  return <div className="col-span-4 grid grid-cols-subgrid items-center border-t border-canvas-line py-3">
    {showFormula ? <RollFormula formula={result.formula} className="col-span-4" /> : null}
    <div data-dice-fit="12.5" className="dice-effect-fit col-span-4 grid grid-cols-subgrid items-center">
      {targets.length ? <RollTargetNames targets={targets} columns locateDisabled={locateDisabled} onLocate={onLocate} /> : <div className="dice-fit-shared col-span-2 min-w-0 break-words">Shared effect</div>}
      <div className="dice-fit-expression dice-effect-expression flex min-w-0 justify-center text-sm text-canvas-muted">
        <div data-dice-expression className="mx-auto w-max max-w-full shrink-0">
          <DiceResultTree node={result.node} image={mode === "images"} onReroll={onReroll} />
        </div>
      </div>
      <span className="dice-fit-total min-w-0 break-all text-right text-3xl font-bold" aria-live="polite" aria-label={`${label} ${result.node.value}`}>{result.node.value}</span>
    </div>
  </div>;
}
