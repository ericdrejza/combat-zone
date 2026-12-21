import { describe, expect, it } from "vitest";
import { createEncounterState } from "@core/encounter/createEncounterState";
import { createEncounterActionRecord } from "@core/history/createEncounterActionRecord";
import { formatAdditionalAction } from "@core/logging/formatAdditionalAction";
import { createActor } from "@entities/actor/actorMutations";
import { createAudioCueGroup, setEntityAudioGroups } from "@entities/audio/audioMutations";

const initial = createEncounterState({ id: "audit", name: "Encounter" });

describe("additional system log descriptions", () => {
  it("identifies the actor whose Rollables were edited", () => {
    const state = createActor(initial, { id: "actor", name: "Scout", currentZoneId: "zoneless" });
    const render = (id: string, kind: string, name: string) => `${kind}:${id}:${name}`;
    expect(formatAdditionalAction(createEncounterActionRecord("actor.editRollables", { actorId: "actor" }), { before: state, after: state }, render))
      .toBe("Updated Rollables for actor:actor:Scout.");
  });

  it("describes audio assignments and removals against the correct entity", () => {
    const actorState = createActor(initial, { id: "actor", name: "Scout", currentZoneId: "zoneless" });
    const before = createAudioCueGroup(actorState, { id: "group", section: "actor", name: "Footsteps" });
    const after = setEntityAudioGroups(before, "actor", "actor", ["group"]);
    const action = createEncounterActionRecord("audio.assignGroup", { groupId: "group", entityId: "actor" });
    expect(formatAdditionalAction(action, { before, after })).toBe("Assigned audio group Footsteps to Scout.");
    expect(formatAdditionalAction(action, { before: after, after: before })).toBe("Removed audio group Footsteps from Scout.");
  });

  it("describes an encounter rename using its committed name", () => {
    const after = { ...initial, name: "New expedition" };
    expect(formatAdditionalAction(createEncounterActionRecord("encounter.rename"), { before: initial, after }))
      .toBe("Renamed the encounter to New expedition.");
  });
});
