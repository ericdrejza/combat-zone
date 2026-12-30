import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { createEncounterState } from '@core/encounter/createEncounterState';
import { createEngagement } from '@entities/engagement/engagementMutations';
import { setActiveTool } from '@interaction/interactionState';
import { loadEncounterState, redoEncounterChange, undoEncounterChange } from '@store/encounterSlice';
import { store } from '@store/store';
import { getCanvas, mockCanvasBounds, renderApp } from '@tests/ui/renderApp';
import { actor, collection, getRenderedPoint, zone } from './CanvasShell.actorSelection.test-support';

it.each(['STRICT', 'ADVISORY'] as const)('previews and commits an Engagement token drop on an Actor in %s', async mode => {
  renderApp();
  const canvas = getCanvas();
  mockCanvasBounds(canvas);
  const encounter = createEncounterState({ id: 'token-join', name: 'Token join' });
  const before = createEngagement({
    ...encounter,
    validationState: { ...encounter.validationState, mode },
    zones: collection([zone('source-zone', 64, 64, 360, 320), zone('actor-zone', 500, 64, 300, 320)]),
    actors: collection([actor('north', 'source-zone'), actor('south', 'source-zone'), actor('target', 'actor-zone')])
  }, { id: 'source', parentZoneId: 'source-zone', participantIds: ['north', 'south'] });
  act(() => {
    store.dispatch(loadEncounterState(before));
    store.dispatch(setActiveTool('select'));
  });
  const target = getRenderedPoint(await screen.findByLabelText('target'));
  const token = (await screen.findByLabelText('Crossed swords')).parentElement!;
  const connector = canvas.querySelector('line[data-engagement-connector]')!;
  const start = { x: Number(connector.getAttribute('x1')), y: Number(connector.getAttribute('y1')) };
  fireEvent.mouseDown(token, { button: 0, clientX: start.x, clientY: start.y });
  fireEvent.mouseMove(canvas, { clientX: target.x, clientY: target.y });
  const badge = screen.getByLabelText('Engagement drop intent');
  expect(badge.closest('[data-layer="uiOverlays"]')).toBeInTheDocument();
  expect(badge.parentElement).toHaveAttribute('transform', `translate(${target.x} ${target.y})`);
  expect(store.getState().interaction.dragActionPreview).toBe('engage');
  expect(store.getState().encounter.past).toHaveLength(0);

  fireEvent.mouseMove(canvas, { clientX: 440, clientY: 400 });
  expect(screen.queryByLabelText('Engagement drop intent')).not.toBeInTheDocument();
  fireEvent.mouseMove(canvas, { clientX: target.x, clientY: target.y });
  fireEvent.mouseUp(canvas, { clientX: target.x, clientY: target.y });

  await waitFor(() => expect(store.getState().encounter.past).toHaveLength(1));
  expect(screen.queryByLabelText('Engagement drop intent')).not.toBeInTheDocument();
  expect(store.getState().encounter.present.engagements.byId.source.participantIds).toEqual(['north', 'south', 'target']);
  expect(store.getState().encounter.present.actors.byId.target.currentZoneId).toBe('source-zone');

  act(() => store.dispatch(undoEncounterChange()));
  expect(store.getState().encounter.present.engagements.byId.source.participantIds).toEqual(['north', 'south']);
  expect(store.getState().encounter.present.actors.byId.target.currentZoneId).toBe('actor-zone');

  act(() => store.dispatch(redoEncounterChange()));
  expect(store.getState().encounter.present.engagements.byId.source.participantIds).toContain('target');
  expect(store.getState().encounter.present.actors.byId.target.currentZoneId).toBe('source-zone');
});
