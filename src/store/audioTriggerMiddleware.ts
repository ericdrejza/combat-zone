import type { Middleware } from "@reduxjs/toolkit";

import type { EncounterState } from "@core/encounter/types";
import { getCurrentInitiativeActor } from "@core/encounter/initiativeEntries";
import type { EncounterActionRecord, EncounterHistoryState } from "@core/history/types";
import { healthRequestsForActor, requestsForTrigger } from "@entities/audio/audioTriggerRequests";
import type { InteractionState } from "@interaction/interactionState";
import { emitAudioTriggers, type AudioTriggerRequest } from "@ui/audio/audioTriggerEvents";
import { commitEncounterChange } from "./encounterSlice";

type AudioTriggerState = { encounter: EncounterHistoryState; interaction: InteractionState };
/** Zone boundaries track membership; Moves tracks committed, deliberate actor movement. */
function movementRequests(before: EncounterState, after: EncounterState, action: EncounterActionRecord): AudioTriggerRequest[] {
  const movements = after.actors.allIds.flatMap((actorId) => {
    const previous = before.actors.byId[actorId]?.currentZoneId;
    const current = after.actors.byId[actorId]?.currentZoneId;
    return previous !== current ? [{ actorId, current, previous }] : [];
  });
  const deliberate = ["actor.move", "actor.moveMany", "actor.moveSpatial", "engagement.join", "engagement.create"].includes(action.type);
  const actorMovements = deliberate ? after.actors.allIds.filter((actorId) => {
    const previous = before.actors.byId[actorId];
    const current = after.actors.byId[actorId];
    if (!previous) return false;
    const changedPosition = action.type === "actor.moveSpatial" && !after.movementRules.zoneLocked &&
      (previous.spatialPosition?.x !== current.spatialPosition?.x || previous.spatialPosition?.y !== current.spatialPosition?.y);
    return previous.currentZoneId !== current.currentZoneId || changedPosition;
  }) : [];
  const real = (zoneId: string | null | undefined): zoneId is string => Boolean(zoneId && zoneId !== "zoneless");
  return [
    ...movements.flatMap(({ actorId, previous }) => real(previous) ? requestsForTrigger(after, actorId, previous, "zone_leave") : []),
    ...movements.flatMap(({ actorId, current }) => real(current) ? requestsForTrigger(after, actorId, current, "zone_enter") : []),
    ...actorMovements.flatMap((actorId) => requestsForTrigger(after, actorId, after.actors.byId[actorId].currentZoneId, "actor_changes_zone"))
  ];
}

/** Roll application confirmation owns the health audio for its applied targets. */
function healthRequests(before: EncounterState, after: EncounterState, action: EncounterActionRecord): AudioTriggerRequest[] {
  const deferred = action.type === "actor.adjustRollHitPoints" && action.payload.presentHealthSequence === true && Array.isArray(action.payload.applications)
    ? new Set(action.payload.applications.flatMap(item => item && typeof item === "object" && !Array.isArray(item) && typeof item.actorId === "string" ? [item.actorId] : [])) : new Set<string>();
  return after.actors.allIds.flatMap(actorId => deferred.has(actorId) ? [] : healthRequestsForActor(before, after, action, actorId));
}

/** The same actor can take a new turn when the tracker wraps to a different round. */
function initiativeTurnRequests(before: EncounterState, after: EncounterState): AudioTriggerRequest[] {
  const { currentEntryId, currentRound } = after.initiativeTracker;
  const actor = getCurrentInitiativeActor(after);
  if (!actor || currentRound === null) return [];
  const previous = before.initiativeTracker;
  if (previous.currentEntryId === currentEntryId && previous.currentRound === currentRound) return [];
  return requestsForTrigger(after, actor.id, actor.currentZoneId, "actor_initiative_turn");
}

export const audioTriggerMiddleware: Middleware<unknown, AudioTriggerState> = (api) => (next) => (action) => {
  const before = api.getState().encounter.present;
  const result = next(action);
  const after = api.getState().encounter.present;
  if (commitEncounterChange.match(action) && before !== after) {
    const record = action.payload.action;
    emitAudioTriggers([
      ...movementRequests(before, after, record),
      ...healthRequests(before, after, record),
      ...initiativeTurnRequests(before, after)
    ]);
  }
  return result;
};
