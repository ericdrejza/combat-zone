import type { EncounterState } from '@core/encounter/types';
import { getActorRadius, toNestingActor } from '@core/layout/actorFootprints';
import { footprintFitsPolygon, getEngagementParticipantCandidateLayouts } from '@core/layout/engagementPackingCandidates';
import { ENGAGEMENT_MINIMUM_CLEARANCE, ENGAGEMENT_SPACIOUS_CLEARANCES, ENGAGEMENT_TOKEN_RADIUS } from '@core/layout/engagementGeometryConstants';
import { getTargetPoints } from '@core/layout/nestingTargets';
import { DEFAULT_POLYGON_NESTING_SETTINGS } from '@core/layout/nesting_ts';
import type { LayoutPoint } from '@core/layout/types';
import type { Actor } from '@entities/actor/types';
import type { Zone } from '@entities/zone/types';
import { footprintFits, nearbyAnchors } from './gridGeometry';
import type { GridGeometry } from './gridScale';
import { anchorKey, canvasAnchors, pointDistance, pointOrder } from './gridTopology';
import { getPolygonBounds } from '@core/layout/polygonGeometry';
import { polygonCentroid } from './zoneMembership';
import type { GridPlacement } from './gridZonePacking';

/** Use the continuous Flex spacing targets before reducing them to grid anchors. */
function getGridFlexGoals(
  state: EncounterState, zone: Zone, actors: Actor[], borderGap: number, engagementGap: number
): Map<string, LayoutPoint> {
  const { actorGap } = DEFAULT_POLYGON_NESTING_SETTINGS;
  const targets = getTargetPoints(actors.map(toNestingActor), zone.polygon, borderGap, 'FLEX', actorGap);
  const goals = new Map(actors.flatMap((actor, index) => targets[index] ? [[actor.id, targets[index]] as const] : []));
  for (const id of state.engagements.allIds) {
    const engagement = state.engagements.byId[id];
    if (engagement.parentZoneId !== zone.id) continue;
    const members = engagement.participantIds.map(id => state.actors.byId[id]);
    const points = engagement.participantIds.flatMap(id => goals.get(id) ?? []);
    if (!points.length || points.length !== members.length) continue;
    const center = points.reduce<LayoutPoint>((sum, point) => ({
      x: sum.x + point.x / points.length,
      y: sum.y + point.y / points.length
    }), { x: 0, y: 0 });
    const [layout] = getEngagementParticipantCandidateLayouts(
      center, members.map(getActorRadius), engagement.layoutOrientation, engagement.layoutStrategy,
      engagementGap, ENGAGEMENT_TOKEN_RADIUS
    );
    members.forEach((actor, index) => goals.set(actor.id, layout[index]));
  }
  return goals;
}

/** Collect nearby fitting anchors in order of distance from each spacious goal. */
export function gridFlexPlacementChoices(
  state: EncounterState, zone: Zone, actors: Actor[], grid: GridGeometry, borderGap: number,
  engagementGap: number = ENGAGEMENT_SPACIOUS_CLEARANCES[0],
  engagementInset: number = ENGAGEMENT_MINIMUM_CLEARANCE
) {
  const goals = getGridFlexGoals(state, zone, actors, borderGap, engagementGap);
  const engagedIds = new Set(state.engagements.allIds.flatMap(id => {
    const engagement = state.engagements.byId[id];
    return engagement.parentZoneId === zone.id ? engagement.participantIds : [];
  }));
  return actors.map(actor => {
    const goal = goals.get(actor.id);
    if (!goal) return [];
    const radius = getActorRadius(actor);
    const gap = Math.max(borderGap, engagedIds.has(actor.id) ? engagementInset : 0);
    return nearbyAnchors(grid, goal, actor.size, 1)
      .filter(point => footprintFits(point, radius, state.canvasSize) &&
        footprintFitsPolygon(point, radius, zone.polygon, gap, actor.shape))
      .sort((a, b) => pointDistance(a, goal) - pointDistance(b, goal) || pointOrder(a, b))
      .map(point => ({ actorId: actor.id, point, radius }));
  });
}


/** Share a bounded set of anchors when fitting the other clusters around the centerpiece. */
export function gridFlexAnchorSamples(state: EncounterState, zone: Zone, grid: GridGeometry) {
  const bounds = getPolygonBounds(zone.polygon);
  const center = polygonCentroid(zone.polygon);
  const samples = new Map<Actor['size'], LayoutPoint[]>();
  return (actor: GridPlacement) => {
    const size = state.actors.byId[actor.actorId].size;
    let sampled = samples.get(size);
    if (!sampled) {
      const anchors = canvasAnchors(state, size, bounds);
      const step = Math.ceil(anchors.length / 128);
      sampled = step <= 1 ? anchors : [
        ...nearbyAnchors(grid, center, size, 2),
        ...anchors.filter((_, index) => index % step === 0)
      ];
      samples.set(size, sampled);
    }
    return [...new Map([actor.point, ...sampled].map(point => [anchorKey(point), point])).values()];
  };
}
