import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { store } from "@store/store";
import { editLockedRuler, lockRulerDraft, setActiveTool, setRulerDraft } from "@interaction/interactionState";
import { selectRulerDraft } from "@interaction/rulerState";
import { loadEncounterState } from "@store/encounterSlice";
import { diceEncounter } from "@tests/core/dice/fixtures";
import { saveRuler } from "@core/measurement/rulerMutations";
import { rulerNavigationPoint } from "@ui/canvas/ruler/rulerNavigationPoint";
import { createZone } from "@entities/zone/zoneMutations";
import { movementRulesFor } from "@tests/core/movement/ruleFixtures";
import { CONDITIONS } from "@ui/status/markerCatalog";
import { renderApp } from "@tests/ui/renderApp";

it("finds named entities, narrows highlights to the chosen entity, and retains the active tool", async () => {
  const user = userEvent.setup();
  const view = renderApp();
  const encounter = createZone(diceEncounter(), { id: "gate", name: "Guard Gate", polygon: [{ x: 20, y: 20 }, { x: 100, y: 20 }, { x: 100, y: 100 }, { x: 20, y: 100 }] });
  encounter.movementRules = movementRulesFor("free");
  encounter.actors.byId.b.spatialPosition = { x: 150, y: 130 };
  encounter.actors.byId.b.statusEffects = [CONDITIONS[0].id];
  encounter.actors.byId.c.spatialPosition = { x: 250, y: 230 };
  act(() => store.dispatch(loadEncounterState(encounter)));
  const history = store.getState().encounter;
  const tool = store.getState().interaction.activeToolId;
  fireEvent.keyDown(window, { key: "f", ctrlKey: true });
  const search = screen.getByRole("search", { name: "Find entities" });
  const input = within(search).getByRole("textbox");
  expect(input).toHaveFocus();
  await user.type(input, "guard");
  expect(view.container.querySelector('[data-find-actor="b"]')).toBeInTheDocument();
  expect(view.container.querySelector('[data-find-actor="c"]')).not.toBeInTheDocument();
  expect(view.container.querySelector('[data-find-zone="gate"]')).toBeInTheDocument();
  const guard = within(search).getByRole("button", { name: "Guard actor" });
  const highlight = () => view.container.querySelector('[data-find-highlight-id="b"]');
  expect(highlight()).toHaveAttribute("data-find-highlight", "outline");
  await user.hover(guard);
  expect(highlight()).toHaveAttribute("data-find-highlight", "glow");
  expect(store.getState().interaction.entityFind?.selected).toBeNull();
  await user.unhover(guard);
  expect(highlight()).toHaveAttribute("data-find-highlight", "outline");
  await user.tab();
  expect(guard).toHaveFocus();
  expect(highlight()).toHaveAttribute("data-find-highlight", "glow");
  expect(store.getState().interaction.entityFind?.selected).toBeNull();
  await user.tab({ shift: true });
  expect(input).toHaveFocus();
  expect(highlight()).toHaveAttribute("data-find-highlight", "outline");
  await user.keyboard("{ArrowDown}");
  expect(highlight()).not.toBeInTheDocument();
  await user.keyboard("{ArrowUp}");
  expect(highlight()).toHaveAttribute("data-find-highlight", "outline");
  await user.click(guard);
  expect(input).toHaveValue("Guard");
  expect(view.container.querySelector('[data-find-zone="gate"]')).not.toBeInTheDocument();
  expect(view.container.querySelector('[data-find-actor="b"]')).toBeInTheDocument();
  const detailReference = view.container.querySelector('mask use[href="#actor-overlay-b"]');
  expect(detailReference).toBeInTheDocument();
  const detailLayer = document.getElementById("actor-overlay-b")!;
  expect(within(detailLayer).getByRole("progressbar")).toBeInTheDocument();
  expect(within(detailLayer).getByRole("img", { name: CONDITIONS[0].label })).toBeInTheDocument();
  expect(view.container.querySelector('mask use[href="#actor-overlay-c"]')).not.toBeInTheDocument();
  expect(store.getState().interaction.activeToolId).toBe(tool);
  expect(store.getState().encounter).toBe(history);
  await user.click(screen.getByLabelText("SVG encounter workspace"));
  expect(screen.getByRole("search", { name: "Find entities" })).toBeInTheDocument();
  await user.keyboard("{Control>}f{/Control}");
  expect(input).toHaveFocus();
  expect(input).toHaveValue("Guard");
  expect((input as HTMLInputElement).selectionStart).toBe(0);
  expect((input as HTMLInputElement).selectionEnd).toBe(5);
  expect(within(search).getByRole("button", { name: "Guard actor" })).toBeInTheDocument();
  expect(within(search).getByRole("button", { name: "Guard Gate zone" })).toBeInTheDocument();
  expect(store.getState().interaction.entityFind?.selected).toBeNull();
  expect(highlight()).toHaveAttribute("data-find-highlight", "outline");
  expect(view.container.querySelector('[data-find-zone="gate"]')).toBeInTheDocument();
  (input as HTMLInputElement).setSelectionRange(2, 2);
  await user.keyboard("{Control>}f{/Control}");
  expect((input as HTMLInputElement).selectionStart).toBe(0);
  expect((input as HTMLInputElement).selectionEnd).toBe(5);
  await user.keyboard("gate");
  await user.keyboard("{Enter}");
  expect(input).toHaveValue("Guard Gate");
  expect(view.container.querySelector('[data-find-zone="gate"]')).toBeInTheDocument();
  expect(view.container.querySelector('[data-find-actor="b"]')).not.toBeInTheDocument();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("search", { name: "Find entities" })).not.toBeInTheDocument();
  expect(view.container.querySelector("[data-entity-find-overlay]")).not.toBeInTheDocument();
  fireEvent.keyDown(window, { key: "f", ctrlKey: true });
  await user.click(screen.getByRole("button", { name: "Close Find" }));
  expect(screen.queryByRole("search", { name: "Find entities" })).not.toBeInTheDocument();
});


