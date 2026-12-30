import { actorFootprintShape } from '@entities/actor/actorFootprintShape';
import type { EncounterState } from '@core/encounter/types';
import { getActorEngagement } from '@core/encounter/inspectors';
import { engagementFootprintsAreSeparate } from '@core/layout/engagementFootprintGeometry';
import type { LayoutPoint } from '@core/layout/types';
import { isSameEngagementDrop } from '@entities/engagement/engagementDrop';
import type { ActorRenderPlacement } from '@ui/canvas/actors/actorCanvasLayout';
import { getDraggedPoint } from '@ui/canvas/actors/actorDragPoint';
import type { ActorDragState } from '@ui/canvas/canvasInteractionTypes';
import { findZoneIdAtPoint } from '@ui/canvas/zones/zoneHitTesting';
import { ENGAGEMENT_TOKEN_RADIUS, getEngagementTokenPoint } from './engagementGeometry';

function within(point: LayoutPoint, target: LayoutPoint, radius: number): boolean {
  return Math.hypot(point.x - target.x, point.y - target.y) <= radius;
}

export function findActorIdAtPoint(
  placements: readonly ActorRenderPlacement[],
  point: LayoutPoint,
  excludedActorIds: readonly string[] = []
): string | undefined {
  const excluded = new Set(excludedActorIds);
  return placements.find((placement) =>
    !excluded.has(placement.actor.id) && within(point, placement.point, placement.radius)
  )?.actor.id;
}

export function findEngagementIdAtPoint(
  encounter: EncounterState,
  placements: readonly ActorRenderPlacement[],
  point: LayoutPoint
): string | undefined {
  return getEngagementTokens(encounter, placements).find(({ point: token }) =>
    within(point, token, ENGAGEMENT_TOKEN_RADIUS + 4)
  )?.id;
}

function getEngagementTokens(
  encounter: EncounterState,
  placements: readonly ActorRenderPlacement[],
  engagementIds = encounter.engagements.allIds
): { id: string; point: LayoutPoint }[] {
  const placementByActorId = new Map(placements.map((placement) => [placement.actor.id, placement]));
  return engagementIds.flatMap((engagementId) => {
    const engagement = encounter.engagements.byId[engagementId];
    if (!engagement) return [];
    const participants = engagement.participantIds.flatMap((actorId) => {
      const placement = placementByActorId.get(actorId);
      return placement ? [{ actorId, point: placement.point, radius: placement.radius, shape: placement.actor.shape }] : [];
    });
    if (participants.length < 2) return [];
    const zone = encounter.zones.byId[engagement.parentZoneId];
    const sectionPolygon = placementByActorId.get(
      engagement.participantIds[0]
    )?.sectionPolygon;
    const token =
      placementByActorId.get(engagement.participantIds[0])
        ?.engagementTokenPoint ??
      getEngagementTokenPoint(participants, sectionPolygon ?? zone?.polygon);
    return [{ id: engagementId, point: token }];
  });
}

/** Token-to-token merges take priority. Actor hits join the dragged token's group. */
export function createEngagementTokenDragTargetLookup(
  encounter: EncounterState, placements: readonly ActorRenderPlacement[]
) {
  const tokens = getEngagementTokens(encounter, placements);
  const topFirst = [...placements].reverse();
  return (sourceId: string, point: LayoutPoint): { engagementId?: string; actorId?: string } => {
    const token = tokens.find(({ id, point: target }) => id !== sourceId && within(point, target, ENGAGEMENT_TOKEN_RADIUS + 4));
    if (token) return { engagementId: token.id };

    const source = encounter.engagements.byId[sourceId];
    if (!source || !encounter.movementRules.zoneLocked) return {};
    const target = topFirst.find(({ actor, point: center, radius }) => {
      if (source.participantIds.includes(actor.id) || !encounter.zones.byId[actor.currentZoneId]) return false;
      return actorFootprintShape(actor.shape) === 'rectangle'
        ? Math.max(Math.abs(point.x - center.x), Math.abs(point.y - center.y)) <= radius
        : within(point, center, radius);
    });
    return { actorId: target?.actor.id };
  };
}

function actorFootprint({ actor, point, radius }: ActorRenderPlacement, drag: ActorDragState | null = null) {
  return { point: getDraggedPoint(actor.id, point, drag), radius, shape: actor.shape };
}

/** Find the original group still covered by a departing participant in its Zone. */
export function findOverlappedOriginalEngagement(
  encounter: EncounterState,
  placements: readonly ActorRenderPlacement[],
  drag: ActorDragState
) {
  const zoneId = findZoneIdAtPoint(encounter, drag.current);
  if (!zoneId) return undefined;

  const draggedIds = new Set(drag.actorIds);
  for (const placement of placements) {
    if (!draggedIds.has(placement.actor.id)) continue;
    const engagement = getActorEngagement(encounter, placement.actor.id);
    if (engagement?.parentZoneId !== zoneId ||
        engagement.participantIds.every(id => draggedIds.has(id))) continue;

    const footprint = actorFootprint(placement, drag);
    const overlapsMember = placements.some(member =>
      !draggedIds.has(member.actor.id) && engagement.participantIds.includes(member.actor.id) &&
      !engagementFootprintsAreSeparate(footprint, actorFootprint(member), 0)
    );
    if (overlapsMember) return engagement;

    const [token] = getEngagementTokens(encounter, placements, [engagement.id]);
    if (token && !engagementFootprintsAreSeparate(footprint, { point: token.point, radius: ENGAGEMENT_TOKEN_RADIUS }, 0)) {
      return engagement;
    }
  }
  return undefined;
}

/** Resolve the same target for the hold timer and release, including secondary dragged actors. */
export function findActorDragEngagementTarget(
  encounter: EncounterState,
  placements: readonly ActorRenderPlacement[],
  drag: ActorDragState,
  point: LayoutPoint
): { actorId?: string; engagementId?: string } {
  const tokens = getEngagementTokens(encounter, placements);
  const directToken = tokens.find(({ point: token }) => within(point, token, ENGAGEMENT_TOKEN_RADIUS + 4));
  if (directToken && !isSameEngagementDrop(encounter, drag.actorIds, directToken.id)) {
    return { engagementId: directToken.id };
  }

  const movedDrag = { ...drag, current: point };
  const draggedFootprints = placements.flatMap(placement =>
    drag.actorIds.includes(placement.actor.id) ? [actorFootprint(placement, movedDrag)] : []
  );
  const coveredToken = tokens.find(token =>
    !isSameEngagementDrop(encounter, drag.actorIds, token.id) &&
    draggedFootprints.some(footprint => !engagementFootprintsAreSeparate(
      footprint, { point: token.point, radius: ENGAGEMENT_TOKEN_RADIUS }, 0
    ))
  );
  const token = coveredToken ?? directToken;
  if (token) return { engagementId: token.id };

  const actorId = findActorIdAtPoint(placements, point, drag.actorIds);
  const engagementId = actorId ? getActorEngagement(encounter, actorId)?.id : undefined;
  return { actorId, engagementId };
}
