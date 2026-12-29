import { describe, expect, it } from 'vitest';

import { createEncounterState } from '@core/encounter/createEncounterState';
import type { EntityCollection } from '@core/state/entityCollection';
import type { ActorDragState } from '@ui/canvas/canvasInteractionTypes';
import { findActorDragEngagementTarget, findEngagementIdAtPoint, findOverlappedOriginalEngagement } from '@ui/canvas/engagements/engagementHitTesting';
import { zone } from '../CanvasShell.actorSelection.test-support';

function collection<TEntity extends { id: string }>(
  entities: TEntity[]
): EntityCollection<TEntity> {
  return {
    allIds: entities.map(({ id }) => id),
    byId: Object.fromEntries(entities.map((entity) => [entity.id, entity]))
  };
}

describe('engagement hit testing', () => {
  it('uses the packer-approved token instead of a recomputed centroid', () => {
    const actor = (id: string) => ({
      actorType: 'creature' as const,
      currentZoneId: 'zone',
      id,
      layoutGroup: 'neutral' as const,
      metadata: {},
      name: id,
      shape: 'circle' as const,
      size: 'small' as const,
      statusEffects: []
    });
    const actors = [actor('a'), actor('b'), actor('c')];
    const encounter = {
      ...createEncounterState({ id: 'hit-test', name: 'Hit test' }),
      actors: collection(actors),
      engagements: collection([{
        id: 'melee',
        layoutOrientation: 'LEFT_RIGHT' as const,
        layoutStrategy: 'FLEX' as const,
        parentZoneId: 'zone',
        participantIds: ['a', 'b', 'c']
      }])
    };
    const engagementTokenPoint = { x: 50, y: 150 };
    const placements = [
      { actor: actors[0], engagementTokenPoint, point: { x: 100, y: 100 }, radius: 15 },
      { actor: actors[1], engagementTokenPoint, point: { x: 200, y: 100 }, radius: 15 },
      { actor: actors[2], engagementTokenPoint, point: { x: 150, y: 200 }, radius: 15 }
    ];

    expect(
      findEngagementIdAtPoint(encounter, placements, engagementTokenPoint)
    ).toBe('melee');
    expect(
      findEngagementIdAtPoint(encounter, placements, { x: 150, y: 133 })
    ).toBeUndefined();
  });

  it('uses the shape and frozen drag origin of each selected actor', () => {
    const actor = (id: string) => ({
      id, name: id, currentZoneId: 'zone', actorType: 'creature' as const,
      layoutGroup: 'neutral' as const, shape: 'circle' as const,
      size: 'small' as const, metadata: {}, statusEffects: []
    });
    const [lead, secondary, left, right] = ['lead', 'secondary', 'left', 'right'].map(actor);
    const encounter = {
      ...createEncounterState({ id: 'secondary-hit', name: 'Secondary hit' }),
      actors: collection([lead, secondary, left, right]),
      engagements: collection([{
        id: 'melee', parentZoneId: 'zone', participantIds: [left.id, right.id],
        layoutOrientation: 'LEFT_RIGHT' as const, layoutStrategy: 'FLEX' as const
      }])
    };
    const token = { x: 100, y: 100 };
    const placements = [
      { actor: lead, point: { x: 0, y: 0 }, radius: 20 },
      { actor: secondary, point: { x: 250, y: 250 }, radius: 20 },
      { actor: left, point: { x: 50, y: 100 }, radius: 20, engagementTokenPoint: token },
      { actor: right, point: { x: 150, y: 100 }, radius: 20, engagementTokenPoint: token }
    ];
    const drag: ActorDragState = {
      actorId: lead.id, actorIds: [lead.id, secondary.id],
      phase: 'dragging', hasMoved: true, start: { x: 0, y: 0 }, current: { x: 30, y: 0 },
      originPointsByActorId: { lead: { x: 0, y: 0 }, secondary: { x: 94, y: 124 } }
    };

    const squarePlacements = placements.map(placement => placement.actor.id === secondary.id
      ? { ...placement, actor: { ...secondary, shape: 'rectangle' as const } }
      : placement);
    expect(findActorDragEngagementTarget(encounter, placements, drag, drag.current).engagementId).toBeUndefined();
    expect(findActorDragEngagementTarget(encounter, squarePlacements, drag, drag.current).engagementId).toBe('melee');
  });

  it('detects footprint overlap with the original token without touching a member', () => {
    const actors = ['a', 'b', 'c', 'd'].map(id => ({
      id, name: id, currentZoneId: 'zone', actorType: 'creature' as const,
      layoutGroup: 'neutral' as const, shape: 'circle' as const,
      size: 'small' as const, metadata: {}, statusEffects: []
    }));
    const encounter = {
      ...createEncounterState({ id: 'original-hit', name: 'Original hit' }),
      actors: collection(actors),
      zones: collection([zone('zone', 0, 0, 400, 400)]),
      engagements: collection([
        { id: 'original', participantIds: ['a', 'b'] },
        { id: 'other', participantIds: ['c', 'd'] }
      ].map(engagement => ({
        ...engagement, parentZoneId: 'zone',
        layoutOrientation: 'LEFT_RIGHT' as const, layoutStrategy: 'FLEX' as const
      })))
    };
    const originalToken = { x: 100, y: 100 };
    const otherToken = { x: 300, y: 100 };
    const placements = [
      { actor: actors[0], point: { x: 50, y: 100 }, radius: 20, engagementTokenPoint: originalToken },
      { actor: actors[1], point: { x: 150, y: 100 }, radius: 20, engagementTokenPoint: originalToken },
      { actor: actors[2], point: { x: 250, y: 100 }, radius: 20, engagementTokenPoint: otherToken },
      { actor: actors[3], point: { x: 350, y: 100 }, radius: 20, engagementTokenPoint: otherToken }
    ];
    const drag: ActorDragState = {
      actorId: 'a', actorIds: ['a'], phase: 'dragging', hasMoved: true,
      start: placements[0].point, current: { x: 100, y: 120 }
    };
    expect(findOverlappedOriginalEngagement(encounter, placements, drag)?.id).toBe('original');
    expect(findOverlappedOriginalEngagement(encounter, placements, {
      ...drag, current: { x: 300, y: 120 }
    })).toBeUndefined();
    expect(findOverlappedOriginalEngagement(encounter, placements, {
      ...drag, current: placements[2].point
    })).toBeUndefined();
  });
});
