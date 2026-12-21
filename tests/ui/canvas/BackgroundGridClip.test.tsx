import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { resolveGridGeometry } from '@core/movement/gridScale';
import { getBackgroundGridClip } from '@core/rendering/backgroundGridClip';
import { setActiveTool, setGridPreview } from '@interaction/interactionState';
import { loadEncounterState, redoEncounterChange, undoEncounterChange } from '@store/encounterSlice';
import { store } from '@store/store';
import { mockCanvasBounds, renderApp } from '@tests/ui/renderApp';
import { buildZone } from '@entities/zone/zoneMutations';
import { createActor } from '@entities/actor/actorMutations';
import { movementRulesFor } from '@tests/core/movement/ruleFixtures';

it('clips only the right and bottom sides of an offset square grid', () => {
  const grid = resolveGridGeometry({ ...store.getState().encounter.present.grid, type: 'square', origin: { x: 0, y: 0 }, rotation: 0 });
  expect(getBackgroundGridClip(grid, { x: 10, y: 20, width: 200, height: 140 })).toEqual({
    mediaPath: 'M10,20H192V128H10Z',
    grid: { size: { width: 192, height: 128 }, excludedCells: [] }
  });
  expect(getBackgroundGridClip(grid, { x: 64, y: 0, width: 128, height: 64 }).mediaPath).toBe('M64,0H192V64H64Z');
  expect(getBackgroundGridClip(grid, { x: 0, y: 0, width: 200, height: 128 }).mediaPath).toBe('M0,0H192V128H0Z');
  expect(getBackgroundGridClip(grid, { x: 0, y: 0, width: 192, height: 140 }).mediaPath).toBe('M0,0H192V128H0Z');
  expect(getBackgroundGridClip(grid, { x: 0, y: 0, width: 63, height: 63 })).toEqual({ mediaPath: '', grid: null });
  expect(getBackgroundGridClip(grid, { x: 10, y: 20, width: 20, height: 20 }).mediaPath).toBe('M10,20H30V40H10Z');
});

it('crops the grid and canvas, relocates zones, and undoes both together', async () => {
  renderApp();
  const initial = store.getState().encounter.present;
  const zone = buildZone({ id: 'east', name: 'East room', shape: 'rectangle', polygon: [
    { x: 160, y: 48 }, { x: 232, y: 48 }, { x: 232, y: 112 }, { x: 160, y: 112 }
  ] });
  const withActor = createActor(initial, { id: 'oversized', currentZoneId: zone.id, size: 'xLarge', name: 'Oversized token' });
  withActor.actors.byId.oversized.spatialPosition = { x: 150, y: 96 };
  act(() => store.dispatch(loadEncounterState({
    ...withActor,
    canvasSize: { width: 256, height: 192 },
    movementRules: { ...movementRulesFor('free'), snapZoneVertices: false },
    zones: { byId: { east: zone }, allIds: ['east'] },
    grid: { ...initial.grid, type: 'square', origin: { x: 0, y: 0 }, rotation: 0, visible: true },
    backgroundImage: {
      source: { kind: 'embedded', dataUrl: 'data:image/png;base64,map' },
      width: 200, height: 140, name: 'Map', mediaType: 'image/png',
      frame: { x: 0, y: 0, width: 200, height: 140 }
    }
  })));
  const before = store.getState().encounter;
  fireEvent.click(screen.getByRole('button', { name: 'Open settings' }));
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Settings' })).getByRole('tab', { name: 'Canvas' }));
  const toggle = screen.getByRole('switch', { name: 'Clip background image to filled grid cells' });
  expect(toggle).not.toBeChecked();
  fireEvent.click(toggle);
  await waitFor(() => expect(toggle).toBeChecked());
  expect(store.getState().encounter.present.zones.byId.east.polygon[1]).toEqual({ x: 192, y: 48 });
  expect(store.getState().encounter.present.actors.byId.oversized.spatialPosition).toBeUndefined();
  expect(store.getState().encounterLog.entries.at(-1)?.message).toMatch(/Warning: @"Oversized token".*Zoneless panel.*could not fit/);
  expect(store.getState().encounter.past).toHaveLength(before.past.length + 1);
  fireEvent.click(screen.getByRole('button', { name: 'Close settings' }));

  function expectGridClip(grid: HTMLElement) {
    const target = grid.closest('g[clip-path*="canvas-crop-"]')?.getAttribute('clip-path');
    expect(target).toMatch(/^url\(#canvas-crop-/);
    const clip = document.getElementById(target!.slice(5, -1))?.querySelector('rect');
    expect(clip).toHaveAttribute('width', '192.5');
    expect(clip).toHaveAttribute('height', '128.5');
    return target;
  }

  const gmClip = expectGridClip(screen.getByLabelText('Grid overlay', { selector: 'g' }));
  act(() => store.dispatch(setActiveTool('zone')));
  const workspace = screen.getByLabelText('SVG encounter workspace');
  expect(workspace).toHaveAttribute('viewBox', '0 0 192 128');
  mockCanvasBounds(workspace, { width: 192, height: 128 });
  const interaction = store.getState().interaction;
  expect(fireEvent.click(workspace, { clientX: 230, clientY: 155 })).toBe(false);
  expect(store.getState().interaction).toBe(interaction);
  act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'v' })));
  const preview = within(screen.getByRole('region', { name: 'Player preview' }));
  const playerGrid = preview.getByLabelText('Grid overlay', { selector: 'g' });
  expect(expectGridClip(playerGrid)).not.toBe(gmClip);
  act(() => store.dispatch(undoEncounterChange()));
  expect(preview.getByLabelText('Grid overlay', { selector: 'g' }).closest('g[clip-path*="canvas-crop-"]')).toBeNull();
  expect(store.getState().encounter.present.zones.byId.east.polygon).toEqual(zone.polygon);
  expect(store.getState().encounter.present.actors.byId.oversized.spatialPosition).toEqual({ x: 150, y: 96 });
  act(() => store.dispatch(redoEncounterChange()));
  expectGridClip(preview.getByLabelText('Grid overlay', { selector: 'g' }));
  expect(store.getState().encounter.present.zones.byId.east.polygon[1]).toEqual({ x: 192, y: 48 });
  expect(store.getState().encounter.present.actors.byId.oversized.spatialPosition).toBeUndefined();
});

