import { StrictMode } from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Provider } from "react-redux";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { diceEncounter } from "@tests/core/dice/fixtures";
import { evaluateDice } from "@core/dice/evaluate";
import { rollFormulas, rerollDie } from "@core/dice/workerClient";
import { rerollIndividualDie } from "@core/dice/individualReroll";
import { store } from "@store/store";
import { loadEncounterState, undoEncounterChange, redoEncounterChange } from "@store/encounterSlice";
import { setPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import { LogPanel } from "@ui/panels/LogPanel";
import { ActorRollables } from "@ui/dice/ActorRollables";
import { saveDicePresentation } from "@ui/dice/dicePreferences";
vi.mock("@core/dice/workerClient", () => ({ rollFormulas: vi.fn(), rerollDie: vi.fn() }));
const mockRoll = vi.mocked(rollFormulas);
function setup() { render(<StrictMode><Provider store={store}><LogPanel /></Provider></StrictMode>); }
function send(message: string) { fireEvent.change(screen.getByRole("textbox", { name: "Chat message" }), { target: { value: message } }); fireEvent.click(screen.getByRole("button", { name: "Send message" })); }
function lastMessage() { const c = store.getState().encounter.present.chatMessages; return c.byId[c.allIds.at(-1)!]; }
beforeEach(() => {
  setPersistenceWritable(true); store.dispatch(loadEncounterState(diceEncounter())); saveDicePresentation("text");
  mockRoll.mockImplementation(async formulas => formulas.map(f => evaluateDice(f, () => .5)));
  vi.mocked(rerollDie).mockImplementation(async (result, index, _signal, restoreIndex) => rerollIndividualDie(result, index, () => .99, undefined, restoreIndex));
});
afterEach(() => { setPersistenceWritable(true); vi.clearAllMocks(); });
it("sends multiple formulas atomically and renders permanent individual results and totals", async () => {
  setup(); send("Attack [[2d6+3]] and [[2d20kh1]]");
  await waitFor(() => expect(lastMessage()?.rolls).toHaveLength(2));
  expect(screen.getByRole("region", { name: "Roll result: 2d6+3" })).toHaveTextContent("Total: 11");
  expect(screen.getByRole("region", { name: "Roll result: 2d20kh1" })).toHaveTextContent("Total: 11");
  expect(screen.getByRole("textbox", { name: "Chat message" })).toHaveValue("");
  expect(store.getState().encounter.past).toHaveLength(0);
});
it("rerolls an individual die in a saved log card, preserving the other roll", async () => {
  setup(); send("[[2d6+3]] and [[d20]]");
  await waitFor(() => expect(lastMessage().rolls).toHaveLength(2));
  const original = lastMessage().rolls!;
  const card = within(screen.getByRole("region", { name: "Roll result: 2d6+3" }));
  fireEvent.click(card.getAllByRole("button", { name: /d6: 4, kept.*click to reroll/i })[0]);
  await waitFor(() => expect(lastMessage().rolls![0].node.value).toBe(13));
  expect(lastMessage().rolls![1]).toEqual(original[1]);
  const updatedCard = within(screen.getByRole("region", { name: "Roll result: 2d6+3" }));
  expect(updatedCard.getByRole("button", { name: /d6: 6, kept, success.*click to reroll/i })).toBeInTheDocument();
  expect(updatedCard.getByRole("button", { name: /d6: 4, kept.*click to reroll/i })).toBeInTheDocument();
  fireEvent.click(updatedCard.getByRole("button", { name: /d6: 4, rerolled.*click to restore/i }));
  await waitFor(() => expect(lastMessage().rolls![0].node.value).toBe(11));
  expect(updatedCard.getByRole("button", { name: /d6: 6, rerolled.*click to restore/i })).toBeInTheDocument();
  expect(updatedCard.getAllByRole("button", { name: /click to (reroll|restore)/i }).map(button => button.getAttribute("aria-label"))).toEqual([
    "d6: 4, kept · click to reroll",
    "d6: 6, rerolled · click to restore",
    "d6: 4, kept · click to reroll",
  ]);
});
it("keeps dynamic dice pools and their parameter dice ineligible for rerolling", async () => {
  setup(); send("/r (d4)d6+d8");
  const card = within(await screen.findByRole("region", { name: "Roll result: (d4)d6+d8" }));
  expect(card.getAllByRole("button", { name: /click to reroll/i })).toHaveLength(1);
  expect(card.getByRole("button", { name: /d8: 5, kept.*click to reroll/i })).toBeInTheDocument();
});
it("retains a malformed draft without rolling any of its valid expressions", () => {
  setup(); send("[[d6]] then [[d6 garbage]]");
  expect(screen.getByRole("alert")).toBeInTheDocument(); expect(mockRoll).not.toHaveBeenCalled();
  expect(store.getState().encounter.present.chatMessages.allIds).toHaveLength(0);
  expect(screen.getByRole("textbox", { name: "Chat message" })).toHaveValue("[[d6]] then [[d6 garbage]]");
});
it("discards results after the writer boundary closes or the encounter reloads", async () => {
  let complete!: (results: ReturnType<typeof evaluateDice>[]) => void;
  mockRoll.mockImplementation(() => new Promise(resolve => { complete = resolve; }));
  setup(); send("/r d6");
  act(() => { store.dispatch(loadEncounterState(diceEncounter())); });
  await act(async () => complete([evaluateDice("d6", () => .5)]));
  expect(store.getState().encounter.present.chatMessages.allIds).toHaveLength(0);
});
it("resolves Success/Failure per target, allows one-use formula edits, and rolls one shared effect", async () => {
  setup(); send('@"Goblin Chief"/Slash -> [@Guard, @Scout]');
  const dialog = await screen.findByRole("dialog", { name: "Check result: 16" });
  fireEvent.click(within(dialog).getAllByRole("button", { name: "Success" })[0]);
  fireEvent.click(within(dialog).getAllByRole("button", { name: "Failure" })[1]);
  fireEvent.click(within(dialog).getByRole("button", { name: "Edit effect roll for Guard" }));
  expect(screen.getByRole("button", { name: "Revert to original" })).toBeDisabled();
  fireEvent.change(screen.getByRole("textbox", { name: "Effect roll" }), { target: { value: "d4" } });
  fireEvent.click(screen.getByRole("button", { name: "Revert to original" }));
  expect(screen.getByRole("textbox", { name: "Effect roll" })).toHaveValue("2d6+3");
  expect(screen.getByRole("button", { name: "Revert to original" })).toBeDisabled();
  fireEvent.change(screen.getByRole("textbox", { name: "Effect roll" }), { target: { value: "2d6+3 " } });
  expect(screen.getByRole("button", { name: "Revert to original" })).toBeEnabled();
  fireEvent.change(screen.getByRole("textbox", { name: "Effect roll" }), { target: { value: "d4" } });
  fireEvent.click(screen.getByRole("button", { name: "Save modified effect roll" }));
  expect(within(dialog).getByText("* d4")).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole("button", { name: "Resolve effect" }));
  await waitFor(() => expect(lastMessage().invocation?.phase).toBe("resolved"));
  expect(lastMessage().invocation?.decisions).toEqual({ b: "hit", c: "miss" });
  expect(lastMessage().rolls?.map(r => r.formula)).toEqual(["d20+5", "d4"]);
  expect(store.getState().encounter.present.actors.byId.a.rollables!.byId.slash.effectFormula).toBe("2d6+3");
});
it("preserves partial decisions when resolution is dismissed and resumed", async () => {
  setup(); send('@"Goblin Chief"/Slash -> [@Guard, @Scout]');
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getAllByRole("button", { name: "Success" })[0]);
  fireEvent.keyDown(dialog, { key: "Escape" });
  expect(lastMessage().invocation?.decisions).toEqual({ b: "hit" });
  fireEvent.click(screen.getByRole("button", { name: "Resolve check" }));
  expect(within(screen.getByRole("dialog")).getAllByRole("button", { name: "Success" })[0]).toHaveAttribute("aria-pressed", "true");
  expect(mockRoll).toHaveBeenCalledTimes(1);
});
it("returns from the effect editor without selecting Success", async () => {
  setup(); send('@"Goblin Chief"/Slash');
  const dialog = await screen.findByRole("dialog", { name: "Check result: 16" });
  fireEvent.click(within(dialog).getByRole("button", { name: "Edit effect roll for Check" }));
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(within(dialog).getByRole("button", { name: "Success" })).toHaveAttribute("aria-pressed", "false");
  expect(lastMessage().invocation?.decisions).toEqual({});
  expect(mockRoll).toHaveBeenCalledTimes(1);
});
it("edits application amounts independently, halves with integer division, and undoes HP and receipts", async () => {
  setup(); send("/r 13"); await screen.findByRole("region", { name: "Roll result: 13" });
  fireEvent.click(screen.getByRole("button", { name: /Apply damage/i }));
  const dialog = screen.getByRole("dialog", { name: /Apply damage/i });
  fireEvent.click(within(dialog).getByRole("checkbox", { name: "Guard" }));
  fireEvent.click(within(dialog).getByRole("checkbox", { name: "Scout" }));
  fireEvent.click(within(dialog).getByRole("button", { name: "Edit amount for Guard" }));
  fireEvent.click(within(dialog).getByRole("button", { name: "/2" }));
  expect(screen.getByRole("spinbutton", { name: "Amount for Guard" })).toHaveValue(6);
  fireEvent.click(within(dialog).getByRole("button", { name: /Apply damage/i }));
  await waitFor(() => expect(store.getState().encounter.present.actors.byId.b.hitPoints?.current).toBe(14));
  expect(store.getState().encounter.present.actors.byId.c.hitPoints?.current).toBe(7);
  expect(lastMessage().rolls![0].node.value).toBe(13);
  fireEvent.click(await within(dialog).findByRole("button", { name: "Skip" }));
  act(() => { store.dispatch(undoEncounterChange()); });
  expect(store.getState().encounter.present.rollApplications.allIds).toHaveLength(0);
  expect(store.getState().encounter.present.actors.byId.b.hitPoints?.current).toBe(20);
  act(() => { store.dispatch(redoEncounterChange()); });
  expect(store.getState().encounter.present.rollApplications.allIds).toHaveLength(2);
  fireEvent.click(await within(dialog).findByRole("button", { name: "Close" }, { timeout: 3000 }));
  fireEvent.click(screen.getByRole("button", { name: /Apply damage/i }));
  const again = screen.getByRole("dialog", { name: /Apply damage/i });
  fireEvent.click(within(again).getByRole("checkbox", { name: "Guard" }));
  fireEvent.click(within(again).getByRole("button", { name: /Apply damage/i }));
  const confirmation = screen.getByRole("dialog", { name: "Apply this result again?" });
  fireEvent.click(confirmation.parentElement!);
  expect(screen.getByRole("dialog", { name: "Apply this result again?" })).toBe(confirmation);
});
it("saves and reorders Rollables in one step and launches from Status", async () => {
  const actor = store.getState().encounter.present.actors.byId.a;
  render(<Provider store={store}><ActorRollables actor={actor} /><LogPanel /></Provider>);
  fireEvent.click(screen.getByRole("button", { name: "Edit Rollables" }));
  fireEvent.click(screen.getByRole("combobox", { name: "Rollable to edit" }));
  fireEvent.click(screen.getByRole("button", { name: "Create new Rollable" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Rollable name" }), { target: { value: "Restore" } });
  fireEvent.change(screen.getByRole("textbox", { name: "Effect roll" }), { target: { value: "d6" } });
  fireEvent.click(screen.getByRole("combobox", { name: "Rollable to edit" }));
  fireEvent.click(screen.getByRole("button", { name: "Move Restore up" }));
  expect(screen.getByRole("combobox", { name: "Rollable to edit" })).toHaveAttribute("aria-expanded", "true");
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(store.getState().encounter.present.actors.byId.a.rollables!.allIds).toHaveLength(2));
  expect(store.getState().encounter.present.actors.byId.a.rollables!.allIds[1]).toBe("slash");
  expect(store.getState().encounter.past).toHaveLength(1);
});

it("opens Status-launched resolution even when no Log panel is mounted", async () => {
  const { RollResolutionHost } = await import("@ui/dice/RollResolutionHost");
  const actor = store.getState().encounter.present.actors.byId.a;
  render(<StrictMode><Provider store={store}><RollResolutionHost /><ActorRollables actor={actor} /></Provider></StrictMode>);
  fireEvent.click(screen.getByRole("button", { name: "Slash" }));
  const dialog = await screen.findByRole("dialog", { name: "Check result: 16" });
  fireEvent.click(within(dialog).getByRole("button", { name: "Success" }));
  await waitFor(() => expect(lastMessage().invocation?.phase).toBe("resolved"));
  expect(lastMessage().rolls).toHaveLength(2);
});

it.each([true, false])("only fires explicitly selected action audio for an assigned group at launch (assigned: %s)", async assigned => {
  const state = diceEncounter();
  state.audioCueGroups = { allIds: ["g"], byId: { g: { id: "g", name: "Attack", section: "actor", repeat: false } } };
  state.audioCues = { allIds: ["cue"], byId: { cue: { id: "cue", libraryNodeId: "asset", placement: { type: "group", groupId: "g" }, type: "effect", volume: 50, repeat: false, repeatDelay: { minimumDelaySeconds: 0, maximumDelaySeconds: 0 }, triggers: [], triggersEnabled: false } } };
  state.actors.byId.a.audioGroupIds = assigned ? ["g"] : [];
  state.audioCues.allIds.push("chosen");
  state.audioCues.byId.chosen = { ...state.audioCues.byId.cue, id: "chosen", repeat: true };
  state.actors.byId.a.rollables!.byId.slash.audioGroupId = "g";
  state.actors.byId.a.rollables!.byId.slash.audioCueId = "chosen";
  store.dispatch(loadEncounterState(state));
  let complete!: (rolls: ReturnType<typeof evaluateDice>[]) => void;
  mockRoll.mockImplementation(() => new Promise(resolve => { complete = resolve; }));
  const listener = vi.fn(); window.addEventListener("combat-zone:audio-trigger", listener);
  try {
    setup(); send('@"Goblin Chief"/Slash');
    expect(listener).toHaveBeenCalledTimes(assigned ? 1 : 0); expect(store.getState().encounter.present.chatMessages.allIds).toHaveLength(0);
    if (assigned) {
      expect((listener.mock.calls[0][0] as CustomEvent).detail).toHaveLength(1);
      expect((listener.mock.calls[0][0] as CustomEvent).detail[0]).toMatchObject({ cueId: "chosen", explicit: true });
    }
    await act(async () => complete([evaluateDice("d20+5", () => .5)]));
    expect(listener).toHaveBeenCalledTimes(assigned ? 1 : 0);
  } finally { window.removeEventListener("combat-zone:audio-trigger", listener); }
});

it.each(["", "d20"])("None effects roll normally and never offer log application controls (check: %s)", async checkFormula => {
  const state = diceEncounter();
  Object.assign(state.actors.byId.a.rollables!.byId.slash, { effectKind: "none", checkFormula, effectFormula: "13" });
  store.dispatch(loadEncounterState(state));
  setup(); send('@"Goblin Chief"/Slash -> @Guard');
  if (checkFormula) {
    const dialog = await screen.findByRole("dialog", { name: "Check result: 11" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Success" }));
  }
  await screen.findByRole("region", { name: "Roll result: 13" });
  const effectDialog = await screen.findByRole("dialog", { name: "Effect result: 13" });
  expect(within(effectDialog).queryByRole("button", { name: /Apply (Damage|Healing)/ })).not.toBeInTheDocument();
  expect(within(effectDialog).queryByRole("button", { name: "Close dialog" })).not.toBeInTheDocument();
  fireEvent.click(within(effectDialog).getByRole("button", { name: "Defer" }));
  expect(lastMessage().rolls?.at(-1)?.node.value).toBe(13);
  expect(screen.queryByRole("button", { name: /Apply healing/i })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Apply damage/i })).not.toBeInTheDocument();
  expect(store.getState().encounter.present.rollApplications.allIds).toEqual([]);
});

it.each(["damage", "healing"] as const)("applies %s to a selected target from the effect result", async kind => {
  const state = diceEncounter();
  state.actors.byId.a.rollables!.byId.slash.effectKind = kind;
  state.actors.byId.b.layoutGroup = "enemy";
  store.dispatch(loadEncounterState(state));
  setup(); send('@"Goblin Chief"/Slash');
  fireEvent.click(within(await screen.findByRole("dialog", { name: "Check result: 16" })).getByRole("button", { name: "Success" }));
  const label = kind === "damage" ? /Apply damage/i : /Apply healing/i;
  const effect = await screen.findByRole("dialog", { name: "Effect result: 11" });
  fireEvent.click(within(effect).getByRole("button", { name: `Edit ${kind} application` }));
  const picker = screen.getByRole("dialog", { name: label });
  expect(screen.queryByRole("dialog", { name: "Effect result: 11" })).not.toBeInTheDocument();
  expect(within(picker).getByRole("checkbox", { name: "Guard" })).not.toBeChecked();
  fireEvent.click(within(picker).getByRole("button", { name: "Back" }));
  fireEvent.click(within(screen.getByRole("dialog", { name: "Effect result: 11" })).getByRole("button", { name: `Edit ${kind} application` }));
  const targetPicker = screen.getByRole("dialog", { name: label });
  fireEvent.click(within(targetPicker).getByRole("checkbox", { name: "Guard" }));
  fireEvent.click(within(targetPicker).getByRole("button", { name: label }));
  fireEvent.click(await within(targetPicker).findByRole("button", { name: "Close" }, { timeout: 3000 }));
  const encounter = store.getState().encounter.present;
  expect(encounter.actors.byId.b.hitPoints?.current).toBe(kind === "damage" ? 9 : 30);
  expect(encounter.rollApplications.byId[encounter.rollApplications.allIds[0]]).toMatchObject({ resultId: lastMessage().rolls?.at(-1)?.id, actorId: "b", kind, amount: 11 });
});

it("defers an effect for later application from its log card", async () => {
  setup(); send('@"Goblin Chief"/Slash');
  fireEvent.click(within(await screen.findByRole("dialog", { name: "Check result: 16" })).getByRole("button", { name: "Success" }));
  const effect = await screen.findByRole("dialog", { name: "Effect result: 11" });
  const message = lastMessage();
  fireEvent.click(within(effect).getByRole("button", { name: "Defer" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(lastMessage()).toEqual(message);
  expect(screen.queryByRole("group", { name: "Remaining effect application" })).not.toBeInTheDocument();
  expect(store.getState().encounter.present.rollApplications.allIds).toHaveLength(0);
  fireEvent.click(screen.getByRole("button", { name: /Apply damage/i }));
  expect(screen.getByRole("dialog", { name: /Apply damage/i })).toBeInTheDocument();
});

it.each([['damage', true], ['healing', false]] as const)('limits targeted %s application to eligible targets (check: %s) from the result and log', async (kind, check) => {
  const state = diceEncounter();
  const rollable = state.actors.byId.a.rollables!.byId.slash;
  rollable.effectKind = kind;
  if (!check) rollable.checkFormula = "";
  store.dispatch(loadEncounterState(state));
  setup(); send('@"Goblin Chief"/Slash -> [@Guard, @Scout]');
  if (check) {
    const dialog = within(await screen.findByRole("dialog", { name: "Check result: 16" }));
    fireEvent.click(dialog.getAllByRole("button", { name: "Success" })[0]);
    fireEvent.click(dialog.getAllByRole("button", { name: "Failure" })[1]);
    fireEvent.click(dialog.getByRole("button", { name: "Resolve effect" }));
  }
  const label = kind === "damage" ? /Apply damage/i : /Apply healing/i;
  let effect = await screen.findByRole("dialog", { name: "Effect result: 11" });
  fireEvent.click(within(effect).getByRole("button", { name: `Edit ${kind} application` }));
  let picker = within(screen.getByRole("dialog", { name: label }));
  const assertTargets = () => {
    expect(picker.getAllByRole("checkbox").map(button => button.getAttribute("aria-label")).sort()).toEqual(check ? ["Guard"] : ["Guard", "Scout"]);
    expect(picker.getByRole("checkbox", { name: "Guard" })).toBeChecked();
  };
  assertTargets();
  fireEvent.click(picker.getByRole("button", { name: "Group by faction" }));
  assertTargets();
  fireEvent.click(picker.getByRole("button", { name: "Back" }));
  effect = screen.getByRole("dialog", { name: "Effect result: 11" });
  fireEvent.click(within(effect).getByRole("button", { name: `Edit ${kind} application` }));
  const deferredResult = lastMessage();
  fireEvent.click(within(screen.getByRole("dialog", { name: label })).getByRole("button", { name: "Defer" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(lastMessage()).toEqual(deferredResult);
  expect(store.getState().encounter.present.rollApplications.allIds).toHaveLength(0);
  fireEvent.click(within(screen.getByRole("group", { name: "Remaining effect application" })).getByRole("button", { name: "Resolve effect" }));
  fireEvent.click(within(screen.getByRole("dialog", { name: "Effect result: 11" })).getByRole("button", { name: `Edit ${kind} application` }));
  picker = within(screen.getByRole("dialog", { name: label }));
  assertTargets();
  fireEvent.click(picker.getByRole("button", { name: "Defer" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("keeps each dice resolution step open on backdrop clicks while Back and Defer navigate explicitly", async () => {
  setup(); send('@"Goblin Chief"/Slash -> @Guard');
  const check = await screen.findByRole("dialog", { name: "Check result: 16" });
  fireEvent.click(check.parentElement!);
  expect(screen.getByRole("dialog", { name: "Check result: 16" })).toBe(check);
  fireEvent.click(within(check).getByRole("button", { name: "Edit effect roll for Guard" }));
  const edit = screen.getByRole("dialog", { name: "Edit effect roll" });
  fireEvent.click(edit.parentElement!);
  expect(screen.getByRole("dialog", { name: "Edit effect roll" })).toBe(edit);
  fireEvent.click(within(edit).getByRole("button", { name: "Back" }));
  fireEvent.click(within(check).getByRole("button", { name: "Success" }));
  const effect = await screen.findByRole("dialog", { name: "Effect result: 11" });
  fireEvent.click(effect.parentElement!);
  expect(screen.getByRole("dialog", { name: "Effect result: 11" })).toBe(effect);
  fireEvent.click(within(effect).getByRole("button", { name: "Edit damage application" }));
  const apply = screen.getByRole("dialog", { name: /Apply damage/i });
  fireEvent.click(apply.parentElement!);
  expect(screen.getByRole("dialog", { name: /Apply damage/i })).toBe(apply);
  fireEvent.click(within(apply).getByRole("button", { name: "Back" }));
  expect(screen.getByRole("dialog", { name: "Effect result: 11" })).toBeInTheDocument();
  fireEvent.click(within(screen.getByRole("dialog", { name: "Effect result: 11" })).getByRole("button", { name: "Edit damage application" }));
  const result = lastMessage();
  fireEvent.click(within(screen.getByRole("dialog", { name: /Apply damage/i })).getByRole("button", { name: "Defer" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(lastMessage()).toEqual(result);
  expect(store.getState().encounter.present.rollApplications.allIds).toHaveLength(0);
});
