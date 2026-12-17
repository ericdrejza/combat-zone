import { createEncounterState } from "@core/encounter/createEncounterState";
import { getCurrentInitiativeActor, initiativeEntryId } from "@core/encounter/initiativeEntries";
import {
  addActorsToInitiative, addLinkedInitiativeEntry, addNamedInitiativeEntry, advanceInitiative, clearInitiative,
  placeInitiativeEntry, removeInitiativeEntry, renameInitiativeEntry, setCurrentInitiativeEntry, startInitiative,
  updateInitiativeValue
} from "@core/encounter/initiativeMutations";
import type { EncounterState } from "@core/encounter/types";
import { createEncounterActionRecord } from "@core/history/createEncounterActionRecord";
import { createEncounterHistoryState } from "@core/history/types";
import { movementTrackingActive } from "@core/measurement/movementAccounting";
import { DEFAULT_MOVEMENT_PREFERENCES } from "@core/measurement/types";
import { prepareValidatedEncounterChange } from "@core/validation/validatedEncounterChange";
import { createActor, deleteActor } from "@entities/actor/actorMutations";
import { updateActorStatus } from "@entities/actor/actorStatus";
import reducer, { commitEncounterChange, redoEncounterChange, undoEncounterChange } from "@store/encounterSlice";

function initial() {
  const state = createEncounterState({ id: "entries", name: "Entries" });
  const actors = createActor(createActor(state, { id: "alpha", name: "Alpha", currentZoneId: "zoneless" }), { id: "bravo", name: "Bravo", currentZoneId: "zoneless" });
  return addActorsToInitiative(actors, ["alpha", "bravo"]);
}

function expectHistory(before: EncounterState, next: EncounterState) {
  const result = reducer(createEncounterHistoryState(before), commitEncounterChange({
    action: createEncounterActionRecord("initiative.test"),
    nextEncounter: next
  }));
  const undone = reducer(result, undoEncounterChange());
  expect(undone.present).toEqual(before);
  expect(reducer(undone, redoEncounterChange()).present).toEqual(next);
}

it("adds independent blanks at the end, retains their identity when editing, and uses the drag rules at either end", () => {
  const scored = updateInitiativeValue(initial(), "alpha", 17);
  const named = addNamedInitiativeEntry(scored, "event", "Reinforcements");
  const linked = addLinkedInitiativeEntry(named, "link", "event");
  expect(linked.initiativeTracker.entries).toEqual([
    { actorId: "alpha", value: 17 }, { actorId: "bravo" },
    { id: "event", name: "Reinforcements" }, { id: "link", sourceEntryId: "event" }
  ]);
  expect(addActorsToInitiative(linked, ["alpha", "bravo"])).toBe(linked);
  expect(addLinkedInitiativeEntry(linked, "another", "link")).toBe(linked);
  expect(renameInitiativeEntry(linked, "link", "Changed")).toBe(linked);

  const renamed = renameInitiativeEntry(linked, "event", "Second wave");
  const edited = updateInitiativeValue(renamed, "link", 8);
  const first = placeInitiativeEntry(edited, "link", "first");
  expect(first.initiativeTracker.entries[0]).toEqual({ id: "link", sourceEntryId: "event", value: 17 });
  const last = placeInitiativeEntry(first, "link", "last");
  expect(last.initiativeTracker.entries.at(-1)).toMatchObject({ id: "link", value: undefined });
  for (const [before, after] of [[scored, named], [named, linked], [linked, renamed], [renamed, edited], [edited, first], [first, last]]) {
    expectHistory(before, after);
  }
});

it("removes links with their source and restores the exact active row and round with undo", () => {
  let state = addNamedInitiativeEntry(initial(), "event", "Reinforcements");
  state = addLinkedInitiativeEntry(state, "event-link", "event");
  state = addLinkedInitiativeEntry(state, "actor-link", "alpha");
  state = setCurrentInitiativeEntry(startInitiative(state), "event-link");
  const linkRemoved = removeInitiativeEntry(state, "event-link");
  expect(linkRemoved.initiativeTracker.entries.map(initiativeEntryId)).toEqual(["alpha", "bravo", "event", "actor-link"]);
  const eventRemoved = removeInitiativeEntry(state, "event");
  expect(eventRemoved.initiativeTracker).toMatchObject({ currentEntryId: "actor-link", currentRound: 1 });
  expect(eventRemoved.initiativeTracker.entries.map(initiativeEntryId)).toEqual(["alpha", "bravo", "actor-link"]);
  const actorDeleted = deleteActor(eventRemoved, "alpha");
  expect(actorDeleted.initiativeTracker).toEqual({ entries: [{ actorId: "bravo" }], currentEntryId: "bravo", currentRound: 2 });
  const cleared = clearInitiative(state);
  expect(cleared.initiativeTracker).toEqual({ entries: [], currentEntryId: null, currentRound: 1 });
  expectHistory(state, linkRemoved);
  expectHistory(state, eventRemoved);
  expectHistory(eventRemoved, actorDeleted);
  expectHistory(state, cleared);
});

it("takes named turns and resolves linked actor turns for actor-scoped behavior", () => {
  let state = addNamedInitiativeEntry(initial(), "event", "Reinforcements");
  state = addLinkedInitiativeEntry(state, "alpha-link", "alpha");
  state = addLinkedInitiativeEntry(state, "event-link", "event");
  state = { ...state, movementRules: { ...state.movementRules, zoneLocked: false } };
  const namedTurn = setCurrentInitiativeEntry(startInitiative(state), "event");
  expect(getCurrentInitiativeActor(namedTurn)).toBeUndefined();
  const actorTurn = advanceInitiative(namedTurn);
  expect(actorTurn.initiativeTracker.currentEntryId).toBe("alpha-link");
  expect(getCurrentInitiativeActor(actorTurn)?.id).toBe("alpha");
  expect(movementTrackingActive(actorTurn, { ...DEFAULT_MOVEMENT_PREFERENCES, trackMovement: true }, "alpha")).toBe(true);
  const dead = updateActorStatus(namedTurn, "alpha", 0);
  expect(advanceInitiative(dead).initiativeTracker.currentEntryId).toBe("event-link");
  expect(startInitiative(addNamedInitiativeEntry(clearInitiative(state), "solo", "Solo event")).initiativeTracker.currentEntryId).toBe("solo");
});

it.each(["STRICT", "ADVISORY"] as const)("reports invalid links in %s and blocks only in STRICT", (mode) => {
  const state = initial();
  state.validationState.mode = mode;
  const next = { ...state, initiativeTracker: { ...state.initiativeTracker, entries: [
    ...state.initiativeTracker.entries, { id: "orphan", sourceEntryId: "missing" }
  ] } };
  const prepared = prepareValidatedEncounterChange({
    action: createEncounterActionRecord("initiative.addLink"),
    currentEncounter: state,
    nextEncounter: next
  });
  expect(prepared.validationResult.messages).toEqual(expect.arrayContaining([expect.objectContaining({ code: "initiative.linkSourceInvalid" })]));
  expect(prepared.blocked).toBe(mode === "STRICT");
});
