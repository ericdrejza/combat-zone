import { useEffect } from 'react';

import type { EncounterState } from '@core/encounter/types';
import { setDragActionPreview } from '@interaction/interactionState';
import type { AppDispatch } from '@store/store';
import type {
  ActorDragState,
  EngagementDragState
} from './canvasInteractionTypes';
import { findPartiallyDraggedEngagement, isWithinEngagementTether } from './engagements/engagementDragRules';

/** Bridges canvas-local drag intent to the toolbar's ephemeral action state. */
export function useDragActionPreview(
  dispatch: AppDispatch,
  encounter: EncounterState,
  actorDrag: ActorDragState | null,
  engagementDrag: EngagementDragState | null
) {
  const engagementHoverActive =
    engagementDrag?.phase === 'dragging' &&
    Boolean(engagementDrag.hoverTargetEngagementId);
  const tokenActorHoverActive = engagementDrag?.phase === 'dragging' && Boolean(engagementDrag.hoverTargetActorId);
  const actorEngagementHoverActive =
    actorDrag?.phase === 'dragging' &&
    Boolean(
      actorDrag.engagementIntentActorId ??
      actorDrag.engagementIntentEngagementId
    );
  const actorDisengageActive =
    actorDrag?.phase === 'dragging' &&
    !isWithinEngagementTether(actorDrag.start, actorDrag.current) &&
    Boolean(findPartiallyDraggedEngagement(encounter, actorDrag.actorIds));
  const preview = !encounter.movementRules.zoneLocked ? null :
    actorEngagementHoverActive || tokenActorHoverActive
      ? 'engage'
      : engagementHoverActive
        ? 'mergeEngagements'
        : actorDisengageActive
          ? 'disengage'
          : null;

  useEffect(() => {
    dispatch(setDragActionPreview(preview));
  }, [dispatch, preview]);

  useEffect(
    () => () => {
      dispatch(setDragActionPreview(null));
    },
    [dispatch]
  );
}
