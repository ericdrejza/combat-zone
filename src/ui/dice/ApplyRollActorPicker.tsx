import { Check, Locate, RotateCcwClock } from "lucide-react";
import type { ReactNode, RefObject } from "react";
import type { PresentedHealth } from "./rollApplicationPresentation";
import type { Actor, ActorLayoutGroup } from "@entities/actor/types";
import { ACTOR_LAYOUT_GROUP_COLORS } from "@entities/actor/actorVisuals";
import { ActorTokenPreview } from "@ui/canvas/actors/ActorTokenPreview";
import { TouchTooltip } from "@ui/toolbar/TouchTooltip";
import { DiceIconButton } from "./DiceIconButton";
import { ApplyRollHealthBar } from "./ApplyRollHealthBar";
import { previewDiceTarget } from "./MentionSuggestions";

export const APPLY_FACTIONS: ActorLayoutGroup[] = ["hero", "ally", "enemy", "neutral"];
/** Faction sections and the ungrouped view share stable actor keys and controlled selection. */
export function ApplyRollActorPicker({ actors, grouped, selected, disabled, applied, onToggle, renderAmount, onLocate, locateDisabled, listRef, presentation }: {
  actors: Actor[]; grouped: boolean; selected: Set<string>; disabled: boolean; applied: Set<string>;
  onToggle: (id: string) => void; renderAmount: (actor: Actor) => ReactNode;
  onLocate: (id: string, button: HTMLButtonElement) => void; locateDisabled: boolean;
  listRef?: RefObject<HTMLDivElement>; presentation?: { health: Record<string, PresentedHealth>; activeActorId: string | null; kind: "damage" | "healing" };
}) {
  const groups = grouped ? APPLY_FACTIONS.map(faction => ({ faction, actors: actors.filter(a => a.layoutGroup === faction) })).filter(group => group.actors.length) : [{ faction: null, actors }];
  return <div ref={listRef} className="max-h-[50vh] space-y-3 overflow-y-auto p-1">{groups.map(group => <section key={group.faction ?? "all"} aria-label={group.faction ?? "All actors"}>
    {group.faction ? <h4 className="mb-2 flex items-center gap-2 font-semibold capitalize">{group.faction}<span aria-hidden="true" className="h-3 w-3 rounded-full" style={{ backgroundColor: ACTOR_LAYOUT_GROUP_COLORS[group.faction].fill }} /></h4> : null}
    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(6rem,100%),1fr))] items-start gap-2">{group.actors.map(actor => <div key={actor.id} data-apply-actor-id={actor.id} className="min-w-0 [&>span]:w-full" onMouseEnter={() => previewDiceTarget(actor.id)} onMouseLeave={() => previewDiceTarget(null)} onFocus={() => previewDiceTarget(actor.id)} onBlur={() => previewDiceTarget(null)}>
      <ActorTile applied={applied.has(actor.id)} actor={actor} checked={selected.has(actor.id) && !!actor.hitPoints} disabled={disabled} onToggle={() => onToggle(actor.id)} locateDisabled={locateDisabled} onLocate={button => onLocate(actor.id, button)} presentation={!!presentation} activeEffect={presentation?.activeActorId === actor.id ? presentation.kind : undefined} />
      <ApplyRollHealthBar actor={actor} displayHealth={presentation?.health[actor.id]} />
      {!presentation && selected.has(actor.id) && actor.hitPoints ? renderAmount(actor) : null}
    </div>)}</div>
  </section>)}</div>;
}
function ActorTile({ actor, checked, disabled, applied, onToggle, onLocate, locateDisabled, presentation, activeEffect }: { actor: Actor; checked: boolean; disabled: boolean; applied: boolean; onToggle: () => void; onLocate: (button: HTMLButtonElement) => void; locateDisabled: boolean; presentation: boolean; activeEffect?: "damage" | "healing" }) {
  const unavailable = !actor.hitPoints;
  const help = unavailable ? "No hit points configured" : `${checked ? "Deselect" : "Select"} ${actor.name}`;
  return <div className="group/tile relative [&>span]:w-full"><TouchTooltip label={help}><span className="block w-full" title={unavailable ? help : undefined}>
    <button type="button" role="checkbox" aria-label={actor.name} aria-checked={checked} aria-current={activeEffect ? true : undefined} disabled={disabled || unavailable} title={unavailable ? help : undefined} onClick={onToggle}
      className={`relative flex w-full min-w-0 flex-col items-center rounded-xl border p-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canvas-ink ${presentation ? "disabled:cursor-default" : "disabled:cursor-not-allowed disabled:text-canvas-muted disabled:opacity-40"} ${activeEffect === "damage" ? "border-red-600 bg-red-100 dark:bg-red-950 dark:border-red-400" : activeEffect === "healing" ? "border-green-600 bg-green-100 dark:bg-green-950 dark:border-green-400" : checked ? "border-canvas-ink bg-canvas-surface enabled:hover:bg-canvas" : "border-canvas-line enabled:hover:bg-canvas-surface"}`}>
      <span className="relative flex h-16 w-16 shrink-0 items-center justify-center">
        <ActorTokenPreview actor={actor} />
        {checked ? <span aria-hidden="true" className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-canvas-ink text-canvas-on-ink shadow-sm"><Check className="h-4 w-4" /></span> : null}
        {applied ? <span className="absolute -right-1 -bottom-1"><TouchTooltip label="This actor has already applied this effect"><span title="This actor has already applied this effect" aria-label="This actor has already applied this effect" className="flex h-6 w-6 items-center justify-center rounded-full bg-canvas-surface text-canvas-muted shadow-sm"><RotateCcwClock aria-hidden="true" className="h-4 w-4" /></span></TouchTooltip></span> : null}
      </span>
      <span className={`w-full min-w-0 break-words text-center ${unavailable ? "text-canvas-muted" : "text-canvas-ink"}`}>{actor.name}</span>
    </button>
  </span></TouchTooltip>
    <div className="absolute left-1 top-1 z-10 opacity-0 group-hover/tile:opacity-100 has-[:focus-visible]:opacity-100 [@media(hover:none)]:opacity-100"><DiceIconButton label={`Locate ${actor.name}`} className="!p-1 bg-canvas-panel" disabled={locateDisabled} onClick={event => onLocate(event.currentTarget)}><Locate aria-hidden="true" className="h-4 w-4" /></DiceIconButton></div>
  </div>;
}
