import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { evaluateDice } from "@core/dice/evaluate";
import { rollFormulas } from "@core/dice/workerClient";
import { createEngagement } from "@entities/engagement/engagementMutations";
import { createZone } from "@entities/zone/zoneMutations";
import { COMPACT_LAYOUT_QUERY } from "@hooks/useCompactLayout";
import { TOUCH_PRIMARY_INPUT_QUERY } from "@hooks/useMobileControls";
import { selectEntity, setActiveTool, setTouchMultiSelect } from "@interaction/interactionState";
import { loadEncounterState } from "@store/encounterSlice";
import { setPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import { store } from "@store/store";
import { diceEncounter, slash } from "@tests/core/dice/fixtures";
import { getCanvas, mockCanvasBounds, renderApp } from "@tests/ui/renderApp";
import { createRectanglePolygon } from "@ui/canvas/zones/zoneGeometry";

vi.mock("@core/dice/workerClient", () => ({ rollFormulas: vi.fn() }));
const roll = vi.mocked(rollFormulas);

function encounter() {
  const state = createZone(diceEncounter(), {
    id: "yard",
    name: "Yard",
    polygon: createRectanglePolygon({ x: 100, y: 100 }, { x: 320, y: 320 })
  });
  state.actors.byId.b.currentZoneId = "yard";
  state.actors.byId.c.name = "Guard";
  state.actors.byId.a.rollables = {
    allIds: [slash.id, "general"],
    byId: {
      slash: { ...slash, checkFormula: "" },
      general: { ...slash, id: "general", name: "General roll", effectKind: "none" }
    }
  };
  return state;
}

function setup(includeEngagement = false) {
  const app = renderApp();
  let state = encounter();
  if (includeEngagement) {
    state.actors.byId.c.currentZoneId = "yard";
    state = createEngagement(state, { id: "melee", parentZoneId: "yard", participantIds: ["b", "c"] });
  }
  act(() => {
    store.dispatch(loadEncounterState(state));
    store.dispatch(setActiveTool("actor"));
    store.dispatch(selectEntity({ entityType: "actor", ids: ["a"] }));
  });
  return app;
}

const startLabel = "Choose targets for Slash";
const confirmLabel = "Confirm targets";
const cancelLabel = "Cancel targeting";

function start() {
  fireEvent.click(screen.getByRole("button", { name: startLabel }));
}

function canvasGuard() {
  return within(getCanvas()).getByLabelText("Guard");
}

function openZoneless() {
  const show = screen.queryByRole("button", { name: "Show Zoneless panel" });
  if (show) fireEvent.click(show);
  const expand = screen.queryByRole("button", { name: /Zoneless.*expand|expand.*Zoneless/i });
  if (expand) fireEvent.click(expand);
}

function lastRoll() {
  const { allIds, byId } = store.getState().encounter.present.chatMessages;
  return byId[allIds.at(-1)!];
}

async function expectTargets(ids: string[]) {
  await waitFor(() => expect(lastRoll()?.invocation?.targets.map(target => target.id)).toEqual(ids));
  expect(roll).toHaveBeenCalledOnce();
  expect(store.getState().interaction.selection.selectedIds).toEqual(["a"]);
  expect(store.getState().encounter.past).toHaveLength(0);
  expect(store.getState().encounter.present.actors.byId.b.hitPoints?.current).toBe(20);
  expect(screen.queryByRole("button", { name: cancelLabel })).not.toBeInTheDocument();
}

beforeEach(() => {
  setPersistenceWritable(true);
  roll.mockReset();
  roll.mockImplementation(async formulas => formulas.map(formula => evaluateDice(formula, () => 0.5)));
});

it("launches against the clicked canvas actor and matches duplicate names by ID", async () => {
  setup();
  expect(screen.queryByRole("button", { name: "Choose targets for General roll" })).not.toBeInTheDocument();
  start();
  fireEvent.click(canvasGuard(), { detail: 1 });
  await expectTargets(["b"]);
  expect(lastRoll().references?.map(reference => reference.entityId)).toEqual(["a", "b"]);
  expect(await screen.findByRole("dialog", { name: /Effect result/ })).toBeInTheDocument();
});

it("replaces a pending batch when a Zoneless actor is picked without Shift", async () => {
  setup();
  openZoneless();
  start();
  fireEvent.click(canvasGuard(), { shiftKey: true });
  fireEvent.click(screen.getByRole("button", { name: "Guard" }), { detail: 1 });
  await expectTargets(["c"]);
});

it.each([false, true])("batches Ctrl-clicks across the canvas and Zoneless panel with early key release=%s", async releaseBeforeClick => {
  setup();
  openZoneless();
  start();
  const tokens = [canvasGuard(), screen.getByRole("button", { name: "Guard" })];
  for (const token of tokens) {
    if (releaseBeforeClick) {
      const pointer = { button: 0, pointerId: 1, pointerType: "mouse" };
      fireEvent.pointerDown(token, { ...pointer, ctrlKey: true });
      fireEvent.pointerUp(token, pointer);
    }
    fireEvent.click(token, { button: 0, detail: 1, ctrlKey: !releaseBeforeClick });
    expect(roll).not.toHaveBeenCalled();
  }
  fireEvent.keyDown(getCanvas(), { key: "Enter" });
  await expectTargets(["b", "c"]);
});

it.each(["Yard", "Engagement"])("stages %s members on Ctrl-click until confirmed", async label => {
  setup(true);
  start();
  fireEvent.click(await within(getCanvas()).findByLabelText(label), { button: 0, ctrlKey: true, detail: 1 });
  expect(roll).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: confirmLabel }));
  await expectTargets(["b", "c"]);
});

