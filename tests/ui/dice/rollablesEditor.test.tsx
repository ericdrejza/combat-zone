import { OPEN_DICE_NOTATION_EVENT } from "@ui/settings/settingsNavigation";
import { resetAppStore } from "@tests/ui/renderApp";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Provider } from "react-redux";
import { beforeEach, expect, it } from "vitest";
import { diceEncounter, slash } from "@tests/core/dice/fixtures";
import { selectEntity, setActiveTool } from "@interaction/interactionState";
import { store } from "@store/store";
import { loadEncounterState, undoEncounterChange, redoEncounterChange } from "@store/encounterSlice";
import { setPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import { StatusPanel } from "@ui/panels/StatusPanel";

beforeEach(() => { setPersistenceWritable(true); });
function setup(empty = false, sound = false, unassigned = false) {
  resetAppStore();
  const state = diceEncounter();
  state.actors.byId.a.rollables = empty ? { allIds: [], byId: {} } : {
    allIds: ["slash", "heal"], byId: { slash: { ...slash }, heal: { ...slash, id: "heal", name: "Restore", checkFormula: "", checkRollMode: "shared", effectKind: "healing" } }
  };
  if (sound) {
    state.actors.byId.a.audioGroupIds = ["g", "other"];
    state.audioCueGroups = { allIds: ["g", "other", "unassigned"], byId: {
      g: { id: "g", name: "Attack", section: "actor", repeat: false },
      other: { id: "other", name: "Other", section: "actor", repeat: false },
      unassigned: { id: "unassigned", name: "Unassigned", section: "actor", repeat: false }
    } };
    state.audioCues = { allIds: ["cue"], byId: { cue: { id: "cue", libraryNodeId: "asset", placement: { type: "group", groupId: "g" }, type: "effect", volume: .5, repeat: false, repeatDelay: { minimumDelaySeconds: 0, maximumDelaySeconds: 0 }, triggers: [], triggersEnabled: false } } };
  }
  if (unassigned) {
    state.actors.byId.a.audioGroupIds = ["other"];
    Object.assign(state.actors.byId.a.rollables!.byId.slash, { audioGroupId: "g", audioCueId: "cue" });
  }
  store.dispatch(loadEncounterState(state));
  store.dispatch(setActiveTool("select"));
  store.dispatch(selectEntity({ entityType: "actor", ids: ["a"] }));
  render(<Provider store={store}><StatusPanel /></Provider>);
  fireEvent.click(screen.getByRole("button", { name: "Edit Rollables" }));
}
function openSelector() {
  const selector = screen.getByRole("combobox", { name: "Rollable to edit" });
  fireEvent.click(selector); return selector;
}
it("creates from the selector like the counter editor, selecting the new draft and requiring its effect", async () => {
  setup(true);
  expect(screen.queryByRole("combobox", { name: "Rollable to edit" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Create new Rollable" }));
  expect(screen.getByRole("combobox", { name: "Rollable to edit" })).toHaveTextContent("Unnamed Rollable");
  expect(screen.getByRole("combobox", { name: "Rollable to edit" })).toHaveAttribute("aria-expanded", "false");
  fireEvent.change(screen.getByRole("textbox", { name: "Rollable name" }), { target: { value: "Skill" } });
  fireEvent.change(screen.getByRole("textbox", { name: "Check roll" }), { target: { value: "d20" } });
  expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  expect(screen.getByRole("textbox", { name: "Effect roll" })).toBeRequired();
  fireEvent.change(screen.getByRole("textbox", { name: "Effect roll" }), { target: { value: "  " } });
  expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  fireEvent.change(screen.getByRole("textbox", { name: "Effect roll" }), { target: { value: "d6" } });
  fireEvent.change(screen.getByRole("combobox", { name: "Effect kind" }), { target: { value: "none" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(store.getState().encounter.present.actors.byId.a.rollables!.allIds).toHaveLength(1));
  const saved = store.getState().encounter.present.actors.byId.a.rollables!;
  expect(saved.byId[saved.allIds[0]]).toMatchObject({ name: "Skill", effectFormula: "d6", effectKind: "none" });
});
it("keeps the dropdown open across successive reorders and commits order once with undo/redo", async () => {
  setup(); const selector = openSelector();
  const popup = screen.getByRole("dialog", { name: "Rollable to edit" });
  fireEvent.click(within(popup).getByRole("button", { name: "Move Restore up" }));
  expect(selector).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByRole("textbox", { name: "Rollable name" })).toHaveValue("Slash");
  fireEvent.click(within(popup).getByRole("button", { name: "Move Restore down" }));
  expect(selector).toHaveAttribute("aria-expanded", "true");
  fireEvent.click(within(popup).getByRole("button", { name: "Move Restore up" }));
  expect(store.getState().encounter.present.actors.byId.a.rollables!.allIds).toEqual(["slash", "heal"]);
  fireEvent.click(within(popup).getByRole("button", { name: "Restore" }));
  expect(selector).toHaveAttribute("aria-expanded", "false");
  expect(screen.getByRole("textbox", { name: "Rollable name" })).toHaveValue("Restore");
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(store.getState().encounter.present.actors.byId.a.rollables!.allIds).toEqual(["heal", "slash"]));
  expect(store.getState().encounter.past).toHaveLength(1);
  act(() => { store.dispatch(undoEncounterChange()); });
  expect(store.getState().encounter.present.actors.byId.a.rollables!.allIds).toEqual(["slash", "heal"]);
  act(() => { store.dispatch(redoEncounterChange()); });
  expect(store.getState().encounter.present.actors.byId.a.rollables!.allIds).toEqual(["heal", "slash"]);
});
it("Escape closes the dropdown first and leaves the editor and draft open", () => {
  setup(); const selector = openSelector();
  fireEvent.keyDown(screen.getByRole("dialog", { name: "Rollable to edit" }), { key: "Escape" });
  expect(selector).toHaveAttribute("aria-expanded", "false");
  expect(screen.getByRole("textbox", { name: "Rollable name" })).toHaveValue("Slash");
  expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
});
it("deletion stays a draft and Cancel preserves the list", () => {
  setup(); fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  expect(screen.getByRole("textbox", { name: "Rollable name" })).toHaveValue("Restore");
  expect(store.getState().encounter.present.actors.byId.a.rollables!.allIds).toEqual(["slash", "heal"]);
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("textbox", { name: "Rollable name" })).not.toBeInTheDocument();
  expect(store.getState().encounter.present.actors.byId.a.rollables!.allIds).toEqual(["slash", "heal"]);
});

it("opens notation help from either formula without saving or losing the draft", () => {
  setup();
  const requests: Event[] = [];
  const listener = (event: Event) => requests.push(event);
  window.addEventListener(OPEN_DICE_NOTATION_EVENT, listener);
  try {
    fireEvent.change(screen.getByRole("textbox", { name: "Check roll" }), { target: { value: "d20+7" } });
    for (const formula of ["Check", "Effect"]) {
      fireEvent.click(screen.getByRole("button", { name: `${formula} roll notation help` }));
      expect(screen.getByRole("textbox", { name: "Check roll" })).toHaveValue("d20+7");
    }
    expect(requests).toHaveLength(2);
    expect(store.getState().encounter.past).toHaveLength(0);
  } finally { window.removeEventListener(OPEN_DICE_NOTATION_EVENT, listener); }
});

it('saves the per-Rollable check mode in one history step and restores it with undo/redo', async () => {
  setup();
  const mode = screen.getByRole('combobox', { name: 'Check roll mode' }); expect(mode).toHaveValue('shared');
  const check = screen.getByRole("textbox", { name: "Check roll" });
  fireEvent.change(check, { target: { value: "" } });
  expect(mode).toBeDisabled();
  fireEvent.change(check, { target: { value: "d20+5" } });
  expect(mode).toBeEnabled();
  fireEvent.change(mode, { target: { value: 'ask' } });
  expect(store.getState().encounter.present.actors.byId.a.rollables!.byId.slash.checkRollMode).toBe('shared');
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(store.getState().encounter.present.actors.byId.a.rollables!.byId.slash.checkRollMode).toBe('ask');
  act(() => store.dispatch(undoEncounterChange()));
  expect(store.getState().encounter.present.actors.byId.a.rollables!.byId.slash.checkRollMode).toBe('shared');
  act(() => store.dispatch(redoEncounterChange()));
  expect(store.getState().encounter.present.actors.byId.a.rollables!.byId.slash.checkRollMode).toBe('ask');
});

it('saves the effect roll mode and restores the original mode through history', async () => {
  setup();
  const mode = screen.getByRole('combobox', { name: 'Effect roll mode' });
  expect(mode).toHaveValue('shared');
  fireEvent.change(mode, { target: { value: 'perTarget' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  const current = () => store.getState().encounter.present.actors.byId.a.rollables!.byId.slash.effectRollMode ?? 'shared';
  expect(current()).toBe('perTarget');
  act(() => store.dispatch(undoEncounterChange()));
  expect(current()).toBe('shared');
  act(() => store.dispatch(redoEncounterChange()));
  expect(current()).toBe('perTarget');
});

it("selects a specific sound cue, resets it on group change, and saves with undo/redo", async () => {
  setup(false, true);
  const group = screen.getByRole("combobox", { name: "Sound group" });
  const cue = screen.getByRole("combobox", { name: "Audio cue" });
  expect(cue).toBeDisabled();
  expect(within(group).queryByRole("option", { name: "Unassigned" })).not.toBeInTheDocument();
  fireEvent.change(group, { target: { value: "g" } });
  expect(cue).toBeEnabled();
  expect(cue).toHaveValue("");
  fireEvent.change(cue, { target: { value: "cue" } });
  fireEvent.change(group, { target: { value: "other" } });
  expect(cue).toHaveValue("");
  fireEvent.change(group, { target: { value: "g" } });
  fireEvent.change(cue, { target: { value: "cue" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  const current = () => store.getState().encounter.present.actors.byId.a.rollables!.byId.slash;
  expect(current()).toMatchObject({ audioGroupId: "g", audioCueId: "cue" });
  act(() => store.dispatch(undoEncounterChange()));
  expect(current().audioGroupId).toBeNull();
  act(() => store.dispatch(redoEncounterChange()));
  expect(current()).toMatchObject({ audioGroupId: "g", audioCueId: "cue" });
});

it("repairs a preserved unassigned sound link directly from the editor", async () => {
  setup(false, true, true);
  const group = screen.getByRole("combobox", { name: "Sound group" });
  const cue = screen.getByRole("combobox", { name: "Audio cue" });
  expect(group).toHaveValue("g");
  expect(cue).toBeDisabled();
  const repair = screen.getByRole("button", { name: "Assign Attack to Goblin Chief" });
  fireEvent.click(repair);
  await waitFor(() => expect(cue).toBeEnabled());
  expect(group).toHaveValue("g");
  expect(cue).toHaveValue("cue");
  expect(store.getState().encounter.present.actors.byId.a.audioGroupIds).toEqual(["other", "g"]);
  act(() => store.dispatch(undoEncounterChange()));
  expect(cue).toBeDisabled();
  expect(screen.getByRole("button", { name: "Assign Attack to Goblin Chief" })).toBeInTheDocument();
});

it("clears an unrepaired sound link only when its Rollable is edited and saved", async () => {
  setup(false, true, true);
  fireEvent.change(screen.getByRole("textbox", { name: "Rollable name" }), { target: { value: "Strike" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(store.getState().encounter.present.actors.byId.a.rollables!.byId.slash).toMatchObject({ name: "Strike", audioGroupId: null, audioCueId: null });
  act(() => store.dispatch(undoEncounterChange()));
  expect(store.getState().encounter.present.actors.byId.a.rollables!.byId.slash).toMatchObject({ name: "Slash", audioGroupId: "g", audioCueId: "cue" });
});
