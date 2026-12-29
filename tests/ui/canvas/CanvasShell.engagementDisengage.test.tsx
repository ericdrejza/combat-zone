import { act, fireEvent, screen, within } from '@testing-library/react';
import { vi } from 'vitest';

import { createEncounterActionRecord } from '@core/history/createEncounterActionRecord';
import { getActorRadius } from '@core/layout/actorFootprints';
import * as runtimeValidation from '@core/validation/runtimeEncounterChange';
import { createEngagement } from '@entities/engagement/engagementMutations';
import { setActiveTool } from '@interaction/interactionState';
import { commitEncounterChange, redoEncounterChange, undoEncounterChange } from '@store/encounterSlice';
import { store } from '@store/store';
import { getCanvas, mockCanvasBounds, renderApp } from '@tests/ui/renderApp';
import { actor, getRenderedPoint, seedEncounter, zone } from './CanvasShell.actorSelection.test-support';

describe('CanvasShell engagement disengage', () => {
  it.each([
    { mode: 'ADVISORY', participantIds: ['a', 'b'] },
    { mode: 'STRICT', participantIds: ['a', 'b', 'c'] }
  ] as const)('disengages beyond the tether when released over a participant in $mode', async ({ mode, participantIds }) => {
    renderApp();
    const canvas = getCanvas();
    mockCanvasBounds(canvas);
    act(() => {
      seedEncounter(
        participantIds.map(id => actor(id, 'zone-1')),
        [zone('zone-1', 80, 80, 420, 320), zone('zone-2', 560, 80, 200, 320)],
        mode
      );
      const seeded = store.getState().encounter.present;
      store.dispatch(commitEncounterChange({
        action: createEncounterActionRecord('test.engagement'),
        nextEncounter: createEngagement(seeded, {
          id: 'melee', parentZoneId: 'zone-1', participantIds: [...participantIds]
        })
      }));
      store.dispatch(setActiveTool('actor'));
    });

    const source = await screen.findByLabelText('a');
    const start = getRenderedPoint(source);
    const target = getRenderedPoint(screen.getByLabelText('b'));
    const before = store.getState().encounter;
    fireEvent.mouseDown(source, { button: 0, clientX: start.x, clientY: start.y });
    fireEvent.mouseMove(canvas, { clientX: 100, clientY: 100 });
    const disengage = screen.getByRole('button', { name: 'Disengage selected actors' });
    expect(disengage).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByLabelText('Disengagement drop intent')).not.toBeInTheDocument();

    fireEvent.mouseMove(canvas, { clientX: 600, clientY: 200 });
    expect(disengage).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByLabelText('Disengagement drop intent')).not.toBeInTheDocument();

    const dx = target.x - start.x;
    const dy = target.y - start.y;
    const edgeOffset = getActorRadius(actor('a')) * 1.5 / Math.hypot(dx, dy);
    fireEvent.mouseMove(canvas, { clientX: target.x + dx * edgeOffset, clientY: target.y + dy * edgeOffset });
    expect(screen.getByLabelText('Disengagement drop intent')).toBeInTheDocument();

    fireEvent.mouseMove(canvas, { clientX: 100, clientY: 100 });
    expect(disengage).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByLabelText('Disengagement drop intent')).not.toBeInTheDocument();

    fireEvent.mouseMove(canvas, { clientX: target.x, clientY: target.y });
    const preview = screen.getByLabelText('Disengagement drop intent');
    expect(preview.closest('[data-actor-drag-visual]')).toBeInTheDocument();
    expect(within(preview).getByLabelText('Broken link').innerHTML).toBe(disengage.querySelector('svg')?.innerHTML);
    expect(screen.queryByLabelText('Engagement drop intent')).not.toBeInTheDocument();

    const prepare = runtimeValidation.prepareValidatedEncounterChangeForRuntime;
    let finishValidation = () => {};
    const validation = vi.spyOn(runtimeValidation, 'prepareValidatedEncounterChangeForRuntime')
      .mockImplementationOnce(input => {
        const result = prepare(input);
        return new Promise(resolve => {
          finishValidation = () => resolve(result);
        });
      });
    try {
      fireEvent.mouseUp(canvas);
      expect(preview).not.toBeInTheDocument();
      expect(disengage).toHaveAttribute('aria-pressed', 'false');
      expect(store.getState().encounter).toBe(before);
      await act(async () => finishValidation());
    } finally {
      validation.mockRestore();
    }

    const result = store.getState().encounter;
    expect(result.past).toHaveLength(before.past.length + 1);
    expect(result.present.actors.byId.a?.currentZoneId).toBe('zone-1');
    expect(result.present.engagements.byId.melee?.participantIds)
      .toEqual(participantIds.length > 2 ? participantIds.slice(1) : undefined);
    expect(screen.getByRole('button', { name: 'Disengage selected actors' })).toHaveAttribute('aria-pressed', 'false');

    act(() => store.dispatch(undoEncounterChange()));
    expect(store.getState().encounter.present).toEqual(before.present);
    act(() => store.dispatch(redoEncounterChange()));
    expect(store.getState().encounter.present).toEqual(result.present);
  });
});
