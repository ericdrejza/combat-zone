import { Search, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import { clearSelection, selectEntity, setActiveTool, setEntityFind, setEntityFindPreview, setRulerPropertiesTarget } from "@interaction/interactionState";
import { canSelectLocatedRuler } from "@interaction/rulerState";
import { canToolSelectEntityType } from "@interaction/tools/toolRegistry";
import type { RootState } from "@store/store";
import { TouchTooltip } from "@ui/toolbar/TouchTooltip";
import { matchesKeybind } from "@ui/keybinds/keybindDefinitions";
import { ignoreShortcut } from "@ui/keybinds/keyboardGuards";
import { useCanvasEntityNavigation } from "@ui/canvas/useCanvasEntityNavigation";
import { getActorRenderPlacements } from "@ui/canvas/actors/actorCanvasLayout";
import { revealZonelessActor } from "@ui/panels/zoneless_actors/zonelessActorReveal";
import { createEntityFind, findEntities, type FindEntity } from "./findEntities";

export function EntityFindBar() {
  const dispatch = useDispatch();
  const store = useStore<RootState>();
  const locating = useSelector((state: RootState) => !!state.interaction.actorLocate);
  const find = useSelector((state: RootState) => state.interaction.entityFind);
  const encounter = useSelector((state: RootState) => state.encounter.present);
  const navigate = useCanvasEntityNavigation();
  const input = useRef<HTMLInputElement>(null);
  const suggestions = findEntities(encounter, find);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      const interaction = store.getState().interaction;
      const found = interaction.entityFind?.selected;
      const zonelessPanelFocused = event.target instanceof HTMLElement && event.target.matches("button") &&
        !!event.target.closest('[aria-modal="true"][aria-label="Zoneless panel"]') &&
        !document.querySelector('[aria-modal="true"]:not([aria-label="Zoneless panel"])');
      if (event.key === "Enter" && !event.repeat && !event.isComposing && found && !interaction.actorLocate && (!ignoreShortcut(event) || zonelessPanelFocused)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (found.kind === "ruler") {
          if (!canSelectLocatedRuler(interaction, found.id)) return;
          dispatch(clearSelection());
          dispatch(setRulerPropertiesTarget(found.id));
        } else {
          if (!canToolSelectEntityType(interaction.activeToolId, found.kind)) dispatch(setActiveTool("select"));
          dispatch(selectEntity({ entityType: found.kind, ids: [found.id], userInitiated: true }));
        }
      } else if (event.key === "Escape" && interaction.entityFind && !interaction.actorLocate && (!document.querySelector('[aria-modal="true"]:not([aria-label="Zoneless panel"])') || event.target === input.current)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        dispatch(setEntityFind(null));
      } else if (matchesKeybind(event, "ctrl+f") && (!ignoreShortcut(event) || event.target === input.current)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!store.getState().interaction.entityFind) dispatch(setEntityFind(createEntityFind()));
        else {
          input.current?.focus();
          input.current?.select();
        }
      }
    }
    window.addEventListener("keydown", shortcut, true);
    return () => window.removeEventListener("keydown", shortcut, true);
  }, [dispatch, store]);
  const open = !!find;
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  function choose(entity: FindEntity) {
    dispatch(setEntityFind(createEntityFind(entity.name, { kind: entity.kind, id: entity.id })));
    if (entity.kind === "actor" && !getActorRenderPlacements(encounter).some(placement => placement.actor.id === entity.id)) {
      revealZonelessActor(entity.id, store.getState().encounterLog.encounterSession);
    } else navigate(entity.kind, entity.id);
    input.current?.blur();
  }
  if (!find || locating) return null;
  return <div className="absolute inset-x-2 top-3 z-50 mx-auto max-w-sm rounded-xl border border-canvas-line bg-canvas-panel p-2 shadow-xl" role="search" aria-label="Find entities">
    <div className="flex items-center gap-2">
      <TouchTooltip label="Close Find"><button type="button" aria-label="Close Find" title="Close Find" className="rounded p-2 hover:bg-canvas-surface focus-visible:ring-2 focus-visible:ring-canvas-ink" onClick={() => dispatch(setEntityFind(null))}><X className="h-4 w-4" /></button></TouchTooltip>
      <input ref={input} aria-label="Find actor, zone or ruler" placeholder="Find actor, zone or ruler" className="min-w-0 flex-1 rounded border border-canvas-line bg-canvas px-2 py-1 outline-none focus-visible:ring-2 focus-visible:ring-canvas-ink" value={find.query}
        onFocus={() => { if (find.selected) dispatch(setEntityFind(createEntityFind(find.query))); }}
        onChange={event => dispatch(setEntityFind(createEntityFind(event.target.value)))}
        onKeyDown={event => {
          if (find.selected || !suggestions.length) return;
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault(); dispatch(setEntityFindPreview({ activeIndex: (find.activeIndex + (event.key === "ArrowDown" ? 1 : suggestions.length - 1)) % suggestions.length }));
          } else if (event.key === "Enter") { event.preventDefault(); choose(suggestions[find.activeIndex % suggestions.length]); }
        }} />
      <Search aria-hidden="true" className="h-4 w-4 text-canvas-muted" />
    </div>
    {!find.selected && suggestions.length > 0 ? <div className="mt-2 max-h-[40vh] overflow-y-auto">
      {suggestions.map((entity, index) => <button key={entity.kind + entity.id} type="button" className={`group flex w-full cursor-pointer items-center justify-between gap-2 rounded border border-transparent px-2 py-1 text-left hover:border-canvas-ink hover:bg-canvas active:bg-canvas-ink active:text-canvas-on-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-canvas-ink ${index === find.activeIndex % suggestions.length ? "bg-canvas-surface" : ""}`} onClick={() => choose(entity)}
        onMouseEnter={() => dispatch(setEntityFindPreview({ hovered: { kind: entity.kind, id: entity.id } }))}
        onMouseLeave={() => dispatch(setEntityFindPreview({ hovered: null }))}
        onFocus={() => dispatch(setEntityFindPreview({ focused: { kind: entity.kind, id: entity.id } }))}
        onBlur={() => dispatch(setEntityFindPreview({ focused: null }))}><span className="min-w-0 break-words">{entity.name}</span><span className="text-xs capitalize text-canvas-muted group-active:text-canvas-on-ink">{entity.kind}</span></button>)}
    </div> : null}
  </div>;
}
