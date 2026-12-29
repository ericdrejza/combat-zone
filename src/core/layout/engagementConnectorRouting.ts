import { actorFootprintShape } from '@entities/actor/actorFootprintShape';
import {
  type EngagementParticipantPoint
} from './engagementPacking';
import {
  ENGAGEMENT_CHAIN_VISIBLE_CLEARANCE,
  ENGAGEMENT_MINIMUM_CLEARANCE,
  ENGAGEMENT_TOKEN_RADIUS
} from './engagementGeometryConstants';
import type { LayoutPoint } from './types';
import {
  engagementFootprintsAreSeparate,
  engagementSegmentClearsFootprint
} from './engagementFootprintGeometry';
import {
  distanceToSegment,
  GEOMETRY_EPSILON
} from './polygonGeometry';
import { chooseEngagementConnector } from './engagementConnectorSelection';

export type EngagementConnector = {
  actorId: string;
  from: LayoutPoint;
  to: LayoutPoint;
  viaActorId?: string;
};

export type EngagementConnectorGroup = {
  engagementId: string;
  participants: EngagementParticipantPoint[];
  token: LayoutPoint;
};

function pathAvoidsActors(
  start: LayoutPoint,
  end: LayoutPoint,
  actors: readonly EngagementParticipantPoint[],
  ignoredIds: readonly string[]
): boolean {
  const ignored = new Set(ignoredIds);
  return actors.every(
    (actor) =>
      ignored.has(actor.actorId) ||
      engagementSegmentClearsFootprint(
        start,
        end,
        actor,
        ENGAGEMENT_MINIMUM_CLEARANCE
      )
  );
}

