import { Reorder } from "motion/react";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { getInitiativeActor, getInitiativeSource, initiativeEntryId } from "@core/encounter/initiativeEntries";
import { placeInitiativeEntry, removeInitiativeEntry, reorderInitiativeEntry, updateInitiativeValue } from "@core/encounter/initiativeMutations";
import type { JsonObject } from "@core/history/types";
import { updateActorStatus } from "@entities/actor/actorStatus";
import { previewedName } from "@interaction/namePreviewState";
import type { RootState } from "@store/store";
import { useMotionPreference } from "@ui/motion_preferences/MotionPreferenceProvider";
import { usePersistence } from "@ui/persistence/PersistenceProvider";
import { InitiativeEntryOptions } from "./InitiativeEntryOptions";
import { InitiativeRow } from "./InitiativeRow";
import { InitiativeStatusControl } from "./InitiativeStatusControl";
import type { InitiativeParticipantInteractionStrategy } from "./participantInteractionStrategy";
import { useInitiativeActions } from "./useInitiativeActions";
import { useInitiativeReorderAutoScroll } from "./useInitiativeReorderAutoScroll";
import { useInitiativeTurnAutoScroll } from "./useInitiativeTurnAutoScroll";
import { useParticipantInteractions } from "./useParticipantInteractions";

export function InitiativeRoster({ isPopout, strategy, onRename }: {
  isPopout: boolean;
  strategy: InitiativeParticipantInteractionStrategy;
  onRename: (id: string) => void;
}) {
  const { animationsDisabled } = useMotionPreference();
  const { readOnly } = usePersistence();
  const { commitInitiativeChange, encounter, logInvalidInitiativeValue } = useInitiativeActions();
  const { onParticipantClick, onParticipantDoubleClick } = useParticipantInteractions(strategy);
  const namePreview = useSelector((state: RootState) => state.interaction.namePreview);
  const selection = useSelector((state: RootState) => state.interaction.selection);
  const initiativeEntrySelectionId = useSelector((state: RootState) => state.interaction.initiativeEntrySelectionId);
  const selectedSourceIds = selection.selectedEntityType === "actor" ? selection.selectedIds : [initiativeEntrySelectionId];
  const { entries, currentEntryId } = encounter.initiativeTracker;
  const [draft, setDraft] = useState<{ entries: typeof entries; ids: string[] }>();
  const entryIds = entries.map(initiativeEntryId);
  const order = draft?.entries === entries ? draft.ids : entryIds;
  const entriesById = new Map(entries.map((entry) => [initiativeEntryId(entry), entry]));
  const { listRef, stopAutoScroll, updateAutoScroll } = useInitiativeReorderAutoScroll();
  useInitiativeTurnAutoScroll(listRef, entryIds, currentEntryId, animationsDisabled);
  useEffect(() => { setDraft(undefined); }, [entries]);

  if (!entries.length) return <p className="rounded-xl border border-dashed border-canvas-line p-3 text-canvas-muted">Add actors or entries to begin tracking initiative.</p>;
  return <Reorder.Group
    as="ol"
    axis="y"
    className={`${isPopout ? "max-h-[calc(100vh-12rem)]" : "max-h-72"} space-y-2 overflow-y-auto pr-1`}
    onReorder={(ids) => setDraft({ entries, ids })}
    ref={listRef}
    values={order}
  >
    {order.map((id) => {
      const entry = entriesById.get(id);
      if (!entry) return null;
      const source = getInitiativeSource(encounter, entry);
      const actor = getInitiativeActor(encounter, entry);
      if (!source || (!actor && !("name" in source))) return null;
      const name = actor
        ? previewedName(namePreview, encounter.id, "actor", actor.id, actor.name)
        : "name" in source ? source.name : "";
      const linked = "sourceEntryId" in entry;
      const payload: JsonObject = "actorId" in entry ? { actorId: entry.actorId } : { entryId: id };
      const remove = () => commitInitiativeChange(
        "actorId" in entry ? "initiative.removeActor" : "initiative.removeEntry",
        payload,
        removeInitiativeEntry(encounter, id)
      );
      return <InitiativeRow
        active={id === currentEntryId}
        actor={actor}
        disabled={readOnly}
        displayName={name}
        entryId={id}
        initiativeValue={entry.value}
        key={id}
        linked={linked}
        onClick={(event) => onParticipantClick(id, event)}
        onDoubleClick={(event) => onParticipantDoubleClick(id, event)}
        onDrag={updateAutoScroll}
        onDragEnd={() => {
          stopAutoScroll();
          setDraft(undefined);
          if (order.every((entryId, index) => entryId === entryIds[index])) return;
          commitInitiativeChange("initiative.reorder", payload, reorderInitiativeEntry(encounter, id, order));
        }}
        onInitiativeChange={(initiative) => commitInitiativeChange(
          "initiative.updateValue", { ...payload, initiative: initiative ?? null }, updateInitiativeValue(encounter, id, initiative)
        )}
        onInvalidInitiative={(input) => logInvalidInitiativeValue(payload, input)}
        quickSelect={actor
          ? <InitiativeStatusControl actor={actor} displayName={name} linked={linked} disabled={readOnly} onRemove={remove}
            onStatusChange={(status) => commitInitiativeChange(
              "actor.updateStatus", { actorId: actor.id, status }, updateActorStatus(encounter, actor.id, status)
            )} />
          : <InitiativeEntryOptions name={name} linked={linked} disabled={readOnly}
            atFirst={entryIds[0] === id}
            atLast={entryIds.at(-1) === id}
            onRemove={remove}
            onRename={"name" in entry ? () => onRename(id) : undefined}
            onPlace={(position) => commitInitiativeChange(
              "initiative.reorder", payload, placeInitiativeEntry(encounter, id, position)
            )} />}
        selected={selectedSourceIds.includes(initiativeEntryId(source))}
      />;
    })}
  </Reorder.Group>;
}
