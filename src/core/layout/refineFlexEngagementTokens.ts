import type { EncounterState } from '@core/encounter/types';
import { engagementFootprintsAreSeparate } from './engagementFootprintGeometry';
import { ENGAGEMENT_MINIMUM_CLEARANCE, ENGAGEMENT_TOKEN_RADIUS } from './engagementGeometryConstants';
import { footprintFitsPolygon } from './engagementPackingCandidates';
import { getFlexEngagementTokenCandidates } from './engagementTokenPlacement';
import {
  compareEngagementLinkScores, engagementAffiliationCost, scoreFlexEngagementLinks,
  FLEX_LINK_COST_WEIGHT, FLEX_AFFILIATION_COST_WEIGHT, type FlexZonePlacement
} from './flexEngagementSpacingCost';
import { GEOMETRY_EPSILON, distance } from './polygonGeometry';

/** Refines icons after whole-group spacing so link lengths can improve with actors fixed. */
export function refineFlexEngagementTokens(
  encounter: EncounterState, zoneId: string, placements: FlexZonePlacement[]
): FlexZonePlacement[] {
  const zone = encounter.zones.byId[zoneId];
  if (zone?.layoutStrategy !== 'FLEX' || placements.some(actor => actor.sectionPolygon)) return placements;
  const engagements = encounter.engagements.allIds.map(id => encounter.engagements.byId[id])
    .filter(engagement => engagement.parentZoneId === zoneId);
  let output = placements;
  for (const engagement of engagements) {
    const ids = new Set(engagement.participantIds);
    const members = output.filter(actor => ids.has(actor.actorId));
    const original = members[0]?.engagementTokenPoint;
    if (!original || members.length !== ids.size) continue;
    const others = output.filter(actor => !ids.has(actor.actorId));
    const affiliation = (point: typeof original) => FLEX_AFFILIATION_COST_WEIGHT * engagementAffiliationCost(point, members, others);
    let bestLinks = scoreFlexEngagementLinks(encounter, output);
    let bestPrimary = affiliation(original) + FLEX_LINK_COST_WEIGHT * bestLinks.branches;
    if (bestPrimary === 0 && bestLinks.imbalance === 0 && bestLinks.length === 0) continue;
    const footprints = output.map(actor => ({ ...actor, shape: encounter.actors.byId[actor.actorId].shape }));
    const otherTokens = others.flatMap(({ engagementTokenPoint }) => engagementTokenPoint
      ? [{ point: engagementTokenPoint, radius: ENGAGEMENT_TOKEN_RADIUS }] : []);
    const candidates = getFlexEngagementTokenCandidates(footprints.filter(actor => ids.has(actor.actorId)), zone.polygon, original);
    let best = output;
    for (const point of candidates) {
      if (distance(point, original) < GEOMETRY_EPSILON) continue;
      const token = { point, radius: ENGAGEMENT_TOKEN_RADIUS };
      const affiliationCost = affiliation(point);
      if (affiliationCost > bestPrimary + GEOMETRY_EPSILON ||
          !footprintFitsPolygon(point, token.radius, zone.polygon, ENGAGEMENT_MINIMUM_CLEARANCE) ||
          [...footprints, ...otherTokens].some(other => !engagementFootprintsAreSeparate(token, other, ENGAGEMENT_MINIMUM_CLEARANCE))) continue;
      const candidate = output.map(actor => ids.has(actor.actorId) ? { ...actor, engagementTokenPoint: point } : actor);
      const links = scoreFlexEngagementLinks(encounter, candidate);
      const primary = affiliationCost + FLEX_LINK_COST_WEIGHT * links.branches;
      const primaryChange = primary - bestPrimary;
      if (Number.isFinite(primary) && (primaryChange < -GEOMETRY_EPSILON ||
          (Math.abs(primaryChange) <= GEOMETRY_EPSILON &&
            compareEngagementLinkScores(links, bestLinks) < -GEOMETRY_EPSILON))) {
        bestPrimary = primary;
        bestLinks = links;
        best = candidate;
      }
    }
    output = best;
  }
  return output;
}
