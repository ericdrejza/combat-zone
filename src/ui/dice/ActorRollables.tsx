import { Crosshair, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import type { Actor } from "@entities/actor/types";
import { invocationText } from "@core/dice/resolveInvocation";
import { usePersistence } from "@ui/persistence/PersistenceProvider";
import { DICE_BUTTON, DiceIconButton } from "./DiceIconButton";
import { TouchTooltip } from "@ui/toolbar/TouchTooltip";
import { RollableTooltip } from "./RollableTooltip";
import { RollablesEditor } from "./RollablesEditor";
import { useSendDiceMessage } from "./useSendDiceMessage";
import { useRollableTargeting } from "./RollableTargetingProvider";

export function ActorRollables({ actor }: { actor: Actor }) {
  const [editing, setEditing] = useState<"edit" | "add" | null>(null);
  const [error, setError] = useState("");
  const { readOnly } = usePersistence();
  const { send, busy, checkModeDialog } = useSendDiceMessage();
  const targeting = useRollableTargeting();
  const disabled = readOnly || busy || Boolean(targeting?.busy);
  return <section aria-label="Rollables" className="space-y-2 border-t border-canvas-line pt-3"><div className="flex items-center justify-between"><h3 className="font-semibold">Rollables</h3><div className="flex items-center gap-1"><TouchTooltip label="Edit Rollables"><button type="button" aria-label="Edit Rollables" title="Edit Rollables" disabled={disabled} className="rounded p-2 enabled:hover:bg-canvas-surface enabled:hover:text-canvas-ink focus-visible:ring-2 focus-visible:ring-canvas-ink disabled:cursor-not-allowed disabled:border-canvas-line disabled:bg-canvas-surface disabled:text-canvas-muted disabled:opacity-40" onClick={() => setEditing("edit")}><Pencil aria-hidden="true" className="h-4 w-4" /></button></TouchTooltip><TouchTooltip label="Add Rollable"><button type="button" aria-label="Add Rollable" title="Add Rollable" disabled={disabled} className="rounded p-2 enabled:hover:bg-canvas-surface enabled:hover:text-canvas-ink focus-visible:ring-2 focus-visible:ring-canvas-ink disabled:cursor-not-allowed disabled:border-canvas-line disabled:bg-canvas-surface disabled:text-canvas-muted disabled:opacity-40" onClick={() => setEditing("add")}><Plus aria-hidden="true" className="h-4 w-4" /></button></TouchTooltip></div></div>
    <div className="flex flex-wrap gap-2">{actor.rollables?.allIds.map(id => {
      const rollable = actor.rollables!.byId[id];
      const canTarget = Boolean(targeting && (rollable.effectKind === "damage" || rollable.effectKind === "healing"));
      const active = targeting?.draft?.sourceId === actor.id && targeting.draft.rollableId === id;
      return <div key={id} className="inline-flex max-w-full [&>span:first-child]:min-w-0 [&>span:first-child>span]:min-w-0" role={canTarget ? "group" : undefined} aria-label={canTarget ? rollable.name : undefined}>
        <RollableTooltip rollable={rollable}>
          <button type="button" className={`${DICE_BUTTON} min-w-0 break-words ${canTarget ? "!rounded-r-none" : ""}`}
            disabled={disabled} onClick={async () => {
              targeting?.cancel();
              setError("");
              try { await send(invocationText(actor.name, rollable.name), { source: actor.id, rollable: id }); }
              catch (error) { setError(error instanceof Error ? error.message : "Roll failed."); }
            }}>{rollable.name}</button>
        </RollableTooltip>
        {canTarget ? <DiceIconButton label={`Choose targets for ${rollable.name}`} aria-pressed={active}
          disabled={disabled} className={`h-full min-h-11 min-w-11 !rounded-l-none !border-l-0 ${active ? "bg-canvas-surface ring-1 ring-inset ring-canvas-muted enabled:hover:!bg-canvas" : ""}`}
          onClick={event => targeting?.start(actor.id, id, event.currentTarget)}>
          <Crosshair aria-hidden="true" className="h-4 w-4" />
        </DiceIconButton> : null}
      </div>;
    })}</div>
    {checkModeDialog}
    {error ? <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p> : null}
    {editing ? <RollablesEditor actor={actor} createOnOpen={editing === "add"} onClose={() => setEditing(null)} /> : null}
  </section>;
}
