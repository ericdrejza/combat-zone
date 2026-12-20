import { fireEvent, render } from '@testing-library/react';
import { createEncounterState } from '@core/encounter/createEncounterState';
import type { Actor } from '@entities/actor/types';
import { ActorLayer, type ActorLayerProps } from '@ui/canvas/actors/ActorLayer';
import { ActorSurfaceProvider } from '@ui/canvas/actors/ActorSurfaceProvider';
import { collection, createActor, createZone } from './actorLayerTestFixtures';

const renderVisual = vi.hoisted(() => vi.fn());
vi.mock('@ui/canvas/actors/ActorVisual', () => ({ ActorVisual: ({ actor }: { actor: Actor }) => {
  renderVisual(actor.id);
  return null;
} }));

it('keeps stationary actors out of drag renders while using the latest gesture callbacks', () => {
  const zone = createZone();
  const actor = createActor(zone.id);
  const neighbor = { ...actor, id: 'neighbor', name: 'Neighbor' };
  const encounter = { ...createEncounterState({ id: 'drag', name: 'Drag' }), zones: collection([zone]), actors: collection([actor, neighbor]) };
  const origin = { x: 150, y: 160 };
  const props: ActorLayerProps = {
    actorDrag: null, encounter, placements: [{ actor, point: origin, radius: 30 }, { actor: neighbor, point: { x: 240, y: 240 }, radius: 30 }],
    backgroundLuminanceByZoneId: {}, canvasBackgroundLuminance: 1, showFactionOutlines: false,
    selection: { selectedEntityType: null, selectedIds: [], overlayTargets: [] },
    onActorMouseEnter: vi.fn(), onActorMouseLeave: vi.fn()
  };
  const layer = (next: ActorLayerProps) => <ActorSurfaceProvider><svg><ActorLayer {...next} /></svg></ActorSurfaceProvider>;
  const view = render(layer(props));
  renderVisual.mockClear();
  const updatedHover = vi.fn();
  for (let i = 1; i <= 5; i++) {
    view.rerender(layer({ ...props, onActorMouseEnter: updatedHover, actorDrag: {
      actorId: actor.id, actorIds: [actor.id], phase: 'dragging', start: origin,
      current: { x: origin.x + i * 20, y: origin.y }, hasMoved: true
    } }));
  }
  expect(renderVisual).toHaveBeenCalledWith(actor.id);
  expect(renderVisual).toHaveBeenCalledTimes(1);
  expect(renderVisual).not.toHaveBeenCalledWith(neighbor.id);
  fireEvent.mouseEnter(view.getByLabelText('Neighbor'));
  expect(updatedHover).toHaveBeenCalledWith(neighbor.id);
  expect(props.onActorMouseEnter).not.toHaveBeenCalled();
});
