import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { useSelector } from "react-redux";
import type { LayoutPoint } from "@core/layout/types";
import type { RootState } from "@store/store";
import { useRollableTargeting, type RollablePickMode, type RollableTargetKind } from "@ui/dice/RollableTargetingProvider";
import type { ActorRenderPlacement } from "@ui/canvas/actors/actorCanvasLayout";
import { transformZoneActorPoint, type ActorPlacementTranslation } from "@ui/canvas/actors/actorPlacementTranslation";
import { TOUCH_NAVIGATION_START_EVENT } from "@ui/canvas/useCanvasTouchGestures";
import { doBoundsOverlap, getBoxSelectionBounds, toSvgPoint, type LocalBoxSelectionState } from "@ui/canvas/zones/zoneGeometry";

const BOX_DRAG_THRESHOLD_PX = 4;

function canvasTarget(target: EventTarget): { id: string; kind: RollableTargetKind } | null {
  const entity = (target as Element).closest<SVGElement>("[data-entity-id][data-entity-type]");
  const kind = entity?.dataset.entityType;
  const id = entity?.dataset.entityId;
  return id && (kind === "actor" || kind === "engagement" || kind === "zone") ? { id, kind } : null;
}

type BoxGesture = { start: LayoutPoint; clientStart: LayoutPoint; dragging: boolean };

function consume(event: MouseEvent<SVGSVGElement>) {
  event.stopPropagation();
  event.preventDefault();
}

/** Target picking owns primary gestures before editing tools or Motion drag handlers can see them. */
export function useRollableTargetingGestures(
  placements: ActorRenderPlacement[],
  translation: ActorPlacementTranslation | null | undefined,
  allowsPoint: (point: LayoutPoint) => boolean
) {
  const targeting = useRollableTargeting();
  const active = Boolean(targeting?.draft);
  const touchMultiSelect = useSelector((state: RootState) => state.interaction.touchMultiSelect);
  const gesture = useRef<{ pointerId: number; mode: RollablePickMode; box?: BoxGesture } | null>(null);
  const suppressClick = useRef(false);
  const suppressDoubleClick = useRef(false);
  const [box, setBox] = useState<LocalBoxSelectionState | null>(null);

  useEffect(() => {
    if (!active) return;
    function resetGesture() {
      gesture.current = null;
      suppressClick.current = true;
      setBox(null);
    }
    window.addEventListener(TOUCH_NAVIGATION_START_EVENT, resetGesture);
    return () => {
      window.removeEventListener(TOUCH_NAVIGATION_START_EVENT, resetGesture);
      gesture.current = null;
      setBox(null);
    };
  }, [active]);

  function down(event: PointerEvent<SVGSVGElement>) {
    if (event.button === 0 && event.isPrimary !== false) suppressClick.current = false;
    if (!active || event.button !== 0) return;
    consume(event);
    if (event.isPrimary === false) return;
    const touch = event.pointerType === "touch";
    const point = toSvgPoint(event, event.currentTarget);
    const canBoxSelect = event.shiftKey || (touch && touchMultiSelect);
    const box = canBoxSelect && canvasTarget(event.target)?.kind !== "actor" && allowsPoint(point)
      ? { start: point, clientStart: { x: event.clientX, y: event.clientY }, dragging: false }
      : undefined;
    const mode = event.ctrlKey ? "toggle" : canBoxSelect ? "add" : "immediate";
    gesture.current = { pointerId: event.pointerId, mode, box };
  }

  function move(event: PointerEvent<SVGSVGElement>) {
    if (!active) return;
    consume(event);
    const pending = gesture.current;
    if (pending?.pointerId !== event.pointerId || !pending?.box) return;
    const { box } = pending;
    if (!box.dragging) {
      const distance = Math.hypot(event.clientX - box.clientStart.x, event.clientY - box.clientStart.y);
      if (distance < BOX_DRAG_THRESHOLD_PX) return;
      // Capture only a drag so a click still reaches the original Zone or Engagement.
      box.dragging = true;
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    setBox({ start: box.start, current: toSvgPoint(event, event.currentTarget) });
  }

  function up(event: PointerEvent<SVGSVGElement>) {
    if (!active || event.button !== 0) return;
    consume(event);
    const pending = gesture.current;
    if (pending?.pointerId !== event.pointerId || !pending?.box?.dragging) return;
    const point = toSvgPoint(event, event.currentTarget);
    const bounds = getBoxSelectionBounds({ start: pending.box.start, current: point });
    if (bounds.width > 0 || bounds.height > 0) {
      const ids = placements.filter(({ actor, point, radius }) => {
        const center = transformZoneActorPoint(point, actor.currentZoneId, translation);
        return allowsPoint(center) && doBoundsOverlap(bounds, {
          x: center.x - radius, y: center.y - radius, width: radius * 2, height: radius * 2
        });
      }).map(({ actor }) => actor.id);
      targeting?.add(ids);
    }
    suppressClick.current = true;
    gesture.current = null;
    setBox(null);
  }

  function click(event: MouseEvent<SVGSVGElement>) {
    if (suppressClick.current) {
      suppressClick.current = false;
      consume(event);
      return true;
    }
    if (!active) {
      if (suppressDoubleClick.current && event.detail > 1) {
        consume(event);
        return true;
      }
      suppressDoubleClick.current = false;
      return false;
    }
    consume(event);
    const target = canvasTarget(event.target);
    const touch = (event.nativeEvent as PointerEvent["nativeEvent"]).pointerType === "touch";
    if (target && allowsPoint(toSvgPoint(event, event.currentTarget))) {
      // A modifier released before the click event still belongs to this gesture.
      const pressedMode = gesture.current?.mode ?? "immediate";
      const toggle = event.ctrlKey || pressedMode === "toggle";
      const batch = toggle || event.shiftKey || (touch && touchMultiSelect) || pressedMode === "add";
      const mode = toggle || (batch && target.kind === "actor") ? "toggle" : batch ? "add" : "immediate";
      targeting?.pick(target.id, mode, target.kind);
      // The second click of a completed targeting gesture must not activate the regular tool.
      suppressDoubleClick.current = !batch;
    }
    gesture.current = null;
    return true;
  }

  function doubleClick(event: MouseEvent<SVGSVGElement>) {
    if (!active && !suppressDoubleClick.current) return false;
    consume(event);
    suppressDoubleClick.current = false;
    return true;
  }

  function pointerCancel(event: PointerEvent<SVGSVGElement>) {
    if (!active) return;
    consume(event);
    gesture.current = null;
    suppressClick.current = true;
    setBox(null);
  }

  return { active, box, click, doubleClick, down, move, up, pointerCancel };
}