function segmentsCross(
  start: LayoutPoint,
  end: LayoutPoint,
  otherStart: LayoutPoint,
  otherEnd: LayoutPoint
): boolean {
  const samePoint = (left: LayoutPoint, right: LayoutPoint) =>
    left.x === right.x && left.y === right.y;
  if (
    [start, end].some(
      (point) => samePoint(point, otherStart) || samePoint(point, otherEnd)
    )
  ) {
    return false;
  }
  const cross = (a: LayoutPoint, b: LayoutPoint, c: LayoutPoint) =>
    (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const first = cross(start, end, otherStart);
  const second = cross(start, end, otherEnd);
  const third = cross(otherStart, otherEnd, start);
  const fourth = cross(otherStart, otherEnd, end);
  const strictlyCrosses =
    ((first > 0 && second < 0) || (first < 0 && second > 0)) &&
    ((third > 0 && fourth < 0) || (third < 0 && fourth > 0));
  const onSegment = (a: LayoutPoint, b: LayoutPoint, point: LayoutPoint) =>
    Math.abs(cross(a, b, point)) < 0.0001 &&
    point.x >= Math.min(a.x, b.x) &&
    point.x <= Math.max(a.x, b.x) &&
    point.y >= Math.min(a.y, b.y) &&
    point.y <= Math.max(a.y, b.y);
  return (
    strictlyCrosses ||
    onSegment(start, end, otherStart) ||
    onSegment(start, end, otherEnd) ||
    onSegment(otherStart, otherEnd, start) ||
    onSegment(otherStart, otherEnd, end)
  );
}

function pathAvoidsConnectors(
  start: LayoutPoint,
  end: LayoutPoint,
  connectors: readonly EngagementConnector[]
): boolean {
  return connectors.every(
    (connector) => {
      const sharesEndpoint = [start, end].some((point) =>
        [connector.from, connector.to].some(
          (other) => point.x === other.x && point.y === other.y
        )
      );
      if (sharesEndpoint) return true;
      const distance = Math.min(
        distanceToSegment(start, connector.from, connector.to),
        distanceToSegment(end, connector.from, connector.to),
        distanceToSegment(connector.from, start, end),
        distanceToSegment(connector.to, start, end)
      );
      return (
        !segmentsCross(start, end, connector.from, connector.to) &&
        distance + GEOMETRY_EPSILON >= ENGAGEMENT_MINIMUM_CLEARANCE
      );
    }
  );
}

type ConnectorRoutingOptions = {
  obstacles?: readonly EngagementParticipantPoint[];
  existingConnectors?: readonly EngagementConnector[];
};

/** Route clear spokes first, with a second ordering if a spoke traps a fallback branch. */
export function routeEngagementConnectors(
  token: LayoutPoint,
  participants: readonly EngagementParticipantPoint[],
  options: ConnectorRoutingOptions = {}
): EngagementConnector[] {
  const directFirst = buildConnectors(token, participants, options, false);
  if (directFirst.length === participants.length) return directFirst;
  const alternate = buildConnectors(token, participants, options, true);
  return alternate.length > directFirst.length ? alternate : directFirst;
}

function buildConnectors(
  token: LayoutPoint,
  participants: readonly EngagementParticipantPoint[],
  options: ConnectorRoutingOptions,
  allowShorterBranches: boolean
): EngagementConnector[] {
  const obstacles = options.obstacles ?? participants;
  const participantOrder = new Map(
    participants.map(({ actorId }, index) => [actorId, index])
  );
  const connected: EngagementParticipantPoint[] = [];
  let pending = [...participants].sort(
    (left, right) =>
      Math.hypot(left.point.x - token.x, left.point.y - token.y) -
        Math.hypot(right.point.x - token.x, right.point.y - token.y) ||
      left.actorId.localeCompare(right.actorId)
  );
  const connectors: EngagementConnector[] = [
    ...(options.existingConnectors ?? [])
  ];
  const ownConnectors: EngagementConnector[] = [];
  const directIsClear = (participant: EngagementParticipantPoint) =>
    pathAvoidsActors(token, participant.point, obstacles, [participant.actorId]) &&
    pathAvoidsConnectors(token, participant.point, connectors);
  const connect = (participant: EngagementParticipantPoint, from: LayoutPoint, viaActorId?: string) => {
    const connector = { actorId: participant.actorId, from, to: participant.point,
      ...(viaActorId ? { viaActorId } : {}) };
    connectors.push(connector);
    ownConnectors.push(connector);
    connected.push(participant);
  };

  if (!allowShorterBranches) {
    // Clear spokes can all coexist at the shared token endpoint. Check each once.
    const spokes = pending.filter(directIsClear);
    const spokeActors = new Set(spokes.map(({ actorId }) => actorId));
    pending = pending.filter(({ actorId }) => !spokeActors.has(actorId));
    spokes.forEach(participant => connect(participant, token));
  }

  while (pending.length) {
    const directCandidates = allowShorterBranches ? pending.flatMap((participant, pendingIndex) =>
      directIsClear(participant) ? [{ distance: Math.hypot(participant.point.x - token.x, participant.point.y - token.y), participant, pendingIndex }] : []
    ) : [];
    const branchCandidates = pending.flatMap((participant, pendingIndex) =>
      connected.flatMap((parent) =>
        pathAvoidsActors(parent.point, participant.point, obstacles, [
          parent.actorId,
          participant.actorId
        ]) &&
        engagementFootprintsAreSeparate(
          parent,
          participant,
          ENGAGEMENT_CHAIN_VISIBLE_CLEARANCE
        ) &&
        pathAvoidsConnectors(parent.point, participant.point, connectors)
          ? [{
              distance: Math.hypot(
                parent.point.x - participant.point.x,
                parent.point.y - participant.point.y
              ),
              parent,
              participant,
              pendingIndex
            }]
          : []
      )
    );
    const choice = chooseEngagementConnector(
      token,
      directCandidates,
      branchCandidates,
      allowShorterBranches
    );
    if (!choice) break;

    pending.splice(choice.pendingIndex, 1);
    connect(choice.participant, choice.from, choice.viaActorId);
  }

  return ownConnectors.sort(
    (left, right) =>
      (participantOrder.get(left.actorId) ?? 0) -
      (participantOrder.get(right.actorId) ?? 0)
  );
}

export function hasCompleteEngagementConnectorNetwork(
  participants: readonly EngagementParticipantPoint[],
  connectors: readonly EngagementConnector[]
): boolean {
  const connectedActorIds = new Set(
    connectors.map((connector) => connector.actorId)
  );
  return participants.every(({ actorId }) => connectedActorIds.has(actorId));
}

/** Routes groups in stable order so rendering and validation share obstacles. */
export function routeEngagementConnectorGroups(
  groups: readonly EngagementConnectorGroup[],
  actorObstacles: readonly EngagementParticipantPoint[]
): {
  complete: boolean;
  connectorsByEngagementId: Readonly<Record<string, EngagementConnector[]>>;
} {
  const orderedGroups = groups.map((group, index) => ({
    group,
    index,
    area: group.participants.reduce(
      (total, participant) =>
        total +
        (actorFootprintShape(participant.shape ?? 'circle') === 'rectangle'
          ? (participant.radius * 2) ** 2
          : Math.PI * participant.radius ** 2),
      Math.PI * ENGAGEMENT_TOKEN_RADIUS ** 2
    )
  })).sort(
    (left, right) => right.area - left.area || left.index - right.index
  ).map(({ group }) => group);
  const tokenObstacles = orderedGroups.map((group) => ({
    actorId: `engagement-token:${group.engagementId}`,
    point: group.token,
    radius: ENGAGEMENT_TOKEN_RADIUS
  }));
  const acceptedConnectors: EngagementConnector[] = [];
  const connectorsByEngagementId: Record<string, EngagementConnector[]> = {};
  let complete = true;

  orderedGroups.forEach((group) => {
    const connectors = routeEngagementConnectors(
      group.token,
      group.participants,
      {
        existingConnectors: acceptedConnectors,
        obstacles: [
          ...actorObstacles,
          ...tokenObstacles.filter(
            ({ actorId }) =>
              actorId !== `engagement-token:${group.engagementId}`
          )
        ]
      }
    );
    connectorsByEngagementId[group.engagementId] = connectors;
    acceptedConnectors.push(...connectors);
    complete =
      complete &&
      hasCompleteEngagementConnectorNetwork(group.participants, connectors);
  });

  return { complete, connectorsByEngagementId };
}
