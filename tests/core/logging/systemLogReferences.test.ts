import { describe, expect, it } from "vitest";
import { createEncounterActionRecord } from "@core/history/createEncounterActionRecord";
import { createCommittedEncounterLogEntry, createValidationBlockLogEntry } from "@core/logging/formatEncounterLogEntry";
import { validationReferenceText } from "@core/validation/validationReferenceText";
import { diceEncounter } from "@tests/core/dice/fixtures";
import { resolveInvocation } from "@core/dice/resolveInvocation";
import { evaluateDice } from "@core/dice/evaluate";
import { applyRollResult } from "@entities/actor/rollableMutations";
import { DEFAULT_COMBAT_RULES } from "@entities/actor/actorResources";

function references(entry: ReturnType<typeof createCommittedEncounterLogEntry>) {
  return entry.references?.map(ref => [entry.message.slice(ref.start, ref.end), ref.entityId]);
}

describe("system log entity references", () => {
  it("keeps exact IDs for identical names and names appearing in surrounding text", () => {
    const state = diceEncounter();
    state.actors.byId.b.name = state.actors.byId.c.name = "Updated";
    const entry = createCommittedEncounterLogEntry(createEncounterActionRecord("actor.updateProperties", { actorIds: ["b", "c"], properties: { size: "medium" } }), { before: state, after: state });
    expect(references(entry)).toEqual([["@Updated", "b"], ["@Updated", "c"]]);
    expect(entry.message.startsWith("Updated @Updated and @Updated")).toBe(true);
  });

  it("keeps both names of a renamed actor bound to the same identity", () => {
    const before = diceEncounter();
    const after = { ...before, actors: { ...before.actors, byId: { ...before.actors.byId, b: { ...before.actors.byId.b, name: "New Guard" } } } };
    const entry = createCommittedEncounterLogEntry(createEncounterActionRecord("actor.renameMany", { actorIds: ["b"], name: "New Guard" }), { before, after });
    expect(references(entry)).toEqual([["@Guard", "b"], ['@"New Guard"', "b"]]);
  });

  it("preserves exact validation spans when the same name appears twice", () => {
    const state = diceEncounter();
    state.actors.byId.b.name = state.actors.byId.c.name = "Guard";
    const reason = validationReferenceText`Guard: ${{ ...state.actors.byId.b, kind: "actor" }} conflicts with ${{ ...state.actors.byId.c, kind: "actor" }}.`;
    const action = { ...createEncounterActionRecord("actor.move", { actorId: "b" }), validationResult: { valid: false, blocked: true, messages: [{ code: "test", severity: "error" as const, ...reason }] } };
    const entry = createValidationBlockLogEntry(action, state);
    expect(references(entry)?.filter(ref => ref[0] === "@Guard")).toEqual([["@Guard", "b"], ["@Guard", "b"], ["@Guard", "c"]]);
    expect(entry.message).toContain("Guard: @Guard conflicts with @Guard.");
  });

  it("describes roll damage and healing with the original source and each target", () => {
    const before = diceEncounter();
    const invocation = resolveInvocation(before, '@"Goblin Chief"/Slash -> @Guard');
    const roll = evaluateDice("d6", () => 0.5);
    before.chatMessages = { allIds: ["message"], byId: { message: { id: "message", timestamp: 1, message: "attack", sender: { id: "gm", name: "GM", color: null }, invocation, rolls: [roll] } } };
    const applications = [{ id: "damage", resultId: roll.id, actorId: "b", kind: "damage" as const, amount: 3 }, { id: "healing", resultId: roll.id, actorId: "c", kind: "healing" as const, amount: 4 }];
    const after = applyRollResult(before, applications, DEFAULT_COMBAT_RULES);
    const entry = createCommittedEncounterLogEntry(createEncounterActionRecord("actor.adjustRollHitPoints", { applications }), { before, after });
    expect(entry.message).toBe('@"Goblin Chief" dealt 3 damage to @Guard. @"Goblin Chief" healed @Scout for 4 hit points.');
    expect(references(entry)).toEqual([['@"Goblin Chief"', "a"], ["@Guard", "b"], ['@"Goblin Chief"', "a"], ["@Scout", "c"]]);
  });
});
