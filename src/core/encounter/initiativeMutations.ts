import type { EntityId } from "@core/state/entityCollection";
import type { EncounterState, InitiativeEntry } from "./types";
import { getInitiativeActorIds, getInitiativeEntry, initiativeEntryId } from "./initiativeEntries";

export { INITIATIVE_MAX, INITIATIVE_MIN } from "@combat-zone/firebase-api";

export {
  advanceInitiative,
  endInitiative,
  retreatInitiative,
  setCurrentInitiativeActor,
  setCurrentInitiativeEntry,
  startInitiative
} from "./initiativeTurnMutations";

export { getInitiativeActorIds, getInitiativeEntry } from "./initiativeEntries";

/** Keeps values descending while retaining persisted order within ties. */
export function sortInitiativeEntries(
  entries: InitiativeEntry[]
): InitiativeEntry[] {
  return entries
    .map((entry, index) => ({ entry, index }))
    .sort((left, right) => {
      if (left.entry.value === undefined && right.entry.value === undefined) {
        return left.index - right.index;
      }
      if (left.entry.value === undefined) return 1;
      if (right.entry.value === undefined) return -1;
      return right.entry.value - left.entry.value || left.index - right.index;
    })
    .map(({ entry }) => entry);
}

function alphabetizeActorIds(state: EncounterState, actorIds: EntityId[]) {
  return [...actorIds].sort((leftId, rightId) => {
    const leftName = state.actors.byId[leftId]?.name ?? leftId;
    const rightName = state.actors.byId[rightId]?.name ?? rightId;
    return leftName.localeCompare(rightName) || leftId.localeCompare(rightId);
  });
}

/** Adds an alphabetized batch of blank, tracker-owned initiative entries. */
export function addActorsToInitiative(
  state: EncounterState,
  actorIds: EntityId[]
): EncounterState {
  const existingIds = new Set(getInitiativeActorIds(state));
  const uniqueNewIds = [...new Set(actorIds)].filter(
    (actorId) => state.actors.byId[actorId] && !existingIds.has(actorId)
  );
  if (uniqueNewIds.length === 0) return state;

  return appendInitiativeEntries(
    state,
    alphabetizeActorIds(state, uniqueNewIds).map((actorId) => ({ actorId }))
  );
}

export function addNamedInitiativeEntry(state: EncounterState, id: EntityId, name: string) {
  const trimmedName = name.trim();
  if (!trimmedName || getInitiativeEntry(state, id) || state.actors.allIds.includes(id)) return state;
  return appendInitiativeEntries(state, [{ id, name: trimmedName }]);
}

export function addLinkedInitiativeEntry(state: EncounterState, id: EntityId, sourceEntryId: EntityId) {
  const source = getInitiativeEntry(state, sourceEntryId);
  if (!source || "sourceEntryId" in source || getInitiativeEntry(state, id) || state.actors.allIds.includes(id)) return state;
  return appendInitiativeEntries(state, [{ id, sourceEntryId }]);
}

function appendInitiativeEntries(state: EncounterState, additions: InitiativeEntry[]) {
  const entries = sortInitiativeEntries([...state.initiativeTracker.entries, ...additions]);
  return {
    ...state,
    initiativeTracker: {
      ...state.initiativeTracker,
      entries,
      currentEntryId:
        state.initiativeTracker.currentRound !== null &&
        state.initiativeTracker.currentEntryId === null
          ? initiativeEntryId(entries[0])
          : state.initiativeTracker.currentEntryId
    }
  };
}

export function renameInitiativeEntry(state: EncounterState, entryId: EntityId, name: string) {
  const entry = getInitiativeEntry(state, entryId);
  const trimmedName = name.trim();
  if (!entry || !("name" in entry) || !trimmedName || entry.name === trimmedName) return state;
  const entries = state.initiativeTracker.entries.map((candidate) =>
    candidate === entry ? { ...entry, name: trimmedName } : candidate
  );
  return { ...state, initiativeTracker: { ...state.initiativeTracker, entries } };
}

