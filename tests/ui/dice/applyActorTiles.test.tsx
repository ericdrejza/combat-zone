import { Provider } from "react-redux";
import { fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { store } from "@store/store";
import { loadEncounterState, sendChatMessage, undoEncounterChange, redoEncounterChange } from "@store/encounterSlice";
import { act } from "@testing-library/react";
import { setPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import { diceEncounter } from "@tests/core/dice/fixtures";
import { evaluateDice } from "@core/dice/evaluate";
import { LogPanel } from "@ui/panels/LogPanel";
import { REPEAT_DELAY_MS, REPEAT_INTERVAL_MS } from "@ui/controls/RepeatButton";
const token = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==';
beforeEach(() => {
  setPersistenceWritable(true);
  const state = diceEncounter();
  state.actors.byId.a.layoutGroup = 'neutral';
  state.actors.byId.b.layoutGroup = 'enemy'; delete state.actors.byId.b.hitPoints;
  state.actors.byId.c.layoutGroup = 'hero'; state.actors.byId.c.image = { kind: 'embedded', dataUrl: token };
  store.dispatch(loadEncounterState(state));
  store.dispatch(sendChatMessage({ id: 'roll', timestamp: 1, sender: { id: 'gm', name: 'GM', color: null }, message: '/r 8', rolls: [evaluateDice('8')] }));
});
function setup(kind = 'Damage') {
  render(<Provider store={store}><LogPanel /></Provider>);
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`Apply ${kind}`, 'i') }));
  return screen.getByRole('dialog', { name: new RegExp(`Apply ${kind}`, 'i') });
}
it.each(['Damage', 'Healing'])('uses a grouping toggle and token selections in the %s dialog', kind => {
  const dialog = setup(kind); const group = within(dialog).getByRole('button', { name: 'Group by faction' });
  expect(group).toHaveAttribute('aria-pressed', 'true');
  expect(within(dialog).getAllByRole('checkbox').map(el => el.getAttribute('aria-label'))).toEqual(['Scout', 'Guard', 'Goblin Chief']);
  expect(within(dialog).getByRole('img', { name: 'Scout token' }).querySelector('image')).toHaveAttribute('href', token);
  fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Scout' }));
  expect(within(dialog).getByRole('checkbox', { name: 'Scout' })).toBeChecked();
  fireEvent.click(group);
  expect(group).toHaveAttribute('aria-pressed', 'false');
  expect(within(dialog).getAllByRole('checkbox').map(el => el.getAttribute('aria-label'))).toEqual(['Goblin Chief', 'Guard', 'Scout']);
  expect(within(dialog).getByRole('checkbox', { name: 'Scout' })).toBeChecked();
});
it('uses disabled actor tiles and a tooltip rather than static missing-HP text', () => {
  const dialog = setup(); const actor = within(dialog).getByRole('checkbox', { name: 'Guard' });
  expect(actor).toBeDisabled(); expect(actor).toHaveAttribute('title', 'No hit points configured');
  expect(within(dialog).queryByText('No hit points configured')).not.toBeInTheDocument();
  fireEvent.click(actor); expect(actor).not.toBeChecked();
  expect(within(dialog).getByRole('button', { name: /Apply damage/i })).toBeDisabled();
});
it('preserves amount drafts across regrouping and applies them with undo/redo', async () => {
  const dialog = setup();
  fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Scout' }));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Edit amount for Scout' }));
  fireEvent.change(within(dialog).getByRole('spinbutton', { name: 'Amount for Scout' }), { target: { value: '5' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Group by faction' }));
  expect(within(dialog).getByRole('spinbutton', { name: 'Amount for Scout' })).toHaveValue(5);
  fireEvent.click(within(dialog).getByRole('button', { name: /Apply damage/i }));
  await waitFor(() => expect(store.getState().encounter.present.actors.byId.c.hitPoints!.current).toBe(15));
  act(() => store.dispatch(undoEncounterChange())); expect(store.getState().encounter.present.actors.byId.c.hitPoints!.current).toBe(20);
  act(() => store.dispatch(redoEncounterChange())); expect(store.getState().encounter.present.actors.byId.c.hitPoints!.current).toBe(15);
});
it('allows selecting token tiles with the keyboard', async () => {
  const user = userEvent.setup(); const dialog = setup();
  within(dialog).getByRole('checkbox', { name: 'Scout' }).focus();
  await user.keyboard(' ');
  expect(within(dialog).getByRole('checkbox', { name: 'Scout' })).toBeChecked();
});

it('marks only actors with a receipt for this result and clears the marker on undo', async () => {
  const dialog = setup();
  fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Scout' }));
  fireEvent.click(within(dialog).getByRole('button', { name: /Apply damage/i }));
  fireEvent.click(await within(dialog).findByRole('button', { name: 'Close' }));
  expect(screen.getByText('Applied to 1 target')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Apply damage/i }));
  const again = screen.getByRole('dialog', { name: /Apply damage/i });
  const scout = within(again).getByRole('checkbox', { name: 'Scout' });
  expect(within(scout).getByLabelText('This actor has already applied this effect')).toBeInTheDocument();
  expect(within(within(again).getByRole('checkbox', { name: 'Goblin Chief' })).queryByLabelText('This actor has already applied this effect')).not.toBeInTheDocument();
  act(() => store.dispatch(undoEncounterChange()));
  expect(screen.queryByText('Applied to 1 target')).not.toBeInTheDocument();
  expect(within(scout).queryByLabelText('This actor has already applied this effect')).not.toBeInTheDocument();
});
it('increments, decrements, halves and doubles a draft, retaining it when editing closes', () => {
  const dialog = setup();
  fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Scout' }));
  const edit = within(dialog).getByRole('button', { name: 'Edit amount for Scout' });
  fireEvent.click(edit);
  const input = within(dialog).getByRole('spinbutton', { name: 'Amount for Scout' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Increase amount for Scout' })); expect(input).toHaveValue(9);
  fireEvent.click(within(dialog).getByRole('button', { name: '/2' })); expect(input).toHaveValue(4);
  fireEvent.click(within(dialog).getByRole('button', { name: '×2' })); expect(input).toHaveValue(8);
  fireEvent.click(within(dialog).getByRole('button', { name: 'Decrease amount for Scout' })); expect(input).toHaveValue(7);
  fireEvent.click(edit); expect(input).not.toBeInTheDocument();
  fireEvent.click(edit); expect(within(dialog).getByRole('spinbutton', { name: 'Amount for Scout' })).toHaveValue(7);
});

it.each(['Damage', 'Healing'])('repeats only the increment and decrement controls in the %s dialog', kind => {
  vi.useFakeTimers();
  try {
    const dialog = within(setup(kind));
    fireEvent.click(dialog.getByRole('checkbox', { name: 'Scout' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Edit amount for Scout' }));
    const input = dialog.getByRole('spinbutton', { name: 'Amount for Scout' });
    const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));
    for (const [name, expected] of [['Increase amount for Scout', 11], ['Decrease amount for Scout', 8]] as const) {
      const button = dialog.getByRole('button', { name });
      fireEvent.pointerDown(button, { button: 0, pointerId: 1 });
      advance(REPEAT_DELAY_MS);
      advance(REPEAT_INTERVAL_MS);
      fireEvent.pointerUp(button, { pointerId: 1 });
      fireEvent.click(button, { detail: 1 });
      advance(REPEAT_INTERVAL_MS * 3);
      expect(input).toHaveValue(expected);
    }
    for (const [name, before, after] of [['/2', 8, 4], ['×2', 4, 8]] as const) {
      const button = dialog.getByRole('button', { name });
      fireEvent.pointerDown(button, { button: 0, pointerId: 2 });
      advance(REPEAT_DELAY_MS + REPEAT_INTERVAL_MS * 3);
      expect(input).toHaveValue(before);
      fireEvent.pointerUp(button, { pointerId: 2 });
      fireEvent.click(button, { detail: 1 });
      expect(input).toHaveValue(after);
    }
    expect(store.getState().encounter.present.actors.byId.c.hitPoints?.current).toBe(20);
  } finally { vi.useRealTimers(); }
});

it.each(['Damage', 'Healing'])('reverts only the edited %s amount and hides the revert control at the original value', kind => {
  const dialog = setup(kind);
  const view = within(dialog);
  for (const name of ['Scout', 'Goblin Chief']) fireEvent.click(view.getByRole('checkbox', { name }));
  expect(view.queryByRole('button', { name: 'Revert amount for Scout' })).not.toBeInTheDocument();
  fireEvent.click(view.getByRole('button', { name: 'Edit amount for Scout' }));
  fireEvent.change(view.getByRole('spinbutton', { name: 'Amount for Scout' }), { target: { value: '5' } });
  fireEvent.click(view.getByRole('button', { name: 'Edit amount for Goblin Chief' }));
  fireEvent.change(view.getByRole('spinbutton', { name: 'Amount for Goblin Chief' }), { target: { value: '3' } });
  fireEvent.click(view.getByRole('button', { name: 'Revert amount for Scout' }));
  expect(view.queryByRole('button', { name: 'Revert amount for Scout' })).not.toBeInTheDocument();
  expect(view.getByRole('spinbutton', { name: 'Amount for Goblin Chief' })).toHaveValue(3);
  fireEvent.click(view.getByRole('button', { name: 'Edit amount for Scout' }));
  expect(view.getByRole('spinbutton', { name: 'Amount for Scout' })).toHaveValue(8);
});

it.each(['Damage', 'Healing'])('completes %s at the health limit and displays the current health', async kind => {
  const state = diceEncounter();
  state.actors.byId.c.hitPoints!.current = kind === 'Damage' ? 0 : state.actors.byId.c.hitPoints!.maximum;
  store.dispatch(loadEncounterState(state));
  store.dispatch(sendChatMessage({ id: 'roll', timestamp: 1, sender: { id: 'gm', name: 'GM', color: null }, message: '/r 8', rolls: [evaluateDice('8')] }));
  const dialog = within(setup(kind));
  fireEvent.click(dialog.getByRole('checkbox', { name: 'Scout' }));
  fireEvent.click(dialog.getByRole('button', { name: new RegExp(`Apply ${kind}`, 'i') }));
  const close = await dialog.findByRole('button', { name: 'Close' });
  expect(dialog.getByRole('status')).toHaveTextContent(`${kind} applied`);
  expect(dialog.queryByRole('button', { name: 'Defer' })).not.toBeInTheDocument();
  expect(dialog.getByRole('progressbar', { name: 'Scout health' })).toHaveAttribute('aria-valuetext', `${state.actors.byId.c.hitPoints!.current} / ${state.actors.byId.c.hitPoints!.maximum}`);
  expect(store.getState().encounter.present.rollApplications.allIds).toHaveLength(1);
  fireEvent.click(close);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  act(() => store.dispatch(undoEncounterChange()));
  expect(store.getState().encounter.present.rollApplications.allIds).toHaveLength(0);
  act(() => store.dispatch(redoEncounterChange()));
  expect(store.getState().encounter.present.rollApplications.allIds).toHaveLength(1);
});

it.each(['Damage', 'Healing'])('clamps negative %s amounts to zero and completes a zero application', async kind => {
  const dialog = within(setup(kind));
  fireEvent.click(dialog.getByRole('checkbox', { name: 'Scout' }));
  fireEvent.click(dialog.getByRole('button', { name: 'Edit amount for Scout' }));
  const input = dialog.getByRole('spinbutton', { name: 'Amount for Scout' });
  const decrease = dialog.getByRole('button', { name: 'Decrease amount for Scout' });
  fireEvent.change(input, { target: { value: '1' } });
  fireEvent.click(decrease);
  expect(input).toHaveValue(0);
  expect(decrease).toBeDisabled();
  fireEvent.click(decrease);
  fireEvent.change(input, { target: { value: '-5' } });
  expect(input).toHaveValue(0);
  fireEvent.click(dialog.getByRole('button', { name: '/2' }));
  expect(input).toHaveValue(0);
  expect(dialog.queryByRole('alert')).not.toBeInTheDocument();
  fireEvent.click(dialog.getByRole('button', { name: new RegExp(`Apply ${kind}`, 'i') }));
  await dialog.findByRole('button', { name: 'Close' });
  const state = store.getState().encounter.present;
  expect(state.actors.byId.c.hitPoints!.current).toBe(20);
  expect(state.rollApplications.byId[state.rollApplications.allIds[0]]).toMatchObject({ actorId: 'c', amount: 0 });
  act(() => store.dispatch(undoEncounterChange()));
  expect(store.getState().encounter.present.rollApplications.allIds).toHaveLength(0);
  act(() => store.dispatch(redoEncounterChange()));
  expect(store.getState().encounter.present.rollApplications).toEqual(state.rollApplications);
});

it('uses zero as the starting amount for a negative roll total', () => {
  store.dispatch(loadEncounterState(diceEncounter()));
  store.dispatch(sendChatMessage({ id: 'negative', timestamp: 1, sender: { id: 'gm', name: 'GM', color: null }, message: '/r 1-5', rolls: [evaluateDice('1-5')] }));
  const dialog = within(setup());
  fireEvent.click(dialog.getByRole('checkbox', { name: 'Scout' }));
  fireEvent.click(dialog.getByRole('button', { name: 'Edit amount for Scout' }));
  expect(dialog.getByRole('spinbutton', { name: 'Amount for Scout' })).toHaveValue(0);
  expect(dialog.getByRole('button', { name: /Apply damage/i })).toBeEnabled();
});
