import { useRef, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { TouchTooltip } from "@ui/toolbar/TouchTooltip";

/** Opens row actions without forwarding gestures to the draggable row. */
export function InitiativeQuickSelect({ label, title = label, groupLabel = label, disabled, icon: Icon, children }: {
  label: string;
  title?: string;
  groupLabel?: string;
  disabled: boolean;
  icon: LucideIcon;
  children: (choose: (action: () => void) => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  function close(restoreFocus: boolean) {
    setOpen(false);
    if (restoreFocus) trigger.current?.focus();
  }

  return <>
    <TouchTooltip label={title}><button
      aria-expanded={open && !disabled}
      aria-label={label}
      className="rounded text-canvas-muted enabled:hover:bg-canvas enabled:hover:text-canvas-ink focus-visible:ring-2 focus-visible:ring-canvas-ink disabled:cursor-not-allowed disabled:opacity-40"
      disabled={disabled}
      onClick={(event) => { event.stopPropagation(); setOpen(!open); }}
      onDoubleClick={(event) => event.stopPropagation()}
      ref={trigger}
      title={title}
      type="button"
    ><Icon aria-hidden="true" className="h-4 w-4" /></button></TouchTooltip>
    {open && !disabled ? <div
      aria-label={groupLabel}
      className="absolute inset-0 z-10 flex items-center justify-around rounded-xl border border-canvas-line bg-canvas-panel"
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) close(false); }}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); close(true); } }}
      role="group"
    >{children((action) => { close(true); action(); })}</div> : null}
  </>;
}
