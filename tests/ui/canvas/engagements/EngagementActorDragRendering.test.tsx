import { act, render } from '@testing-library/react';
import { motionValue } from 'motion/react';
import { describe, expect, it } from 'vitest';

import { createEncounterState } from '@core/encounter/createEncounterState';
import type { EntityCollection } from '@core/state/entityCollection';
import type { Actor } from '@entities/actor/types';
import type { Engagement } from '@entities/engagement/types';
import type { Zone } from '@entities/zone/types';
import { EngagementLayer } from '@ui/canvas/engagements/EngagementLayer';
import { LiveSceneMotionProvider, useLiveSceneMotion } from '@ui/player_view/LiveSceneMotion';

function collection<TEntity extends { id: string }>(
  entities: TEntity[]
): EntityCollection<TEntity> {
  return {
    allIds: entities.map(({ id }) => id),
    byId: Object.fromEntries(entities.map((entity) => [entity.id, entity]))
  };
}

const zone: Zone = {
  colorBorder: '#123456',
  colorEngagement: '#fed7aa',
  colorFill: '#ffffff',
  id: 'zone',
  layoutOrientation: 'LEFT_RIGHT',
  layoutStrategy: 'FLEX',
  matchEngagementColorToBorder: false,
  name: 'Zone',
  namePosition: 'top-left',
  opacity: 1,
  polygon: [
    { x: 0, y: 0 },
    { x: 400, y: 0 },
    { x: 400, y: 300 },
    { x: 0, y: 300 }
  ],
  shape: 'rectangle',
  showBorder: true,
  showName: false,
  tags: []
};

const actor = (id: string): Actor => ({
  actorType: 'creature',
  currentZoneId: zone.id,
  id,
  layoutGroup: 'hero',
  metadata: {},
  name: id,
  shape: 'circle',
  size: 'small',
  statusEffects: []
});

const actors = ['a', 'b', 'c'].map(actor);
const engagement: Engagement = {
  id: 'melee',
  layoutOrientation: 'LEFT_RIGHT',
  layoutStrategy: 'FLEX',
  parentZoneId: zone.id,
  participantIds: actors.map(({ id }) => id)
};
const encounter = {
  ...createEncounterState({ id: 'actor-drag', name: 'Actor drag' }),
  actors: collection(actors),
  engagements: collection([engagement]),
  zones: collection([zone])
};
const token = { x: 50, y: 100 };
const placements = actors.map((placedActor, index) => ({
  actor: placedActor,
  engagementTokenPoint: token,
  point: { x: 100 + index * 50, y: 100 },
  radius: 15
}));
const sharedLayerProps = {
  activeToolId: 'select' as const,
  backgroundLuminanceByZoneId: { zone: 1 },
  encounter,
  engagementDrag: null,
  onEngagementDrag: () => undefined,
  onEngagementDragEnd: () => undefined,
  onEngagementDragReturnComplete: () => undefined,
  onEngagementDragStart: () => undefined,
  onEngagementSelect: () => undefined,
  placements,
  selection: {
    selectedEntityType: null,
    selectedIds: [],
    overlayTargets: []
  }
};

describe('Engagement actor drag rendering', () => {
  it('retracts every connector branch touched by a dragged proper subset', () => {
    const { container } = render(
      <svg>
        <EngagementLayer
          {...sharedLayerProps}
          actorDrag={{
            actorId: 'a',
            actorIds: ['a', 'b'],
            current: { x: 180, y: 100 },
            hasMoved: true,
            phase: 'dragging',
            start: { x: 100, y: 100 }
          }}
        />
      </svg>
    );

    // Moving a and b affects all three branches in token → a → b → c.
    const lines = container.querySelectorAll('line[data-engagement-connector]');
    expect(lines).toHaveLength(3);
    lines.forEach(line => {
      expect(line.getAttribute('x1')).toBe(String(token.x));
      expect(line.getAttribute('x2')).toBe(String(token.x));
      expect(line.getAttribute('y1')).toBe(String(token.y));
      expect(line.getAttribute('y2')).toBe(String(token.y));
    });
  });

  it('keeps the same branches attached through a tethered drop and return', () => {
    const actorX = motionValue(160);
    const actorY = motionValue(100);
    function ReturningActorTrack() {
      useLiveSceneMotion('actor-b-x', actorX);
      useLiveSceneMotion('actor-b-y', actorY);
      return null;
    }
    function scene(phase: 'dragging' | 'returning') {
      return <LiveSceneMotionProvider><svg>
        <ReturningActorTrack />
        <EngagementLayer {...sharedLayerProps} actorDrag={{
          actorId: 'b', actorIds: ['b'], hasMoved: true, phase,
          current: { x: 160, y: 100 }, start: { x: 150, y: 100 }
        }} />
      </svg></LiveSceneMotionProvider>;
    }
    const { container, rerender } = render(scene('dragging'));

    const lines = container.querySelectorAll('line[data-engagement-connector]');
    expect(lines).toHaveLength(3);
    expect(lines[1]).toHaveAttribute('x2', '160');
    expect(lines[2]).toHaveAttribute('x1', '160');

    rerender(scene('returning'));
    const returningLines = container.querySelectorAll('line[data-engagement-connector]');
    expect(returningLines[1]).toBe(lines[1]);
    expect(returningLines[2]).toBe(lines[2]);
    act(() => actorX.set(155));
    expect(lines[1]).toHaveAttribute('x2', '155');
    expect(lines[2]).toHaveAttribute('x1', '155');
    act(() => actorX.set(150));
    expect(lines[1]).toHaveAttribute('x2', '150');
    expect(lines[2]).toHaveAttribute('x1', '150');
  });

  it('moves a complete engagement token and connector network by the actor drag vector', () => {
    const { container } = render(
      <svg>
        <EngagementLayer
          {...sharedLayerProps}
          actorDrag={{
            actorId: 'a',
            actorIds: ['a', 'b', 'c'],
            current: { x: 140, y: 80 },
            hasMoved: true,
            phase: 'dragging',
            start: { x: 100, y: 100 }
          }}
        />
      </svg>
    );
    const lines = Array.from(container.querySelectorAll('line[data-engagement-connector]'));

    expect(lines).toHaveLength(3);
    expect(lines[0]).toHaveAttribute('x1', '90');
    expect(lines[0]).toHaveAttribute('y1', '80');
    expect(lines[0]).toHaveAttribute('x2', '140');
    expect(lines[0]).toHaveAttribute('y2', '80');
  });
});
