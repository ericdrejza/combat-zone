import { AnimatePresence, motion } from "motion/react";
import { createPortal } from "react-dom";
import type {
  PointerEvent as ReactPointerEvent,
  ReactNode
} from "react";
import { useEffect, useRef, useState } from "react";

const HOLD_DURATION_MS = 500;
const MOVE_TOLERANCE_PX = 8;
const TOOLTIP_DURATION_MS = 1800;

type TouchTooltipProps = {
  children: ReactNode;
  label: string;
  tone?: "default" | "panel";
  title?: string;
};

type PendingTouch = {
  pointerId: number;
  startX: number;
  startY: number;
  target: HTMLElement;
};

type VisibleTooltip = {
  ownerDocument: Document;
  above: boolean;
  label: string;
  left: number;
  top: number;
  tone: "default" | "panel";
};

/** Marks an element with a tooltip label for delegated touch-hold discovery. */
export function TouchTooltip({ children, label, tone = "default", title }: TouchTooltipProps) {
  return (
    <span className="relative inline-flex" title={title} data-touch-tooltip-label={label} data-touch-tooltip-tone={tone === "panel" ? tone : undefined}>
      {children}
    </span>
  );
}

function findTooltipTarget(target: EventTarget): {
  element: HTMLElement;
  label: string;
  tone?: "default" | "panel";
} | null {
  // Portal events can originate in another browser window with its own Element constructor.
  if ((target as Element).nodeType !== 1) return null;
  const targetElement = target as Element;
  // An explicit wrapper label must win over a child button's browser title.
  // This lets controls keep a descriptive desktop title while exposing a
  // context-specific label during a touch hold.
  const labeledWrapper = targetElement.closest<HTMLElement>("[data-touch-tooltip-label]");
  const wrapperLabel = labeledWrapper?.dataset.touchTooltipLabel?.trim();
  if (labeledWrapper && wrapperLabel) {
    return { element: labeledWrapper, label: wrapperLabel, tone: labeledWrapper.dataset.touchTooltipTone === "panel" ? "panel" : "default" };
  }

  const titledElement = targetElement.closest<HTMLElement>("[title]");
  if (titledElement?.title.trim()) {
    return { element: titledElement, label: titledElement.title.trim() };
  }

  const element = targetElement.closest<HTMLElement>(
    'button, a[href], input, select, textarea, summary, [role="button"], [role="radio"], [role="switch"]'
  );
  if (!element) return null;
  const ariaLabel = element.getAttribute("aria-label")?.trim();
  if (ariaLabel) return { element, label: ariaLabel };

  const formControl = element as HTMLInputElement;
  const associatedLabel = formControl.labels?.[0]?.textContent?.trim();
  const fallbackLabel =
    associatedLabel ||
    formControl.placeholder?.trim() ||
    element.textContent?.trim();
  return fallbackLabel ? { element, label: fallbackLabel } : null;
}

/**
 * Shows accessible control help after a touch-only hold. Mouse pointers are
 * deliberately ignored so desktop continues to rely on ordinary hover help.
 */
