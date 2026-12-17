import type { MouseEvent, PointerEvent } from "react";
import { useEffect, useRef } from "react";

const HOLD_DURATION_MS = 500;

/** Keeps a launcher hold from also activating the button on release. */
export function useCompactPanelLauncherHold(openMenu: () => void) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);

  function cancelHold() {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }

  useEffect(() => cancelHold, []);

  function onPointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    cancelHold();
    held.current = false;
    timer.current = setTimeout(() => {
      timer.current = null;
      held.current = true;
      openMenu();
    }, HOLD_DURATION_MS);
  }

  function consumesClick(event: MouseEvent<HTMLButtonElement>) {
    if (event.detail === 0 || !held.current) return false;
    held.current = false;
    return true;
  }

  return { cancelHold, consumesClick, onPointerDown };
}
