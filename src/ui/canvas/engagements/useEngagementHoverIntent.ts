import { useEffect, useRef } from 'react';
import type { Dispatch, SetStateAction } from 'react';

import type { EncounterState } from '@core/encounter/types';
import type { LayoutPoint } from '@core/layout/types';
import { isSameEngagementDrop } from '@entities/engagement/engagementDrop';
import type { ActorDragState } from '@ui/canvas/canvasInteractionTypes';
import type { ActorRenderPlacement } from '@ui/canvas/actors/actorCanvasLayout';
import { findActorDragEngagementTarget } from './engagementHitTesting';

export const ENGAGEMENT_INTENT_DELAY_MS = 500;

export type EngagementHoverTarget = {
  actorId?: string;
  engagementId?: string;
};

/** Owns the cancellable 500ms hold required before a drag becomes an engage. */
export function useEngagementHoverIntent(
  encounter: EncounterState,
  placements: ActorRenderPlacement[],
  setActorDrag: Dispatch<SetStateAction<ActorDragState | null>>
) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const targetRef = useRef<string | null>(null);
  const clearIntent = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    targetRef.current = null;
  };
  useEffect(() => clearIntent, []);
  const updateIntent = (drag: ActorDragState, point: LayoutPoint) => {
    const { actorId: targetActorId, engagementId: targetEngagementId } =
      findActorDragEngagementTarget(encounter, placements, drag, point);
    const actorId = targetEngagementId ? undefined : targetActorId;
    const engagementId = isSameEngagementDrop(encounter, drag.actorIds, targetEngagementId)
      ? undefined : targetEngagementId;
    const targetKey = engagementId
      ? `engagement:${engagementId}`
      : actorId
        ? `actor:${actorId}`
        : null;

    if (targetKey && targetRef.current === targetKey) {
      return { actorId, engagementId };
    }
    clearIntent();
    const alreadySignaled =
      (actorId !== undefined &&
        actorId === drag.engagementIntentActorId) ||
      (engagementId !== undefined &&
        engagementId === drag.engagementIntentEngagementId);
    if (targetKey && !alreadySignaled) {
      const heldTarget = targetKey;
      targetRef.current = targetKey;
      timerRef.current = setTimeout(() => {
        setActorDrag((current) =>
          current && targetRef.current === heldTarget
            ? {
                ...current,
                engagementIntentActorId: actorId,
                engagementIntentEngagementId: engagementId
              }
            : current
        );
      }, ENGAGEMENT_INTENT_DELAY_MS);
    }
    return { actorId, engagementId };
  };
  return { clearIntent, updateIntent };
}
