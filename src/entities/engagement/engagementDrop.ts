import type { EncounterState } from '@core/encounter/types';
import { getActorEngagement } from '@core/encounter/inspectors';

/** Identifies a target that already contains every dragged actor. */
export function isSameEngagementDrop(
  state: EncounterState,
  actorIds: readonly string[],
  targetEngagementId: string | undefined
): boolean {
  return Boolean(
    targetEngagementId &&
    actorIds.every(
      (actorId) => getActorEngagement(state, actorId)?.id === targetEngagementId
    )
  );
}