it('clips actual image bounds even with the grid hidden and mirrors the clip in preview', () => {
  renderApp();
  const initial = store.getState().encounter.present;
  act(() => {
    store.dispatch(loadEncounterState({
      ...initial,
      grid: { ...initial.grid, type: 'square', origin: { x: 0, y: 0 }, rotation: 0, visible: false },
      backgroundImage: {
        source: { kind: 'embedded', dataUrl: 'data:image/png;base64,map' },
        width: 200, height: 140, name: 'Map', mediaType: 'image/png',
        frame: { x: 10, y: 20, width: 300, height: 140 }
      }
    }));
  });
  const before = store.getState().encounter;
  expect(screen.getByLabelText('Canvas background image')).not.toHaveAttribute('clip-path');
  act(() => store.dispatch(loadEncounterState({ ...before.present, clipBackgroundToFilledGridCells: true })));
  const image = screen.getByLabelText('Canvas background image');

  function expectClip(media: Element, path = 'M10,20H192V128H10Z') {
    const target = media.getAttribute('clip-path');
    expect(target).toMatch(/^url\(#background-grid-/);
    const clip = document.getElementById(target!.slice(5, -1));
    expect(clip?.querySelector('path')).toHaveAttribute('d', path);
    return target;
  }

  const gmClip = expectClip(image);
  expect(screen.queryByLabelText('Grid overlay')).not.toBeInTheDocument();
  act(() => store.dispatch(setGridPreview({ ...before.present.grid, origin: { x: 15, y: 25 } })));
  expectClip(image, 'M59,59H256V192H59Z');
  act(() => store.dispatch(setGridPreview(null)));
  expectClip(image);
  act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'v' })));
  const preview = within(screen.getByRole('region', { name: 'Player preview' }));
  expect(expectClip(preview.getByLabelText('Canvas background image'))).not.toBe(gmClip);
  act(() => store.dispatch(loadEncounterState(before.present)));
  expect(preview.getByLabelText('Canvas background image')).not.toHaveAttribute('clip-path');
});