export function updateInitiativeValue(
  state: EncounterState,
  entryId: EntityId,
  value: number | undefined
): EncounterState {
  const entry = getInitiativeEntry(state, entryId);
  if (!entry || entry.value === value) return state;

  const entries = sortInitiativeEntries(
    state.initiativeTracker.entries.map((candidate) =>
      candidate === entry ? { ...entry, value } : candidate
    )
  );
  return {
    ...state,
    initiativeTracker: { ...state.initiativeTracker, entries }
  };
}

/** Applies a drop order and derives the dragged entry's value from its neighbor. */
export function reorderInitiativeEntry(
  state: EncounterState,
  entryId: EntityId,
  requestedEntryIds: EntityId[]
): EncounterState {
  const currentIds = state.initiativeTracker.entries.map(initiativeEntryId);
  if (
    requestedEntryIds.length !== currentIds.length ||
    new Set(requestedEntryIds).size !== currentIds.length ||
    requestedEntryIds.some((id) => !currentIds.includes(id))
  ) {
    return state;
  }

  const targetIndex = requestedEntryIds.indexOf(entryId);
  const entry = getInitiativeEntry(state, entryId);
  if (!entry || targetIndex < 0) return state;

  const entriesById = new Map(
    state.initiativeTracker.entries.map((candidate) => [initiativeEntryId(candidate), candidate])
  );
  const requestedEntries = requestedEntryIds.map(
    (requestedId) => entriesById.get(requestedId)!
  );
  const neighbor =
    targetIndex > 0 ? requestedEntries[targetIndex - 1] : requestedEntries[1];
  const entries = sortInitiativeEntries(
    requestedEntries.map((candidate) =>
      candidate === entry
        ? { ...entry, value: neighbor ? neighbor.value : entry.value }
        : candidate
    )
  );

  return {
    ...state,
    initiativeTracker: { ...state.initiativeTracker, entries }
  };
}

export { reorderInitiativeEntry as reorderInitiativeActor };

export function placeInitiativeEntry(state: EncounterState, entryId: EntityId, position: "first" | "last") {
  const ids = state.initiativeTracker.entries.map(initiativeEntryId);
  const index = ids.indexOf(entryId);
  if (index < 0 || index === (position === "first" ? 0 : ids.length - 1)) return state;
  ids.splice(index, 1);
  if (position === "first") ids.unshift(entryId);
  else ids.push(entryId);
  return reorderInitiativeEntry(state, entryId, ids);
}

export function removeInitiativeEntry(state: EncounterState, entryId: EntityId): EncounterState {
  return removeInitiativeEntries(state, new Set([entryId]));
}

export function removeActorFromInitiative(
  state: EncounterState,
  actorId: EntityId
): EncounterState {
  return removeActorsFromInitiative(state, [actorId]);
}

export function removeActorsFromInitiative(
  state: EncounterState,
  actorIds: EntityId[]
): EncounterState {
  const requested = new Set(actorIds);
  return removeInitiativeEntries(state, new Set(getInitiativeActorIds(state).filter((id) => requested.has(id))));
}

function removeInitiativeEntries(state: EncounterState, removedIds: Set<EntityId>): EncounterState {
  const tracker = state.initiativeTracker;
  const keep = (entry: InitiativeEntry) =>
    !removedIds.has(initiativeEntryId(entry)) &&
    !("sourceEntryId" in entry && removedIds.has(entry.sourceEntryId));
  const entries = tracker.entries.filter(keep);
  if (entries.length === tracker.entries.length) return state;

  let { currentEntryId, currentRound } = tracker;
  if (currentEntryId !== null && !entries.some((entry) => initiativeEntryId(entry) === currentEntryId)) {
    const activeIndex = tracker.entries.findIndex((entry) => initiativeEntryId(entry) === currentEntryId);
    const following = tracker.entries.slice(activeIndex + 1).find(keep);
    if (!following && entries.length > 0 && currentRound !== null) currentRound++;
    const next = following ?? entries[0];
    currentEntryId = next ? initiativeEntryId(next) : null;
  }
  return { ...state, initiativeTracker: { ...tracker, entries, currentEntryId, currentRound } };
}

export function clearInitiative(state: EncounterState): EncounterState {
  if (state.initiativeTracker.entries.length === 0) return state;
  return {
    ...state,
    initiativeTracker: {
      ...state.initiativeTracker,
      entries: [],
      currentEntryId: null,
      currentRound: state.initiativeTracker.currentRound
    }
  };
}
