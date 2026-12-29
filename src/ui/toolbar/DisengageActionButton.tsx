import { consumeEncounterChange } from "@store/consumeEncounterChange";
import { Unlink2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useDispatch, useSelector } from 'react-redux';

import { getActorEngagement } from '@core/encounter/inspectors';
import { createEncounterActionRecord } from '@core/history/createEncounterActionRecord';
import { prepareValidatedEncounterChangeForRuntime } from '@core/validation/runtimeEncounterChange';
import { leaveEngagements } from '@entities/engagement/engagementMutations';
import { commitEncounterChange } from '@store/encounterSlice';
import { logEncounterValidationBlock } from '@store/encounterLogSlice';
import type { RootState } from '@store/store';
import { useEngagementPreviewPulse } from '@ui/canvas/engagements/EngagementPreviewPulse';

/** Removes only selected actors from their current Engagement groups. */
type DisengageActionButtonProps = {
  compact?: boolean;
};

export function DisengageActionButton({ compact = false }: DisengageActionButtonProps) {
  const dispatch = useDispatch();
  const encounter = useSelector((state: RootState) => state.encounter.present);
  const selection = useSelector(
    (state: RootState) => state.interaction.selection
  );
  const previewActive = useSelector(
    (state: RootState) => state.interaction.dragActionPreview === 'disengage'
  );
  const pulse = useEngagementPreviewPulse();
  const selectedActorIds =
    selection.selectedEntityType === 'actor' ? selection.selectedIds : [];
  const engagedActorIds = selectedActorIds.filter((actorId) =>
    Boolean(getActorEngagement(encounter, actorId))
  );

  function disengage() {
    if (engagedActorIds.length === 0) return;
    const nextEncounter = leaveEngagements(encounter, engagedActorIds);
    if (nextEncounter === encounter) return;
    const prepared = prepareValidatedEncounterChangeForRuntime({
      action: createEncounterActionRecord('engagement.leaveSelected', {
        actorIds: engagedActorIds
      }),
      currentEncounter: encounter,
      nextEncounter
    });
    const commit = (resolved: Awaited<typeof prepared>) => {
      logEncounterValidationBlock(dispatch, resolved);
      if (!resolved.blocked) {
        dispatch(
          commitEncounterChange({
            action: resolved.action,
            nextEncounter: resolved.nextEncounter
          })
        );
      }
    };
    void consumeEncounterChange(prepared, encounter, dispatch, commit);
  }

  return (
    <button
      aria-label="Disengage selected actors"
      aria-pressed={previewActive}
      className={`flex ${compact ? 'h-11 min-w-11' : 'h-10 w-10'} shrink-0 items-center justify-center rounded-full border p-2 shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canvas-ink ${
        previewActive
          ? 'border-canvas-ink bg-canvas-ink text-canvas-on-ink enabled:hover:bg-canvas-ink/80'
          : 'border-canvas-line bg-canvas-surface text-canvas-ink enabled:hover:bg-canvas disabled:opacity-40'
      } disabled:cursor-not-allowed`}
      disabled={engagedActorIds.length === 0}
      onClick={disengage}
      title="Disengage selected actors"
      type="button"
    >
      <motion.span aria-hidden="true" className="pointer-events-none" style={{ scale: pulse?.action === 'disengage' ? pulse.scale : undefined }}>
        <Unlink2 className="pointer-events-none h-4 w-4" />
      </motion.span>
    </button>
  );
}
