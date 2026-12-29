import { describe, expect, it } from 'vitest';

import { createEncounterState } from '@core/encounter/createEncounterState';
import { getActorRadius } from '@core/layout/actorFootprints';
import { routeEngagementConnectorGroups } from '@core/layout/engagementConnectorRouting';
import { engagementFootprintsAreSeparate } from '@core/layout/engagementFootprintGeometry';
import {
  ENGAGEMENT_MINIMUM_CLEARANCE,
  ENGAGEMENT_PREFERRED_CLEARANCE,
  ENGAGEMENT_TOKEN_RADIUS,
  packEngagementParticipants
} from '@core/layout/engagementPacking';
import { orderEngagementPackingCenters } from '@core/layout/engagementPackingLayouts';
import { getEngagementPackingCandidateSpokeCount } from '@core/layout/engagementPackingValidation';
import type { EntityCollection } from '@core/state/entityCollection';
import { engagementEntitiesAreSeparate } from '@core/validation/engagementEntityOverlap';
import type { Actor, ActorSize } from '@entities/actor/types';
import type { Engagement } from '@entities/engagement/types';
import type { Zone } from '@entities/zone/types';
import { calculateActorPlacementGeometry } from '@ui/canvas/actors/actorPlacementGeometryCalculator';

function collection<TEntity extends { id: string }>(
  entities: TEntity[]
): EntityCollection<TEntity> {
  return {
    allIds: entities.map(({ id }) => id),
    byId: Object.fromEntries(entities.map((entity) => [entity.id, entity]))
  };
}

function actor(id: string, size: ActorSize, zoneId: string): Actor {
  return {
    actorType: 'creature',
    currentZoneId: zoneId,
    id,
    layoutGroup: 'hero',
    metadata: {},
    name: id,
    shape: id.endsWith('rectangle') ? 'rectangle' : 'circle',
    size,
    statusEffects: []
  };
}

function packMixedFlexZone(
  width: number,
  height: number,
  memberSize: ActorSize,
  looseSize: ActorSize,
  actorXs: readonly number[]
) {
  const zoneId = 'mixed-flex';
  const zone: Zone = {
    id: zoneId,
    name: 'Mixed FLEX',
    shape: 'rectangle',
    layoutOrientation: 'LEFT_RIGHT',
    layoutStrategy: 'FLEX',
    colorBorder: '#123456',
    colorFill: '#ffffff',
    namePosition: 'top-left',
    opacity: 1,
    polygon: [{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }],
    showBorder: true,
    showName: false,
    tags: []
  };
  const actors = [
    actor('left-rectangle', memberSize, zoneId),
    actor('right-rectangle', memberSize, zoneId),
    actor('loose-rectangle', looseSize, zoneId)
  ];
  const engagement: Engagement = {
    id: 'group',
    parentZoneId: zoneId,
    participantIds: ['left-rectangle', 'right-rectangle'],
    layoutOrientation: 'LEFT_RIGHT',
    layoutStrategy: 'FLEX'
  };
  const encounter = {
    ...createEncounterState({ id: 'mixed-flex', name: 'Mixed FLEX' }),
    actors: collection(actors),
    engagements: collection([engagement]),
    zones: collection([zone])
  };
  const packing = packEngagementParticipants(encounter, actors.map((actor, index) => ({
    actorId: actor.id,
    point: { x: actorXs[index], y: height / 2 },
    radius: getActorRadius(actor),
    shape: actor.shape
  })));

  expect(packing.fits).toBe(true);
  const [left, right, loose] = packing.placements;
  const token = { point: packing.tokenPoints.group, radius: ENGAGEMENT_TOKEN_RADIUS };
  return (clearance: number) =>
    [left, right, token].every(footprint =>
      engagementFootprintsAreSeparate(loose, footprint, clearance)
    );
}

