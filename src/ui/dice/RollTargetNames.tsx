import { Locate } from "lucide-react";
import { useSelector } from "react-redux";
import type { RollInvocation } from "@core/dice/types";
import type { RootState } from "@store/store";
import { TouchTooltip } from "@ui/toolbar/TouchTooltip";
import { ActorTokenPreview } from "@ui/canvas/actors/ActorTokenPreview";

/** Target names come from the roll snapshot, while artwork comes from the current actor. */
export function RollTargetNames({ targets, columns = false, locateDisabled = false, onLocate }: { targets: RollInvocation["targets"]; columns?: boolean; locateDisabled?: boolean; onLocate: (id: string, button: HTMLButtonElement) => void }) {
  const actors = useSelector((state: RootState) => state.encounter.present.actors.byId);
  return <div className={columns ? "dice-fit-targets col-span-2 grid min-w-0 grid-cols-subgrid items-center gap-y-1" : "flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1"}>
    {targets.map(target => <span key={target.id} className={columns ? "contents" : "inline-flex min-w-0 max-w-full items-center gap-3"}>
      <span className="dice-fit-name min-w-0 break-words">{target.name}</span>
      {columns || actors[target.id] ? <span className="dice-fit-token flex shrink-0 justify-center">
        {actors[target.id] ? <TouchTooltip label={`Locate ${target.name}`}>
          <button type="button" disabled={locateDisabled} className="group relative flex shrink-0 enabled:cursor-none rounded-lg enabled:hover:bg-canvas-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canvas-ink disabled:cursor-not-allowed disabled:opacity-40"
            aria-label={`Locate ${target.name}`} title={`Locate ${target.name}`}
            onPointerMove={event => {
              const bounds = event.currentTarget.getBoundingClientRect();
              event.currentTarget.style.setProperty("--locate-x", `${event.clientX - bounds.left}px`);
              event.currentTarget.style.setProperty("--locate-y", `${event.clientY - bounds.top}px`);
            }}
            onPointerLeave={event => {
              event.currentTarget.style.removeProperty("--locate-x");
              event.currentTarget.style.removeProperty("--locate-y");
            }}
            onClick={event => onLocate(target.id, event.currentTarget)}>
            <ActorTokenPreview actor={actors[target.id]} compact />
            <Locate aria-hidden="true" className="pointer-events-none absolute left-[var(--locate-x,50%)] top-[var(--locate-y,50%)] z-10 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full bg-canvas-panel/80 text-canvas-ink opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 group-disabled:opacity-0" />
          </button>
        </TouchTooltip> : null}
      </span> : null}
    </span>)}
  </div>;
}
