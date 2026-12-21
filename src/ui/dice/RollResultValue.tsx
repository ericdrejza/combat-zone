import type { DiceResult } from "@core/dice/types";
import type { DieRerollHandler } from "./DiceResultTree";
import { RollResultDetails } from "./RollResultDetails";

/** Shared layout for the check and effect result dialogs. */
export function RollResultValue({ label, result, formula, sumView, onChange, onReroll }: {
  label: string;
  result?: DiceResult;
  formula: string;
  sumView: boolean;
  onChange: (sumView: boolean) => void;
  onReroll?: DieRerollHandler;
}) {
  const value = result?.node.value ?? "—";
  return <div className="pb-7 pt-5 text-center">
    <p className="font-display text-4xl font-bold leading-none" aria-live="polite" aria-label={`${label} ${value}`}>{value}</p>
    <RollResultDetails result={result} formula={result?.formula ?? formula} sumView={sumView} onChange={onChange} onReroll={onReroll} />
  </div>;
}
