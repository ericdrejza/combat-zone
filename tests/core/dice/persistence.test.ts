import { snapshotReferences } from "@core/dice/referenceSnapshots";
import { ENCOUNTER_SCHEMA_VERSION } from "@core/encounter/types";
import { describe, it, expect } from "vitest";
import { diceEncounter } from "./fixtures";
import { evaluateDice } from "@core/dice/evaluate";
import { rerollIndividualDie } from "@core/dice/individualReroll";
import { resolveInvocation } from "@core/dice/resolveInvocation";
import { InMemoryWorkspaceRepository } from "@core/persistence/memoryRepository";
import { migrateEncounterState, assertEncounterState, parseExportEnvelope } from "@core/persistence/envelope";
import { validateEncounter, CLOUD_RECORD_SCHEMA_VERSION } from "@combat-zone/firebase-api";
function savedDice() {
  const state = diceEncounter();
  const result = evaluateDice("d6!~2", () => .99);
  state.chatMessages = { allIds: ["m"], byId: { m: { id: "m", timestamp: 42, message: "attack @Guard", references: snapshotReferences(state, "attack @Guard"), sender: { id: "gm", name: "GM", color: null }, rolls: [result], invocation: resolveInvocation(state, '@"Goblin Chief"/Slash -> @Guard') } } };
  state.rollApplications = { allIds: ["receipt"], byId: { receipt: { id: "receipt", resultId: result.id, actorId: "b", kind: "damage", amount: 3 } } };
  return state;
}
describe("durable dice documents", () => {
  it("round trips formulas, individual faces, caps, pending snapshots and receipts through recovery/export/import", async () => {
    const repo = new InMemoryWorkspaceRepository(); const state = savedDice();
    await repo.createEncounter(state); await repo.saveRecoveryDraft(state);
    expect((await repo.getRecoveryDraft())?.state).toEqual(state);
    const envelope = parseExportEnvelope(JSON.parse(JSON.stringify(await repo.exportEncounter(state.id))));
    if (envelope.kind !== "encounter-export") throw new Error("Wrong envelope");
    expect(envelope.encounter).toEqual(state);
    const other = new InMemoryWorkspaceRepository();
    await other.importWorkspace(await repo.exportWorkspace(), "overwrite");
    expect((await other.getEncounter(state.id))?.state).toEqual(state);
    const merged = await other.importWorkspace(await repo.exportWorkspace(), "merge");
    expect(merged).toBeDefined();
    const records = await other.listEncounters();
    expect(records).toHaveLength(2);
    for (const record of records) expect(record.state.chatMessages.byId.m.invocation?.targets[0].id).toBe("b");
  });
  it("migrates plain chat and legacy actors without manufacturing roll outcomes", () => {
    const legacy = { ...diceEncounter(), schemaVersion: 33 } as Record<string, unknown>; delete legacy.rollApplications;
    const migrated = migrateEncounterState(legacy); assertEncounterState(migrated);
    expect(migrated.rollApplications).toEqual({ allIds: [], byId: {} }); expect(migrated.chatMessages.allIds).toHaveLength(0);
  });
  it.each(["node", "draw identity", "auxiliary", "cap", "invocation", "receipt", "audio", "reference"])("rejects malformed %s before replacing the last valid record", async field => {
    const state = savedDice(); const repo = new InMemoryWorkspaceRepository(); const record = await repo.createEncounter(state);
    const invalid = structuredClone(state);
    if (field === "node") invalid.chatMessages.byId.m.rolls![0].node.value = Infinity;
    if (field === "draw identity") invalid.chatMessages.byId.m.rolls![0].node.children![0].drawKey = "invalid";
    if (field === "auxiliary") invalid.chatMessages.byId.m.rolls![0].auxiliary = [{ type: "roll", value: Infinity, valid: true }];
    if (field === "cap") (invalid.chatMessages.byId.m.rolls![0] as unknown as Record<string, unknown>).capped = "yes";
    if (field === "invocation") invalid.chatMessages.byId.m.invocation!.rollable.checkFormula = "";
    if (field === "invocation") invalid.chatMessages.byId.m.invocation!.rollable.effectFormula = "";
    if (field === "receipt") invalid.rollApplications.byId.receipt.amount = -1;
    if (field === "reference") invalid.chatMessages.byId.m.references![0].end = 1000;
    if (field === "audio") invalid.actors.byId.a.rollables!.byId.slash.audioGroupId = "missing";
    await expect(repo.saveEncounter(invalid, { expectedRevision: record.revision })).rejects.toThrow();
    expect((await repo.getEncounter(state.id))?.state).toEqual(state);
  });
  it("uses the same structural dice validation at the cloud boundary", () => {
    const state = savedDice();
    const payload = { schemaVersion: CLOUD_RECORD_SCHEMA_VERSION, encounterId: state.id, folderId: null, state: JSON.parse(JSON.stringify(state)), assetIds: [] };
    expect(validateEncounter(payload).state).toEqual(state);
    payload.state.chatMessages.byId.m.rolls[0].node.valid = "yes";
    expect(() => validateEncounter(payload)).toThrow(/Dice/);
  });
  it("preserves revision protection for saved rolls", async () => {
    const repo = new InMemoryWorkspaceRepository(); const state = savedDice(); const record = await repo.createEncounter(state);
    await repo.saveEncounter({ ...state, name: "New" }, { expectedRevision: record.revision });
    await expect(repo.saveEncounter(state, { expectedRevision: record.revision })).rejects.toThrow(/revision/i);
    expect((await repo.getEncounter(state.id))?.state.name).toBe("New");
  });
});

