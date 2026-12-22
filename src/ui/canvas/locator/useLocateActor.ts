import { useEffect, useRef } from "react";
import { useSelector, useStore } from "react-redux";
import type { RootState } from "@store/store";
import { setActorLocate } from "@interaction/interactionState";
import { useCanvasEntityNavigation } from "@ui/canvas/useCanvasEntityNavigation";
import { getActorRenderPlacements } from "@ui/canvas/actors/actorCanvasLayout";
import { revealZonelessActor } from "@ui/panels/zoneless_actors/zonelessActorReveal";

/** Suspend the existing dialog and consume the gesture that returns to it. */
export function useLocateActor() {
  const store = useStore<RootState>();
  const navigate = useCanvasEntityNavigation();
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
      stop.current = null;
      if (store.getState().interaction.actorLocate?.actorId === actorId) store.dispatch(setActorLocate(null));
    }
    function dismiss(event: Event) {
      block(event);
      finish();
      ownerWindow.requestAnimationFrame(() => { if (button.isConnected) button.focus(); });
    }
    const blockedEvents = ["pointerdown", "pointerup", "mousedown", "mouseup", "dblclick", "contextmenu", "wheel"] as const;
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
