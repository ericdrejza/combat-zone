import { createActor } from "@entities/actor/actorMutations";
import userEvent from "@testing-library/user-event";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Provider } from "react-redux";
import { beforeEach, expect, it, vi } from "vitest";
import { diceEncounter } from "@tests/core/dice/fixtures";
import { evaluateDice } from "@core/dice/evaluate";
import { rollFormulas, rerollDie } from "@core/dice/workerClient";
import { rerollIndividualDie } from "@core/dice/individualReroll";
import { store } from "@store/store";
import { loadEncounterState } from "@store/encounterSlice";
import { setPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import { LogPanel } from "@ui/panels/LogPanel";
import { RollResolutionHost } from "@ui/dice/RollResolutionHost";
import { DICE_RESULT_DETAILS_KEY, saveResultDetailsView } from "@ui/dice/dicePreferences";
import type { CheckRollSetting } from "@core/dice/types";
vi.mock("@core/dice/workerClient", () => ({ rollFormulas: vi.fn(), rerollDie: vi.fn() }));
const mockRoll = vi.mocked(rollFormulas);
const message = '@"Goblin Chief"/Slash -> [@Guard, @Scout]';
function last() { const messages = store.getState().encounter.present.chatMessages; return messages.byId[messages.allIds.at(-1)!]; }
function setup(mode: CheckRollSetting, text = message, targetCount = 0, host = false) {
  let state = diceEncounter();
  for (let index = 0; index < targetCount; index++) state = createActor(state, { id: `target${index}`, name: `Target${index}`, currentZoneId: "zoneless" }); state.actors.byId.a.rollables!.byId.slash.checkRollMode = mode;
  store.dispatch(loadEncounterState(state)); render(<Provider store={store}>{host ? <RollResolutionHost /> : null}<LogPanel /></Provider>);
  fireEvent.change(screen.getByRole('textbox', { name: 'Chat message' }), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
}
beforeEach(() => {
  localStorage.removeItem(DICE_RESULT_DETAILS_KEY);
  setPersistenceWritable(true); mockRoll.mockReset();
  mockRoll.mockImplementation(async formulas => formulas.map((formula, index) => evaluateDice(formula, () => index ? .1 : .5)));
  vi.mocked(rerollDie).mockImplementation(async (result, index, _signal, restoreIndex) => rerollIndividualDie(result, index, () => .9, undefined, restoreIndex));
});
it('focuses Success on opening so Enter resolves a successful single-target check', async () => {
  const user = userEvent.setup();
  setup('shared', '@"Goblin Chief"/Slash -> @Guard');
  const dialog = await screen.findByRole('dialog', { name: 'Check result: 16' });
  expect(within(dialog).getByRole('button', { name: 'Success' })).toHaveFocus();
  await user.keyboard('{Enter}');
  await waitFor(() => expect(last().invocation?.phase).toBe('resolved'));
  expect(last().invocation?.decisions).toEqual({ b: 'hit' });
  expect(last().rolls?.map(result => result.role)).toEqual(['check', 'effect']);
});
it.each(['shared', 'perTarget'] as const)('focuses the first Success button for %s checks, including on reopening', async mode => {
  setup(mode);
  const dialog = await screen.findByRole('dialog', { name: mode === 'shared' ? 'Check result: 16' : 'Check results' });
  expect(within(dialog).getAllByRole('button', { name: 'Success' })[0]).toHaveFocus();
  expect(within(dialog).getByRole('img', { name: 'Guard token' })).toBeInTheDocument();
  expect(within(dialog).getByRole('img', { name: 'Scout token' })).toBeInTheDocument();
  fireEvent.keyDown(dialog, { key: 'Escape' });
  fireEvent.click(screen.getByRole('button', { name: 'Resolve Success / Failure' }));
  expect(within(screen.getByRole('dialog')).getAllByRole('button', { name: 'Success' })[0]).toHaveFocus();
  expect(last().invocation?.decisions).toEqual({});
});
it('rolls per target, resumes partial decisions, and applies a single effect to successful targets', async () => {
  setup('perTarget');
  let dialog = await screen.findByRole('dialog', { name: 'Check results' });
  expect(mockRoll.mock.calls[0][0]).toEqual(['d20+5', 'd20+5']);
  expect(last().rolls?.map(result => [result.targetId, result.node.value])).toEqual([['b', 16], ['c', 8]]);
  fireEvent.click(within(dialog).getAllByRole('button', { name: 'Success' })[0]);
  fireEvent.keyDown(dialog, { key: 'Escape' });
  expect(screen.queryByText('· Success')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Resolve Success / Failure' }));
  dialog = screen.getByRole('dialog', { name: 'Check results' });
  expect(within(dialog).getAllByRole('button', { name: 'Success' })[0]).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(within(dialog).getAllByRole('button', { name: 'Failure' })[1]);
  fireEvent.click(within(dialog).getByRole('button', { name: 'Resolve effect' }));
  await waitFor(() => expect(last().invocation?.phase).toBe('resolved'));
  expect(last().rolls?.map(result => result.role)).toEqual(['check', 'check', 'effect']);
  expect(screen.getByText('· Success')).toBeInTheDocument(); expect(screen.getByText('· Failure')).toBeInTheDocument();
  const effect = within(screen.getByRole('dialog', { name: 'Effect result: 11' }));
  expect(effect.getByRole('img', { name: 'Guard token' })).toBeInTheDocument();
  expect(effect.queryByRole('img', { name: 'Scout token' })).not.toBeInTheDocument();
  fireEvent.click(effect.getByRole('button', { name: /Apply damage/i }));
  const apply = screen.getByRole('dialog', { name: /Apply damage/i });
  expect(within(apply).getByRole('checkbox', { name: 'Guard' })).toBeChecked();
  expect(within(apply).queryByRole('checkbox', { name: 'Scout' })).not.toBeInTheDocument();
  expect(within(apply).queryByRole('checkbox', { name: 'Goblin Chief' })).not.toBeInTheDocument();
});
it.each(['shared', 'perTarget'] as const)('Ask me chooses %s without publishing or rolling before selection', async mode => {
  setup('ask');
  const prompt = await screen.findByRole('dialog', { name: 'Check roll' });
  fireEvent.click(prompt.parentElement!);
  expect(screen.getByRole('dialog', { name: 'Check roll' })).toBe(prompt);
  expect(mockRoll).not.toHaveBeenCalled(); expect(last()).toBeUndefined();
  fireEvent.click(within(prompt).getByRole('button', { name: mode === 'shared' ? 'One check for all targets' : 'One check per target' }));
  await waitFor(() => expect(last()?.invocation?.checkRollMode).toBe(mode));
  expect(last().rolls).toHaveLength(mode === 'shared' ? 1 : 2);
  expect(last().invocation?.rollable.checkRollMode).toBe('ask');
});
it('cancels Ask me without changing the draft, launching audio, or sending', async () => {
  const audio = vi.fn(); window.addEventListener('combat-zone:audio-trigger', audio);
  try {
    setup('ask'); const prompt = await screen.findByRole('dialog', { name: 'Check roll' });
    fireEvent.click(within(prompt).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Chat message' })).toBeEnabled());
    expect(screen.getByRole('textbox', { name: 'Chat message' })).toHaveValue(message);
    expect(last()).toBeUndefined(); expect(mockRoll).not.toHaveBeenCalled(); expect(audio).not.toHaveBeenCalled();
  } finally { window.removeEventListener('combat-zone:audio-trigger', audio); }
});
it.each(['', ' -> @Guard'])('skips Ask me for zero or one target (%s)', async target => {
  setup('ask', '@"Goblin Chief"/Slash' + target);
  await screen.findByRole('dialog', { name: 'Check result: 16' });
  expect(last().rolls).toHaveLength(1); expect(last().invocation?.checkRollMode).toBe('shared');
  expect(screen.queryByRole('dialog', { name: 'Check roll' })).not.toBeInTheDocument();
});
it('aborts an open choice when the encounter session changes', async () => {
  setup('ask'); await screen.findByRole('dialog', { name: 'Check roll' });
  act(() => store.dispatch(loadEncounterState(diceEncounter())));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Check roll' })).not.toBeInTheDocument());
  expect(mockRoll).not.toHaveBeenCalled(); expect(last()).toBeUndefined();
});
it.each([['Success', 'Success'], ['Failure', 'Failure'], ['Mixed', 'Mixed']] as const)('shows shared %s after resolution', async (outcome, expected) => {
  setup('shared'); const dialog = await screen.findByRole('dialog', { name: 'Check result: 16' });
  fireEvent.click(within(dialog).getAllByRole('button', { name: outcome === 'Failure' ? 'Failure' : 'Success' })[0]);
  fireEvent.click(within(dialog).getAllByRole('button', { name: outcome === 'Success' ? 'Success' : 'Failure' })[1]);
  fireEvent.click(within(dialog).getByRole('button', { name: 'Resolve effect' }));
  await waitFor(() => expect(last().invocation?.phase).toBe('resolved'));
  expect(screen.getByText(`· ${expected}`)).toBeInTheDocument();
  expect(mockRoll).toHaveBeenCalledTimes(outcome === 'Failure' ? 1 : 2);
});
it('publishes no partial per-target results on engine failure and preserves the draft', async () => {
  mockRoll.mockRejectedValue(new Error('Roll exceeded its time budget.'));
  setup('perTarget'); await screen.findByRole('alert');
  expect(last()).toBeUndefined(); expect(screen.getByRole('textbox', { name: 'Chat message' })).toHaveValue(message);
});
it('rerolls against the current check mode and asks again when configured', async () => {
  setup('shared'); const dialog = await screen.findByRole('dialog', { name: 'Check result: 16' });
  fireEvent.keyDown(dialog, { key: 'Escape' });
  const state = structuredClone(store.getState().encounter.present);
  state.actors.byId.a.rollables!.byId.slash.checkRollMode = 'ask';
  act(() => store.dispatch(loadEncounterState(state)));
  fireEvent.click(screen.getByRole('button', { name: 'Roll again' }));
  const prompt = await screen.findByRole('dialog', { name: 'Check roll' });
  expect(store.getState().encounter.present.chatMessages.allIds).toHaveLength(1);
  fireEvent.click(within(prompt).getByRole('button', { name: 'One check per target' }));
  await waitFor(() => expect(store.getState().encounter.present.chatMessages.allIds).toHaveLength(2));
  expect(last().invocation?.checkRollMode).toBe('perTarget'); expect(last().rolls).toHaveLength(2);
});
it('does not publish after writer access is lost while choosing', async () => {
  setup('ask'); const dialog = await screen.findByRole('dialog', { name: 'Check roll' });
  try {
    setPersistenceWritable(false);
    fireEvent.click(within(dialog).getByRole('button', { name: 'One check per target' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(mockRoll).not.toHaveBeenCalled(); expect(last()).toBeUndefined();
  } finally { setPersistenceWritable(true); }
});

it('rejects 21 per-target checks before rolling, retaining the entire draft', async () => {
  const text = '@"Goblin Chief"/Slash -> [' + Array.from({ length: 21 }, (_, index) => `@Target${index}`).join(', ') + ']';
  setup('perTarget', text, 21);
  expect(await screen.findByRole('alert')).toHaveTextContent('20 targets');
  expect(mockRoll).not.toHaveBeenCalled(); expect(last()).toBeUndefined();
  expect(screen.getByRole('textbox', { name: 'Chat message' })).toHaveValue(text);
});

it.each([false, true])('rerolls the current check in place without adding a chat message (host: %s)', async host => {
  setup('shared', '@"Goblin Chief"/Slash', 0, host);
  const dialog = await screen.findByRole('dialog', { name: 'Check result: 16' });
  const original = last();
  mockRoll.mockImplementationOnce(async formulas => formulas.map(formula => evaluateDice(formula, () => .1)));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Reroll' }));
  await waitFor(() => expect(last().rolls?.[0].node.value).toBe(8));
  expect(last().id).toBe(original.id);
  expect(store.getState().encounter.present.chatMessages.allIds).toHaveLength(1);
  expect(screen.getByRole('dialog', { name: 'Check result: 8' })).toBe(dialog);
});

it('switches between the check formula and its rolled terms without rolling again', async () => {
  saveResultDetailsView('formula');
  setup('shared', '@"Goblin Chief"/Slash');
  const dialog = await screen.findByRole('dialog', { name: 'Check result: 16' });
  const view = within(dialog);
  const toggle = view.getByRole('switch', { name: 'Empirical view' });
  expect(view.getByText('d20+5')).toBeInTheDocument();
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-checked', 'true');
  expect(view.getByRole('button', { name: /d20: 11, kept.*click to reroll/i })).toBeInTheDocument();
  expect(view.getByText('5', { exact: true })).toBeInTheDocument();
  fireEvent.click(view.getByRole('button', { name: 'Formula view' }));
  expect(toggle).toHaveAttribute('aria-checked', 'false');
  expect(view.getByText('d20+5')).toBeInTheDocument();
  fireEvent.click(view.getByRole('button', { name: 'Empirical view' }));
  expect(toggle).toHaveAttribute('aria-checked', 'true');
  expect(view.getByRole('button', { name: /d20: 11, kept.*click to reroll/i })).toBeInTheDocument();
  expect(mockRoll).toHaveBeenCalledTimes(1);
});

it.each([false, true])('defers the original check and resolves the new check in the same dialog (host: %s)', async host => {
  setup('shared', '@"Goblin Chief"/Slash', 0, host);
  const dialog = await screen.findByRole('dialog', { name: 'Check result: 16' });
  const original = last();
  mockRoll.mockImplementationOnce(async formulas => formulas.map(formula => evaluateDice(formula, () => .1)));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Defer and roll again' }));
  await waitFor(() => expect(last().id).not.toBe(original.id));
  expect(screen.getByRole('dialog', { name: 'Check result: 8' })).toBe(dialog);
  expect(store.getState().encounter.present.chatMessages.byId[original.id]).toEqual(original);
  fireEvent.click(within(dialog).getByRole('button', { name: 'Failure' }));
  await waitFor(() => expect(last().invocation?.phase).toBe('resolved'));
  expect(store.getState().encounter.present.chatMessages.byId[original.id]).toEqual(original);
});

it.each([false, true])('defer controls retain a targeted pending check when reopened (host: %s)', async host => {
  setup('perTarget', message, 0, host);
  let dialog = await screen.findByRole('dialog', { name: 'Check results' });
  fireEvent.click(within(dialog).getAllByRole('button', { name: 'Success' })[0]);
  const saved = last();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Defer' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Resolve Success / Failure' }));
  dialog = screen.getByRole('dialog', { name: 'Check results' });
  const defer = within(dialog).getByRole('group', { name: 'Defer' });
  expect(within(defer).getByRole('button', { name: 'Defer and roll again' })).toBeEnabled();
  expect(within(dialog).getAllByRole('button', { name: 'Success' })[0]).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(within(defer).getByRole('button', { name: 'Defer' }));
  expect(last()).toEqual(saved);
  expect(mockRoll).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Resolve Success / Failure' }));
  dialog = screen.getByRole('dialog', { name: 'Check results' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Defer and roll again' }));
  await waitFor(() => expect(last().id).not.toBe(saved.id));
  expect(store.getState().encounter.present.chatMessages.byId[saved.id]).toEqual(saved);
  expect(last().invocation?.decisions).toEqual({});
  expect(screen.getByRole('dialog', { name: 'Check results' })).toBe(dialog);
});

it('defers a targeted check and rolls a new independent check for each target', async () => {
  setup('perTarget');
  const dialog = await screen.findByRole('dialog', { name: 'Check results' });
  const saved = last();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Defer and roll again' }));
  await waitFor(() => expect(last().id).not.toBe(saved.id));
  expect(last().rolls?.map(result => result.targetId)).toEqual(['b', 'c']);
  expect(last().invocation?.decisions).toEqual({});
  expect(store.getState().encounter.present.chatMessages.byId[saved.id]).toEqual(saved);
  expect(screen.getByRole('dialog', { name: 'Check results' })).toBe(dialog);
});

it.each([false, true])('shows the effect result and rerolls only the effect (host: %s)', async host => {
  setup('shared', '@"Goblin Chief"/Slash', 0, host);
  const check = await screen.findByRole('dialog', { name: 'Check result: 16' });
  expect(within(check).getByRole('switch', { name: 'Empirical view' })).toHaveAttribute('aria-checked', 'true');
  const checkRoll = last().rolls![0];
  fireEvent.click(within(check).getByRole('button', { name: 'Success' }));
  const effect = await screen.findByRole('dialog', { name: 'Effect result: 11' });
  expect(within(effect).getByRole('switch', { name: 'Empirical view' })).toHaveAttribute('aria-checked', 'true');
  expect(within(effect).queryByRole('button', { name: 'Success' })).not.toBeInTheDocument();
  mockRoll.mockImplementationOnce(async formulas => formulas.map(formula => evaluateDice(formula, () => .1)));
  fireEvent.click(within(effect).getByRole('button', { name: 'Reroll' }));
  await waitFor(() => expect(last().rolls?.[1].node.value).toBe(5));
  expect(screen.getByRole('dialog', { name: 'Effect result: 5' })).toBe(effect);
  expect(last().rolls?.[0]).toEqual(checkRoll);
  expect(last().invocation?.decisions).toEqual({ untargeted: 'hit' });
  expect(within(effect).queryByRole('button', { name: 'Close dialog' })).not.toBeInTheDocument();
  fireEvent.click(within(effect).getByRole('button', { name: 'Defer' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('uses the saved Formula preference for an edited effect result', async () => {
  saveResultDetailsView('formula');
  setup('shared', '@"Goblin Chief"/Slash');
  const check = await screen.findByRole('dialog', { name: 'Check result: 16' });
  expect(within(check).getByText('d20+5')).toBeInTheDocument();
  fireEvent.click(within(check).getByRole('button', { name: 'Edit effect roll for Check' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Effect roll' }), { target: { value: 'd4' } });
  fireEvent.click(screen.getByRole('button', { name: 'Roll' }));
  const effect = await screen.findByRole('dialog', { name: 'Effect result: 3' });
  expect(within(effect).getByText('d4')).toBeInTheDocument();
  expect(within(effect).getByRole('switch', { name: 'Empirical view' })).toHaveAttribute('aria-checked', 'false');
  fireEvent.click(within(effect).getByRole('button', { name: 'Reroll' }));
  await waitFor(() => expect(mockRoll).toHaveBeenCalledTimes(3));
  expect(mockRoll.mock.calls[2][0]).toEqual(['d4']);
});

it('does not show an effect result for a failed check', async () => {
  setup('shared', '@"Goblin Chief"/Slash');
  const check = await screen.findByRole('dialog', { name: 'Check result: 16' });
  fireEvent.click(within(check).getByRole('button', { name: 'Failure' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(last().rolls).toHaveLength(1);
  expect(mockRoll).toHaveBeenCalledTimes(1);
});

it.each(['shared', 'perTarget'] as const)('advances to the same decision in the next row and supports horizontal keyboard navigation (%s)', async mode => {
  const user = userEvent.setup();
  setup(mode);
  const dialog = await screen.findByRole('dialog', { name: mode === 'shared' ? 'Check result: 16' : 'Check results' });
  const successes = within(dialog).getAllByRole('button', { name: 'Success' });
  const failures = within(dialog).getAllByRole('button', { name: 'Failure' });
  if (mode === 'shared') {
    await user.keyboard('{Enter}');
    expect(successes[1]).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(failures[1]).toHaveFocus();
  } else {
    await user.keyboard('{ArrowLeft}');
    expect(failures[0]).toHaveFocus();
    await user.keyboard(' ');
    expect(failures[1]).toHaveFocus();
  }
  await user.keyboard('{ArrowRight}');
  expect(successes[1]).toHaveFocus();
  await user.keyboard('{ArrowRight}');
  expect(within(dialog).getByRole('button', { name: 'Edit effect roll for Scout' })).toHaveFocus();
  await user.keyboard('{ArrowLeft}{Enter}');
  expect(last().invocation?.decisions).toEqual({ b: mode === 'shared' ? 'hit' : 'miss', c: 'hit' });
  expect(within(dialog).getByRole('button', { name: 'Resolve effect' })).toHaveFocus();
});

it('shows the shared check formula and empirical terms for each independent check', async () => {
  setup('perTarget');
  const dialog = within(await screen.findByRole('dialog', { name: 'Check results' }));
  expect(dialog.getByText('d20+5')).toBeInTheDocument();
  expect(dialog.getByRole('button', { name: /d20: 11, kept.*click to reroll/i })).toBeInTheDocument();
  expect(dialog.getByRole('button', { name: /d20: 3, kept.*click to reroll/i })).toBeInTheDocument();
});

it('rerolls one independent check die and clears only that target decision', async () => {
  setup('perTarget');
  const dialog = within(await screen.findByRole('dialog', { name: 'Check results' }));
  dialog.getAllByRole('button', { name: 'Success' }).forEach(button => fireEvent.click(button));
  const previous = last().rolls!;
  fireEvent.click(dialog.getByRole('button', { name: /d20: 11, kept.*click to reroll/i }));
  await waitFor(() => expect(last().rolls![0].node.value).toBe(24));
  expect(last().rolls![1]).toEqual(previous[1]);
  expect(last().invocation?.decisions).toEqual({ c: 'hit' });
  expect(dialog.getAllByRole('button', { name: 'Success' })[0]).toHaveAttribute('aria-pressed', 'false');
});

it('focuses Resolve effect when the last outstanding target is committed out of order', async () => {
  const user = userEvent.setup();
  setup('perTarget');
  const dialog = within(await screen.findByRole('dialog', { name: 'Check results' }));
  const successes = dialog.getAllByRole('button', { name: 'Success' });
  successes[1].focus();
  await user.keyboard(' ');
  expect(dialog.getByRole('button', { name: 'Resolve effect' })).toBeDisabled();
  successes[0].focus();
  await user.keyboard(' ');
  expect(dialog.getByRole('button', { name: 'Resolve effect' })).toHaveFocus();
  await user.keyboard('{Enter}');
  await screen.findByRole('dialog', { name: 'Effect result: 11' });
});
