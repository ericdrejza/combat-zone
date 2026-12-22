import type { ReactNode } from "react";
import type { DiceResult } from "@core/dice/types";
import type { DieRerollHandler } from "./DiceResultTree";
import { RollResultDetails } from "./RollResultDetails";

/** Shared layout for check and effect results with one displayed total. */
export function RollResultValue({ label, result, onReroll, targetPreview, separateTargetRows = false }: {
  label: string; result?: DiceResult; onReroll?: DieRerollHandler; targetPreview?: ReactNode; separateTargetRows?: boolean;
}) {
  const value = result?.node.value ?? "—";
  return <>
    {targetPreview ? <div className="mt-3 flex justify-center">{targetPreview}</div> : null}
    <div className={`pt-5 text-center ${separateTargetRows ? "pb-7" : "pb-1"}`}>
      <p className="font-display text-4xl font-bold leading-none" aria-live="polite" aria-label={`${label} ${value}`}>{value}</p>
      <div className={separateTargetRows ? "mt-3" : "mt-6"}><RollResultDetails result={result} onReroll={onReroll} /></div>
    </div>
  </>;
}
