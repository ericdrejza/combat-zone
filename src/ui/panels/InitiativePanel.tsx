import { BellPlus, ChevronLeft, ChevronRight, Crosshair, Play, StepBack, StepForward, TimerReset, UserMinus, UserPlus, UserX, Users, View } from "lucide-react";
import { LayoutGroup, MotionConfig } from "motion/react";
import { useId, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import { canTakeInitiativeTurn, getCurrentInitiativeActor, getInitiativeActorIds, getInitiativeEntry, getInitiativeEntryName, initiativeEntryId } from "@core/encounter/initiativeEntries";
import {
  addActorsToInitiative, addLinkedInitiativeEntry, addNamedInitiativeEntry, advanceInitiative, clearInitiative,
  endInitiative, removeActorsFromInitiative, renameInitiativeEntry, retreatInitiative, startInitiative
} from "@core/encounter/initiativeMutations";
import { ZONELESS_ACTOR_ZONE_ID } from "@core/encounter/types";
import { selectEntity, setActiveTool } from "@interaction/interactionState";
import { canToolSelectEntityType } from "@interaction/tools/toolRegistry";
import type { RootState } from "@store/store";
import { TooltipIconButton } from "@ui/controls/TooltipIconButton";
import { useInterfacePreferences } from "@ui/interface_preferences/InterfacePreferenceProvider";
import { useMotionPreference } from "@ui/motion_preferences/MotionPreferenceProvider";
import { usePersistence } from "@ui/persistence/PersistenceProvider";
import { InitiativeEntryDialog } from "./initiative/InitiativeEntryDialog";
import { InitiativeRoster } from "./initiative/InitiativeRoster";
import {
  DEFAULT_INITIATIVE_PARTICIPANT_INTERACTION_STRATEGY,
  type InitiativeParticipantInteractionStrategy
} from "./initiative/participantInteractionStrategy";
import { useInitiativeActions } from "./initiative/useInitiativeActions";
import { ConfirmStatusDialog } from "./status_panel/StatusDialog";

type EntryEditor =
  | { type: "add"; encounterId: string; sourceId: string | null }
  | { type: "rename"; encounterId: string; entryId: string };

export function InitiativePanel({
  isPopout = false,
  participantInteractionStrategy = DEFAULT_INITIATIVE_PARTICIPANT_INTERACTION_STRATEGY
}: {
  isPopout?: boolean;
  participantInteractionStrategy?: InitiativeParticipantInteractionStrategy;
} = {}) {
  const { animationsDisabled } = useMotionPreference();
  const { readOnly } = usePersistence();
  const motionScopeId = useId();
  const { autoSelectActiveActor, setAutoSelectActiveActor } = useInterfacePreferences();
  const dispatch = useDispatch();
  const { commitInitiativeChange, encounter } = useInitiativeActions();
  const selection = useSelector((state: RootState) => state.interaction.selection);
  const initiativeEntrySelectionId = useSelector((state: RootState) => state.interaction.initiativeEntrySelectionId);
  const activeToolId = useSelector((state: RootState) => state.interaction.activeToolId);
  const [entryEditor, setEntryEditor] = useState<EntryEditor | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const { currentRound, entries } = encounter.initiativeTracker;
  const listedIds = new Set(getInitiativeActorIds(encounter));
  const selectedActorIds = selection.selectedEntityType === "actor" ? selection.selectedIds : [];
  const selectedIds = selectedActorIds.filter((id) => !listedIds.has(id));
  const selectedListedIds = selectedActorIds.filter((id) => listedIds.has(id));
  const availableIds = encounter.actors.allIds.filter((id) => !listedIds.has(id));
  const visibleIds = availableIds.filter((id) => encounter.actors.byId[id]?.currentZoneId !== ZONELESS_ACTOR_ZONE_ID);
  const allDead = entries.length > 0 && entries.every((entry) => !canTakeInitiativeTurn(encounter, entry));
  const disabledReason = "All initiative participants are dead. Change an actor's status to continue.";
  const previousEncounter = retreatInitiative(encounter);
  const nextEncounter = advanceInitiative(encounter);
  const previousChangesRound = currentRound !== null && previousEncounter.initiativeTracker.currentRound !== currentRound;
  const nextChangesRound = currentRound !== null && nextEncounter.initiativeTracker.currentRound !== currentRound;
  const editor = entryEditor?.encounterId === encounter.id ? entryEditor : null;

  function addActors(actorIds: string[], scope: string) {
    commitInitiativeChange("initiative.addActors", { actorIds, scope }, addActorsToInitiative(encounter, actorIds));
  }

  function openAddEntry() {
    const selectedId = initiativeEntrySelectionId ?? (selectedActorIds.length === 1 ? selectedActorIds[0] : null);
    const source = selectedId ? getInitiativeEntry(encounter, selectedId) : undefined;
    setEntryEditor({
      type: "add",
      encounterId: encounter.id,
      sourceId: source && !("sourceEntryId" in source) ? initiativeEntryId(source) : null
    });
  }

  function closeEditor() {
    setEntryEditor(null);
  }

  function navigate(type: "initiative.next" | "initiative.previous", next: typeof encounter) {
    commitInitiativeChange(type, { round: currentRound }, next, (committed) => {
      const actor = getCurrentInitiativeActor(committed);
      if (!autoSelectActiveActor || !actor) return;
      if (!canToolSelectEntityType(activeToolId, "actor")) dispatch(setActiveTool("select"));
      dispatch(selectEntity({ entityType: "actor", ids: [actor.id] }));
    });
  }

  const source = editor?.type === "add" && editor.sourceId ? getInitiativeEntry(encounter, editor.sourceId) : undefined;
  const sourceName = source ? getInitiativeEntryName(encounter, source) : undefined;
  const renameTarget = editor?.type === "rename" ? getInitiativeEntry(encounter, editor.entryId) : undefined;

  return <MotionConfig reducedMotion={animationsDisabled ? "always" : "never"}>
    <LayoutGroup id={motionScopeId}>
      <div className="space-y-3 text-sm">
        <div className="flex flex-wrap gap-1">
          <TooltipIconButton label="Add selected actors" disabled={readOnly || !selectedIds.length} onClick={() => addActors(selectedIds, "selected")}><UserPlus aria-hidden="true" className="h-4 w-4" /></TooltipIconButton>
          <TooltipIconButton label="Add visible actors" disabled={readOnly || !visibleIds.length} onClick={() => addActors(visibleIds, "visible")}><View aria-hidden="true" className="h-4 w-4" /></TooltipIconButton>
          <TooltipIconButton label="Add all actors" disabled={readOnly || !availableIds.length} onClick={() => addActors(availableIds, "all")}><Users aria-hidden="true" className="h-4 w-4" /></TooltipIconButton>
          <TooltipIconButton label="Add initiative entry" disabled={readOnly} onClick={openAddEntry}><BellPlus aria-hidden="true" className="h-4 w-4" /></TooltipIconButton>
          <div className="ml-auto flex gap-1">
            <TooltipIconButton label="Remove selected initiative actors" disabled={readOnly || !selectedListedIds.length} onClick={() =>
              commitInitiativeChange("initiative.removeActors", { actorIds: selectedListedIds }, removeActorsFromInitiative(encounter, selectedListedIds))
            }><UserMinus aria-hidden="true" className="h-4 w-4" /></TooltipIconButton>
            <TooltipIconButton label="Clear initiative" disabled={readOnly || !entries.length} onClick={() => setConfirmClear(true)}><UserX aria-hidden="true" className="h-4 w-4" /></TooltipIconButton>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1 border-t border-canvas-line pt-3">
          <div className="flex gap-1">
            <TooltipIconButton label="Auto-select active actor" aria-pressed={autoSelectActiveActor}
              className="aria-pressed:border-canvas-ink aria-pressed:bg-canvas-ink aria-pressed:text-canvas-on-ink enabled:aria-pressed:hover:bg-canvas-ink/80"
              onClick={() => setAutoSelectActiveActor(!autoSelectActiveActor)}
            ><Crosshair aria-hidden="true" className="h-4 w-4" /></TooltipIconButton>
            <TooltipIconButton label="End combat" disabled={readOnly || currentRound === null} onClick={() =>
              commitInitiativeChange("initiative.end", { round: currentRound }, endInitiative(encounter))
            }><TimerReset aria-hidden="true" className="h-4 w-4" /></TooltipIconButton>
          </div>
          <span className="font-semibold">{currentRound === null ? "Not Started" : `Round ${currentRound}`}</span>
          <div className="flex gap-1">
            {currentRound !== null ? <>
              <TooltipIconButton label={previousChangesRound ? "Previous round" : "Previous turn"} title={allDead ? disabledReason : previousChangesRound ? "Previous round" : "Previous turn"}
                disabled={readOnly || allDead || previousEncounter === encounter} onClick={() => navigate("initiative.previous", previousEncounter)}
              >{previousChangesRound ? <StepBack aria-hidden="true" className="h-4 w-4" /> : <ChevronLeft aria-hidden="true" className="h-4 w-4" />}</TooltipIconButton>
              <TooltipIconButton label={nextChangesRound ? "Next round" : "Next turn"} title={allDead ? disabledReason : nextChangesRound ? "Next round" : "Next turn"}
                disabled={readOnly || allDead || nextEncounter === encounter} onClick={() => navigate("initiative.next", nextEncounter)}
              >{nextChangesRound ? <StepForward aria-hidden="true" className="h-4 w-4" /> : <ChevronRight aria-hidden="true" className="h-4 w-4" />}</TooltipIconButton>
            </> : <TooltipIconButton label="Start combat" title={allDead ? disabledReason : "Start combat"}
              disabled={readOnly || !entries.length || allDead} onClick={() => commitInitiativeChange("initiative.start", {}, startInitiative(encounter))}
            ><Play aria-hidden="true" className="h-4 w-4" /></TooltipIconButton>}
          </div>
        </div>

        <InitiativeRoster isPopout={isPopout} strategy={participantInteractionStrategy}
          onRename={(entryId) => setEntryEditor({ type: "rename", encounterId: encounter.id, entryId })} />

        {editor?.type === "add" ? <InitiativeEntryDialog disabled={readOnly} sourceName={sourceName} onClose={closeEditor}
          onSave={(name) => {
            const entryId = `initiative-${crypto.randomUUID()}`;
            commitInitiativeChange("initiative.addNamed", { entryId }, addNamedInitiativeEntry(encounter, entryId, name));
            closeEditor();
          }}
          onLink={() => {
            if (sourceName === undefined || !editor.sourceId) return;
            const entryId = `initiative-${crypto.randomUUID()}`;
            commitInitiativeChange("initiative.addLink", { entryId }, addLinkedInitiativeEntry(encounter, entryId, editor.sourceId));
            closeEditor();
          }}
        /> : null}
        {renameTarget && "name" in renameTarget ? <InitiativeEntryDialog disabled={readOnly} key={renameTarget.id}
          originalName={renameTarget.name} onClose={closeEditor} onSave={(name) => {
            commitInitiativeChange("initiative.renameEntry", { entryId: renameTarget.id }, renameInitiativeEntry(encounter, renameTarget.id, name));
            closeEditor();
          }}
        /> : null}
        {confirmClear ? <ConfirmStatusDialog title="Clear initiative?" confirmLabel="Clear all" onClose={() => setConfirmClear(false)}
          onConfirm={() => {
            if (!readOnly) commitInitiativeChange("initiative.clear", { entryIds: entries.map(initiativeEntryId) }, clearInitiative(encounter));
            setConfirmClear(false);
          }}
        ><p className="text-sm text-canvas-muted">This removes every participant and initiative score. The active round is preserved, and you can undo this action.</p></ConfirmStatusDialog> : null}
      </div>
    </LayoutGroup>
  </MotionConfig>;
}
