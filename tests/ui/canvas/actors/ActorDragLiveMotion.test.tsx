import { act, render, waitFor } from '@testing-library/react';
import type { MotionValue } from 'motion/react';
import { createEncounterState } from '@core/encounter/createEncounterState';
import { createActor } from '@entities/actor/actorMutations';
import { ActorLayer } from '@ui/canvas/actors/ActorLayer';
import type { ActorDragState } from '@ui/canvas/canvasInteractionTypes';
import { LiveSceneMotionProvider, useRegisteredSceneMotion } from '@ui/player_view/LiveSceneMotion';

// Exercise Motion's real animation state, including its removed-target fallback.
vi.unmock('motion/react');
vi.mock('@ui/canvas/actors/ActorVisual', () => ({ ActorVisual: () => null }));

it('keeps the live position when dragging starts and animates back to the previous target on release', async () => {
  const encounter = createActor(createEncounterState({ id: 'drag', name: 'Drag' }), { id: 'a', currentZoneId: 'zoneless' });
  const origin = { x: 100, y: 100 };
  const destination = { x: 360, y: 260 };
  const onActorReturnComplete = vi.fn();
  let x: MotionValue<number> | undefined, y: MotionValue<number> | undefined;
  function TrackReader() {
    x = useRegisteredSceneMotion<number>('actor-a-x');
    y = useRegisteredSceneMotion<number>('actor-a-y');
    return null;
  }
  const layer = (actorDrag: ActorDragState | null) => <LiveSceneMotionProvider><svg>
    <ActorLayer encounter={encounter} actorDrag={actorDrag}
      placements={[{ actor: encounter.actors.byId.a, point: origin, radius: 30 }]}
      backgroundLuminanceByZoneId={{}} canvasBackgroundLuminance={1} showFactionOutlines={false}
      onActorMouseEnter={() => undefined} onActorMouseLeave={() => undefined}
      onActorReturnComplete={onActorReturnComplete}
      selection={{ selectedEntityType: null, selectedIds: [], overlayTargets: [] }} />
    <TrackReader />
  </svg></LiveSceneMotionProvider>;
  const view = render(layer(null));
  const dragging: ActorDragState = { actorId: 'a', actorIds: ['a'], phase: 'dragging', hasMoved: true, start: origin, current: destination };
  act(() => { x!.set(destination.x); y!.set(destination.y); });
  view.rerender(layer(dragging));
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 80)); });
  expect({ x: x!.get(), y: y!.get() }).toEqual(destination);
  view.rerender(layer({ ...dragging, phase: 'returning', returnPointsByActorId: { a: origin } }));
  await waitFor(() => {
    expect({ x: x!.get(), y: y!.get() }).toEqual(origin);
    expect(onActorReturnComplete).toHaveBeenCalledWith('a');
  }, { timeout: 2000 });
});