it("migrates schema 40 dice without inventing historical draw identities", () => {
  const legacy = JSON.parse(JSON.stringify(savedDice(), (key, value) => key === "drawKey" ? undefined : value));
  legacy.schemaVersion = 40;
  const migrated = migrateEncounterState(legacy);
  assertEncounterState(migrated);
  expect(migrated.schemaVersion).toBe(ENCOUNTER_SCHEMA_VERSION);
  expect(migrated.chatMessages).toEqual(legacy.chatMessages);
});

it("round trips restored die histories and superseded applied effect records", async () => {
  const state = savedDice();
  const message = state.chatMessages.byId.m;
  message.invocation!.phase = "resolved";
  message.invocation!.decisions = { b: "miss" };
  const original = { ...message.rolls![0], role: "effect" as const, historical: true as const };
  const rerolled = rerollIndividualDie(rerollIndividualDie(original, 0, () => .2), 0, () => .5, undefined, 0);
  message.rolls = [rerolled];
  const repo = new InMemoryWorkspaceRepository();
  await repo.createEncounter(state);
  expect((await repo.getEncounter(state.id))?.state).toEqual(state);
  expect(rerolled.id).toBe(state.rollApplications.byId.receipt.resultId);
  expect(rerolled.node.children![0].activeFaceIndex).toBe(0);
  const invalid = structuredClone(state);
  invalid.chatMessages.byId.m.rolls![0].node.children![0].priorFaces = [{ face: 99, sides: 6 }];
  expect(() => assertEncounterState(invalid)).toThrow();
  const invalidPosition = structuredClone(state);
  invalidPosition.chatMessages.byId.m.rolls![0].node.children![0].activeFaceIndex = 9;
  expect(() => assertEncounterState(invalidPosition)).toThrow();
});

it("round trips None effects through repository and cloud validation", async () => {
  const state = diceEncounter();
  state.actors.byId.a.rollables!.byId.slash.effectKind = "none";
  const repo = new InMemoryWorkspaceRepository(); await repo.createEncounter(state);
  expect((await repo.getEncounter(state.id))?.state.actors.byId.a.rollables!.byId.slash.effectKind).toBe("none");
  expect(validateEncounter({ schemaVersion: CLOUD_RECORD_SCHEMA_VERSION, encounterId: state.id, folderId: null, assetIds: [], state: JSON.parse(JSON.stringify(state)) }).state).toEqual(state);
  state.actors.byId.a.rollables!.byId.slash.effectFormula = "";
  expect(() => assertEncounterState(state)).toThrow();
});

it("migrates check-only actors and historical invocations without changing their roll or making it applicable", () => {
  const legacy = savedDice();
  const rollable = legacy.actors.byId.a.rollables!.byId.slash;
  Object.assign(rollable, { checkFormula: "d20+5", checkRollMode: "shared", effectFormula: "" });
  const message = legacy.chatMessages.byId.m;
  message.invocation = { ...message.invocation!, rollable: { ...rollable }, phase: "resolved" };
  const result = evaluateDice("d20+5", () => .5); result.role = "check"; message.rolls = [result];
  const original = structuredClone(legacy);
  const legacyState = { ...legacy, schemaVersion: 34 };
  expect(validateEncounter({ schemaVersion: CLOUD_RECORD_SCHEMA_VERSION, encounterId: legacy.id, folderId: null, assetIds: [], state: JSON.parse(JSON.stringify(legacyState)) }).state).toEqual(legacyState);
  const migrated = migrateEncounterState({ ...legacy, schemaVersion: 34 }); assertEncounterState(migrated);
  expect(migrated.schemaVersion).toBe(ENCOUNTER_SCHEMA_VERSION);
  expect(migrated.actors.byId.a.rollables!.byId.slash).toMatchObject({ checkFormula: "", checkRollMode: "shared", effectFormula: "d20+5", effectKind: "none" });
  expect(migrated.chatMessages.byId.m.invocation!.rollable).toEqual(migrated.actors.byId.a.rollables!.byId.slash);
  expect(migrated.chatMessages.byId.m.rolls).toEqual(message.rolls);
  expect(legacy).toEqual(original);
  expect(() => assertEncounterState({ ...legacy, schemaVersion: 35 })).toThrow();
});

