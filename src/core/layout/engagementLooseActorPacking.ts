import type { EncounterState } from '@core/encounter/types';
import {
  footprintFitsPolygon,
  getPolygonCandidates
} from './engagementPackingCandidates';
import {
  ENGAGEMENT_MINIMUM_CLEARANCE,
  ENGAGEMENT_PREFERRED_CLEARANCE,
  ENGAGEMENT_SPACIOUS_CLEARANCES,
  ENGAGEMENT_TOKEN_RADIUS
} from './engagementGeometryConstants';
import { engagementFootprintsAreSeparate, type EngagementFootprint } from './engagementFootprintGeometry';
import type { EngagementPackedActor } from './engagementPackingTypes';
import type { LayoutPoint } from './types';

export type PackedEngagementFootprint = {
  participants: readonly EngagementFootprint[];
  token: LayoutPoint;
};

/** Measures the loose actor's gap to the token and each participant. */
export function looseActorClearsEngagement(
  actor: EngagementFootprint,
  { participants, token }: PackedEngagementFootprint,
  clearance: number
): boolean {
  return participants.every(participant =>
    engagementFootprintsAreSeparate(actor, participant, clearance)
  ) && engagementFootprintsAreSeparate(
    actor, { point: token, radius: ENGAGEMENT_TOKEN_RADIUS }, clearance
  );
}

/** Places a standalone actor in area order, with extra space from existing FLEX groups. */
export function packLooseActor(
  encounter: EncounterState,
  placement: EngagementPackedActor,
  engagementZoneIds: ReadonlySet<string>,
  acceptedActors: readonly EngagementPackedActor[],
  acceptedTokens: readonly LayoutPoint[],
  nearbyFlexEngagements: readonly PackedEngagementFootprint[]
): EngagementPackedActor | null | undefined {
  const actor = encounter.actors.byId[placement.actorId];
  const zone = actor && encounter.zones.byId[actor.currentZoneId];
  const polygon = placement.sectionPolygon ?? zone?.polygon;

  if (!actor || !engagementZoneIds.has(actor.currentZoneId) || !polygon) {
    return undefined;
  }

  const clearances = nearbyFlexEngagements.length
    ? ENGAGEMENT_SPACIOUS_CLEARANCES
    : [ENGAGEMENT_PREFERRED_CLEARANCE, ENGAGEMENT_MINIMUM_CLEARANCE];
  let nearbyPoints: LayoutPoint[] | undefined;
  for (const clearance of clearances) {
    const baseClearance = Math.min(ENGAGEMENT_PREFERRED_CLEARANCE, clearance);
    const pointFits = (point: LayoutPoint) =>
      footprintFitsPolygon(
        point,
        placement.radius,
        polygon,
        ENGAGEMENT_MINIMUM_CLEARANCE,
        placement.shape
      ) &&
      acceptedActors.every((other) =>
        engagementFootprintsAreSeparate(
          { ...placement, point },
          other,
          baseClearance
        )
      ) &&
      acceptedTokens.every((token) =>
        engagementFootprintsAreSeparate(
          { ...placement, point },
          { point: token, radius: ENGAGEMENT_TOKEN_RADIUS },
          baseClearance
        )
      ) &&
      nearbyFlexEngagements.every((engagement) =>
        looseActorClearsEngagement({ ...placement, point }, engagement, clearance)
      );
    const acceptedPoint = pointFits(placement.point)
      ? placement.point
      : (nearbyPoints ??= getPolygonCandidates(
          placement.point,
          polygon,
          Math.max(12, Math.min(20, placement.radius))
        )).find(pointFits);

    if (acceptedPoint) return { ...placement, point: acceptedPoint };
  }

  return null;
}
