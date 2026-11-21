import { animate } from "motion/react";
import { useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { useMotionPreference } from "@ui/motion_preferences/MotionPreferenceProvider";
import type { ToolId } from "@interaction/tools/toolRegistry";

type RevealRequest = {
  button: HTMLButtonElement;
  group: HTMLDivElement;
  scroller: HTMLElement;
  nextTool?: ToolId;
  previousTool?: ToolId;
};

function getRevealDestination({ button, group, scroller, nextTool, previousTool }: RevealRequest) {
  const view = scroller.getBoundingClientRect();
  const visibleLeft = view.left + scroller.clientLeft;
  const visibleRight = Math.min(view.right, visibleLeft + scroller.clientWidth);
  const available = visibleRight - visibleLeft;
  if (available <= 0) return scroller.scrollLeft;

  const active = button.getBoundingClientRect();
  let { left, right } = active;
  // The subtool bar can use display: contents, so measure its actual groups.
  for (const control of group.querySelectorAll("[data-toolbar-subtools] > *")) {
    const rect = control.getBoundingClientRect();
    if (rect.width > 0) {
      left = Math.min(left, rect.left);
      right = Math.max(right, rect.right);
    }
  }

  const activeFits = right - left <= available;
  if (activeFits) {
    for (const tool of [nextTool, previousTool]) {
      if (!tool) continue;
      const adjacent = scroller.querySelector(`[data-toolbar-tool="${tool}"] button`)?.getBoundingClientRect();
      if (!adjacent) continue;
      const start = Math.min(left, adjacent.left);
      const end = Math.max(right, adjacent.right);
      if (end - start <= available) {
        left = start;
        right = end;
      }
    }
  }

  // Reveal the beginning of the active group if even that group needs scrolling.
  const delta = !activeFits ? left - visibleLeft
    : right > visibleRight ? right - visibleRight : Math.min(0, left - visibleLeft);
  const target = scroller.scrollLeft + delta;
  return Math.min(scroller.scrollWidth - scroller.clientWidth,
    Math.max(0, delta > 0 ? Math.ceil(target) : Math.floor(target)));
}

/** Measurements must include the inline subtools mounted by the click. */
export function useToolMenuReveal(dropdown: boolean, compactScroller: HTMLElement | null) {
  const [request, setRequest] = useState<RevealRequest | null>(null);
  const handled = useRef<RevealRequest | null>(null);
  const { animationsDisabled } = useMotionPreference();

  useLayoutEffect(() => {
    if (dropdown || !request || handled.current === request) return;
    handled.current = request;
    const { button, scroller } = request;
    if (!scroller.contains(button)) return;

    // Compact subtools have a separate scroll position from the primary buttons.
    if (compactScroller) compactScroller.scrollLeft = 0;
    const destination = getRevealDestination(request);
    if (destination === scroller.scrollLeft) return;
    if (animationsDisabled) {
      scroller.scrollLeft = destination;
      return;
    }
    const animation = animate(scroller.scrollLeft, destination, {
      duration: 0.18,
      ease: "easeOut",
      onUpdate: value => { scroller.scrollLeft = value; },
      onComplete: () => { scroller.scrollLeft = getRevealDestination(request); }
    });
    return () => animation.stop();
  }, [request, dropdown, compactScroller, animationsDisabled]);

  return (event: MouseEvent<HTMLDivElement>, nextTool?: ToolId, previousTool?: ToolId) => {
    if (dropdown) return;
    const group = event.currentTarget;
    const button = (event.target as Element).closest("button");
    const scroller = group.closest("nav");
    if (!scroller || !button || !group.contains(button) || button.closest("[data-toolbar-subtools]")) return;
    setRequest({ button, group, scroller, nextTool, previousTool });
  };
}