it("migrates schema 35 without inventing historical reference colors", () => {
  const state = savedDice(); delete state.chatMessages.byId.m.references;
  const migrated = migrateEncounterState({ ...state, schemaVersion: 35 });
  assertEncounterState(migrated);
  expect(migrated.schemaVersion).toBe(ENCOUNTER_SCHEMA_VERSION);
  expect(migrated.chatMessages).toEqual(state.chatMessages);
  expect(() => assertEncounterState(migrateEncounterState({ ...state, schemaVersion: ENCOUNTER_SCHEMA_VERSION + 1 }))).toThrow();
});

it("round trips zero-amount receipts at the current schema and preserves older receipts during migration", async () => {
  const state = savedDice();
  const legacy = { ...state, schemaVersion: 43 };
  const migrated = migrateEncounterState(legacy);
  assertEncounterState(migrated);
  expect(migrated.rollApplications).toEqual(state.rollApplications);
  state.rollApplications.byId.receipt.amount = 0;
  const repo = new InMemoryWorkspaceRepository();
  await repo.createEncounter(state);
  const envelope = parseExportEnvelope(JSON.parse(JSON.stringify(await repo.exportEncounter(state.id))));
  if (envelope.kind !== "encounter-export") throw new Error("Wrong envelope");
  expect(envelope.encounter).toEqual(state);
  const payload = { schemaVersion: CLOUD_RECORD_SCHEMA_VERSION, encounterId: state.id, folderId: null, assetIds: [], state: JSON.parse(JSON.stringify(state)) };
  expect(validateEncounter(payload).state).toEqual(state);
  expect(() => validateEncounter({ ...payload, state: { ...payload.state, schemaVersion: 43 } })).toThrow();
});

it("persists superseded raw assignment results with their original receipts", async () => {
  const state = savedDice();
  const message = state.chatMessages.byId.m;
  delete message.invocation;
  const source = evaluateDice("d6", () => .5);
  const previous = { ...evaluateDice("d6", () => .1), historical: true as const, assignmentFor: source.id, targetId: "b", assignmentTargetName: "Guard" };
  const active = { ...evaluateDice("d6", () => .9), assignmentFor: source.id, targetId: "b", assignmentTargetName: "Guard" };
  message.rolls = [source, active, previous];
  state.rollApplications.byId.receipt.resultId = previous.id;
  const repo = new InMemoryWorkspaceRepository();
  await repo.createEncounter(state);
  const envelope = parseExportEnvelope(JSON.parse(JSON.stringify(await repo.exportEncounter(state.id))));
  if (envelope.kind !== "encounter-export") throw new Error("Wrong envelope");
  expect(envelope.encounter).toEqual(state);
  const payload = { schemaVersion: CLOUD_RECORD_SCHEMA_VERSION, encounterId: state.id, folderId: null, assetIds: [], state: JSON.parse(JSON.stringify(state)) };
  expect(validateEncounter(payload).state).toEqual(state);
  expect(() => validateEncounter({ ...payload, state: { ...payload.state, schemaVersion: 44 } })).toThrow();
  const invalid = structuredClone(state);
  delete invalid.chatMessages.byId.m.rolls![2].historical;
  expect(() => assertEncounterState(invalid)).toThrow();
});

it("persists a selected audio cue and validates its group at both repository and cloud boundaries", async () => {
  const state = savedDice();
  state.audioCueGroups = { allIds: ["g"], byId: { g: { id: "g", name: "Attack", section: "actor", repeat: false } } };
  state.audioCues = { allIds: ["cue"], byId: { cue: { id: "cue", libraryNodeId: "asset", placement: { type: "group", groupId: "g" }, type: "effect", volume: .5, repeat: false, repeatDelay: { minimumDelaySeconds: 0, maximumDelaySeconds: 0 }, triggers: [], triggersEnabled: false } } };
  state.actors.byId.a.audioGroupIds = ["g"];
  const rollable = state.actors.byId.a.rollables!.byId.slash;
  rollable.audioGroupId = "g";
  const legacy = structuredClone(state);
  Object.assign(legacy, { schemaVersion: 45 });
  expect(migrateEncounterState(legacy)).toEqual(state);
  rollable.audioCueId = "cue";
  state.chatMessages.byId.m.invocation!.rollable = structuredClone(rollable);
  const repo = new InMemoryWorkspaceRepository();
  const record = await repo.createEncounter(state);
  expect((await repo.getEncounter(state.id))?.state).toEqual(state);
  const payload = { schemaVersion: CLOUD_RECORD_SCHEMA_VERSION, encounterId: state.id, folderId: null, state: JSON.parse(JSON.stringify(state)), assetIds: [] };
  expect(validateEncounter(payload).state).toEqual(state);
  const invalid = structuredClone(state);
  invalid.actors.byId.a.rollables!.byId.slash.audioCueId = "missing";
  expect(() => validateEncounter({ ...payload, state: JSON.parse(JSON.stringify(invalid)) })).toThrow();
  await expect(repo.saveEncounter(invalid, { expectedRevision: record.revision })).rejects.toThrow();
  expect((await repo.getEncounter(state.id))?.state).toEqual(state);
});
