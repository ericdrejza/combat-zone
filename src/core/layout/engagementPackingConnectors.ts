import type { EncounterState } from '@core/encounter/types';
import { routeEngagementConnectorGroups } from './engagementConnectorRouting';
import type {
  EngagementPackedActor,
  EngagementPackingResult
} from './engagementPacking';
import type { LayoutPoint } from './types';

function getEngagementPackingRouting(
  encounter: EncounterState,
  engagementIds: readonly string[],
  placements: readonly EngagementPackedActor[],
  tokenPoints: EngagementPackingResult['tokenPoints']
) {
  const placementByActorId = new Map(
    placements.map((placement) => [placement.actorId, placement])
  );
  const groups = engagementIds.flatMap((engagementId) => {
    const engagement = encounter.engagements.byId[engagementId];
    const token = tokenPoints[engagementId];
    if (!engagement || !token) return [];
    const participants = engagement.participantIds.flatMap((actorId) => {
      const placement = placementByActorId.get(actorId);
      return placement ? [placement] : [];
    });
    return participants.length === engagement.participantIds.length
      ? [{ engagementId, participants, token }]
      : [];
  });

  return routeEngagementConnectorGroups(groups, placements);
}

/** Audits the complete routed network after every group and actor is placed. */
export function engagementPackingHasCompleteConnectors(
  encounter: EncounterState,
  engagementIds: readonly string[],
  placements: readonly EngagementPackedActor[],
  tokenPoints: EngagementPackingResult['tokenPoints']
): boolean {
  return getEngagementPackingRouting(encounter, engagementIds, placements, tokenPoints).complete;
}

/** Reuses the rendering routes to score or validate a settled layout. */
export function getSettledEngagementRouting(
  encounter: EncounterState,
  placements: readonly (EngagementPackedActor & { engagementTokenPoint?: LayoutPoint })[]
): ReturnType<typeof routeEngagementConnectorGroups> {
  const byActor = new Map(placements.map(placement => [placement.actorId, placement]));
  const tokenPoints = Object.fromEntries(encounter.engagements.allIds.flatMap(id => {
    const engagement = encounter.engagements.byId[id];
    const token = byActor.get(engagement.participantIds[0])?.engagementTokenPoint;
    return token ? [[id, token]] : [];
  }));
  const ids = Object.keys(tokenPoints);
  return ids.length ? getEngagementPackingRouting(
    encounter, ids, placements.map(placement => ({
      ...placement, shape: encounter.actors.byId[placement.actorId].shape
    })), tokenPoints
  ) : { complete: true, connectorsByEngagementId: {} };
}

export function settledEngagementsHaveCompleteConnectors(
  encounter: EncounterState,
  placements: Parameters<typeof getSettledEngagementRouting>[1]
): boolean {
  return getSettledEngagementRouting(encounter, placements).complete;
}
