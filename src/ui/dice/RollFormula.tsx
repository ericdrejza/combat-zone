import { SquareFunction } from "lucide-react";

/** Reserve equal space on both sides so the formula stays centered. */
export function RollFormula({ formula, className = "" }: { formula: string; className?: string }) {
  return <div className={`grid w-full grid-cols-[1rem_minmax(0,1fr)_1rem] items-center gap-2 text-sm text-canvas-muted ${className}`}>
    <SquareFunction aria-hidden="true" className="h-4 w-4" />
    <span className="min-w-0 break-words text-center font-mono">{formula}</span>
  </div>;
}
