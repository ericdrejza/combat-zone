import type { EncounterState } from "@core/encounter/types";
import type { EncounterActionRecord } from "@core/history/types";
import { getActorStatus } from "@entities/actor/actorStatus";
import type { AudioTriggerRequest } from "@ui/audio/audioTriggerEvents";
import type { AudioCueTrigger } from "./types";

let triggerSequence = 0;

function request(cueId: string, sourceId: string): AudioTriggerRequest {
  triggerSequence += 1;
  return { cueId, instanceId: `${sourceId}-${triggerSequence}` };
}

export function requestsForTrigger(state: EncounterState, actorId: string, zoneId: string, trigger: AudioCueTrigger): AudioTriggerRequest[] {
  const pools = new Map<string, string[]>();
  for (const cueId of state.audioCues.allIds) {
    const cue = state.audioCues.byId[cueId];
    if (cue.type !== "effect" || cue.repeat || !cue.triggersEnabled || !cue.triggers.includes(trigger)) continue;
    const group = state.audioCueGroups.byId[cue.placement.groupId];
    const inherited = group?.section === "zone"
      ? (state.zones.byId[zoneId]?.audioGroupIds ?? []).includes(group.id)
      : group?.section === "actor"
        ? (state.actors.byId[actorId]?.audioGroupIds ?? []).includes(group.id)
        : false;
    if (inherited) {
      const pool = pools.get(group.id) ?? [];
      pool.push(cueId);
      pools.set(group.id, pool);
    }
  }
  // Each occurrence samples independently; playback deduplicates shared selections.
  return [...pools].flatMap(([groupId, pool]) => {
    const selected = state.audioCueGroups.byId[groupId].shuffleTriggers
      ? [pool[Math.floor(Math.random() * pool.length)]] : pool;
    return selected.map((cueId) => request(cueId, `${actorId}-${zoneId}-${trigger}`));
  });
}

/** Health audio derives from committed changes, never an uncommitted amount draft. */
export function healthRequestsForActor(before: EncounterState, after: EncounterState, action: EncounterActionRecord, actorId: string): AudioTriggerRequest[] {
  const previous = before.actors.byId[actorId];
  const current = after.actors.byId[actorId];
  if (!previous || !current) return [];
  const damage = action.type === "actor.adjustHitPoints" && typeof action.payload.amount === "number" && action.payload.amount < 0;
  const applications = action.type === "actor.adjustRollHitPoints" && Array.isArray(action.payload.applications) ? action.payload.applications : [];
  const damaged = damage && Array.isArray(action.payload.actorIds) ? action.payload.actorIds.includes(actorId) : applications.some(item => item && typeof item === "object" && !Array.isArray(item) && item.kind === "damage" && item.actorId === actorId);
  const healthTriggers = ["actor_health_dead", "actor_health_unconscious", "actor_health_injured", "actor_health_healthy"] as const;
  const requests: AudioTriggerRequest[] = [];
  if (damaged && previous.hitPoints && current.hitPoints && current.hitPoints.current < previous.hitPoints.current) {
    requests.push(...requestsForTrigger(after, actorId, current.currentZoneId, "actor_takes_damage"));
  }
  const status = getActorStatus(current);
  if (status !== getActorStatus(previous)) requests.push(...requestsForTrigger(after, actorId, current.currentZoneId, healthTriggers[status]));
  return requests;
}
