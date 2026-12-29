import { consumeEncounterChange } from "@store/consumeEncounterChange";
import { Swords } from 'lucide-react';
import { motion } from 'motion/react';
import { useDispatch, useSelector } from 'react-redux';

import { createEncounterActionRecord } from '@core/history/createEncounterActionRecord';
import { prepareValidatedEncounterChangeForRuntime } from '@core/validation/runtimeEncounterChange';
import { engageSelectedActors } from '@entities/engagement/engagementMutations';
import { commitEncounterChange } from '@store/encounterSlice';
import { logEncounterValidationBlock } from '@store/encounterLogSlice';
import type { RootState } from '@store/store';
import { useEngagementPreviewPulse } from '@ui/canvas/engagements/EngagementPreviewPulse';

type EngageActionButtonProps = {
  compact?: boolean;
  previewOnly?: boolean;
};

/** One-shot action: group the current actor selection independently per zone. */
export function EngageActionButton({ compact = false, previewOnly = false }: EngageActionButtonProps) {
  const dispatch = useDispatch();
  const encounter = useSelector((state: RootState) => state.encounter.present);
  const selection = useSelector((state: RootState) => state.interaction.selection);
  const preview = useSelector((state: RootState) => state.interaction.dragActionPreview);
  const previewActive = preview === 'engage' || preview === 'mergeEngagements';
  const pulse = useEngagementPreviewPulse();
  const actorIds = selection.selectedEntityType === 'actor' ? selection.selectedIds : [];

  function engage() {
    if (actorIds.length < 2) return;
    let sequence = 0;
    const nextEncounter = engageSelectedActors(encounter, actorIds, (zoneId) => {
      sequence += 1;
      return `engagement-${Date.now()}-${zoneId}-${sequence}`;
    });
    if (nextEncounter === encounter) return;
    const prepared = prepareValidatedEncounterChangeForRuntime({
      action: createEncounterActionRecord('engagement.groupSelected', { actorIds }),
      currentEncounter: encounter,
      nextEncounter
    });
    const commit = (resolved: Awaited<typeof prepared>) => {
      logEncounterValidationBlock(dispatch, resolved);
      if (!resolved.blocked) dispatch(commitEncounterChange({ action: resolved.action, nextEncounter: resolved.nextEncounter }));
    };
    void consumeEncounterChange(prepared, encounter, dispatch, commit);
  }

  return (
    <button
      aria-label="Engage selected actors"
      aria-pressed={previewActive}
      className={`flex ${compact ? 'h-11 min-w-11' : 'h-10 w-10'} shrink-0 items-center justify-center rounded-full border p-2 shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canvas-ink ${
        previewActive
          ? 'border-canvas-ink bg-canvas-ink text-canvas-on-ink enabled:hover:bg-canvas-ink/80'
          : 'border-canvas-line bg-canvas-surface text-canvas-ink enabled:hover:bg-canvas disabled:opacity-40'
      } disabled:cursor-not-allowed`}
      disabled={previewOnly || actorIds.length < 2}
      onClick={engage}
      title="Engage selected actors in each zone"
      type="button"
    >
      <motion.span aria-hidden="true" className="pointer-events-none" style={{ scale: pulse?.action === 'engage' ? pulse.scale : undefined }}>
        <Swords className="pointer-events-none h-4 w-4" data-crossed-swords-icon="true" />
      </motion.span>
    </button>
  );
}