it.each([
  { kind: "actor", name: "Guard", id: "b", targetKind: "actor", targetId: "b", chooseSuggestion: true },
  { kind: "zone", name: "Guard Gate", id: "gate", targetKind: "zone", targetId: "gate", chooseSuggestion: true },
  { kind: "actor", name: "Guard", id: "b", targetKind: "actor", targetId: "c", chooseSuggestion: true },
  { kind: "actor", name: "Guard", id: "b", targetKind: "zone", targetId: "gate", chooseSuggestion: false }
] as const)("exits Find when selecting $targetKind $targetId while searching for $name", async ({ kind, name, id, targetKind, targetId, chooseSuggestion }) => {
  const user = userEvent.setup();
  const view = renderApp();
  const encounter = createZone(diceEncounter(), { id: "gate", name: "Guard Gate", polygon: [{ x: 20, y: 20 }, { x: 100, y: 20 }, { x: 100, y: 100 }, { x: 20, y: 100 }] });
  encounter.movementRules = movementRulesFor("free");
  encounter.actors.byId.b.spatialPosition = { x: 150, y: 130 };
  encounter.actors.byId.c.spatialPosition = { x: 250, y: 230 };
  act(() => {
    store.dispatch(loadEncounterState(encounter));
    store.dispatch(setActiveTool("select"));
  });
  fireEvent.keyDown(window, { key: "f", ctrlKey: true });
  const search = screen.getByRole("search", { name: "Find entities" });
  await user.type(within(search).getByRole("textbox"), name);
  if (chooseSuggestion) {
    await user.click(within(search).getByRole("button", { name: `${name} ${kind}` }));
    expect(store.getState().interaction.entityFind?.selected).toEqual({ kind, id });
  }

  fireEvent.click(view.container.querySelector(`[data-entity-type="${targetKind}"][data-entity-id="${targetId}"]`)!);
  expect(store.getState().interaction.selection.selectedIds).toEqual([targetId]);
  expect(store.getState().interaction.entityFind).toBeNull();
  expect(search).not.toBeInTheDocument();
  expect(view.container.querySelector("[data-entity-find-overlay]")).not.toBeInTheDocument();
});


it.each([
  { kind: "actor", name: "Guard", id: "b", tool: "zone", expectedTool: "select" },
  { kind: "zone", name: "Guard Gate", id: "gate", tool: "zone", expectedTool: "zone" }
] as const)("selects the located $kind on a second Enter", async ({ kind, name, id, tool, expectedTool }) => {
  const user = userEvent.setup();
  const view = renderApp();
  const encounter = createZone(diceEncounter(), { id: "gate", name: "Guard Gate", polygon: [{ x: 20, y: 20 }, { x: 100, y: 20 }, { x: 100, y: 100 }, { x: 20, y: 100 }] });
  encounter.movementRules = movementRulesFor("free");
  encounter.actors.byId.b.spatialPosition = { x: 150, y: 130 };
  act(() => {
    store.dispatch(loadEncounterState(encounter));
    store.dispatch(setActiveTool(tool));
  });
  fireEvent.keyDown(window, { key: "f", ctrlKey: true });
  const search = screen.getByRole("search", { name: "Find entities" });
  await user.type(within(search).getByRole("textbox"), name);
  await user.keyboard("{Enter}");
  expect(store.getState().interaction.entityFind?.selected).toEqual({ kind, id });
  expect(store.getState().interaction.activeToolId).toBe(tool);
  expect(store.getState().interaction.selection.selectedIds).toEqual([]);

  await user.keyboard("{Enter}");
  expect(store.getState().interaction.selection.selectedEntityType).toBe(kind);
  expect(store.getState().interaction.selection.selectedIds).toEqual([id]);
  expect(store.getState().interaction.activeToolId).toBe(expectedTool);
  expect(store.getState().interaction.entityFind).toBeNull();
  expect(search).not.toBeInTheDocument();
  expect(view.container.querySelector("[data-entity-find-overlay]")).not.toBeInTheDocument();
});


