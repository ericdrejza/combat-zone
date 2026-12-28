import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Provider } from "react-redux";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { diceEncounter } from "@tests/core/dice/fixtures";
import { evaluateDice } from "@core/dice/evaluate";
import { rollFormulas, rerollDie } from "@core/dice/workerClient";
import { rerollIndividualDie } from "@core/dice/individualReroll";
import type { CheckRollSetting } from "@core/dice/types";
import { store } from "@store/store";
import { loadEncounterState, undoEncounterChange, redoEncounterChange } from "@store/encounterSlice";
import { setPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import { LogPanel } from "@ui/panels/LogPanel";

vi.mock("@core/dice/workerClient", () => ({ rollFormulas: vi.fn(), rerollDie: vi.fn() }));
const mockRoll = vi.mocked(rollFormulas);
function last() { const messages = store.getState().encounter.present.chatMessages; return messages.byId[messages.allIds.at(-1)!]; }
function setup(mode: CheckRollSetting, check = true, message = '@"Goblin Chief"/Slash -> [@Guard, @Scout]', kind: "damage" | "healing" = "damage") {
  const state = diceEncounter();
  const rollable = state.actors.byId.a.rollables!.byId.slash;
  rollable.effectRollMode = mode;
  rollable.effectKind = kind;
  if (!check) rollable.checkFormula = "";
  store.dispatch(loadEncounterState(state));
  render(<Provider store={store}><LogPanel /></Provider>);
  fireEvent.change(screen.getByRole('textbox', { name: 'Chat message' }), { target: { value: message } });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
}
beforeEach(() => {
  setPersistenceWritable(true);
  mockRoll.mockReset();
  mockRoll.mockImplementation(async formulas => formulas.map((formula, index) => evaluateDice(formula, () => index ? .1 : .5)));
  vi.mocked(rerollDie).mockImplementation(async (result, index, _signal, restoreIndex) => rerollIndividualDie(result, index, () => .99, undefined, restoreIndex));
});
function bothSuccess(dialog: HTMLElement) {
  within(dialog).getAllByRole('button', { name: 'Success' }).forEach(button => fireEvent.click(button));
}
it('rerolls one die in an applied effect without changing its prior application or other effects', async () => {
  setup('perTarget', false);
  const dialog = within(await screen.findByRole('dialog', { name: 'Effect results' }));
  const original = last().rolls!;
  fireEvent.click(dialog.getAllByRole('button', { name: /d6: 4, kept.*click to reroll/i })[0]);
  await waitFor(() => expect(last().rolls![0].node.value).toBe(13));
  expect(last().rolls![1]).toEqual(original[1]);
  fireEvent.click(dialog.getByRole('button', { name: 'Edit damage application' }));
  const apply = within(screen.getByRole('dialog', { name: /Apply damage/i }));
  fireEvent.click(apply.getByRole('button', { name: /Apply damage/i }));
  fireEvent.click(await apply.findByRole('button', { name: 'Skip' }));
  fireEvent.click(apply.getByRole('button', { name: 'Close' }));
  const before = store.getState().encounter.present;
  const effect = within(screen.getAllByRole('region', { name: 'Roll result: 2d6+3' })[0]);
  expect(effect.getByText('Effect · Damage')).toBeInTheDocument();
  fireEvent.click(effect.getByRole('button', { name: /d6: 4, rerolled.*click to restore/i }));
  await waitFor(() => expect(last().rolls![0].node.value).toBe(11));
  expect(last().rolls![0].id).toBe(original[0].id);
  expect(store.getState().encounter.present.rollApplications).toEqual(before.rollApplications);
  expect(store.getState().encounter.present.actors).toEqual(before.actors);
  expect(last().rolls![1]).toEqual(original[1]);
  act(() => store.dispatch(undoEncounterChange()));
  expect(effect.getByRole('button', { name: /d6: 6, rerolled.*click to restore/i })).toBeInTheDocument();
  act(() => store.dispatch(redoEncounterChange()));
  expect(store.getState().encounter.present.rollApplications).toEqual(before.rollApplications);
});

it('reopens an applied check for adjudication and keeps the previous effect after a failure', async () => {
  setup('shared', true, '@"Goblin Chief"/Slash -> @Guard');
  fireEvent.click(within(await screen.findByRole('dialog', { name: 'Check result: 16' })).getByRole('button', { name: 'Success' }));
  const effect = within(await screen.findByRole('dialog', { name: 'Effect result: 11' }));
  fireEvent.click(effect.getByRole('button', { name: 'Edit damage application' }));
  fireEvent.click(within(screen.getByRole('dialog', { name: /Apply damage/i })).getByRole('button', { name: /Apply damage/i }));
  fireEvent.click(await screen.findByRole('button', { name: 'Close' }, { timeout: 3000 }));
  const before = store.getState().encounter.present;
  const checkCard = within(screen.getByRole('region', { name: 'Roll result: d20+5' }));
  expect(checkCard.getByText('Check')).toBeInTheDocument();
  fireEvent.click(checkCard.getByRole('button', { name: /d20: 11, kept.*click to reroll/i }));
  const reopened = within(await screen.findByRole('dialog', { name: 'Check result: 25' }));
  expect(last().invocation?.phase).toBe('pending');
  fireEvent.click(reopened.getByRole('button', { name: 'Success' }));
  const retained = within(await screen.findByRole('dialog', { name: 'Effect result: 11' }));
  expect(last().rolls?.find(roll => roll.role === 'effect')).toEqual(before.chatMessages.byId[last().id].rolls![1]);
  fireEvent.click(retained.getByRole('button', { name: 'Defer' }));
  fireEvent.click(checkCard.getByRole('button', { name: /d20: 11, rerolled.*click to restore/i }));
  const restoredCheck = within(await screen.findByRole('dialog', { name: 'Check result: 16' }));
  fireEvent.click(restoredCheck.getByRole('button', { name: 'Failure' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(last().invocation?.decisions).toEqual({ b: 'miss' });
  expect(last().rolls?.find(roll => roll.role === 'effect')).toMatchObject({ historical: true, id: before.chatMessages.byId[last().id].rolls![1].id });
  expect(store.getState().encounter.present.rollApplications).toEqual(before.rollApplications);
  expect(store.getState().encounter.present.actors).toEqual(before.actors);
  expect(screen.queryByRole('button', { name: /Apply damage/i })).not.toBeInTheDocument();
});
it('keeps separate formula edits independent, including in shared mode', async () => {
  setup('shared');
  const check = await screen.findByRole('dialog', { name: 'Check result: 16' });
  bothSuccess(check);
  fireEvent.click(within(check).getByRole('button', { name: 'Edit effect roll for Guard' }));
  fireEvent.change(within(check).getByRole('textbox', { name: 'Effect roll' }), { target: { value: 'd4' } });
  fireEvent.click(within(check).getByRole('button', { name: 'Save modified effect roll' }));
  expect(within(check).getByText('* d4')).toBeInTheDocument();
  fireEvent.click(within(check).getByRole('button', { name: 'Edit effect roll for Scout' }));
  expect(within(check).getByRole('textbox', { name: 'Effect roll' })).toHaveValue('2d6+3');
  fireEvent.click(within(check).getByRole('button', { name: 'Save modified effect roll' }));
  fireEvent.click(within(check).getByRole('button', { name: 'Resolve effects' }));
  const effect = await screen.findByRole('dialog', { name: 'Effect results' });
  expect(within(effect).getByText('Scout')).toBeInTheDocument();
  expect(last().rolls?.filter(roll => roll.role === 'effect').map(roll => [roll.targetId, roll.formula])).toEqual([['b', 'd4'], [undefined, '2d6+3']]);
  fireEvent.click(within(effect).getByRole('button', { name: 'Return to check result' }));
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Edit effect roll for Guard' }));
  expect(screen.getByRole('textbox', { name: 'Effect roll' })).toHaveValue('d4');
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  fireEvent.click(screen.getByRole('button', { name: 'Edit effect roll for Scout' }));
  expect(screen.getByRole('textbox', { name: 'Effect roll' })).toHaveValue('2d6+3');
});

it.each([true, false])('rolls and applies separate effect amounts (check: %s)', async check => {
  setup('perTarget', check);
  if (check) {
    const dialog = await screen.findByRole('dialog', { name: 'Check result: 16' });
    bothSuccess(dialog);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Resolve effects' }));
  }
  const effect = await screen.findByRole('dialog', { name: 'Effect results' });
  expect(last().invocation?.effectRollMode).toBe('perTarget');
  const results = last().rolls!.filter(roll => roll.role === 'effect');
  expect(results.map(roll => [roll.targetId, roll.node.value])).toEqual([['b', 11], ['c', 5]]);
  expect(within(effect).getByText('2d6+3')).toBeInTheDocument();
  fireEvent.click(within(effect).getByRole('button', { name: 'Edit damage application' }));
  const apply = within(screen.getByRole('dialog', { name: /Apply damage/i }));
  expect(apply.queryByRole('checkbox', { name: 'Goblin Chief' })).not.toBeInTheDocument();
  fireEvent.click(apply.getByRole('button', { name: 'Edit amount for Guard' }));
  expect(apply.getByRole('spinbutton', { name: 'Amount for Guard' })).toHaveValue(11);
  fireEvent.click(apply.getByRole('button', { name: 'Edit amount for Scout' }));
  expect(apply.getByRole('spinbutton', { name: 'Amount for Scout' })).toHaveValue(5);
  fireEvent.click(apply.getByRole('button', { name: /Apply damage/i }));
  await waitFor(() => expect(store.getState().encounter.present.rollApplications.allIds).toHaveLength(2));
  const receipts = store.getState().encounter.present.rollApplications;
  expect(receipts.allIds.map(id => receipts.byId[id]).map(r => [r.actorId, r.resultId, r.amount])).toEqual(expect.arrayContaining([['b', results[0].id, 11], ['c', results[1].id, 5]]));
  act(() => store.dispatch(undoEncounterChange()));
  expect(store.getState().encounter.present.rollApplications.allIds).toHaveLength(0);
  act(() => store.dispatch(redoEncounterChange()));
  expect(store.getState().encounter.present.rollApplications).toEqual(receipts);
});

it('prompts for the effect mode when configured to Ask me', async () => {
  setup('ask', false);
  const prompt = await screen.findByRole('dialog', { name: 'Effect roll' });
  fireEvent.click(prompt.parentElement!);
  expect(screen.getByRole('dialog', { name: 'Effect roll' })).toBe(prompt);
  expect(mockRoll).not.toHaveBeenCalled();
  fireEvent.click(within(prompt).getByRole('button', { name: 'One effect per target' }));
  await screen.findByRole('dialog', { name: 'Effect results' });
  expect(last().invocation?.effectRollMode).toBe('perTarget');
});

it('saves an assignment reroll on the original card without changing the other target', async () => {
  setup('shared', false);
  const effect = await screen.findByRole('dialog', { name: 'Effect result: 11' });
  fireEvent.click(within(effect).getByRole('button', { name: 'Edit damage application' }));
  const apply = within(screen.getByRole('dialog', { name: /Apply damage/i }));
  const original = last().rolls![0];
  mockRoll.mockImplementationOnce(async formulas => formulas.map(formula => evaluateDice(formula, () => .1)));
  fireEvent.click(apply.getByRole('button', { name: 'Reroll amount for Guard' }));
  await waitFor(() => expect(last().rolls).toHaveLength(2));
  const reroll = last().rolls![1];
  expect(last().rolls![0]).toEqual(original);
  expect(reroll).toMatchObject({ assignmentFor: original.id, targetId: 'b', node: { value: 5 } });
  fireEvent.click(apply.getByRole('button', { name: 'Edit amount for Guard' }));
  expect(apply.getByRole('spinbutton', { name: 'Amount for Guard' })).toHaveValue(5);
  fireEvent.click(apply.getByRole('button', { name: 'Edit amount for Scout' }));
  expect(apply.getByRole('spinbutton', { name: 'Amount for Scout' })).toHaveValue(11);
  fireEvent.click(apply.getByRole('button', { name: /Apply damage/i }));
  await waitFor(() => expect(store.getState().encounter.present.rollApplications.allIds).toHaveLength(2));
  const receipts = store.getState().encounter.present.rollApplications;
  expect(receipts.allIds.map(id => receipts.byId[id]).map(r => [r.actorId, r.resultId, r.amount])).toEqual(expect.arrayContaining([['b', reroll.id, 5], ['c', original.id, 11]]));
});

it('persists raw roll assignment rerolls and restores the resulting HP and receipt on undo/redo', async () => {
  setup('shared', true, '/r d6');
  await screen.findByRole('region', { name: 'Roll result: d6' });
  fireEvent.click(screen.getByRole('button', { name: /Apply damage/i }));
  const apply = within(screen.getByRole('dialog', { name: /Apply damage/i }));
  fireEvent.click(apply.getByRole('checkbox', { name: 'Scout' }));
  mockRoll.mockImplementationOnce(async formulas => formulas.map(formula => evaluateDice(formula, () => .1)));
  fireEvent.click(apply.getByRole('button', { name: 'Reroll amount for Scout' }));
  await waitFor(() => expect(last().rolls).toHaveLength(2));
  const reroll = last().rolls![1];
  expect(reroll).toMatchObject({ targetId: 'c', assignmentFor: last().rolls![0].id, node: { value: 1 } });
  fireEvent.click(apply.getByRole('button', { name: /Apply damage/i }));
  await waitFor(() => expect(store.getState().encounter.present.actors.byId.c.hitPoints!.current).toBe(19));
  act(() => store.dispatch(undoEncounterChange()));
  expect(store.getState().encounter.present.actors.byId.c.hitPoints!.current).toBe(20);
  expect(last().rolls![1]).toEqual(reroll);
  act(() => store.dispatch(redoEncounterChange()));
  expect(store.getState().encounter.present.actors.byId.c.hitPoints!.current).toBe(19);
});

it('rerolls the entire effect batch and keeps the assignment linked to its new source', async () => {
  setup('perTarget', false);
  const effect = await screen.findByRole('dialog', { name: 'Effect results' });
  fireEvent.click(within(effect).getByRole('button', { name: 'Edit damage application' }));
  const apply = within(screen.getByRole('dialog', { name: /Apply damage/i }));
  fireEvent.click(apply.getByRole('button', { name: 'Reroll amount for Guard' }));
  await waitFor(() => expect(last().rolls).toHaveLength(3));
  const previous = last().rolls!.map(roll => roll.id);
  fireEvent.click(apply.getByRole('button', { name: 'Back' }));
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Effect results' })).getByRole('button', { name: 'Reroll' }));
  await waitFor(() => expect(last().rolls![0].id).not.toBe(previous[0]));
  expect(last().rolls!.every(roll => !previous.includes(roll.id))).toBe(true);
  const assignment = last().rolls!.find(roll => roll.assignmentFor)!;
  expect(assignment.assignmentFor).toBe(last().rolls!.find(roll => roll.targetId === 'b' && !roll.assignmentFor)?.id);
});

it('commits just the edited target as Success, retains the formula when deferred, and reverts it independently', async () => {
  setup('perTarget');
  let check = await screen.findByRole('dialog', { name: 'Check result: 16' });
  fireEvent.click(within(check).getByRole('button', { name: 'Edit effect roll for Guard' }));
  fireEvent.change(within(check).getByRole('textbox', { name: 'Effect roll' }), { target: { value: 'd4' } });
  fireEvent.click(within(check).getByRole('button', { name: 'Save modified effect roll' }));
  expect(within(check).getByText('* d4')).toBeInTheDocument();
  expect(within(check).getAllByRole('button', { name: 'Success' })[0]).toHaveAttribute('aria-pressed', 'true');
  expect(within(check).getAllByRole('button', { name: 'Success' })[0]).toHaveFocus();
  expect(within(check).getAllByRole('button', { name: 'Success' })[1]).toHaveAttribute('aria-pressed', 'false');
  expect(mockRoll).toHaveBeenCalledTimes(1);
  expect(last().invocation?.effectFormulas).toEqual({ b: 'd4' });
  fireEvent.click(within(check).getByRole('button', { name: 'Defer' }));
  fireEvent.click(screen.getByRole('button', { name: 'Resolve check' }));
  check = screen.getByRole('dialog', { name: 'Check result: 16' });
  expect(within(check).getByText('* d4')).toBeInTheDocument();
  fireEvent.click(within(check).getByRole('button', { name: 'Edit effect roll for Guard' }));
  expect(within(check).getByRole('textbox', { name: 'Effect roll' })).toHaveValue('d4');
  fireEvent.click(within(check).getByRole('button', { name: 'Revert to original' }));
  fireEvent.click(within(check).getByRole('button', { name: 'Save modified effect roll' }));
  expect(within(check).queryByText('* d4')).not.toBeInTheDocument();
  expect(last().invocation?.effectFormulas).toBeUndefined();
  expect(within(check).getAllByRole('button', { name: 'Success' })[0]).toHaveAttribute('aria-pressed', 'true');
});

it('uses the singular resolve label for a single successful independent effect', async () => {
  setup('perTarget');
  const check = within(await screen.findByRole('dialog', { name: 'Check result: 16' }));
  fireEvent.click(check.getAllByRole('button', { name: 'Success' })[0]);
  fireEvent.click(check.getAllByRole('button', { name: 'Failure' })[1]);
  fireEvent.click(check.getByRole('button', { name: 'Resolve effect' }));
  await screen.findByRole('dialog', { name: 'Effect result: 11' });
  expect(last().rolls?.filter(roll => roll.role === 'effect')).toHaveLength(1);
});

it('focuses the plural resolve button when saving the last outstanding modified effect with the keyboard', async () => {
  const user = userEvent.setup();
  setup('shared');
  const check = within(await screen.findByRole('dialog', { name: 'Check result: 16' }));
  fireEvent.click(check.getAllByRole('button', { name: 'Success' })[0]);
  fireEvent.click(check.getByRole('button', { name: 'Edit effect roll for Scout' }));
  fireEvent.change(check.getByRole('textbox', { name: 'Effect roll' }), { target: { value: 'd4' } });
  check.getByRole('button', { name: 'Save modified effect roll' }).focus();
  await user.keyboard(' ');
  expect(check.getByRole('button', { name: 'Resolve effects' })).toHaveFocus();
  expect(check.getByText('* d4')).toBeInTheDocument();
  await user.keyboard('{Enter}');
  await screen.findByRole('dialog', { name: 'Effect results' });
});

it.each(['raw', 'effect'] as const)('keeps target rerolls available after repeated %s applications', async kind => {
  const raw = kind === 'raw';
  const formula = raw ? 'd6' : '2d6+3';
  setup('shared', false, raw ? '/r d6' : '@"Goblin Chief"/Slash -> @Scout');
  if (!raw) fireEvent.click(within(await screen.findByRole('dialog', { name: 'Effect result: 11' })).getByRole('button', { name: 'Defer' }));
  await screen.findByRole('region', { name: `Roll result: ${formula}` });
  const original = last().rolls![0];
  const open = () => {
    const cards = screen.getAllByRole('region', { name: `Roll result: ${formula}` });
    const active = cards.filter(card => within(card).queryByRole('button', { name: /Apply damage/i }));
    fireEvent.click(within(active.at(-1)!).getByRole('button', { name: /Apply damage/i }));
    const dialog = within(screen.getByRole('dialog', { name: /Apply damage/i }));
    const target = dialog.getByRole('checkbox', { name: 'Scout' });
    if (target.getAttribute('aria-checked') !== 'true') fireEvent.click(target);
    return dialog;
  };
  async function applyAndClose(dialog: ReturnType<typeof within>) {
    fireEvent.click(dialog.getByRole('button', { name: /Apply damage/i }));
    fireEvent.click(await dialog.findByRole('button', { name: 'Close' }, { timeout: 3000 }));
  }
  await applyAndClose(open());
  const second = open();
  mockRoll.mockImplementationOnce(async formulas => formulas.map(formula => evaluateDice(formula, () => .1)));
  fireEvent.click(second.getByRole('button', { name: 'Reroll amount for Scout' }));
  await waitFor(() => expect(last().rolls).toHaveLength(2));
  const previous = last().rolls![1];
  await applyAndClose(second);
  const before = store.getState().encounter.present;
  if (raw) act(() => store.dispatch(undoEncounterChange()));

  const third = open();
  expect(third.getByRole('button', { name: 'Reroll amount for Scout' })).toBeEnabled();
  mockRoll.mockImplementationOnce(async formulas => formulas.map(formula => evaluateDice(formula, () => .9)));
  fireEvent.click(third.getByRole('button', { name: 'Reroll amount for Scout' }));
  await waitFor(() => expect(last().rolls).toHaveLength(3));
  const next = last().rolls!.find(roll => roll.assignmentFor === original.id && !roll.historical)!;
  expect(next.id).not.toBe(previous.id);
  expect(last().rolls!.find(roll => roll.id === previous.id)).toEqual({ ...previous, historical: true });
  if (raw) act(() => store.dispatch(redoEncounterChange()));
  expect(store.getState().encounter.present.actors).toEqual(before.actors);
  expect(store.getState().encounter.present.rollApplications).toEqual(before.rollApplications);
  await applyAndClose(third);
  const after = store.getState().encounter.present;
  expect(after.rollApplications.allIds).toHaveLength(3);
  expect(after.rollApplications.byId[after.rollApplications.allIds.at(-1)!]).toMatchObject({ resultId: next.id, actorId: 'c' });
  expect(screen.getByText(raw ? 'Previous result' : /^Previous effect\b/)).toBeInTheDocument();
  act(() => store.dispatch(undoEncounterChange()));
  expect(store.getState().encounter.present.rollApplications).toEqual(before.rollApplications);
  act(() => store.dispatch(redoEncounterChange()));
  expect(store.getState().encounter.present.rollApplications).toEqual(after.rollApplications);
});

it.each(['shared', 'perTarget'] as const)('defers a %s effect with Escape and retains its rolled results', async mode => {
  setup(mode, false);
  const dialog = await screen.findByRole('dialog', { name: mode === 'shared' ? 'Effect result: 11' : 'Effect results' });
  const before = store.getState().encounter.present;
  within(dialog).getByRole('button', { name: 'Defer' }).focus();
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(store.getState().encounter.present).toEqual(before);
  expect(within(screen.getByRole('group', { name: 'Remaining effect application' })).getByRole('button', { name: mode === 'shared' ? 'Resolve effect' : 'Resolve effects' })).toBeInTheDocument();
});

it.each([['shared', 'damage'], ['perTarget', 'healing']] as const)('resumes outstanding %s %s applications from the card', async (mode, kind) => {
  setup(mode, true, '@"Goblin Chief"/Slash -> [@Guard, @Scout]', kind);
  const check = await screen.findByRole('dialog', { name: 'Check result: 16' });
  bothSuccess(check);
  expect(screen.queryByRole('group', { name: 'Remaining effect application' })).not.toBeInTheDocument();
  fireEvent.click(within(check).getByRole('button', { name: mode === 'shared' ? 'Resolve effect' : 'Resolve effects' }));
  const effect = await screen.findByRole('dialog', { name: mode === 'shared' ? 'Effect result: 11' : 'Effect results' });
  expect(within(effect).getByText('Slash')).toBeInTheDocument();
  expect(within(effect).getByRole('img', { name: 'Guard token' })).toBeInTheDocument();
  expect(within(effect).getByRole('img', { name: 'Scout token' })).toBeInTheDocument();
  fireEvent.click(within(effect).getByRole('button', { name: 'Defer' }));

  const label = kind === 'damage' ? 'Apply Damage' : 'Apply Healing';
  const footer = () => within(screen.getByRole('group', { name: 'Remaining effect application' }));
  const open = (resolveLabel: string) => {
    fireEvent.click(footer().getByRole('button', { name: resolveLabel }));
    const resumed = within(screen.getByRole('dialog', { name: mode === 'shared' ? 'Effect result: 11' : 'Effect results' }));
    fireEvent.click(resumed.getByRole('button', { name: `Edit ${kind} application` }));
    return within(screen.getByRole('dialog', { name: new RegExp(label, 'i') }));
  };
  const first = open(mode === 'shared' ? 'Resolve effect' : 'Resolve effects');
  expect(first.getByRole('checkbox', { name: 'Guard' })).toBeChecked();
  expect(first.getByRole('checkbox', { name: 'Scout' })).toBeChecked();
  fireEvent.click(first.getByRole('checkbox', { name: 'Scout' }));
  fireEvent.click(first.getByRole('button', { name: new RegExp(label, 'i') }));
  fireEvent.click(await first.findByRole('button', { name: 'Close' }, { timeout: 3000 }));
  const partial = store.getState().encounter.present;
  expect(partial.rollApplications.allIds).toHaveLength(1);

  const second = open('Resolve effect');
  expect(second.getByRole('checkbox', { name: 'Guard' })).not.toBeChecked();
  expect(second.getByRole('checkbox', { name: 'Scout' })).toBeChecked();
  fireEvent.click(second.getByRole('button', { name: new RegExp(label, 'i') }));
  const close = await second.findByRole('button', { name: 'Close' }, { timeout: 3000 });
  expect(screen.queryByRole('group', { name: 'Remaining effect application' })).not.toBeInTheDocument();
  fireEvent.click(close);
  const complete = store.getState().encounter.present;
  expect(complete.actors.byId.b.hitPoints).toEqual(partial.actors.byId.b.hitPoints);
  expect(complete.rollApplications.allIds).toHaveLength(2);
  const receipt = complete.rollApplications.byId[complete.rollApplications.allIds[1]];
  expect(receipt).toMatchObject({ actorId: 'c', kind, amount: mode === 'shared' ? 11 : 5 });
  act(() => store.dispatch(undoEncounterChange()));
  expect(footer().getByRole('button', { name: 'Resolve effect' })).toBeEnabled();
  act(() => store.dispatch(redoEncounterChange()));
  expect(screen.queryByRole('group', { name: 'Remaining effect application' })).not.toBeInTheDocument();
});
