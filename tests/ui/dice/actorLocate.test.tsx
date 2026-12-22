import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { store } from "@store/store";
import { loadEncounterState, sendChatMessage } from "@store/encounterSlice";
import { setPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import { diceEncounter } from "@tests/core/dice/fixtures";
import { movementRulesFor } from "@tests/core/movement/ruleFixtures";
import { renderApp } from "@tests/ui/renderApp";
import { evaluateDice } from "@core/dice/evaluate";
import { resolveInvocation } from "@core/dice/resolveInvocation";
import { rollFormulas } from "@core/dice/workerClient";
import { requestRollResolution } from "@ui/dice/resolutionRequests";

vi.mock("@core/dice/workerClient", () => ({ rollFormulas: vi.fn(), rerollDie: vi.fn() }));
beforeEach(() => {
  setPersistenceWritable(true);
  vi.mocked(rollFormulas).mockImplementation(async formulas => formulas.map(formula => evaluateDice(formula, () => .5)));
});

function openCheck(placed: boolean) {
  const view = renderApp();
  const state = diceEncounter();
  if (placed) {
    state.movementRules = movementRulesFor("free");
    state.actors.byId.b.spatialPosition = { x: 150, y: 130 };
    state.actors.byId.c.spatialPosition = { x: 250, y: 230 };
  }
  const message = '@"Goblin Chief"/Slash -> [@Guard, @Scout]';
  act(() => store.dispatch(loadEncounterState(state)));
  act(() => {
    store.dispatch(sendChatMessage({ id: "locate-check", message, timestamp: 1, sender: { id: "gm", name: "GM", color: null },
      invocation: resolveInvocation(state, message), rolls: [{ ...evaluateDice("d20+5", () => .5), role: "check" }] }));
    requestRollResolution("locate-check");
  });
  return view;
}

it("temporarily suspends check and effect dialogs while locating a canvas actor", async () => {
  const user = userEvent.setup();
  const view = openCheck(true);
  const check = await screen.findByRole("dialog", { name: "Check result: 16" });
  const choices = within(check).getAllByRole("button", { name: "Success" });
  fireEvent.click(choices[0]);
  const selection = store.getState().interaction.selection;
  const history = store.getState().encounter;
  fireEvent.click(within(check).getByRole("button", { name: "Locate Scout" }));
  expect(screen.queryByRole("dialog", { name: "Check result: 16" })).not.toBeInTheDocument();
  expect(store.getState().interaction.actorLocate).toEqual({ actorId: "c", zoneless: false });
  expect(view.container.querySelector('[data-actor-locate-overlay="c"]')).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Click or press any key to stop locating");
  await user.click(screen.getByLabelText("SVG encounter workspace"));
  expect(store.getState().interaction.actorLocate).toBeNull();
  expect(screen.getByRole("dialog", { name: "Check result: 16" })).toBe(check);
  expect(choices[0]).toHaveAttribute("aria-pressed", "true");
  expect(store.getState().interaction.selection).toEqual(selection);
  expect(store.getState().encounter).toBe(history);

  fireEvent.click(choices[1]);
  fireEvent.click(within(check).getByRole("button", { name: "Resolve effect" }));
  const effect = await screen.findByRole("dialog", { name: "Effect result: 11" });
  fireEvent.click(within(effect).getByRole("button", { name: "Locate Guard" }));
  expect(screen.queryByRole("dialog", { name: "Effect result: 11" })).not.toBeInTheDocument();
  expect(view.container.querySelector('[data-actor-locate-overlay="b"]')).toBeInTheDocument();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.getByRole("dialog", { name: "Effect result: 11" })).toBe(effect);
  expect(view.container.querySelector("[data-actor-locate-overlay]")).not.toBeInTheDocument();
  await waitFor(() => expect(within(effect).getByRole("button", { name: "Locate Guard" })).toHaveFocus());
});

it("reveals an unplaced target in the Zoneless panel and restores the same check", async () => {
  openCheck(false);
  const dialog = await screen.findByRole("dialog", { name: "Check result: 16" });
  fireEvent.click(within(dialog).getByRole("button", { name: "Locate Guard" }));
  expect(store.getState().interaction.actorLocate).toEqual({ actorId: "b", zoneless: true });
  expect(screen.queryByRole("dialog", { name: "Check result: 16" })).not.toBeInTheDocument();
  const panelToken = await screen.findByRole("button", { name: "Guard" });
  expect(panelToken).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(panelToken);
  expect(screen.getByRole("dialog", { name: "Check result: 16" })).toBe(dialog);
  expect(store.getState().interaction.actorLocate).toBeNull();
  expect(store.getState().interaction.selection.selectedIds).toEqual([]);
});

it("reveals zoneless targets in the compact drawer and returns to the hosted dialog", async () => {
  const original = window.matchMedia;
  window.matchMedia = vi.fn((query: string) => ({
    matches: query === "(width < 1024px)",
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  } as unknown as MediaQueryList));
  try {
    openCheck(false);
    const check = await screen.findByRole("dialog", { name: "Check result: 16" });
    fireEvent.click(within(check).getByRole("button", { name: "Locate Guard" }));
    const drawer = await screen.findByRole("dialog", { name: "Zoneless panel" });
    expect(within(drawer).getByRole("button", { name: "Guard" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: " " });
    expect(screen.getByRole("dialog", { name: "Check result: 16" })).toBe(check);
    expect(store.getState().interaction.actorLocate).toBeNull();
  } finally {
    window.matchMedia = original;
  }
});
