import { act, fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { createAudioCueGroup } from "@entities/audio/audioMutations";
import { createActor } from "@entities/actor/actorMutations";
import { createZone } from "@entities/zone/zoneMutations";
import { clearSelection, selectEntity, setActiveTool, setAudioCueType } from "@interaction/interactionState";
import { uploadImage } from "@library/librarySlice";
import { commitEncounterChange, redoEncounterChange, undoEncounterChange } from "@store/encounterSlice";
import { store } from "@store/store";
import { renderApp } from "@tests/ui/renderApp";

describe("asset cue type tool choice", () => {
  it("places the asset choice before Track and Effect, and keeps Zone/Actor effect-only", () => {
    renderApp();
    let encounter = createZone(store.getState().encounter.present, {
      id: "zone", polygon: [{ x: 0, y: 0 }, { x: 300, y: 0 }, { x: 300, y: 300 }, { x: 0, y: 300 }]
    });
    encounter = createActor(encounter, { id: "actor", currentZoneId: "zone" });
    act(() => {
      store.dispatch(commitEncounterChange({ action: { id: "setup", type: "test.setup", payload: {}, timestamp: 1 }, nextEncounter: encounter }));
      store.dispatch(setActiveTool("audio"));
    });
    const choices = within(screen.getByRole("radiogroup", { name: "Audio cue type" })).getAllByRole("radio");
    expect(choices.map((choice) => choice.getAttribute("aria-label"))).toEqual(["Use asset cue type", "Use duration threshold", "Track cue", "Effect cue"]);
    expect(choices[0]).toHaveAttribute("title", "Use asset cue type");
    fireEvent.click(choices[1]);
    expect(choices[1]).toBeChecked();
    expect(choices[1]).toHaveAttribute("title", "Use duration threshold");
    fireEvent.click(choices[0]);
    expect(choices[0]).toBeChecked();
    expect(screen.queryByRole("radiogroup", { name: "Audio section" })).not.toBeInTheDocument();
    for (const section of ["zone", "actor"] as const) {
      act(() => store.dispatch(selectEntity({ entityType: section, ids: [section] })));
      expect(choices[0]).toBeDisabled();
      expect(choices[1]).toBeDisabled();
      expect(choices[2]).toBeDisabled();
      act(() => store.dispatch(setAudioCueType("duration")));
      expect(choices[3]).toBeChecked();
    }
    act(() => store.dispatch(clearSelection()));
    expect(choices[0]).toBeChecked();
  });
  it.each([undefined, "music"] as const)("uses an asset marked %s when assigning from the Library", (audioIcon) => {
    renderApp();
    act(() => {
      store.dispatch(setActiveTool("audio"));
      store.dispatch(setAudioCueType("asset"));
      store.dispatch(uploadImage({ sectionId: "audio", parentId: "audio-root", asset: { name: "Sound", mediaType: "audio/mpeg", ...(audioIcon ? { audioIcon } : {}), source: { kind: "embedded", dataUrl: "data:audio/mpeg;base64,AA==" } } }));
      store.dispatch(commitEncounterChange({ action: { id: "setup", type: "test.setup", payload: {}, timestamp: 1 }, nextEncounter: createAudioCueGroup(store.getState().encounter.present, { id: "ambience", name: "Weather", section: "ambiance" }) }));
    });
    fireEvent.click(screen.getByRole("button", { name: "Library" }));
    const library = screen.getByRole("dialog", { name: "Asset Library" });
    fireEvent.click(within(library).getByRole("tab", { name: "Audio" }));
    fireEvent.click(within(library).getByRole("button", { name: "Sound" }));
    fireEvent.click(within(library).getByRole("button", { name: "Add Cue" }));
    const before = store.getState().encounter.present;
    fireEvent.click(within(screen.getByRole("dialog", { name: "Choose audio destination" })).getByRole("button", { name: "Weather" }));
    const after = store.getState().encounter.present;
    expect(Object.values(after.audioCues.byId)[0].type).toBe(audioIcon === "music" ? "track" : "effect");
    act(() => store.dispatch(undoEncounterChange()));
    expect(store.getState().encounter.present).toEqual(before);
    act(() => store.dispatch(redoEncounterChange()));
    expect(store.getState().encounter.present).toEqual(after);
  });
});
