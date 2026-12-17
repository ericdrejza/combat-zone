import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { createActor } from "@entities/actor/actorMutations";
import { createAudioCueGroup, setEntityAudioGroups } from "@entities/audio/audioMutations";
import { createZone } from "@entities/zone/zoneMutations";
import { setActiveTool } from "@interaction/interactionState";
import { uploadImage } from "@library/librarySlice";
import { commitEncounterChange } from "@store/encounterSlice";
import { store } from "@store/store";
import { getCanvas, mockCanvasBounds, renderApp } from "@tests/ui/renderApp";

const originalHitTest = document.elementFromPoint;
const hitTest = vi.fn<() => Element | null>();

beforeEach(() => { document.elementFromPoint = hitTest; });
afterEach(() => {
  document.elementFromPoint = originalHitTest;
  hitTest.mockReset();
});

function setup() {
  renderApp();
  const canvas = getCanvas();
  mockCanvasBounds(canvas);
  let encounter = createZone(store.getState().encounter.present, {
    id: "room", polygon: [{ x: 50, y: 50 }, { x: 300, y: 50 }, { x: 300, y: 300 }, { x: 50, y: 300 }]
  });
  encounter = createActor(encounter, { currentZoneId: "room", id: "guard", name: "Guard" });
  encounter = createAudioCueGroup(encounter, { id: "voice", name: "Voice", section: "actor" });
  encounter = setEntityAudioGroups(encounter, "actor", "guard", ["voice"]);
  act(() => {
    store.dispatch(commitEncounterChange({ action: { id: "setup", type: "test.setup", payload: {}, timestamp: 1 }, nextEncounter: encounter }));
    store.dispatch(uploadImage({
      asset: { audioIcon: "music", mediaType: "audio/mpeg", name: "Theme", source: { dataUrl: "data:audio/mpeg;base64,AA==", kind: "embedded" } },
      parentId: "audio-root", sectionId: "audio"
    }));
    store.dispatch(setActiveTool("audio"));
  });
  const item = within(screen.getByLabelText("Library panel")).getByRole("button", { name: "Theme" });
  const zone = canvas.querySelector('[data-entity-id="room"]')!;
  const actor = canvas.querySelector('[data-entity-id="guard"]')!;
  fireEvent.pointerDown(item, { button: 0, pointerType: "mouse", pointerId: 1, clientX: -20, clientY: 120 });
  return { canvas, item, zone, actor };
}

function moveOver(target: Element, clientX: number, clientY: number) {
  hitTest.mockReturnValue(target);
  fireEvent.pointerMove(window, { pointerId: 1, clientX, clientY });
}

it("shows the dragged asset icon, moves the glow between drop targets, and commits the drop", () => {
  const { canvas, item, zone, actor } = setup();
  const before = store.getState().encounter;
  const glow = (target: string) => canvas.querySelector(`[data-audio-drop-glow="${target}"]`);

  moveOver(zone, 120, 120);
  const preview = within(screen.getByRole("status", { name: "Dragging Theme" }));
  expect(preview.getByRole("img", { name: "Music asset" })).toBeInTheDocument();
  expect(preview.queryByText("Theme")).not.toBeInTheDocument();
  expect(glow("zone")).toBeInTheDocument();

  moveOver(canvas, 700, 500);
  expect(glow("zone")).not.toBeInTheDocument();
  expect(glow("encounter")).toBeInTheDocument();

  moveOver(item, 100, 100);
  expect(glow("encounter")).not.toBeInTheDocument();

  moveOver(actor, 120, 120);
  expect(glow("actor")).toBeInTheDocument();
  expect(store.getState().encounter).toBe(before);
  fireEvent.pointerUp(window, { pointerId: 1, clientX: 120, clientY: 120 });
  expect(glow("actor")).not.toBeInTheDocument();
  expect(screen.queryByRole("status", { name: "Dragging Theme" })).not.toBeInTheDocument();
  const after = store.getState().encounter;
  expect(after.present.audioCues.byId[after.present.audioCues.allIds[0]]).toMatchObject({
    placement: { groupId: "voice" }, type: "effect"
  });
  expect(after.past).toHaveLength(before.past.length + 1);
});

it("clears the preview and glow when cancelled without creating a cue", () => {
  const { actor, canvas } = setup();
  const before = store.getState().encounter;
  moveOver(actor, 120, 120);
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("status", { name: "Dragging Theme" })).not.toBeInTheDocument();
  expect(canvas.querySelector("[data-audio-drop-glow]")).not.toBeInTheDocument();
  fireEvent.pointerUp(window, { pointerId: 1, clientX: 120, clientY: 120 });
  expect(store.getState().encounter).toBe(before);
});
