import { SquareFunction, SquarePlus } from "lucide-react";
import { motion } from "motion/react";
import type { DiceResult } from "@core/dice/types";
import { TouchTooltip } from "@ui/toolbar/TouchTooltip";
import { DiceResultTree, type DieRerollHandler } from "./DiceResultTree";
import { useDicePresentation } from "./dicePreferences";
import { RollFormula } from "./RollFormula";

const VIEW_BUTTON = "flex h-7 w-7 items-center justify-center rounded text-canvas-muted hover:bg-canvas-surface hover:text-canvas-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canvas-ink aria-pressed:text-canvas-ink";

/** Displays the saved formula or empirical terms, with optional individual rerolls. */
export function RollResultDetails({ result, formula, sumView, onChange, onReroll }: {
  result?: DiceResult;
  formula: string;
  sumView: boolean;
  onChange: (sumView: boolean) => void;
  onReroll?: DieRerollHandler;
}) {
  const mode = useDicePresentation();
  return <div className="mt-6 flex flex-col items-center gap-3 text-sm text-canvas-muted">
    <div className="flex shrink-0 items-center gap-1" role="group" aria-label="Result details view">
      <TouchTooltip label="Formula view">
        <button type="button" title="Formula view" aria-label="Formula view" aria-pressed={!sumView} className={VIEW_BUTTON} onClick={() => onChange(false)}>
          <SquareFunction className="h-4 w-4" aria-hidden="true" />
        </button>
      </TouchTooltip>
      <TouchTooltip label="Switch between formula and empirical view">
        <button type="button" role="switch" aria-checked={sumView} aria-label="Empirical view" title="Switch between formula and empirical view" onClick={() => onChange(!sumView)}
          className={`relative h-6 w-11 shrink-0 rounded-full border hover:ring-2 hover:ring-canvas-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canvas-ink ${sumView ? "border-canvas-ink bg-canvas-ink" : "border-canvas-line bg-canvas"}`}>
          <motion.span aria-hidden="true" initial={false} animate={{ x: sumView ? 20 : 0 }} transition={{ duration: 0.18, ease: "easeOut" }}
            className={`absolute left-0.5 top-0.5 h-[18px] w-[18px] rounded-full ${sumView ? "bg-canvas-on-ink" : "bg-canvas-muted"}`} />
        </button>
      </TouchTooltip>
      <TouchTooltip label="Empirical view">
        <button type="button" title="Empirical view" aria-label="Empirical view" aria-pressed={sumView} className={VIEW_BUTTON} onClick={() => onChange(true)}>
          <SquarePlus className="h-4 w-4" aria-hidden="true" />
        </button>
      </TouchTooltip>
    </div>
    <div className={`flex w-full min-w-0 items-center justify-center break-words text-center ${mode === "images" ? "min-h-12" : "min-h-7"}`} aria-live="polite">
      {sumView && result ? <div data-dice-fit="0" className="min-w-0 w-full overflow-x-auto"><div data-dice-expression className="mx-auto w-max"><DiceResultTree node={result.node} image={mode === "images"} onReroll={onReroll} /></div></div> : <RollFormula formula={formula} />}
    </div>
  </div>;
}
