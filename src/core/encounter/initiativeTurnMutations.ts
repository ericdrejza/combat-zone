import type { EntityId } from "@core/state/entityCollection";
import { canTakeInitiativeTurn, initiativeEntryId } from "./initiativeEntries";
import type { EncounterState } from "./types";

export function startInitiative(state: EncounterState): EncounterState {
  const firstEntry = state.initiativeTracker.entries.find((entry) => canTakeInitiativeTurn(state, entry));
  if (!firstEntry || state.initiativeTracker.currentEntryId) return state;
  return {
    ...state,
    initiativeTracker: {
      ...state.initiativeTracker,
      currentEntryId: initiativeEntryId(firstEntry),
      currentRound: 1
    }
  };
}

export function setCurrentInitiativeEntry(
  state: EncounterState,
  entryId: EntityId
): EncounterState {
  const { currentEntryId, currentRound, entries } = state.initiativeTracker;
  if (
    currentRound === null ||
    currentEntryId === null ||
    !entries.some((entry) => initiativeEntryId(entry) === entryId) ||
    currentEntryId === entryId
  ) {
    return state;
  }
  return {
    ...state,
    initiativeTracker: { ...state.initiativeTracker, currentEntryId: entryId }
  };
}

export { setCurrentInitiativeEntry as setCurrentInitiativeActor };

export function endInitiative(state: EncounterState): EncounterState {
  if (state.initiativeTracker.currentRound === null) return state;
  return {
    ...state,
    initiativeTracker: {
      ...state.initiativeTracker,
      currentEntryId: null,
      currentRound: null
    }
  };
}

export function advanceInitiative(state: EncounterState): EncounterState {
  const { currentRound, entries } = state.initiativeTracker;
  if (entries.length === 0 && currentRound !== null) {
    return {
      ...state,
      initiativeTracker: {
        ...state.initiativeTracker,
        entries,
        currentEntryId: null,
        currentRound: currentRound + 1
      }
    };
  }
  return stepInitiative(state, 1);
}

export function retreatInitiative(state: EncounterState): EncounterState {
  const { currentRound, entries } = state.initiativeTracker;
  if (entries.length === 0 && currentRound !== null) {
    if (currentRound === 1) return state;
    return {
      ...state,
      initiativeTracker: {
        ...state.initiativeTracker,
        entries,
        currentEntryId: null,
        currentRound: currentRound - 1
      }
    };
  }
  return stepInitiative(state, -1);
}

/** Walks at most one round, retaining dead entries and respecting round one's start. */
function stepInitiative(state: EncounterState, direction: -1 | 1): EncounterState {
  const { entries, currentEntryId, currentRound } = state.initiativeTracker;
  const currentIndex = entries.findIndex((entry) => initiativeEntryId(entry) === currentEntryId);
  if (currentIndex < 0 || currentRound === null) return state;
  for (let distance = 1; distance <= entries.length; distance++) {
    const rawIndex = currentIndex + direction * distance;
    const round = currentRound + Math.floor(rawIndex / entries.length);
    if (round < 1) return state;
    const index = (rawIndex + entries.length) % entries.length;
    const entry = entries[index];
    if (!canTakeInitiativeTurn(state, entry)) continue;
    return {
      ...state,
      initiativeTracker: { ...state.initiativeTracker, entries, currentEntryId: initiativeEntryId(entry), currentRound: round }
    };
  }
  return state;
}
