import type { ReactNode } from "react";

/** Underline a parent without forwarding hover or selection to its canvas target. */
export function ReferenceHoverSpan({ start, underlined, onHover, children }: {
  start: number; underlined: boolean; onHover: (start?: number) => void; children: ReactNode;
}) {
  return <span onMouseEnter={() => onHover(start)} onMouseLeave={() => onHover()}
    className={underlined ? "[&>button]:underline [&>span]:underline" : undefined}>
    {children}
  </span>;
}
