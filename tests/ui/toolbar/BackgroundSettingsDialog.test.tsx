import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { EncounterState } from '@core/encounter/types';
import { getGridCoverage } from '@core/movement/gridCoverage';
import { getBackgroundMediaFrame } from '@core/encounter/backgroundFrame';
import { createActor } from '@entities/actor/actorMutations';
import { footprintFits, snapToGrid, spatialActorRadius } from '@core/movement/gridGeometry';
import { resolveGridGeometry } from '@core/movement/gridScale';
import { INTERFACE_PREFERENCES_STORAGE_KEY } from '@ui/interface_preferences/InterfacePreferenceProvider';
import { loadEncounterState, redoEncounterChange, undoEncounterChange } from '@store/encounterSlice';
import { ZoneSizeValidator } from '@core/validation/zoneSizeValidator';
import { setPersistenceWritable } from '@store/persistenceWriteGuardMiddleware';
import { store } from '@store/store';
import { renderApp } from '@tests/ui/renderApp';

afterEach(() => {
  setPersistenceWritable(true);
  localStorage.removeItem(INTERFACE_PREFERENCES_STORAGE_KEY);
});

function setup() {
  renderApp();
  const viewport = screen.getByLabelText('Canvas viewport');
  const size = { width: 600, height: 400 };
  Object.defineProperties(viewport, {
    clientWidth: { configurable: true, get: () => size.width },
    clientHeight: { configurable: true, get: () => size.height }
  });
  fireEvent.resize(window);
  return { viewport, size };
}

async function openSettings() {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Background' }));
  const opener = screen.getByRole('button', { name: 'Background settings' });
  await user.click(opener);
  const dialog = within(screen.getByRole('dialog', { name: 'Background settings' }));
  return { dialog, opener, user };
}

it('offers the same choices as Player Preview and updates the requested size for a preset', async () => {
  const { viewport } = setup();
  const { dialog, user } = await openSettings();
  const dropdown = dialog.getByRole('combobox', { name: 'Canvas aspect ratio' });
  expect(within(dropdown).getAllByRole('option').map(option => option.textContent))
    .toEqual(['Full', '16:9', '16:10', '4:3', '21:9', 'Custom']);
  await user.selectOptions(dropdown, '16:9');
  const zoom = Number(viewport.getAttribute('data-canvas-zoom'));
  expect(dialog.getByLabelText('Requested canvas dimensions'))
    .toHaveTextContent(`${Math.round(600 / zoom)} × ${Math.round(600 / zoom * 9 / 16)}`);
  expect(dialog.queryByRole('textbox', { name: 'Width proportion' })).not.toBeInTheDocument();
});

it('discards invalid and cancelled drafts and returns focus to the launcher', async () => {
  setup();
  const before = store.getState().encounter;
  const { dialog, opener, user } = await openSettings();
  fireEvent.change(dialog.getByRole('textbox', { name: 'Width proportion' }), { target: { value: '0' } });
  expect(dialog.getByRole('button', { name: 'Apply' })).toBeDisabled();
  expect(store.getState().encounter).toBe(before);
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog', { name: 'Background settings' })).not.toBeInTheDocument();
  expect(opener).toHaveFocus();
  expect(store.getState().encounter).toBe(before);
});

