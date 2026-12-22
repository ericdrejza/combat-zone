import type { Actor } from "./types";
import type { Rollable } from "@core/dice/types";

function clearSound(rollable: Rollable): Rollable {
  return { ...rollable, audioGroupId: null, ...(rollable.audioCueId != null ? { audioCueId: null } : {}) };
}

function updateRollables(actor: Actor, update: (rollable: Rollable) => Rollable): Actor {
  if (!actor.rollables) return actor;
  const byId = Object.fromEntries(actor.rollables.allIds.map(id => [id, update(actor.rollables!.byId[id])]));
  if (actor.rollables.allIds.every(id => byId[id] === actor.rollables!.byId[id])) return actor;
  return { ...actor, rollables: { ...actor.rollables, byId } };
}

/** Group removal/moves clear owned links without changing captured historical invocations. */
export function clearRollableAudioLink(actor: Actor, groupId: string): Actor {
  return updateRollables(actor, rollable => rollable.audioGroupId === groupId ? clearSound(rollable) : rollable);
}

/** Follow a moved cue only when its destination is assigned to the owning Actor. */
export function moveRollableAudioCueLink(actor: Actor, cueId: string, groupId: string | null): Actor {
  return updateRollables(actor, rollable => {
    if (rollable.audioCueId !== cueId) return rollable;
    return groupId && actor.audioGroupIds?.includes(groupId) ? { ...rollable, audioGroupId: groupId } : clearSound(rollable);
  });
}
