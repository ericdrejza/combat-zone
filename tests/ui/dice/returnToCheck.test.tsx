import { fireEvent, render, screen, within } from "@testing-library/react";
import { Provider } from "react-redux";
import { beforeEach, expect, it, vi } from "vitest";
import { diceEncounter } from "@tests/core/dice/fixtures";
import { evaluateDice } from "@core/dice/evaluate";
import { rollFormulas } from "@core/dice/workerClient";
import { store } from "@store/store";
import { loadEncounterState } from "@store/encounterSlice";
import { setPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import { LogPanel } from "@ui/panels/LogPanel";
import { RollResolutionHost } from "@ui/dice/RollResolutionHost";
import { DICE_RESULT_DETAILS_KEY } from "@ui/dice/dicePreferences";
import type { CheckRollSetting } from "@core/dice/types";

vi.mock("@core/dice/workerClient", () => ({ rollFormulas: vi.fn() }));
const mockRoll = vi.mocked(rollFormulas);
const message = '@"Goblin Chief"/Slash -> [@Guard, @Scout]';
function last() { const messages = store.getState().encounter.present.chatMessages; return messages.byId[messages.allIds.at(-1)!]; }
function setup(mode: CheckRollSetting, text = message, host = false) {
  const state = diceEncounter(); state.actors.byId.a.rollables!.byId.slash.checkRollMode = mode;
  store.dispatch(loadEncounterState(state)); render(<Provider store={store}>{host ? <RollResolutionHost /> : null}<LogPanel /></Provider>);
  fireEvent.change(screen.getByRole('textbox', { name: 'Chat message' }), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
}
beforeEach(() => {
  localStorage.removeItem(DICE_RESULT_DETAILS_KEY);
  setPersistenceWritable(true); mockRoll.mockReset();
  mockRoll.mockImplementation(async formulas => formulas.map((formula, index) => evaluateDice(formula, () => index ? .1 : .5)));
});

it.each([false, true])('returns to the original check and reuses its rolled effect (host: %s)', async host => {
  setup('shared', '@"Goblin Chief"/Slash -> @Guard', host);
  const check = await screen.findByRole('dialog', { name: 'Check result: 16' });
  fireEvent.click(within(check).getByRole('button', { name: 'Success' }));
  const effect = await screen.findByRole('dialog', { name: 'Effect result: 11' });
  const original = last();
  fireEvent.click(within(effect).getByRole('button', { name: 'Return to check result' }));
  const returned = screen.getByRole('dialog', { name: 'Check result: 16' });
  expect(screen.queryByRole('dialog', { name: 'Effect result: 11' })).not.toBeInTheDocument();
  expect(within(returned).getByRole('button', { name: 'Success' })).toHaveAttribute('aria-pressed', 'true');
  expect(within(returned).getByRole('button', { name: 'Success' })).toHaveFocus();
  expect(last().rolls).toEqual(original.rolls);
  expect(last().invocation?.phase).toBe('pending');
  expect(screen.queryByRole('button', { name: /Apply damage/i })).not.toBeInTheDocument();
  fireEvent.keyDown(returned, { key: 'Escape' });
  fireEvent.click(screen.getByRole('button', { name: 'Resolve Success / Failure' }));
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Check result: 16' })).getByRole('button', { name: 'Success' }));
  await screen.findByRole('dialog', { name: 'Effect result: 11' });
  expect(last()).toEqual(original);
  expect(mockRoll).toHaveBeenCalledTimes(2);
});

it('reuses a retained effect for revised targets and discards it when all targets fail', async () => {
  setup('perTarget');
  let check = await screen.findByRole('dialog', { name: 'Check results' });
  fireEvent.click(within(check).getAllByRole('button', { name: 'Success' })[0]);
  fireEvent.click(within(check).getAllByRole('button', { name: 'Failure' })[1]);
  fireEvent.click(within(check).getByRole('button', { name: 'Resolve effect' }));
  let effect = await screen.findByRole('dialog', { name: 'Effect result: 11' });
  const rolls = last().rolls;
  fireEvent.click(within(effect).getByRole('button', { name: 'Return to check result' }));
  check = screen.getByRole('dialog', { name: 'Check results' });
  fireEvent.click(within(check).getAllByRole('button', { name: 'Failure' })[0]);
  fireEvent.click(within(check).getAllByRole('button', { name: 'Success' })[1]);
  fireEvent.click(within(check).getByRole('button', { name: 'Resolve effect' }));
  effect = await screen.findByRole('dialog', { name: 'Effect result: 11' });
  expect(last().rolls).toEqual(rolls);
  expect(last().invocation?.decisions).toEqual({ b: 'miss', c: 'hit' });
  fireEvent.click(within(effect).getByRole('button', { name: /Apply damage/i }));
  const apply = screen.getByRole('dialog', { name: /Apply damage/i });
  expect(within(apply).getByRole('checkbox', { name: 'Scout' })).toBeChecked();
  expect(within(apply).queryByRole('checkbox', { name: 'Guard' })).not.toBeInTheDocument();
  fireEvent.click(within(apply).getByRole('button', { name: 'Back' }));
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Effect result: 11' })).getByRole('button', { name: 'Return to check result' }));
  check = screen.getByRole('dialog', { name: 'Check results' });
  fireEvent.click(within(check).getAllByRole('button', { name: 'Failure' })[1]);
  fireEvent.click(within(check).getByRole('button', { name: 'Resolve effect' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(last().rolls).toEqual(rolls?.filter(roll => roll.role === 'check'));
  expect(last().invocation?.decisions).toEqual({ b: 'miss', c: 'miss' });
  expect(mockRoll).toHaveBeenCalledTimes(2);
});

it('retains an edited effect through a check reroll and replaces it when its formula changes', async () => {
  setup('shared', '@"Goblin Chief"/Slash');
  let check = await screen.findByRole('dialog', { name: 'Check result: 16' });
  fireEvent.click(within(check).getByRole('button', { name: 'Edit effect roll for Check' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Effect roll' }), { target: { value: 'd4' } });
  fireEvent.click(screen.getByRole('button', { name: 'Roll' }));
  const effect = await screen.findByRole('dialog', { name: 'Effect result: 3' });
  const rolledEffect = last().rolls![1];
  fireEvent.click(within(effect).getByRole('button', { name: 'Return to check result' }));
  check = screen.getByRole('dialog', { name: 'Check result: 16' });
  mockRoll.mockImplementationOnce(async formulas => formulas.map(formula => evaluateDice(formula, () => .1)));
  fireEvent.click(within(check).getByRole('button', { name: 'Reroll' }));
  await screen.findByRole('dialog', { name: 'Check result: 8' });
  expect(last().rolls?.[1]).toEqual(rolledEffect);
  fireEvent.click(within(check).getByRole('button', { name: 'Edit effect roll for Check' }));
  const formula = screen.getByRole('textbox', { name: 'Effect roll' });
  expect(formula).toHaveValue('d4');
  fireEvent.change(formula, { target: { value: 'd6' } });
  fireEvent.click(screen.getByRole('button', { name: 'Roll' }));
  await screen.findByRole('dialog', { name: 'Effect result: 4' });
  expect(last().rolls).toHaveLength(2);
  expect(last().rolls?.[0].node.value).toBe(8);
  expect(last().rolls?.[1].id).not.toBe(rolledEffect.id);
  expect(mockRoll).toHaveBeenCalledTimes(4);
});

it('does not offer a return to check for a Rollable without a check', async () => {
  const state = diceEncounter(); state.actors.byId.a.rollables!.byId.slash.checkFormula = '';
  store.dispatch(loadEncounterState(state)); render(<Provider store={store}><LogPanel /></Provider>);
  fireEvent.change(screen.getByRole('textbox', { name: 'Chat message' }), { target: { value: '@"Goblin Chief"/Slash' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
  const dialog = await screen.findByRole('dialog', { name: 'Effect result: 11' });
  expect(within(dialog).queryByRole('button', { name: 'Return to check result' })).not.toBeInTheDocument();
});