export function TouchTooltipProvider({ children }: { children: ReactNode }) {
  const [tooltip, setTooltip] = useState<VisibleTooltip | null>(null);
  const pendingRef = useRef<PendingTouch | null>(null);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressNextClickRef = useRef(false);
  const activeTouchPointersRef = useRef(new Set<number>());
  const lastTouchEndAtRef = useRef(0);

  function clearHold() {
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    holdTimerRef.current = null;
    pendingRef.current = null;
  }

  function clearHide() {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = null;
  }

  useEffect(
    () => () => {
      clearHold();
      clearHide();
    },
    []
  );

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    // Some browsers omit the click after a hold. A new press starts a new gesture.
    if (event.isPrimary && event.button === 0) suppressNextClickRef.current = false;
    if (event.pointerType !== "touch") return;
    activeTouchPointersRef.current.add(event.pointerId);
    if (event.button !== 0) return;
    if ((event.target as Element).nodeType === 1 && (event.target as Element).closest("[data-press-repeat]:not(:disabled)")) {
      clearHold();
      clearHide();
      setTooltip(null);
      return;
    }
    const resolved = findTooltipTarget(event.target);
    if (!resolved) return;

    clearHold();
    clearHide();
    setTooltip(null);
    pendingRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      target: resolved.element
    };
    holdTimerRef.current = setTimeout(() => {
      const pending = pendingRef.current;
      if (!pending || pending.pointerId !== event.pointerId) return;
      const rect = pending.target.getBoundingClientRect();
      const above = rect.top >= 56;
      setTooltip({
        ownerDocument: pending.target.ownerDocument,
        above,
        label: resolved.label,
        tone: resolved.tone ?? "default",
        left: Math.min(
          Math.max(rect.left + rect.width / 2, 80),
          Math.max(80, (pending.target.ownerDocument.defaultView?.innerWidth ?? window.innerWidth) - 80)
        ),
        top: above ? rect.top - 8 : rect.bottom + 8
      });
      suppressNextClickRef.current = true;
      holdTimerRef.current = null;
      hideTimerRef.current = setTimeout(() => {
        setTooltip(null);
        hideTimerRef.current = null;
      }, TOOLTIP_DURATION_MS);
    }, HOLD_DURATION_MS);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const pending = pendingRef.current;
    if (!pending || pending.pointerId !== event.pointerId) return;
    if (
      Math.hypot(
        event.clientX - pending.startX,
        event.clientY - pending.startY
      ) > MOVE_TOLERANCE_PX
    ) {
      clearHold();
    }
  }

  function handlePointerEnd(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch") {
      activeTouchPointersRef.current.delete(event.pointerId);
      lastTouchEndAtRef.current = Date.now();
    }
    if (pendingRef.current?.pointerId === event.pointerId) clearHold();
  }

  function handleContextMenu(event: React.MouseEvent<HTMLDivElement>) {
    const nativeEvent = event.nativeEvent as MouseEvent & {
      sourceCapabilities?: { firesTouchEvents?: boolean };
    };
    const followsTouch =
      activeTouchPointersRef.current.size > 0 ||
      nativeEvent.sourceCapabilities?.firesTouchEvents === true ||
      Date.now() - lastTouchEndAtRef.current < 750;

    if (!followsTouch) return;
    event.preventDefault();
    event.stopPropagation();
  }

  return (
    <div
      className="contents"
      onClickCapture={(event) => {
        if (!suppressNextClickRef.current) return;
        event.preventDefault();
        event.stopPropagation();
        suppressNextClickRef.current = false;
      }}
      onContextMenuCapture={handleContextMenu}
      onPointerCancelCapture={handlePointerEnd}
      onPointerDownCapture={handlePointerDown}
      onPointerMoveCapture={handlePointerMove}
      onPointerUpCapture={handlePointerEnd}
    >
      {children}
      {createPortal(<AnimatePresence>
        {tooltip ? (
          <motion.div
            animate={{ opacity: 1 }}
            className={`pointer-events-none fixed z-[100] max-w-[calc(100vw-1.5rem)] rounded-md px-2 py-1 text-center text-xs font-medium shadow-lg ${tooltip.tone === "panel" ? "border border-canvas-line bg-canvas-panel text-canvas-ink" : "bg-canvas-ink text-canvas-on-ink"}`}
            data-touch-tooltip="true"
            exit={{ opacity: 0 }}
            initial={{ opacity: 0 }}
            role="tooltip"
            style={{
              left: tooltip.left,
              top: tooltip.top,
              transform: tooltip.above
                ? "translate(-50%, -100%)"
                : "translateX(-50%)"
            }}
          >
            {tooltip.label}
          </motion.div>
        ) : null}
      </AnimatePresence>, tooltip?.ownerDocument.body ?? document.body)}
    </div>
  );
}
