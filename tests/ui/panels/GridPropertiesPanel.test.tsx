import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '@tests/ui/renderApp';
import { createEncounterState } from '@core/encounter/createEncounterState';
import { store } from '@store/store';
import { loadEncounterState, undoEncounterChange, redoEncounterChange } from '@store/encounterSlice';
import { setActiveTool, startGridCalibration } from '@interaction/interactionState';
import { setPersistenceWritable } from '@store/persistenceWriteGuardMiddleware';
function setup() {
  renderApp();
  const state = createEncounterState({ id: 'properties-grid', name: 'Grid' });
  act(() => { store.dispatch(loadEncounterState(state)); store.dispatch(setActiveTool('grid')); });
  return state;
}
describe('Grid Properties appearance drafts', () => {
  afterEach(() => setPersistenceWritable(true));
  it('previews spectrum changes until the gesture ends, then supports undo/redo', async () => {
    const initial = setup();
    expect(screen.queryByLabelText('Cell size')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Apply' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Grid line color' }));
    const spectrum = screen.getByRole('slider', { name: 'Grid line color saturation and brightness' });
    for (let step = 0; step < 10; step++) fireEvent.keyDown(spectrum, { key: 'ArrowRight', shiftKey: true });
    await waitFor(() => expect(store.getState().interaction.gridAppearancePreview?.color).toBe('#800000'));
    expect(store.getState().encounter.present).toEqual(initial);
    expect(store.getState().encounter.past).toHaveLength(0);
    fireEvent.keyUp(spectrum, { key: 'ArrowRight' });
    await waitFor(() => expect(store.getState().encounter.present.grid.color).toBe('#800000'));
    expect(store.getState().interaction.gridAppearancePreview).toBeNull();
    expect(store.getState().encounter.past).toHaveLength(1);
    const saved = store.getState().encounter.present;
    expect(saved.canvasSize).toEqual(initial.canvasSize);
    act(() => store.dispatch(undoEncounterChange())); expect(store.getState().encounter.present).toEqual(initial);
    act(() => store.dispatch(redoEncounterChange())); expect(store.getState().encounter.present).toEqual(saved);
  });
  it('commits a swatch once and closes the palette on a second toggle click', async () => {
    setup(); const user = userEvent.setup();
    const opener = screen.getByRole('button', { name: 'Grid line color' });
    await user.click(opener);
    await user.click(screen.getByRole('button', { name: 'Grid line color #ef4444' }));
    await user.click(opener);
    expect(opener).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() => expect(store.getState().encounter.present.grid.color).toBe('#ef4444'));
    expect(store.getState().encounter.past).toHaveLength(1);
  });
  it('previews rapid opacity changes and commits one history entry on blur', async () => {
    const initial = setup(), field = screen.getByLabelText('Line opacity');
    for (const value of ['0.1', '0.2', '0.4', '0.6']) fireEvent.change(field, { target: { value } });
    await waitFor(() => expect(store.getState().interaction.gridAppearancePreview?.opacity).toBe(0.6));
    expect(store.getState().encounter.present).toEqual(initial);
    expect(store.getState().encounter.past).toHaveLength(0);
    fireEvent.pointerUp(field);
    expect(store.getState().encounter.past).toHaveLength(0);
    fireEvent.blur(field);
    await waitFor(() => expect(store.getState().encounter.present.grid.opacity).toBe(0.6));
    expect(store.getState().encounter.past).toHaveLength(1);
    act(() => store.dispatch(undoEncounterChange())); expect(store.getState().encounter.present).toEqual(initial);
    act(() => store.dispatch(redoEncounterChange())); expect(store.getState().encounter.present.grid.opacity).toBe(0.6);
  });
  it('serializes final color and opacity edits without losing either field', async () => {
    setup();
    const color = screen.getByRole('textbox', { name: 'Grid line color hex color' });
    fireEvent.change(color, { target: { value: '#ff0000' } });
    fireEvent.blur(color);
    const opacity = screen.getByLabelText('Line opacity');
    fireEvent.change(opacity, { target: { value: '0.2' } }); fireEvent.blur(opacity);
    await waitFor(() => expect(store.getState().encounter.present.grid).toMatchObject({ color: '#ff0000', opacity: 0.2 }));
    expect(store.getState().encounter.past).toHaveLength(2);
  });
  it('commits a blurred appearance field when switching tools', async () => {
    setup(); const user = userEvent.setup();
    await user.click(screen.getByLabelText('Line opacity'));
    fireEvent.change(screen.getByLabelText('Line opacity'), { target: { value: '0.2' } });
    await user.click(screen.getByRole('button', { name: 'Zone' }));
    await waitFor(() => expect(store.getState().encounter.present.grid.opacity).toBe(0.2));
    expect(store.getState().interaction.gridAppearancePreview).toBeNull();
  });
  it('changes geometry immediately and yields to alignment', async () => {
    setup();
    fireEvent.change(screen.getByLabelText('Grid type'), { target: { value: 'hex-flat' } });
    await waitFor(() => expect(store.getState().encounter.present.grid.type).toBe('hex-flat'));
    act(() => store.dispatch(startGridCalibration('hex-flat')));
    expect(screen.getByLabelText('Grid type')).toBeDisabled();
    expect(store.getState().interaction.gridAppearancePreview).toBeNull();
  });
  it('controls grid visibility and alignment from the properties header', async () => {
    const initial = setup();
    const panel = within(screen.getByRole('region', { name: 'Grid properties' }));
    const header = screen.getByRole('heading', { name: 'Properties', level: 2 }).closest('header');
    expect(header).not.toBeNull();
    const actions = within(header!);
    fireEvent.click(actions.getByRole('button', { name: 'Grid visibility' }));
    await waitFor(() => expect(store.getState().encounter.present.grid.visible).toBe(!initial.grid.visible));
    act(() => store.dispatch(undoEncounterChange()));
    expect(store.getState().encounter.present.grid.visible).toBe(initial.grid.visible);
    fireEvent.click(actions.getByRole('button', { name: 'Grid alignment' }));
    expect(store.getState().interaction.gridCalibrationActive).toBe(true);
    expect(panel.getByRole('switch', { name: 'Actor/ruler snapping' })).toBeDisabled();
    fireEvent.click(actions.getByRole('button', { name: 'Grid alignment' }));
    expect(store.getState().interaction.gridCalibrationActive).toBe(false);
  });
  it('applies snapping and token rule switches with their existing constraints', async () => {
    setup();
    const panel = within(screen.getByRole('region', { name: 'Grid properties' }));
    expect(panel.getByRole('switch', { name: 'Actor Overlap' })).toBeDisabled();
    expect(panel.getByRole('switch', { name: 'Actor Overlap' }).parentElement).toHaveAttribute('title', expect.stringContaining('Turn off Zone lock'));
    expect(panel.getByRole('switch', { name: 'Actor Trim' })).toBeDisabled();
    expect(panel.getByRole('switch', { name: 'Actor Trim' }).parentElement).toHaveAttribute('title', expect.stringContaining('Turn on actor/ruler snapping'));
    fireEvent.click(panel.getByRole('switch', { name: 'Actor/ruler snapping' }));
    await waitFor(() => expect(store.getState().encounter.present.movementRules.snapToGrid).toBe(true));
    fireEvent.click(panel.getByRole('switch', { name: 'Actor Trim' }));
    await waitFor(() => expect(store.getState().encounter.present.movementRules.trimTokens).toBe(true));
    fireEvent.click(panel.getByRole('switch', { name: 'Actor/ruler snapping' }));
    await waitFor(() => expect(store.getState().encounter.present.movementRules).toMatchObject({ snapToGrid: false, trimTokens: false }));
    act(() => store.dispatch(undoEncounterChange()));
    expect(store.getState().encounter.present.movementRules).toMatchObject({ snapToGrid: true, trimTokens: true });
    fireEvent.click(panel.getByRole('switch', { name: 'Zone snapping' }));
    await waitFor(() => expect(store.getState().encounter.present.movementRules.snapZoneVertices).toBe(true));
  });
  it('enforces the writer boundary for preview and commit', async () => {
    const initial = setup();
    act(() => setPersistenceWritable(false));
    fireEvent.change(screen.getByLabelText('Line opacity'), { target: { value: '0.2' } });
    fireEvent.blur(screen.getByLabelText('Line opacity'));
    await act(async () => {});
    expect(store.getState().encounter.present).toEqual(initial);
  });
});
