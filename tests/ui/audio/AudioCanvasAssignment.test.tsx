import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { createActor } from "@entities/actor/actorMutations";
import { createZone } from "@entities/zone/zoneMutations";
import { selectEntity, setActiveTool, setAudioCueType } from "@interaction/interactionState";
import { createAudioCueGroup, setEntityAudioGroups } from "@entities/audio/audioMutations";
import { uploadImage } from "@library/librarySlice";
import { commitEncounterChange, redoEncounterChange, undoEncounterChange } from "@store/encounterSlice";
import { store } from "@store/store";
import { getCanvas, mockCanvasBounds, renderApp } from "@tests/ui/renderApp";
import { LIBRARY_NODE_DRAG_TYPE } from "@ui/library/libraryDrag";

describe("Audio canvas assignment", () => {
  it("follows canvas selection across Zone, Actor, and Encounter destinations", async () => {
    const user = userEvent.setup();
    renderApp();
    const canvas = getCanvas();
    mockCanvasBounds(canvas);
    let encounter = createZone(store.getState().encounter.present, {
      id: "room", name: "Room", polygon: [{ x: 50, y: 50 }, { x: 250, y: 50 }, { x: 250, y: 250 }, { x: 50, y: 250 }]
    });
    encounter = createActor(encounter, { currentZoneId: "room", id: "guard", name: "Guard" });
    encounter = createAudioCueGroup(encounter, { id: "room-sounds", name: "Room sounds", section: "zone" });
    encounter = setEntityAudioGroups(encounter, "zone", "room", ["room-sounds"]);
    act(() => {
      store.dispatch(commitEncounterChange({ action: { id: "setup", type: "test.setup", payload: {}, timestamp: 1 }, nextEncounter: encounter }));
      store.dispatch(uploadImage({
        asset: { mediaType: "audio/mpeg", name: "Warning", source: { dataUrl: "data:audio/mpeg;base64,AA==", kind: "embedded" } },
        parentId: "audio-root", sectionId: "audio"
      }));
      store.dispatch(setActiveTool("audio"));
    });
    const properties = within(screen.getByLabelText("Properties panel"));
    const sound = within(screen.getByLabelText("Library panel")).getByRole("button", { name: "Warning" });
    const destination = () => within(screen.getByRole("dialog", { name: "Choose audio destination" }));

    fireEvent.click(canvas.querySelector('[data-entity-id="room"]')!);
    expect(properties.getByRole("heading", { name: "Room" })).toBeVisible();
    await user.dblClick(sound);
    expect(destination().getByRole("region", { name: "Zone groups" })).toBeVisible();
    await user.click(destination().getByRole("button", { name: "Room sounds" }));

    fireEvent.click(screen.getByLabelText("Guard"));
    expect(properties.getByRole("heading", { name: "Guard" })).toBeVisible();
    await user.dblClick(sound);
    expect(destination().getByRole("region", { name: "Actor groups" })).toBeVisible();
    expect(destination().queryByRole("button", { name: /Room sounds/ })).not.toBeInTheDocument();
    await user.click(destination().getByRole("button", { name: "Cancel" }));

    fireEvent.click(canvas);
    expect(properties.queryByRole("heading", { name: "Guard" })).not.toBeInTheDocument();
    await user.dblClick(sound);
    expect(destination().getByRole("region", { name: "Music groups" })).toBeVisible();
    expect(store.getState().interaction.activeToolId).toBe("audio");
  });

  it.each([["STRICT", false], ["ADVISORY", true]] as const)(
    "validates the selected Zone assignment and commits its new group and cue atomically in %s",
    async (mode, shouldCommit) => {
      const user = userEvent.setup();
      renderApp();
      const zone = createZone(store.getState().encounter.present, {
        id: "room", polygon: [{ x: 50, y: 50 }, { x: 250, y: 50 }, { x: 250, y: 250 }, { x: 50, y: 250 }]
      });
      const encounter = {
        ...zone,
        initiativeTracker: { ...zone.initiativeTracker, entries: [{ actorId: "missing" }] },
        validationState: { ...zone.validationState, mode }
      };
      act(() => {
        store.dispatch(commitEncounterChange({ action: { id: "setup", type: "test.setup", payload: {}, timestamp: 1 }, nextEncounter: encounter }));
        store.dispatch(uploadImage({
          asset: { mediaType: "audio/mpeg", name: "Warning", source: { dataUrl: "data:audio/mpeg;base64,AA==", kind: "embedded" } },
          parentId: "audio-root", sectionId: "audio"
        }));
        store.dispatch(setActiveTool("audio"));
        store.dispatch(selectEntity({ entityType: "zone", ids: ["room"] }));
      });
      const before = store.getState().encounter;
      await user.dblClick(within(screen.getByLabelText("Library panel")).getByRole("button", { name: "Warning" }));
      await user.click(within(screen.getByRole("dialog", { name: "Choose audio destination" })).getByRole("button", { name: "Create new cue group" }));
      await user.click(within(screen.getByRole("dialog", { name: "Name new cue group" })).getByRole("button", { name: "Create" }));
      const after = store.getState().encounter;
      if (!shouldCommit) {
        expect(after).toBe(before);
        return;
      }
      const cue = after.present.audioCues.byId[after.present.audioCues.allIds[0]];
      expect(cue.type).toBe("effect");
      expect(after.present.audioCueGroups.byId[cue.placement.groupId].section).toBe("zone");
      expect(after.present.zones.byId.room.audioGroupIds).toEqual([cue.placement.groupId]);
      expect(after.past).toHaveLength(before.past.length + 1);
      act(() => store.dispatch(undoEncounterChange()));
      expect(store.getState().encounter.present).toEqual(before.present);
      act(() => store.dispatch(redoEncounterChange()));
      expect(store.getState().encounter.present).toEqual(after.present);
    }
  );

  it("asks for one owner when several Actors are selected", async () => {
    const user = userEvent.setup();
    renderApp();
    let encounter = store.getState().encounter.present;
    for (const id of ["first", "second"]) encounter = createActor(encounter, { id, currentZoneId: "zoneless" });
    act(() => {
      store.dispatch(commitEncounterChange({ action: { id: "setup", type: "test.setup", payload: {}, timestamp: 1 }, nextEncounter: encounter }));
      store.dispatch(uploadImage({
        asset: { mediaType: "audio/mpeg", name: "Warning", source: { dataUrl: "data:audio/mpeg;base64,AA==", kind: "embedded" } },
        parentId: "audio-root", sectionId: "audio"
      }));
      store.dispatch(setActiveTool("audio"));
      store.dispatch(selectEntity({ entityType: "actor", ids: ["first", "second"] }));
    });
    const history = store.getState().encounter;
    await user.dblClick(within(screen.getByLabelText("Library panel")).getByRole("button", { name: "Warning" }));
    const dialog = within(screen.getByRole("dialog", { name: "Choose audio destination" }));
    expect(dialog.getByText(/select exactly one actor/i)).toBeVisible();
    expect(dialog.queryByRole("region")).not.toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Close" }));
    expect(store.getState().encounter).toBe(history);
  });

  it("uses the dropped-on Zone or Actor even when the other is selected", async () => {
    const user = userEvent.setup();
    renderApp();
    mockCanvasBounds(getCanvas());
    let encounter = createZone(store.getState().encounter.present, {
      id: "room",
      name: "Room",
      polygon: [
        { x: 50, y: 50 },
        { x: 250, y: 50 },
        { x: 250, y: 250 },
        { x: 50, y: 250 }
      ]
    });
    encounter = createActor(encounter, {
      currentZoneId: "room",
      id: "guard",
      name: "Guard"
    });
    encounter = createAudioCueGroup(encounter, { id: "weather", name: "Weather", section: "zone" });
    encounter = createAudioCueGroup(encounter, { id: "danger", name: "Danger", section: "zone" });
    encounter = setEntityAudioGroups(encounter, "zone", "room", ["weather", "danger"]);
    encounter = createAudioCueGroup(encounter, { id: "voice", name: "Voice", section: "actor" });
    encounter = setEntityAudioGroups(encounter, "actor", "guard", ["voice"]);

    act(() => {
      store.dispatch(commitEncounterChange({
        action: { id: "setup", payload: {}, timestamp: 1, type: "test.setup" },
        nextEncounter: encounter
      }));
      store.dispatch(uploadImage({
        asset: {
          mediaType: "audio/mpeg",
          name: "Warning",
          source: { dataUrl: "data:audio/mpeg;base64,AA==", kind: "embedded" }
        },
        parentId: "audio-root",
        sectionId: "audio"
      }));
      store.dispatch(setActiveTool("audio"));
      store.dispatch(selectEntity({ entityType: "actor", ids: ["guard"], userInitiated: true }));
    });

    expect(within(screen.getByLabelText("Properties panel")).getByRole("heading", { name: "Guard" })).toBeInTheDocument();

    const nodeId = store.getState().library.sections.audio.nodesById["audio-root"].childIds?.[0] as string;
    const dataTransfer = {
      dropEffect: "none",
      getData: (type: string) => type === LIBRARY_NODE_DRAG_TYPE ? nodeId : "",
      types: [LIBRARY_NODE_DRAG_TYPE]
    };
    const zone = getCanvas().querySelector('[data-entity-id="room"]')!;
    fireEvent.drop(zone, {
      clientX: 120,
      clientY: 120,
      dataTransfer
    });

    const picker = screen.getByRole("dialog", { name: "Choose audio group" });
    await user.click(within(picker).getByRole("button", { name: /Weather/ }));

    const cue = Object.values(store.getState().encounter.present.audioCues.byId)[0];
    expect(cue).toMatchObject({
      libraryNodeId: nodeId,
      placement: { type: "group", groupId: "weather" },
      type: "effect"
    });
    expect(store.getState().interaction.selection.selectedIds).toEqual(["guard"]);

    fireEvent.click(zone);
    fireEvent.drop(screen.getByLabelText("Guard"), { clientX: 120, clientY: 120, dataTransfer });
    const after = store.getState();
    expect(after.interaction.selection.selectedIds).toEqual(["room"]);
    const latestCue = after.encounter.present.audioCues.byId[after.encounter.present.audioCues.allIds.at(-1)!];
    expect(latestCue).toMatchObject({ libraryNodeId: nodeId, placement: { groupId: "voice" }, type: "effect" });
  });

  it("offers creating a destination group as the final cue destination", async () => {
    const user = userEvent.setup();
    renderApp();
    act(() => {
      store.dispatch(uploadImage({
        asset: { mediaType: "audio/mpeg", name: "Theme", source: { dataUrl: "data:audio/mpeg;base64,AA==", kind: "embedded" } },
        parentId: "audio-root",
        sectionId: "audio"
      }));
      store.dispatch(setActiveTool("audio"));
    });

    await user.dblClick(within(screen.getByLabelText("Library panel")).getByRole("button", { name: "Theme" }));
    const dialog = screen.getByRole("dialog", { name: "Choose audio destination" });
    const createGroup = within(dialog).getByRole("button", { name: "Create new Music group" });
    expect(within(dialog).getByRole("button", { name: "Create new Ambience group" })).toBeInTheDocument();
    await user.click(createGroup);
    const naming = screen.getByRole("dialog", { name: "Name new cue group" });
    await user.click(within(naming).getByRole("button", { name: "Create" }));

    const encounter = store.getState().encounter.present;
    const group = encounter.audioCueGroups.byId[encounter.musicGroupIds[0]];
    const cue = encounter.audioCues.byId[encounter.audioCues.allIds[0]];
    expect(group.section).toBe("music");
    expect(cue).toMatchObject({ placement: { type: "group", groupId: group.id }, type: "track" });
  });

  it("uses the Encounter cue type for an empty canvas drop even when a Zone is selected", () => {
    renderApp();
    const canvas = getCanvas();
    mockCanvasBounds(canvas);
    const encounterWithZone = createZone(store.getState().encounter.present, {
      id: "room", polygon: [{ x: 250, y: 250 }, { x: 450, y: 250 }, { x: 450, y: 450 }, { x: 250, y: 450 }]
    });
    act(() => {
      store.dispatch(commitEncounterChange({ action: { id: "setup", type: "test.setup", payload: {}, timestamp: 1 }, nextEncounter: encounterWithZone }));
      store.dispatch(uploadImage({
        asset: { mediaType: "audio/mpeg", name: "Warning", source: { dataUrl: "data:audio/mpeg;base64,AA==", kind: "embedded" } },
        parentId: "audio-root", sectionId: "audio"
      }));
      store.dispatch(setActiveTool("audio"));
      store.dispatch(setAudioCueType("effect"));
      store.dispatch(selectEntity({ entityType: "zone", ids: ["room"] }));
    });
    const nodeId = store.getState().library.sections.audio.nodesById["audio-root"].childIds![0];
    fireEvent.drop(canvas, {
      clientX: 100, clientY: 100,
      dataTransfer: { getData: (type: string) => type === LIBRARY_NODE_DRAG_TYPE ? nodeId : "", types: [LIBRARY_NODE_DRAG_TYPE] }
    });
    const dialog = screen.getByRole("dialog", { name: "Choose audio destination" });
    expect(within(dialog).queryByRole("button", { name: "Create new Music group" })).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Create new Ambience group" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Name new cue group" })).getByRole("button", { name: "Create" }));
    const encounter = store.getState().encounter.present;
    const cue = encounter.audioCues.byId[encounter.audioCues.allIds[0]];
    expect(cue).toMatchObject({ libraryNodeId: nodeId, type: "effect", volume: 0.5 });
    expect(encounter.audioCueGroups.byId[cue.placement.groupId].section).toBe("ambiance");
    expect(store.getState().interaction.selection.selectedIds).toEqual(["room"]);
  });
});
