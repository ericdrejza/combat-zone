/** Place the invocation name and saved formula together whenever both fit. */
export function RollResultHeading({ name, formula }: { name?: string; formula?: string }) {
  if (!name && !formula) return null;
  return <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm text-canvas-muted">
    {name ? <span className="min-w-0 max-w-full flex-[1_1_auto] [overflow-wrap:anywhere]">{name}</span> : null}
    {formula ? <span className={`w-max max-w-full shrink-0 [overflow-wrap:anywhere] text-center font-mono ${name ? "ml-auto" : "mx-auto"}`}>{formula}</span> : null}
  </div>;
}
