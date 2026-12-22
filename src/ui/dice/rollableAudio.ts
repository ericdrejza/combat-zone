import type { EncounterState } from "@core/encounter/types";
import { emitAudioTriggers } from "@ui/audio/audioTriggerEvents";

/** Action launch is explicit; reuse the Actor group's shuffle selection and effect playback. */
export function playRollableAudio(state: EncounterState, groupId: string | null, invocationId: string, cueId?: string | null) {
  const group = groupId ? state.audioCueGroups.byId[groupId] : null;
  if (!group || group.section !== "actor") return;
  const cues = state.audioCues.allIds.map(id => state.audioCues.byId[id]).filter(c => c.placement.groupId === group.id && c.type === "effect");
  const available = cues.filter(cue => !cue.repeat);
  const chosen = cueId ? cues.filter(cue => cue.id === cueId) : group.shuffleTriggers && available.length ? [available[Math.floor(Math.random() * available.length)]] : available;
  emitAudioTriggers(chosen.map(c => ({ explicit: true, cueId: c.id, instanceId: `rollable:${invocationId}` })));
}
