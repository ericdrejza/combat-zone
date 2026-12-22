/** Keep the formula centered and allow long expressions to wrap. */
export function RollFormula({ formula, className = "" }: { formula: string; className?: string }) {
  return <div className={`w-full min-w-0 [overflow-wrap:anywhere] text-center font-mono text-sm text-canvas-muted ${className}`}>
    {formula}
  </div>;
}
