export const CANVAS_ACTOR_SELECTION_EVENT = "combat-zone:canvas-actor-selection";

export type CanvasActorSelection =
  | { kind: "box" | "all"; ids: readonly string[] }
  | { kind: "zone"; id: string; ids: readonly string[] }
  | { kind: "engagement"; ids: readonly string[]; toggle: boolean };

/** Let draft references observe completed gestures without driving canvas selection. */
export function notifyCanvasActorSelection(detail: CanvasActorSelection) {
  window.dispatchEvent(new CustomEvent(CANVAS_ACTOR_SELECTION_EVENT, { detail }));
}