it.each([
  { control: 'Full in Background settings', hasImage: false },
  { control: 'Fill', hasImage: false },
  { control: 'Fill', hasImage: true }
])('$control uses both live viewport dimensions at the current zoom (image: $hasImage)', async ({ control, hasImage }) => {
  const { viewport, size } = setup();
  if (hasImage) {
    const encounter = store.getState().encounter.present;
    act(() => store.dispatch(loadEncounterState({ ...encounter, backgroundImage: {
      source: { kind: 'embedded', dataUrl: 'data:image/png;base64,map' },
      name: 'Map', mediaType: 'image/png', width: 1000, height: 500
    } })));
  }
  const before = store.getState().encounter;
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Background' }));

  const sizing = within(screen.getByRole('group', { name: 'Background sizing' }));
  const fill = sizing.getByRole('button', { name: 'Fill' });
  expect(sizing.getByRole('radio', { name: 'Fit height' }).compareDocumentPosition(fill) &
    Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  let apply = fill;
  if (control !== 'Fill') {
    await user.click(screen.getByRole('button', { name: 'Background settings' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Background settings' }));
    await user.selectOptions(dialog.getByRole('combobox', { name: 'Canvas aspect ratio' }), 'full');
    apply = dialog.getByRole('button', { name: 'Apply' });
  }
  size.width = 700;
  size.height = 450;
  const zoom = Number(viewport.getAttribute('data-canvas-zoom'));
  expect(zoom).not.toBe(1);
  await user.click(apply);
  const after = store.getState().encounter;
  expect(getGridCoverage(after.present)).toMatchObject({ width: Math.round(700 / zoom), height: Math.round(450 / zoom) });
  expect(after.past).toHaveLength(before.past.length + 1);
  expect(after.past.at(-1)?.action.payload.mode).toBe('full');
  if (hasImage) {
    const media = getBackgroundMediaFrame(after.present.backgroundImage, after.present.canvasSize);
    expect(media.width / media.height).toBeCloseTo(2);
  }
  act(() => { store.dispatch(undoEncounterChange()); });
  expect(store.getState().encounter.present).toEqual(before.present);
  act(() => { store.dispatch(redoEncounterChange()); });
  expect(store.getState().encounter.present).toEqual(after.present);
});

it('fits a fixed canvas ratio while preserving the installed image ratio', async () => {
  const { viewport } = setup();
  const before = { ...store.getState().encounter.present, backgroundImage: {
    source: { kind: 'embedded' as const, dataUrl: 'data:image/png;base64,map' }, width: 1000, height: 500,
    name: 'Map', mediaType: 'image/png'
  }};
  act(() => { store.dispatch(loadEncounterState(before)); });
  const { dialog, user } = await openSettings();
  fireEvent.change(dialog.getByRole('textbox', { name: 'Width proportion' }), { target: { value: '1' } });
  fireEvent.change(dialog.getByRole('textbox', { name: 'Height proportion' }), { target: { value: '1' } });
  const size = Math.round(400 / Number(viewport.getAttribute('data-canvas-zoom')));
  await user.click(dialog.getByRole('button', { name: 'Apply' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Background settings' })).not.toBeInTheDocument());
  const after = store.getState().encounter.present;
  expect(getGridCoverage(after)).toMatchObject({ width: size, height: size });
  expect(getBackgroundMediaFrame(after.backgroundImage, after.canvasSize)).toMatchObject({ width: size, height: size / 2 });
  const image = screen.getByLabelText('Canvas background image');
  expect(image).toHaveAttribute('width', String(size));
  expect(image).toHaveAttribute('height', String(size / 2));
});

it('matches the installed background’s original dimensions plus grid overhang in one change', async () => {
  setup();
  const initial = store.getState().encounter.present;
  act(() => store.dispatch(loadEncounterState({
    ...initial,
    grid: { ...initial.grid, type: 'square', visible: true, rotation: 0, origin: { x: 0, y: 0 } },
    backgroundImage: {
      source: { kind: 'embedded', dataUrl: 'data:image/png;base64,map' },
      name: 'Map', mediaType: 'image/png', width: 1000, height: 550
    }
  })));
  const before = store.getState().encounter;
  const { dialog, user } = await openSettings();
  const dropdown = dialog.getByRole('combobox', { name: 'Canvas aspect ratio' });
  await user.selectOptions(dropdown, dialog.getByRole('option', { name: 'Match background image size' }));
  const { width, height } = before.present.backgroundImage!;
  expect(dialog.getByLabelText('Requested canvas dimensions')).toHaveTextContent(`${width} × ${height}`);
  await user.click(dialog.getByRole('button', { name: 'Apply' }));

  const after = store.getState().encounter;
  expect(getGridCoverage(after.present)).toEqual({ x: 0, y: 0, width, height });
  expect(getBackgroundMediaFrame(after.present.backgroundImage, after.present.canvasSize)).toEqual({ x: 0, y: 0, width, height });
  expect(after.present.canvasSize).toEqual({ width: Math.ceil(width / 64) * 64, height: Math.ceil(height / 64) * 64 });
  expect(after.present.canvasSize.height).toBeGreaterThan(height);
  expect(after.past).toHaveLength(before.past.length + 1);
  expect(store.getState().encounterLog.entries.at(-1)?.message).not.toMatch(/Warning:.*Zoneless panel/);
  act(() => { store.dispatch(undoEncounterChange()); });
  expect(store.getState().encounter.present).toEqual(before.present);
  act(() => { store.dispatch(redoEncounterChange()); });
  expect(store.getState().encounter.present).toEqual(after.present);
});

it.each([false, true])('keeps native image size and relocates overflowing actors with snapping set to %s', async snapToGridEnabled => {
  localStorage.setItem(INTERFACE_PREFERENCES_STORAGE_KEY, JSON.stringify({ backgroundResizeOverflowBehavior: 'clamp' }));
  setup();
  const initial = store.getState().encounter.present;
  let encounter: EncounterState = {
    ...initial,
    grid: { ...initial.grid, visible: false },
    movementRules: { ...initial.movementRules, zoneLocked: false, snapToGrid: snapToGridEnabled },
    backgroundImage: {
      source: { kind: 'embedded' as const, dataUrl: 'data:image/png;base64,map' },
      name: 'Map', mediaType: 'image/png', width: 400, height: 128
    }
  };
  encounter = createActor(encounter, { id: 'inside', currentZoneId: 'zoneless' });
  encounter = createActor(encounter, { id: 'outside', currentZoneId: 'zoneless', name: 'Relocated actor' });
  encounter = createActor(encounter, { id: 'too-large', currentZoneId: 'zoneless', size: 'xLarge', name: 'Oversized actor' });
  encounter.actors.byId.inside.spatialPosition = { x: 288, y: 32 };
  encounter.actors.byId.outside.spatialPosition = { x: 672, y: 160 };
  encounter.actors.byId['too-large'].spatialPosition = { x: 800, y: 160 };
  act(() => store.dispatch(loadEncounterState(encounter)));

  const before = store.getState().encounter;
  const { dialog, user } = await openSettings();
  await user.selectOptions(dialog.getByRole('combobox', { name: 'Canvas aspect ratio' }), 'match-background');
  await user.click(dialog.getByRole('button', { name: 'Apply' }));
  const after = store.getState().encounter;
  expect(getGridCoverage(after.present)).toEqual({ x: 0, y: 0, width: 400, height: 128 });
  expect(after.present.actors.byId.inside.spatialPosition).toEqual({ x: 288, y: 32 });
  const moved = after.present.actors.byId.outside;
  expect(moved.spatialPosition).toBeDefined();
  expect(footprintFits(moved.spatialPosition!, spatialActorRadius(moved), after.present.canvasSize)).toBe(true);
  if (snapToGridEnabled) {
    expect(moved.spatialPosition).toEqual({ x: 352, y: 32 });
    expect(snapToGrid(resolveGridGeometry(after.present.grid), moved.spatialPosition!, moved.size)).toEqual(moved.spatialPosition);
  } else {
    expect(moved.spatialPosition).toEqual({ x: 280, y: 32 });
  }
  expect(after.present.actors.byId['too-large']).not.toHaveProperty('spatialPosition');
  expect(after.present.actors.byId['too-large'].currentZoneId).toBe('zoneless');
  const log = store.getState().encounterLog.entries.at(-1);
  expect(log).toMatchObject({ actionType: 'canvas.resize', kind: 'commit' });
  expect(log?.message).toMatch(/Warning: @"Oversized actor".*Zoneless panel.*could not fit/);
  expect(log?.message).not.toContain('Relocated actor');
  expect(after.past).toHaveLength(before.past.length + 1);
  act(() => { store.dispatch(undoEncounterChange()); });
  expect(store.getState().encounter.present).toEqual(before.present);
  act(() => { store.dispatch(redoEncounterChange()); });
  expect(store.getState().encounter.present).toEqual(after.present);
});

it('leaves the dialog open when the writer boundary rejects an apply', async () => {
  setup();
  const { dialog, user } = await openSettings();
  const before = store.getState().encounter;
  setPersistenceWritable(false);
  await user.click(dialog.getByRole('button', { name: 'Apply' }));
  expect(dialog.getByRole('alert')).toBeInTheDocument();
  expect(store.getState().encounter).toBe(before);
});

it.each([
  ['ADVISORY', 'settings'], ['STRICT', 'settings'], ['ADVISORY', 'Fill'], ['STRICT', 'Fill']
] as const)('uses %s validation when resizing through %s', async (mode, control) => {
  setup();
  const before = store.getState().encounter.present;
  act(() => { store.dispatch(loadEncounterState({ ...before, validationState: { ...before.validationState, mode } })); });
  const snapshot = store.getState().encounter;
  const { dialog, user } = control === 'settings'
    ? await openSettings()
    : { dialog: null, user: userEvent.setup() };
  if (!dialog) await user.click(screen.getByRole('button', { name: 'Background' }));
  const resizeMode = dialog ? 'aspect-ratio' : 'full';
  const validate = ZoneSizeValidator.validate;
  const report = vi.spyOn(ZoneSizeValidator, 'validate').mockImplementation((action, context) =>
    action.type === 'canvas.resize' && action.payload.mode === resizeMode
      ? { valid: false, messages: [{ code: 'test.resize', message: 'Invalid resize', severity: 'error' }] }
      : validate(action, context));
  try {
    await user.click(dialog?.getByRole('button', { name: 'Apply' }) ?? screen.getByRole('button', { name: 'Fill' }));
    expect(report.mock.calls.some(([action]) => action.type === 'canvas.resize' && action.payload.mode === resizeMode)).toBe(true);
    if (mode === 'STRICT') {
      if (dialog) expect(await dialog.findByRole('alert')).toBeInTheDocument();
      expect(store.getState().encounter).toBe(snapshot);
    } else {
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Background settings' })).not.toBeInTheDocument());
      expect(store.getState().encounter.past).toHaveLength(1);
    }
  } finally {
    report.mockRestore();
  }
});