it.each(["Yard", "Engagement"])("adds %s members with Shift and toggles them individually with Ctrl", async label => {
  setup(true);
  start();
  const canvas = getCanvas();
  const group = await within(canvas).findByLabelText(label);
  const firstActor = within(canvas).getAllByLabelText("Guard").find(token => token.dataset.entityId === "b")!;
  fireEvent.click(firstActor, { shiftKey: true });
  fireEvent.click(group, { shiftKey: true });
  expect(screen.getByText("2 targets selected")).toBeInTheDocument();

  fireEvent.click(group, { ctrlKey: true });
  expect(screen.getByRole("button", { name: confirmLabel })).toBeDisabled();
  fireEvent.click(firstActor, { shiftKey: true });
  const primary = { button: 0, pointerId: 1, pointerType: "mouse" };
  fireEvent.pointerDown(group, { ...primary, ctrlKey: true });
  fireEvent.pointerUp(group, primary);
  fireEvent.click(group, { detail: 1 });
  expect(screen.getByText("1 target selected")).toBeInTheDocument();
  fireEvent.keyDown(canvas, { key: "Enter" });
  await expectTargets(["c"]);
});

it.each(["Yard", "Engagement"])("launches immediately against the actors in %s", async label => {
  setup(true);
  start();
  fireEvent.click(await within(getCanvas()).findByLabelText(label), { detail: 1 });
  await expectTargets(["b", "c"]);
});

it("adds clicked groups to a batch without duplicating actors", async () => {
  setup(true);
  start();
  const canvas = getCanvas();
  mockCanvasBounds(canvas);
  const zone = within(canvas).getByLabelText("Yard");
  const engagement = await within(canvas).findByLabelText("Engagement");
  const pointer = { button: 0, pointerId: 1, pointerType: "mouse", shiftKey: true };
  fireEvent.pointerDown(zone, { ...pointer, clientX: 115, clientY: 115 });
  fireEvent.pointerMove(zone, { ...pointer, clientX: 116, clientY: 115 });
  fireEvent.pointerUp(zone, { ...pointer, clientX: 116, clientY: 115 });
  fireEvent.click(zone, { shiftKey: true, clientX: 116, clientY: 115 });

  act(() => store.dispatch(setTouchMultiSelect(true)));
  fireEvent.pointerDown(engagement, { button: 0, pointerId: 2, pointerType: "touch" });
  fireEvent.pointerUp(engagement, { button: 0, pointerId: 2, pointerType: "touch" });
  fireEvent.click(engagement, { detail: 1 });
  expect(roll).not.toHaveBeenCalled();
  fireEvent.keyDown(canvas, { key: "Enter" });
  await expectTargets(["b", "c"]);
});

