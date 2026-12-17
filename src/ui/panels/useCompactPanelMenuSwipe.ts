import type { MouseEvent, PointerEvent } from "react";
import { useRef } from "react";

import type { CompactPanelId } from "./compactPanelMetadata";

type MenuGesture = {
  pointerId: number | null;
  lastPanelId: CompactPanelId;
  dragged: boolean;
};

export function useCompactPanelMenuSwipe(selectPanel: (panelId: CompactPanelId) => void) {
  const gesture = useRef<MenuGesture | null>(null);

  function onPointerDown(event: PointerEvent<HTMLButtonElement>, panelId: CompactPanelId) {
    if (!event.isPrimary || event.button !== 0) return;
    gesture.current = null;
    if (event.pointerType !== "touch") return;
    gesture.current = { pointerId: event.pointerId, lastPanelId: panelId, dragged: false };
    event.currentTarget.setPointerCapture(event.pointerId);
    selectPanel(panelId);
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const active = gesture.current;
    if (!active || active.pointerId !== event.pointerId) return;

    // Touch capture keeps events on the original button while the finger crosses the rail.
    const hit = event.currentTarget.ownerDocument.elementFromPoint(event.clientX, event.clientY);
    const item = hit?.closest<HTMLButtonElement>("[data-compact-panel-item]");
    const panelId = item?.dataset.compactPanelItem as CompactPanelId | undefined;
    if (panelId === active.lastPanelId) return;

    active.dragged = true;
    if (!item || !event.currentTarget.contains(item) || !panelId) return;
    active.lastPanelId = panelId;
    selectPanel(panelId);
  }

  function endPointer(event: PointerEvent<HTMLDivElement>) {
    const active = gesture.current;
    if (active?.pointerId === event.pointerId) active.pointerId = null;
  }

  function consumesClick(event: MouseEvent<HTMLButtonElement>) {
    return event.detail !== 0 && gesture.current?.dragged;
  }

  return { consumesClick, endPointer, onPointerDown, onPointerMove };
}
