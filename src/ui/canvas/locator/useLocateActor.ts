import { useEffect, useRef } from "react";
import { useSelector, useStore } from "react-redux";
import type { RootState } from "@store/store";
import { setActorLocate } from "@interaction/interactionState";
import { useCanvasEntityNavigation } from "@ui/canvas/useCanvasEntityNavigation";
import { getActorRenderPlacements } from "@ui/canvas/actors/actorCanvasLayout";
import { useOptionalCanvasViewport } from "@ui/canvas/CanvasViewportContext";
import { useKeybinds } from "@ui/keybinds/KeybindProvider";
import { matchesKeybind } from "@ui/keybinds/keybindDefinitions";
import { revealZonelessActor } from "@ui/panels/zoneless_actors/zonelessActorReveal";

/** Suspend the existing dialog and consume the gesture that returns to it. */
export function useLocateActor() {
  const store = useStore<RootState>();
  const navigate = useCanvasEntityNavigation();
  const viewport = useOptionalCanvasViewport();
  const keybinds = useKeybinds();
  const zoom = useRef({ viewport, keybinds });
  zoom.current = { viewport, keybinds };
  const locating = useSelector((state: RootState) => state.interaction.actorLocate !== null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  useEffect(() => { if (!locating) stop.current?.(); }, [locating]);

  function locate(actorId: string, button: HTMLButtonElement) {
    const state = store.getState();
    if (state.interaction.actorLocate || !state.encounter.present.actors.byId[actorId]) return;
    const zoneless = !getActorRenderPlacements(state.encounter.present).some(placement => placement.actor.id === actorId);
    const ownerWindow = button.ownerDocument.defaultView ?? window;
    const block = (event: Event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    function finish() {
      ownerWindow.removeEventListener("keydown", dismiss, true);
      ownerWindow.removeEventListener("click", dismiss, true);
      blockedEvents.forEach(type => ownerWindow.removeEventListener(type, block, true));
      ownerWindow.removeEventListener("wheel", wheel, true);
      stop.current = null;
      if (store.getState().interaction.actorLocate?.actorId === actorId) store.dispatch(setActorLocate(null));
    }
    function dismiss(event: Event) {
      block(event);
      if (event instanceof KeyboardEvent) {
        const { viewport, keybinds: { bindings } } = zoom.current;
        const commands = [
          [bindings["viewport.zoomIn"], viewport?.zoomIn],
          [bindings["viewport.zoomOut"], viewport?.zoomOut],
          [bindings["viewport.fitWidth"], viewport?.zoomToFitWidth],
          [bindings["viewport.fitHeight"], viewport?.zoomToFitHeight],
          [bindings["viewport.fit"], viewport?.zoomToFit],
          [bindings["viewport.reset"], viewport?.resetZoom],
        ] as const;
        const command = commands.find(([binding]) => matchesKeybind(event, binding));
        if (command) { command[1]?.(); return; }
        // Modifier presses must not dismiss Locate before a zoom shortcut or Ctrl+wheel.
        if (["Control", "Shift", "Alt", "Meta"].includes(event.key)) return;
      }
      finish();
      ownerWindow.requestAnimationFrame(() => { if (button.isConnected) button.focus(); });
    }
    function wheel(event: WheelEvent) {
      block(event);
      const { viewport, keybinds } = zoom.current;
      if (!event.ctrlKey || !keybinds.ctrlWheelZoomEnabled || !event.deltaY || !viewport?.element) return;
      const bounds = viewport.element.getBoundingClientRect();
      viewport.zoomByWheelAtPoint(event.deltaY, { x: event.clientX - bounds.left, y: event.clientY - bounds.top });
    }
    const blockedEvents = ["pointerdown", "pointerup", "mousedown", "mouseup", "dblclick", "contextmenu"] as const;
    ownerWindow.addEventListener("wheel", wheel, { capture: true, passive: false });
    blockedEvents.forEach(type => ownerWindow.addEventListener(type, block, { capture: true, passive: false }));
    ownerWindow.addEventListener("keydown", dismiss, true);
    ownerWindow.addEventListener("click", dismiss, true);
    stop.current = finish;
    store.dispatch(setActorLocate({ actorId, zoneless }));
    if (zoneless) revealZonelessActor(actorId, state.encounterLog.encounterSession);
    else navigate("actor", actorId);
  }

  return { locating, locate };
}
