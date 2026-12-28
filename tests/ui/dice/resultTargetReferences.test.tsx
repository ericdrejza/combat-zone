import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { Provider } from "react-redux";
import { expect, it } from "vitest";
import { evaluateDice } from "@core/dice/evaluate";
import { resolveInvocation } from "@core/dice/resolveInvocation";
import { clearSelection } from "@interaction/interactionState";
import { store } from "@store/store";
import { loadEncounterState } from "@store/encounterSlice";
import { diceEncounter } from "@tests/core/dice/fixtures";
import { DiceMessageResults } from "@ui/dice/DiceMessageResults";

it("uses the saved actor ID for check and effect target references, even after rename or deletion", () => {
  const state = diceEncounter();
  const message = '@"Goblin Chief"/Slash->@Guard';
  const invocation = { ...resolveInvocation(state, message), phase: "resolved" as const };
  state.actors.byId.b.name = "Renamed Guard";
  state.actors.byId.c.name = "Guard";
  store.dispatch(loadEncounterState(state));
  render(<Provider store={store}><DiceMessageResults message={{
    id: "roll", timestamp: 0, sender: { id: "gm", name: "GM", color: null }, message, invocation,
    rolls: [
      { ...evaluateDice("1", () => .5), role: "check", targetId: "b" },
      { ...evaluateDice("2", () => .5), role: "effect", targetId: "b" },
    ],
  }} /></Provider>);
  const target = (formula: string) => within(screen.getByRole("region", { name: `Roll result: ${formula}` })).getByRole("button", { name: "Guard" });
  for (const formula of ["1", "2"]) {
    act(() => { store.dispatch(clearSelection()); });
    const crosshair = target(formula).querySelector("svg");
    expect(crosshair).not.toBeNull();
    fireEvent.click(crosshair!);
    expect(store.getState().interaction.selection.selectedIds).toEqual(["b"]);
  }
  const deleted = structuredClone(state);
  delete deleted.actors.byId.b;
  deleted.actors.allIds = deleted.actors.allIds.filter(id => id !== "b");
  act(() => { store.dispatch(loadEncounterState(deleted)); });
  const before = store.getState().interaction;
  fireEvent.click(target("2"));
  expect(screen.getByRole("tooltip")).toBeInTheDocument();
  expect(store.getState().interaction).toBe(before);
});
