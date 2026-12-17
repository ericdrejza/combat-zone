import type { EntityId } from "@core/state/entityCollection";
import { getActorStatus } from "@entities/actor/actorStatus";
import type { EncounterState, InitiativeEntry } from "./types";

/** Actor entries use their actor's ID. Additional rows own independent IDs. */
export function initiativeEntryId(entry: InitiativeEntry): EntityId {
  return "actorId" in entry ? entry.actorId : entry.id;
}

export function getInitiativeEntry(state: EncounterState, entryId: EntityId) {
  return state.initiativeTracker.entries.find((entry) => initiativeEntryId(entry) === entryId);
}

export function getInitiativeActorIds(state: EncounterState): EntityId[] {
  return state.initiativeTracker.entries.flatMap((entry) =>
    "actorId" in entry ? [entry.actorId] : []
  );
}

export function getInitiativeSource(state: EncounterState, entry: InitiativeEntry) {
  if (!("sourceEntryId" in entry)) return entry;
  const source = getInitiativeEntry(state, entry.sourceEntryId);
  return source && !("sourceEntryId" in source) ? source : undefined;
}

export function getInitiativeActor(state: EncounterState, entry: InitiativeEntry) {
  const source = getInitiativeSource(state, entry);
  return source && "actorId" in source ? state.actors.byId[source.actorId] : undefined;
}

export function getInitiativeEntryName(state: EncounterState, entry: InitiativeEntry) {
  const source = getInitiativeSource(state, entry);
  if (!source) return undefined;
  return "name" in source ? source.name : state.actors.byId[source.actorId]?.name;
}

export function getCurrentInitiativeActor(state: EncounterState) {
  const { currentEntryId, currentRound } = state.initiativeTracker;
  const entry = currentRound === null || currentEntryId === null
    ? undefined
    : getInitiativeEntry(state, currentEntryId);
  return entry ? getInitiativeActor(state, entry) : undefined;
}

export function canTakeInitiativeTurn(state: EncounterState, entry: InitiativeEntry) {
  const source = getInitiativeSource(state, entry);
  if (!source) return false;
  if ("name" in source) return true;
  const actor = state.actors.byId[source.actorId];
  return Boolean(actor && getActorStatus(actor) !== 0);
}