it("box-drags across group surfaces without expanding their membership", async () => {
  setup(true);
  start();
  const canvas = getCanvas();
  mockCanvasBounds(canvas);
  const zone = within(canvas).getByLabelText("Yard");
  const engagement = await within(canvas).findByLabelText("Engagement");
  const pointer = { button: 0, pointerId: 1, pointerType: "mouse", shiftKey: true };
  fireEvent.pointerDown(zone, { ...pointer, clientX: 105, clientY: 105 });
  fireEvent.pointerMove(engagement, { ...pointer, clientX: 125, clientY: 125 });
  fireEvent.pointerUp(engagement, { ...pointer, clientX: 125, clientY: 125 });
  fireEvent.click(engagement, { shiftKey: true });
  expect(screen.getByRole("button", { name: confirmLabel })).toBeDisabled();
  expect(roll).not.toHaveBeenCalled();
});

it.each(["Enter", " ", "button"])("confirms mixed canvas and Zoneless batches with %s", async control => {
  setup();
  openZoneless();
  start();
  const canvasTip = within(screen.getByRole("main", { name: "Encounter canvas" })).getByText("Select target(s)").parentElement;
  expect(canvasTip).toHaveTextContent(/Shift-click.*Shift-drag.*Touch multi-select/i);
  fireEvent.click(canvasGuard(), { shiftKey: true });
  fireEvent.click(screen.getByRole("button", { name: "Guard" }), { shiftKey: true });
  fireEvent.click(screen.getByRole("button", { name: "Guard" }), { shiftKey: true });
  fireEvent.click(screen.getByRole("button", { name: "Guard" }), { shiftKey: true });
  expect(canvasTip).toHaveTextContent(/2 targets selected.*Space or Enter.*checkmark/i);
  expect(roll).not.toHaveBeenCalled();
  if (control === "button") fireEvent.click(screen.getByRole("button", { name: confirmLabel }));
  else fireEvent.keyDown(getCanvas(), { key: control });
  await expectTargets(["b", "c"]);
});

it("adds actors with Shift-drag and touch multi-select", async () => {
  setup();
  openZoneless();
  act(() => store.dispatch(setTouchMultiSelect(true)));
  start();
  const canvas = getCanvas();
  mockCanvasBounds(canvas);
  await within(canvas).findByLabelText("Guard");
  const pointer = { button: 0, pointerId: 1, pointerType: "mouse", isPrimary: true, shiftKey: true };
  fireEvent.pointerDown(canvas, { ...pointer, clientX: 60, clientY: 60 });
  fireEvent.pointerMove(canvas, { ...pointer, clientX: 390, clientY: 390 });
  expect(screen.getByLabelText("Rollable target box")).toBeInTheDocument();
  fireEvent.pointerUp(canvas, { ...pointer, clientX: 390, clientY: 390 });
  fireEvent.click(canvas, { shiftKey: true });
  const token = screen.getByRole("button", { name: "Guard" });
  fireEvent.pointerDown(token, { button: 0, pointerType: "touch", pointerId: 2 });
  fireEvent.click(token, { detail: 1 });
  expect(roll).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: confirmLabel }));
  await expectTargets(["b", "c"]);
});

it("cancels with Escape, right-click, the X button, or an encounter reload", () => {
  setup();
  start();
  fireEvent.keyDown(getCanvas(), { key: "Escape" });
  expect(screen.queryByRole("button", { name: cancelLabel })).not.toBeInTheDocument();
  start();
  fireEvent.contextMenu(getCanvas(), { button: 2 });
  expect(screen.queryByRole("button", { name: cancelLabel })).not.toBeInTheDocument();
  start();
  fireEvent.click(canvasGuard(), { shiftKey: true });
  fireEvent.click(canvasGuard(), { shiftKey: true });
  expect(screen.getByRole("button", { name: confirmLabel })).toBeDisabled();
  fireEvent.keyDown(getCanvas(), { key: "Enter" });
  fireEvent.click(screen.getByRole("button", { name: cancelLabel }));
  start();
  act(() => store.dispatch(loadEncounterState(encounter())));
  expect(screen.queryByRole("button", { name: cancelLabel })).not.toBeInTheDocument();
  expect(roll).not.toHaveBeenCalled();
  expect(store.getState().encounter.past).toHaveLength(0);
});

