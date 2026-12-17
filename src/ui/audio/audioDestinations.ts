import type { EncounterState } from "@core/encounter/types";
import type { AudioCueGroupSection, AudioCueType, AudioSectionType } from "@entities/audio/types";

export function getAudioDestinationSections(scope: AudioSectionType, type: AudioCueType): AudioCueGroupSection[] {
  return scope === "encounter" ? type === "track" ? ["ambiance", "music"] : ["ambiance"] : [scope];
}

export function getAudioOwner(encounter: EncounterState, scope: AudioSectionType, id: string | null) {
  if (!id || scope === "encounter") return undefined;
  return scope === "zone" ? encounter.zones.byId[id] : encounter.actors.byId[id];
}
