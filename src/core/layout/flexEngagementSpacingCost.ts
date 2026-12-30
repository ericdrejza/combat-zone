import type { EncounterState } from '@core/encounter/types';
import { type EngagementConnector } from './engagementConnectorRouting';
import { ENGAGEMENT_PREFERRED_CLEARANCE, ENGAGEMENT_TOKEN_RADIUS } from './engagementGeometryConstants';
import { getSettledEngagementRouting } from './engagementPackingConnectors';
import { distance, GEOMETRY_EPSILON } from './polygonGeometry';
import type { LayoutPoint } from './types';
import type { EngagementPackedActor } from './engagementPackingTypes';
import { engagementSymmetryCost } from './engagementFormationSymmetry';

export type FlexZonePlacement = EngagementPackedActor & { engagementTokenPoint?: LayoutPoint };
export const FLEX_LINK_COST_WEIGHT = 0.025;
export const FLEX_AFFILIATION_COST_WEIGHT = 0.05;
export const ENGAGEMENT_SYMMETRY_WEIGHT = 0.05;

export function engagementAffiliationCost(
  token: LayoutPoint, members: readonly FlexZonePlacement[], others: readonly FlexZonePlacement[]
): number {
  const closestOutsider = others.reduce((closest, actor) => Math.min(closest, distance(token, actor.point)), Infinity);
  return members.reduce((penalty, actor) => {
    const memberDistance = distance(token, actor.point);
    if (memberDistance <= closestOutsider) return penalty;
    return penalty + 1 + (memberDistance - closestOutsider) / memberDistance;
  }, 0) / members.length;
}

function normalizedLinkError(connector: EngagementConnector, radii: ReadonlyMap<string, number>): number {
  const { actorId, from, to, viaActorId } = connector;
  const fromRadius = viaActorId === undefined ? ENGAGEMENT_TOKEN_RADIUS : radii.get(viaActorId)!;
  const ideal = fromRadius + radii.get(actorId)! + ENGAGEMENT_PREFERRED_CLEARANCE;
  return (distance(from, to) - ideal) / ideal;
}

const boundedSquare = (value: number) => value ** 2 / (1 + value ** 2);

function average(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
}

/** A gap wider than a half turn means every actor lies on one side of the icon. */
export function engagementIconIsSurrounded(token: LayoutPoint, members: readonly Pick<FlexZonePlacement, 'point'>[]): boolean {
  const angles = members.map(({ point }) => Math.atan2(point.y - token.y, point.x - token.x)).sort((a, b) => a - b);
  return angles.every((angle, index) => (angles[index + 1] ?? angles[0] + 2 * Math.PI) - angle <= Math.PI + GEOMETRY_EPSILON);
}

export type EngagementLinkScore = {
  branches: number;
  formationCount: number;
  formationBranches: number;
  outsideFormations: number;
  formationShortfall: number;
  shortfall: number;
  imbalance: number;
  length: number;
  readonly symmetry: number;
};

export function compareCenteredFormations(a: EngagementLinkScore, b: EngagementLinkScore): number {
  return a.formationBranches - b.formationBranches || a.outsideFormations - b.outsideFormations;
}

export function compareEngagementLinkScores(a: EngagementLinkScore, b: EngagementLinkScore): number {
  const shortfall = a.shortfall - b.shortfall;
  const imbalance = a.imbalance - b.imbalance;
  return (a.branches - b.branches) || (Math.abs(shortfall) > GEOMETRY_EPSILON ? shortfall : 0) ||
    (Math.abs(imbalance) > GEOMETRY_EPSILON ? imbalance :
      a.length - b.length + ENGAGEMENT_SYMMETRY_WEIGHT * (a.symmetry - b.symmetry));
}

/** An incomplete route is invalid, regardless of its other spacing costs. */
export function scoreFlexEngagementLinks(
  encounter: EncounterState, placements: readonly FlexZonePlacement[], routing = getSettledEngagementRouting(encounter, placements)
): EngagementLinkScore {
  const formations: { token: LayoutPoint; members: FlexZonePlacement[] }[] = [];
  let symmetry: number | undefined;
  const score: EngagementLinkScore = {
    branches: routing.complete ? 0 : Infinity,
    formationCount: 0, formationBranches: 0, outsideFormations: 0, formationShortfall: 0, shortfall: 0, imbalance: 0, length: 0,
    get symmetry() {
      // Most snapped candidates are decided by stronger priorities first.
      return symmetry ??= formations.reduce((sum, { token, members }) => sum + engagementSymmetryCost(token, members), 0);
    }
  };
  if (!routing.complete) return score;
  const radii = new Map(placements.map(actor => [actor.actorId, actor.radius]));
  const byId = new Map(placements.map(actor => [actor.actorId, actor]));
  for (const [id, links] of Object.entries(routing.connectorsByEngagementId)) {
    const spokes = links.filter(link => link.viaActorId === undefined);
    const branches = links.filter(link => link.viaActorId !== undefined);
    const spokeErrors = spokes.map(link => normalizedLinkError(link, radii));
    const branchErrors = branches.map(link => normalizedLinkError(link, radii));
    const lengthCost = (errors: readonly number[]) =>
      (boundedSquare(average(errors)) + average(errors.map(boundedSquare))) / 2;
    const shortfall = (errors: readonly number[]) => average(errors.map(error => boundedSquare(Math.min(0, error))));
    const engagement = encounter.engagements.byId[id];
    const members = engagement.participantIds.map(actorId => byId.get(actorId)!);
    const token = members[0].engagementTokenPoint!;
    const distances = members.map(actor => distance(token, actor.point));
    const mean = average(distances);
    const ideal = average(members.map(actor => actor.radius)) + ENGAGEMENT_TOKEN_RADIUS + ENGAGEMENT_PREFERRED_CLEARANCE;
    const linkShortfall = (2 * shortfall(spokeErrors) + shortfall(branchErrors)) / 3;
    score.branches += branches.length;
    if (engagement.layoutStrategy === 'FLEX' && members.length >= 3) {
      formations.push({ token, members });
      score.formationCount++;
      score.formationBranches += branches.length;
      score.formationShortfall += linkShortfall;
      if (!engagementIconIsSurrounded(token, members)) score.outsideFormations++;
    }
    score.shortfall += linkShortfall;
    score.imbalance += average(distances.map(length => boundedSquare((length - mean) / ideal)));
    score.length += (2 * lengthCost(spokeErrors) + lengthCost(branchErrors)) / 3;
  }
  return score;
}

export function flexEngagementLinkCost(encounter: EncounterState, placements: readonly FlexZonePlacement[]): number {
  const { branches, shortfall, imbalance, length, symmetry } = scoreFlexEngagementLinks(encounter, placements);
  return branches + (shortfall + imbalance + length + ENGAGEMENT_SYMMETRY_WEIGHT * symmetry) / 3;
}