it("requires the writer boundary to start and commit", () => {
  setup();
  setPersistenceWritable(false);
  start();
  expect(screen.queryByRole("button", { name: cancelLabel })).not.toBeInTheDocument();
  setPersistenceWritable(true);
  start();
  setPersistenceWritable(false);
  fireEvent.click(canvasGuard());
  expect(screen.queryByRole("button", { name: cancelLabel })).not.toBeInTheDocument();
  expect(roll).not.toHaveBeenCalled();
  setPersistenceWritable(true);
});

it("launches from the Status popout into the main window", async () => {
  const frame = document.createElement("iframe");
  document.body.append(frame);
  const popup = frame.contentWindow!;
  const open = vi.spyOn(window, "open").mockReturnValue(popup);
  const focus = vi.spyOn(window, "focus").mockImplementation(() => {});
  const close = vi.spyOn(popup, "close").mockImplementation(() => {});
  const app = setup();
  try {
    fireEvent.click(screen.getByRole("button", { name: "Open Status window" }));
    fireEvent.click(within(popup.document.body).getByRole("button", { name: startLabel }));
    fireEvent.click(canvasGuard());
    await expectTargets(["b"]);
    expect(await screen.findByRole("dialog", { name: /Effect result/ })).toBeInTheDocument();
  } finally {
    app.unmount();
    open.mockRestore();
    focus.mockRestore();
    close.mockRestore();
    frame.remove();
  }
});

it.each([false, true])("shares a compact batch between the canvas and the Zoneless drawer with touch=%s", async touch => {
  const original = window.matchMedia;
  window.matchMedia = vi.fn(query => ({
    matches: query === COMPACT_LAYOUT_QUERY || (touch && query === TOUCH_PRIMARY_INPUT_QUERY), media: query, onchange: null,
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
    addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn()
  }));
  const app = setup();
  try {
    fireEvent.keyDown(screen.getByRole("button", { name: "Library panel" }), { key: "ArrowUp" });
    fireEvent.click(screen.getByRole("menuitem", { name: /^Status$/ }));
    fireEvent.click(screen.getByRole("button", { name: "Status panel" }));
    start();
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Status panel" })).not.toBeInTheDocument());
    fireEvent.click(canvasGuard(), { shiftKey: true });
    fireEvent.keyDown(screen.getByRole("button", { name: "Status panel" }), { key: "ArrowUp" });
    fireEvent.click(screen.getByRole("menuitem", { name: "Zoneless" }));
    fireEvent.click(screen.getByRole("button", { name: "Zoneless panel" }));
    const drawer = within(screen.getByRole("dialog", { name: "Zoneless panel" }));
    fireEvent.click(drawer.getByRole("switch", { name: "Touch multi-select" }));
    const token = drawer.getByRole("button", { name: "Guard" });
    fireEvent.pointerDown(token, { button: 0, pointerType: "touch", pointerId: 1 });
    fireEvent.click(token, { detail: 1 });
    if (touch) {
      expect(drawer.queryByRole("group", { name: "Rollable targeting actions" })).not.toBeInTheDocument();
      expect(drawer.getByText(/bottom of the canvas/)).toBeInTheDocument();
      fireEvent.click(drawer.getByRole("button", { name: "Close Zoneless panel" }));
      await waitFor(() => expect(screen.queryByRole("dialog", { name: "Zoneless panel" })).not.toBeInTheDocument());
      const actions = within(screen.getByRole("group", { name: "Rollable targeting actions" }));
      expect(actions.getByRole("button", { name: cancelLabel })).toBeEnabled();
      fireEvent.click(actions.getByRole("button", { name: confirmLabel }));
    } else {
      fireEvent.click(drawer.getByRole("button", { name: confirmLabel }));
    }
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Zoneless panel" })).not.toBeInTheDocument());
    await expectTargets(["b", "c"]);
  } finally {
    app.unmount();
    window.matchMedia = original;
  }
});