describe('FLEX engagement separation', () => {
  it.each([
    ['medium', 303],
    ['large', 367]
  ] as const)('prefers 22 units between a loose %s actor and the engagement when the zone has space', (size, x) => {
    const hasClearance = packMixedFlexZone(480, 132, 'small', size, [164, 276, x]);
    expect(hasClearance(22)).toBe(true);
  });

  it('keeps the existing fit when there is only room for compact spacing', () => {
    const hasClearance = packMixedFlexZone(252, 72, 'medium', 'medium', [34.1, 138.1, 217]);
    expect(hasClearance(22)).toBe(false);
    expect(hasClearance(ENGAGEMENT_MINIMUM_CLEARANCE)).toBe(true);
  });

  it('orders candidate centers away from an accepted engagement token', () => {
    const centers = [
      { x: 50, y: 50 },
      { x: 150, y: 50 },
      { x: 250, y: 50 }
    ];
    const polygon = [
      { x: 0, y: 0 },
      { x: 300, y: 0 },
      { x: 300, y: 100 },
      { x: 0, y: 100 }
    ];

    expect(
      orderEngagementPackingCenters(
        centers,
        polygon,
        false,
        [{ x: 40, y: 50 }]
      )[0]
    ).toEqual({ x: 250, y: 50 });
  });

  it('uses more distant engagement regions when the boundary has spare room', () => {
    const polygon = [
      { x: 0, y: 0 },
      { x: 1000, y: 0 },
      { x: 1000, y: 200 },
      { x: 0, y: 200 }
    ];

    expect(
      orderEngagementPackingCenters(
        [{ x: 400, y: 100 }, { x: 800, y: 100 }],
        polygon,
        false,
        [{ x: 100, y: 100 }]
      )[0]
    ).toEqual({ x: 800, y: 100 });
  });

  it('applies preferred clearance between an engagement token and its actors', () => {
    const actorRadius = 30;
    const requiredDistance =
      actorRadius + ENGAGEMENT_TOKEN_RADIUS + ENGAGEMENT_PREFERRED_CLEARANCE;
    const candidateSpokes = (actorX: number) =>
      getEngagementPackingCandidateSpokeCount({
        acceptedActors: [],
        acceptedClusters: [],
        acceptedTokens: [],
        actorClearance: ENGAGEMENT_PREFERRED_CLEARANCE,
        minimumClearance: ENGAGEMENT_MINIMUM_CLEARANCE,
        polygon: [
          { x: -100, y: -100 },
          { x: 100, y: -100 },
          { x: 100, y: 100 },
          { x: -100, y: 100 }
        ],
        proposed: [
          { actorId: 'actor', point: { x: actorX, y: 0 }, radius: actorRadius }
        ],
        token: { x: 0, y: 0 },
        tokenRadius: ENGAGEMENT_TOKEN_RADIUS
      });

    expect(
      candidateSpokes(requiredDistance - ENGAGEMENT_MINIMUM_CLEARANCE * 2)
    ).toBeUndefined();
    expect(candidateSpokes(requiredDistance)).toBe(1);
  });

  it('fits a new mixed-size engagement away from another group and a loose large actor', () => {
    const zoneId = 'mixed-size-flex';
    const zone: Zone = {
      colorBorder: '#123456',
      colorFill: '#ffffff',
      id: zoneId,
      layoutOrientation: 'LEFT_RIGHT',
      layoutStrategy: 'FLEX',
      name: 'Mixed size FLEX',
      namePosition: 'top-left',
      opacity: 1,
      polygon: [
        { x: 0, y: 0 },
        { x: 360, y: 0 },
        { x: 360, y: 300 },
        { x: 0, y: 300 }
      ],
      shape: 'rectangle',
      showBorder: true,
      showName: false,
      tags: []
    };
    const actors = [
      actor('existing-large', 'large', zoneId),
      actor('existing-medium-rectangle', 'medium', zoneId),
      actor('existing-small', 'small', zoneId),
      actor('new-medium', 'medium', zoneId),
      actor('new-small-rectangle', 'small', zoneId),
      actor('loose-large', 'large', zoneId)
    ];
    const engagements: Engagement[] = [
      {
        id: 'existing',
        layoutOrientation: 'LEFT_RIGHT',
        layoutStrategy: 'FLEX',
        parentZoneId: zoneId,
        participantIds: [
          'existing-large',
          'existing-medium-rectangle',
          'existing-small'
        ]
      },
      {
        id: 'new',
        layoutOrientation: 'LEFT_RIGHT',
        layoutStrategy: 'FLEX',
        parentZoneId: zoneId,
        participantIds: ['new-medium', 'new-small-rectangle']
      }
    ];
    const encounter = {
      ...createEncounterState({ id: 'mixed-size', name: 'Mixed size' }),
      actors: collection(actors),
      engagements: collection(engagements),
      zones: collection([zone])
    };
    const placements = calculateActorPlacementGeometry(encounter);
    const placementById = new Map(
      placements.map((placement) => [placement.actorId, placement])
    );
    const tokenPoints = engagements.map(
      ({ participantIds }) =>
        placementById.get(participantIds[0])?.engagementTokenPoint
    );

    expect(placements).toHaveLength(actors.length);
    expect(tokenPoints.every(Boolean)).toBe(true);
    expect(
      engagementEntitiesAreSeparate(
        placements.map((placement) => ({
          actorId: placement.actorId,
          point: placement.point,
          radius: placement.radius,
          shape: encounter.actors.byId[placement.actorId]?.shape
        })),
        tokenPoints.flatMap((point) => point ? [point] : []),
        ENGAGEMENT_TOKEN_RADIUS
      )
    ).toBe(true);

    const groups = engagements.map((item, index) => ({
      engagementId: item.id,
      participants: item.participantIds.map((actorId) => {
        const placement = placementById.get(actorId)!;
        return {
          actorId,
          point: placement.point,
          radius: placement.radius,
          shape: encounter.actors.byId[actorId]?.shape
        };
      }),
      token: tokenPoints[index]!
    }));
    expect(
      routeEngagementConnectorGroups(
        groups,
        placements.map((placement) => ({
          actorId: placement.actorId,
          point: placement.point,
          radius: placement.radius,
          shape: encounter.actors.byId[placement.actorId]?.shape
        }))
      ).complete
    ).toBe(true);
  });
});
