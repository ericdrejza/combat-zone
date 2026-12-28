import { useEffect, useRef, type RefObject } from "react";
import { useStore } from "react-redux";
import type { RootState } from "@store/store";
import { isPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import { canToolSelectEntityType } from "@interaction/tools/toolRegistry";
import { CANVAS_ACTOR_SELECTION_EVENT, type CanvasActorSelection } from "@interaction/selection/canvasActorSelectionEvent";
import type { ReferencePick } from "@core/dice/canvasReferencePick";
import {
  renderCanvasReferenceEdit, startCanvasReferenceEdit, updateCanvasReferenceEdit,
  type CanvasReferenceEdit, type CanvasReferenceGesture
} from "@core/dice/canvasReferenceList";

/** Follow canvas selection gestures while the caret owns the reference being filled. */
export function useCanvasReferencePick({ inputRef, draft, caret, bindings, enabled, onPick }: {
  inputRef: RefObject<HTMLTextAreaElement>; draft: string; caret: number; bindings: Record<string, string>; enabled: boolean;
  onPick: (pick: ReferencePick) => void;
}) {
  const store = useStore<RootState>();
  const latest = useRef({ draft, caret, bindings, enabled, onPick });
  latest.current = { draft, caret, bindings, enabled, onPick };
  const active = useRef<{ draft: string; caret: number; edit: CanvasReferenceEdit }>();
  if (active.current && (!enabled || active.current.draft !== draft || active.current.caret !== caret)) active.current = undefined;
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const documents = new Set([document, input.ownerDocument]);

    function apply(gesture: CanvasReferenceGesture, allowList = true) {
      const current = latest.current;
      if (!current.enabled || input?.closest("[hidden]") || !isPersistenceWritable()) return;
      const state = store.getState().encounter.present;
      const edit = active.current?.edit ?? startCanvasReferenceEdit(state, current.draft, current.caret, current.bindings, allowList);
      if (!edit) return;
      const changed = updateCanvasReferenceEdit(state, edit, gesture);
      if (changed === edit) return;
      const pick = renderCanvasReferenceEdit(current.draft, current.bindings, changed);
      active.current = {
        draft: pick.text, caret: pick.caret,
        edit: { ...changed, end: changed.end + pick.text.length - current.draft.length }
      };
      if (pick.text === current.draft && pick.caret === current.caret && JSON.stringify(pick.bindings) === JSON.stringify(current.bindings)) return;
      latest.current = { ...current, draft: pick.text, caret: pick.caret, bindings: pick.bindings };
      current.onPick(pick);
    }

    function actors(ids: readonly string[], { toggle = false, sortBatch = false, forceList = false, replace = false, expandedZone }: {
      toggle?: boolean; sortBatch?: boolean; forceList?: boolean; replace?: boolean; expandedZone?: string;
    }) {
      const state = store.getState();
      if (!canToolSelectEntityType(state.interaction.activeToolId, "actor")) return;
      const { selection } = state.interaction;
      const selected = selection.selectedEntityType === "actor" ? selection.selectedIds : [];
      const ordered = sortBatch ? state.encounter.present.actors.allIds.filter(id => ids.includes(id)) : ids;
      const add = ordered.filter(id => selected.includes(id));
      // The first additive pick starts with the Actor selection it just extended.
      const initialAdd = !active.current && (toggle || sortBatch && !expandedZone && !replace)
        ? [...selected.filter(id => !add.includes(id)), ...add]
        : add;
      apply({ kind: "actors", add: initialAdd, remove: toggle ? ordered.filter(id => !selected.includes(id)) : undefined,
        batch: forceList, replace, expandedZone });
    }

    function batch(event: Event) {
      const gesture = (event as CustomEvent<CanvasActorSelection>).detail;
      actors(gesture.ids, {
        toggle: gesture.kind === "engagement" && gesture.toggle,
        sortBatch: true,
        forceList: gesture.kind === "zone" || gesture.kind === "engagement",
        replace: gesture.kind === "all",
        expandedZone: gesture.kind === "zone" ? gesture.id : undefined
      });
    }

    function click(event: MouseEvent) {
      if (event.button !== 0 || event.detail > 1 || event.defaultPrevented) return;
      const target = event.target as Element | null;
      if (target?.nodeType !== 1 || !target.closest('svg[aria-label="SVG encounter workspace"]')) return;
      const entity = target.closest<SVGElement>("[data-entity-id][data-entity-type]");
      const kind = entity?.dataset.entityType;
      const id = entity?.dataset.entityId;
      const { selection, activeToolId, touchMultiSelect } = store.getState().interaction;
      const toggle = event.shiftKey || event.ctrlKey || event.metaKey || touchMultiSelect;
      if (!id) {
        if (active.current && !selection.selectedIds.length && !toggle && canToolSelectEntityType(activeToolId, "actor")) {
          apply({ kind: "actors", add: [], replace: true }, false);
        }
        return;
      }
      if (kind === "actor") {
        if (toggle || selection.selectedEntityType === "actor" && selection.selectedIds.includes(id)) actors([id], { toggle, replace: !toggle });
      } else if (kind === "zone" && canToolSelectEntityType(activeToolId, kind)) {
        const selected = selection.selectedEntityType === "zone" && selection.selectedIds.includes(id);
        if (selected || toggle) apply({ kind, id, selected });
      } else if (kind === "engagement" && canToolSelectEntityType(activeToolId, kind)
        && (toggle || selection.selectedEntityType === "engagement" && selection.selectedIds.includes(id))) {
        // The connector selects the Engagement itself. Its token emits an Actor gesture instead.
        const engagement = store.getState().encounter.present.engagements.byId[id];
        if (!engagement?.participantIds.length) return;
        const members = store.getState().encounter.present.actors.allIds.filter(actorId => engagement.participantIds.includes(actorId));
        const selected = selection.selectedEntityType === "engagement" && selection.selectedIds.includes(id);
        apply({ kind: "actors", add: selected ? members : [], remove: selected ? undefined : members, batch: true });
      }
    }

    // React commits ordinary clicks before the document listener sees them.
    for (const owner of documents) owner.addEventListener("click", click);
    window.addEventListener(CANVAS_ACTOR_SELECTION_EVENT, batch);
    return () => {
      for (const owner of documents) owner.removeEventListener("click", click);
      window.removeEventListener(CANVAS_ACTOR_SELECTION_EVENT, batch);
    };
  }, [inputRef, store]);
}
