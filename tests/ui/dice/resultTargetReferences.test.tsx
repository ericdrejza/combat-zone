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
import type { DiceResult, Rollable } from "@core/dice/types";

function roll(formula: string, role: "check" | "effect", targetId?: string, metadata?: Partial<DiceResult>) {
  return { ...evaluateDice(formula, () => .5), role, targetId, ...metadata };
}

it("uses one saved actor reference for the check and effect, even after rename or deletion", () => {
  const state = diceEncounter();
  const message = '@"Goblin Chief"/Slash->@Guard';
  const invocation = { ...resolveInvocation(state, message), phase: "resolved" as const, decisions: { b: "hit" as const } };
  state.actors.byId.b.name = "Renamed Guard";
  state.actors.byId.c.name = "Guard";
  store.dispatch(loadEncounterState(state));
  render(<Provider store={store}><DiceMessageResults message={{
    id: "roll", timestamp: 0, sender: { id: "gm", name: "GM", color: null }, message, invocation,
    rolls: [roll("1", "check"), roll("2", "effect")],
  }} /></Provider>);
  const stack = () => within(screen.getByRole("region", { name: "Guard" }));
  const target = () => stack().getByRole("button", { name: "Guard" });
  expect(stack().getAllByRole("region").map(region => region.getAttribute("aria-label")))
    .toEqual(["Roll result: 1", "Roll result: 2"]);
  act(() => { store.dispatch(clearSelection()); });
  const crosshair = target().querySelector("svg");
  expect(crosshair).not.toBeNull();
  fireEvent.click(crosshair!);
  expect(store.getState().interaction.selection.selectedIds).toEqual(["b"]);
  const deleted = structuredClone(state);
  delete deleted.actors.byId.b;
  deleted.actors.allIds = deleted.actors.allIds.filter(id => id !== "b");
  act(() => { store.dispatch(loadEncounterState(deleted)); });
  const before = store.getState().interaction;
  fireEvent.click(target());
  expect(screen.getByRole("tooltip")).toBeInTheDocument();
  expect(store.getState().interaction).toBe(before);
});

function showTargetRolls(
  rolls: DiceResult[], decisions: Record<string, "hit" | "miss">,
  phase: "pending" | "resolved" = "resolved", effectKind: Rollable["effectKind"] = "damage"
) {
  const state = diceEncounter();
  state.actors.byId.a.rollables!.byId.slash.effectKind = effectKind;
  const message = '@"Goblin Chief"/Slash -> [@Guard, @Scout]';
  const invocation = { ...resolveInvocation(state, message), phase, decisions };
  store.dispatch(loadEncounterState(state));
  render(<Provider store={store}><DiceMessageResults message={{
    id: "roll", timestamp: 0, sender: { id: "gm", name: "GM", color: null }, message, invocation, rolls,
  }} /></Provider>);
}

it("stacks check and effect in target order, with previous effects after the current roll", () => {
  const effect = roll("4", "effect", "b");
  const reassigned = roll("4", "effect", "b", { assignmentFor: effect.id, assignmentTargetName: "Guard" });
  showTargetRolls([
    roll("2", "check", "c"), roll("1", "check", "b"), roll("3", "effect", "c"), effect,
    reassigned, roll("5", "effect", "b", { historical: true }),
  ], { b: "hit", c: "hit" });
  const stacks = screen.getAllByRole("region", { name: /^(Guard|Scout)$/ });
  expect(stacks.map(stack => stack.textContent)).toEqual([
    expect.stringContaining("Guard"), expect.stringContaining("Scout"),
  ]);
  expect(within(stacks[0]).getAllByRole("region").map(region => region.getAttribute("aria-label")))
    .toEqual(["Roll result: 1", "Roll result: 4", "Roll result: 5"]);
  expect(within(stacks[1]).getAllByRole("region").map(region => region.getAttribute("aria-label")))
    .toEqual(["Roll result: 2", "Roll result: 3"]);
  expect(within(stacks[0]).getAllByRole("button", { name: /Apply Damage/i })).toHaveLength(1);
});

it("shows a shared check once and puts an effect used by only one target under that target", () => {
  showTargetRolls([roll("d20", "check"), roll("d6", "effect")], { b: "hit", c: "miss" });
  const guard = within(screen.getByRole("region", { name: "Guard" }));
  const scout = within(screen.getByRole("region", { name: "Scout" }));
  expect(screen.getAllByRole("button", { name: /d20.*click to reroll/i })).toHaveLength(1);
  expect(guard.getByText("Success")).toBeInTheDocument();
  expect(guard.getByRole("region", { name: "Roll result: d6" })).toBeInTheDocument();
  expect(scout.getByText("Failure")).toBeInTheDocument();
  expect(scout.getByText("No effect")).toBeInTheDocument();
});

it("keeps a shared effect interactive once and shows an assigned effect only in its target stack", () => {
  const shared = roll("d6", "effect");
  showTargetRolls([
    roll("1", "check", "b"), roll("2", "check", "c"), shared,
    roll("d6", "effect", "c", { assignmentFor: shared.id, assignmentTargetName: "Scout" }),
  ], { b: "hit", c: "hit" });
  const guard = within(screen.getByRole("region", { name: "Guard" }));
  const scout = within(screen.getByRole("region", { name: "Scout" }));
  expect(guard.getByText("Shared effect · Damage")).toBeInTheDocument();
  expect(guard.queryByRole("button", { name: /d6.*click to reroll/i })).not.toBeInTheDocument();
  expect(scout.getByRole("button", { name: /d6.*click to reroll/i })).toBeInTheDocument();
  expect(scout.queryByText(/^Shared effect/)).not.toBeInTheDocument();
  expect(screen.getAllByRole("button", { name: /d6.*click to reroll/i })).toHaveLength(2);
});

it.each([["damage", "Effect · Damage"], ["healing", "Effect · Healing"], ["none", "Effect"]] as const)(
  "labels a %s effect using its saved kind",
  (kind, label) => {
    showTargetRolls([roll("d20", "check"), roll("d6", "effect", "b")], { b: "hit", c: "miss" }, "resolved", kind);
    const effect = within(screen.getByRole("region", { name: "Roll result: d6" }));
    expect(effect.getByText(label)).toBeInTheDocument();
  }
);

it("does not show committed outcomes or enable applications while revisiting a check", () => {
  showTargetRolls([roll("d20", "check"), roll("d6", "effect")], { b: "hit", c: "miss" }, "pending");
  expect(screen.queryByText("No effect")).not.toBeInTheDocument();
  expect(screen.queryByText("Success")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Apply Damage/i })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Resolve check" })).toBeInTheDocument();
});