it.each(["Enter", "click"] as const)("locates a named saved ruler and selects it with %s", async method => {
  const user = userEvent.setup();
  const view = renderApp();
  const ruler = { id: "blast", name: "Blast radius", points: [{ x: 200, y: 200 }, { x: 250, y: 200 }], options: { shape: "circle" as const }, color: null, opacity: null };
  const base = diceEncounter();
  base.movementRules = { ...movementRulesFor("free"), snapToGrid: false };
  const encounter = saveRuler(saveRuler(base, ruler), { ...ruler, id: "unnamed", name: "", points: [{ x: 400, y: 400 }, { x: 450, y: 400 }] });
  act(() => {
    store.dispatch(loadEncounterState(encounter));
    store.dispatch(setActiveTool("select"));
  });
  const history = store.getState().encounter;
  expect(rulerNavigationPoint(encounter, ruler)).toEqual({ x: 200, y: 200 });
  fireEvent.keyDown(window, { key: "f", ctrlKey: true });
  const search = screen.getByRole("search", { name: "Find entities" });
  await user.type(within(search).getByRole("textbox"), "blast");
  const suggestion = within(search).getByRole("button", { name: "Blast radius ruler" });
  expect(view.container.querySelector('mask use[data-find-ruler="blast"]')).toBeInTheDocument();
  expect(view.container.querySelector('[data-find-ruler="unnamed"]')).not.toBeInTheDocument();
  const highlight = view.container.querySelector('[data-find-highlight-id="blast"]');
  expect(highlight).toHaveAttribute("data-find-highlight", "outline");
  await user.hover(suggestion);
  expect(highlight).toHaveAttribute("data-find-highlight", "glow");
  await user.click(suggestion);
  expect(store.getState().interaction.entityFind?.selected).toEqual({ kind: "ruler", id: ruler.id });
  expect(view.container.querySelector('mask use[href="#ruler-graphic-blast"]')).toBeInTheDocument();
  const label = within(document.getElementById("ruler-graphic-blast")!).getByLabelText("Measurement result");
  expect(label).toHaveTextContent(ruler.name);
  if (method === "Enter") await user.keyboard("{Enter}");
  else fireEvent.click(label);
  expect(store.getState().interaction.rulerPropertiesId).toBe(ruler.id);
  expect(store.getState().interaction.editingRuler).toBeNull();
  expect(store.getState().interaction.entityFind).toBeNull();
  expect(search).not.toBeInTheDocument();
  expect(store.getState().encounter).toBe(history);
});


it.each(["draft", "edit"] as const)("retains an unfinished ruler %s when selecting another located artifact", async mode => {
  const user = userEvent.setup();
  renderApp();
  const ruler = { id: "blast", name: "Blast radius", points: [{ x: 200, y: 200 }, { x: 250, y: 200 }], options: { shape: "circle" as const }, color: null, opacity: null };
  const unfinished = { ...ruler, id: "other", name: "Other measurement", points: [{ x: 400, y: 400 }, { x: 450, y: 400 }] };
  const base = diceEncounter();
  const encounter = saveRuler(saveRuler(base, ruler), unfinished);
  act(() => {
    store.dispatch(loadEncounterState(encounter));
    store.dispatch(setActiveTool("ruler"));
    if (mode === "edit") store.dispatch(editLockedRuler(unfinished.id));
    else store.dispatch(setRulerDraft({ points: unfinished.points, complete: false }));
  });
  const draft = selectRulerDraft(store.getState());
  const history = store.getState().encounter;
  fireEvent.keyDown(window, { key: "f", ctrlKey: true });
  const search = screen.getByRole("search", { name: "Find entities" });
  await user.type(within(search).getByRole("textbox"), ruler.name);
  await user.keyboard("{Enter}");
  expect(store.getState().interaction.entityFind?.selected?.id).toBe(ruler.id);
  await user.keyboard("{Enter}");
  expect(selectRulerDraft(store.getState())).toEqual(draft);
  expect(store.getState().interaction.entityFind?.selected?.id).toBe(ruler.id);
  expect(store.getState().encounter).toBe(history);
  fireEvent.click(within(document.getElementById("ruler-graphic-blast")!).getByLabelText("Measurement result"));
  expect(selectRulerDraft(store.getState())).toEqual(draft);
  expect(search).toBeInTheDocument();

  act(() => store.dispatch(lockRulerDraft()));
  expect(selectRulerDraft(store.getState())).toBeNull();
  expect(store.getState().interaction.entityFind?.selected?.id).toBe(ruler.id);
  await user.keyboard("{Enter}");
  expect(store.getState().interaction.rulerPropertiesId).toBe(ruler.id);
  expect(search).not.toBeInTheDocument();
});
