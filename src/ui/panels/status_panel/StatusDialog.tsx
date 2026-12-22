import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode, type RefObject } from "react";

/** Contains keyboard focus and restores it when a resource dialog closes. */
export function StatusDialog({ title, onClose, children, cancelOnBackdrop = false, showClose = false, titleContent, compact = false, closeAboveTitle = false, headerActions, headerClassName = "", compactWidth = "20rem", suspended = false, dialogRef }: { title: string; onClose: () => void; children: ReactNode; cancelOnBackdrop?: boolean; showClose?: boolean; titleContent?: ReactNode; compact?: boolean; closeAboveTitle?: boolean; headerActions?: ReactNode; headerClassName?: string; compactWidth?: "20rem" | "24rem" | "content"; suspended?: boolean; dialogRef?: RefObject<HTMLDivElement> }) {
  const localRef = useRef<HTMLDivElement>(null);
  const ref = dialogRef ?? localRef;
  const widthClass = !compact ? "w-full max-w-md" : compactWidth === "content" ? "w-max min-w-[min(24rem,100%)] max-w-full" : compactWidth === "24rem" ? "w-full max-w-[min(24rem,100%)]" : "w-fit max-w-[min(20rem,100%)]";
  useEffect(() => {
    const dialog = ref.current;
    const previous = dialog?.ownerDocument.activeElement as HTMLElement | null;
    (dialog?.querySelector<HTMLElement>('[data-dialog-initial-focus="true"]') ?? dialog?.querySelector<HTMLElement>("input:not(:disabled), button:not(:disabled), select:not(:disabled)"))?.focus();
    return () => { if (previous?.isConnected) previous.focus(); };
  }, []);
  return <div style={suspended ? { display: "none" } : undefined} className="viewport-overlay z-[85] flex items-center justify-center bg-black/40 p-4" role="presentation" onClick={(event) => {
    event.stopPropagation();
    if (cancelOnBackdrop && event.target === event.currentTarget) onClose();
  }}>
    <div aria-label={title} aria-modal="true" className={`max-h-[90vh] ${widthClass} overflow-y-auto rounded-2xl border border-canvas-line bg-canvas-panel p-5 shadow-xl`} ref={ref} role="dialog" onKeyDown={(event) => {
      event.stopPropagation();
      if (event.key === "Escape") { event.stopPropagation(); onClose(); }
      if (event.key !== "Tab") return;
      const controls = Array.from(ref.current?.querySelectorAll<HTMLElement>('input:not(:disabled), select:not(:disabled), button:not(:disabled), [tabindex="0"]') ?? []);
      const first = controls[0]; const last = controls[controls.length - 1];
      if (event.shiftKey && event.currentTarget.ownerDocument.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && event.currentTarget.ownerDocument.activeElement === last) { event.preventDefault(); first?.focus(); }
    }}>
      <div className={`mb-3 flex ${closeAboveTitle ? "flex-col" : "items-start"} gap-2 ${headerClassName}`}>
      <h3 className={`min-w-0 font-display text-lg font-semibold ${closeAboveTitle ? "w-full" : "flex-1"}`}>{titleContent ?? title}</h3>
      {headerActions}
      {showClose ? <button aria-label="Close dialog" className={`shrink-0 rounded p-1 hover:bg-canvas-surface focus-visible:ring-2 focus-visible:ring-canvas-ink ${closeAboveTitle ? "order-first self-end" : ""}`} onClick={onClose} type="button"><X aria-hidden="true" className="h-4 w-4" /></button> : null}
      </div>
      {children}
    </div>
  </div>;
}
export function ConfirmStatusDialog({ title, children, confirmLabel = "Confirm", focusConfirm = false, cancelOnBackdrop = true, onConfirm, onClose }: {
  title: string; children: ReactNode; confirmLabel?: string; focusConfirm?: boolean; cancelOnBackdrop?: boolean; onConfirm: () => void; onClose: () => void;
}) {
  return <StatusDialog title={title} onClose={onClose} cancelOnBackdrop={cancelOnBackdrop}>
    {children}
    <div className="mt-4 flex justify-end gap-2">
      <button className="rounded-xl border border-canvas-line px-3 py-2 enabled:hover:bg-canvas-surface focus-visible:ring-2 focus-visible:ring-canvas-ink" onClick={onClose} type="button">Cancel</button>
      <button data-dialog-initial-focus={focusConfirm || undefined} className="rounded-xl bg-canvas-ink px-3 py-2 text-canvas-on-ink enabled:hover:bg-canvas-ink/80 focus-visible:ring-2 focus-visible:ring-canvas-ink" onClick={onConfirm} type="button">{confirmLabel}</button>
    </div>
  </StatusDialog>;
}
