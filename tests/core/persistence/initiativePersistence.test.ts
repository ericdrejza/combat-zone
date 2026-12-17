import { CLOUD_RECORD_SCHEMA_VERSION, validateEncounter } from "@combat-zone/firebase-api";
import { createEncounterState } from "@core/encounter/createEncounterState";
import { addActorsToInitiative, addLinkedInitiativeEntry, addNamedInitiativeEntry, advanceInitiative, startInitiative, updateInitiativeValue } from "@core/encounter/initiativeMutations";
import { assertEncounterState, parseExportEnvelope } from "@core/persistence/envelope";
import { createEmptyLibraryState, InMemoryWorkspaceRepository } from "@core/persistence/memoryRepository";
import { EXPORT_SCHEMA_VERSION } from "@core/persistence/types";
import { createActor } from "@entities/actor/actorMutations";
import reducer, { loadEncounterState } from "@store/encounterSlice";

function actorInitiative() {
  const encounter = createActor(createEncounterState({ id: "initiative", name: "Initiative" }), { id: "a", name: "Alpha", currentZoneId: "zoneless" });
  return startInitiative(updateInitiativeValue(addActorsToInitiative(encounter, ["a"]), "a", 15));
}

function mixedInitiative() {
  const named = addNamedInitiativeEntry(actorInitiative(), "event", "Reinforcements");
  const linked = addLinkedInitiativeEntry(named, "link", "a");
  return advanceInitiative(advanceInitiative(linked));
}

function envelope(encounter: unknown) {
  return { schemaVersion: EXPORT_SCHEMA_VERSION, kind: "encounter-export", exportedAt: 1, encounter, library: createEmptyLibraryState() };
}

function cloud(encounter: unknown) {
  return { schemaVersion: CLOUD_RECORD_SCHEMA_VERSION, encounterId: "initiative", folderId: null, assetIds: [], state: JSON.parse(JSON.stringify(encounter)) };
}

it("migrates schema 38 with its current turn, scoped scores and movement totals intact", () => {
  const current = actorInitiative();
  const { currentEntryId, ...tracker } = current.initiativeTracker;
  const movement = { a: { distance: 5, diagonals: 1 } };
  const old = { ...current, schemaVersion: 38, initiativeTracker: { ...tracker, currentActorId: currentEntryId, movement } };
  expect(parseExportEnvelope(envelope(old))).toMatchObject({
    encounter: { ...current, initiativeTracker: { ...tracker, currentEntryId, movement } }
  });
  expect(old.initiativeTracker.currentActorId).toBe("a");
});

it("round trips mixed entries and resumes the active linked turn with fresh history", async () => {
  const state = mixedInitiative();
  const serialized = JSON.parse(JSON.stringify(envelope(state)));
  const parsed = parseExportEnvelope(serialized);
  if (parsed.kind !== "encounter-export") throw new Error("Expected an encounter export");
  expect(parsed.encounter).toEqual(state);
  expect(validateEncounter(cloud(serialized.encounter)).state.initiativeTracker).toEqual(state.initiativeTracker);
  const repository = new InMemoryWorkspaceRepository();
  await repository.createEncounter(parsed.encounter);
  const record = await repository.getEncounter(state.id);
  expect(record?.state).toEqual(state);
  const history = reducer(undefined, loadEncounterState(record!.state));
  expect(history).toEqual({ present: serialized.encounter, past: [], future: [] });
  expect(history.present.initiativeTracker.currentEntryId).toBe("link");
});

it.each([
  { id: "link", sourceEntryId: "missing" },
  { id: "link", sourceEntryId: "link" },
  { id: "link", name: " " },
  { id: "event", name: "Duplicate ID" },
  { id: "link", sourceEntryId: "event", name: "Conflicting kind" },
  { id: "link", sourceEntryId: "a", value: 100 }
])("rejects malformed entries locally and in the cloud: %j", (entry) => {
  const state = mixedInitiative();
  const invalid = { ...state, initiativeTracker: { ...state.initiativeTracker, entries: [...state.initiativeTracker.entries.slice(0, -1), entry] } };
  expect(() => assertEncounterState(invalid)).toThrow(/initiative/i);
  expect(() => validateEncounter(cloud(invalid))).toThrow(/initiative/i);
});

it("preserves the last valid revision after a conflicting or invalid initiative write", async () => {
  const repository = new InMemoryWorkspaceRepository();
  const saved = await repository.createEncounter(mixedInitiative());
  const next = updateInitiativeValue(saved.state, "link", 12);
  const latest = await repository.saveEncounter(next, { expectedRevision: saved.revision });
  await expect(repository.saveEncounter(saved.state, { expectedRevision: saved.revision })).rejects.toThrow(/revision/i);
  const invalid = { ...next, initiativeTracker: { ...next.initiativeTracker, currentEntryId: "unknown" } };
  await expect(repository.saveEncounter(invalid, { expectedRevision: latest.revision })).rejects.toThrow(/initiative/i);
  expect((await repository.getEncounter(next.id))?.state).toEqual(next);
});
