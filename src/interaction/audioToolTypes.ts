import type { AudioCueType, AudioSectionType } from "@entities/audio/types";
import type { SelectionState } from "./selection/types";

/** Asset classification is a tool choice; persisted cues remain Track or Effect. */
export type AudioCueTypeChoice = AudioCueType | "asset" | "duration";

export function getAudioScope({ selectedEntityType, selectedIds }: SelectionState): AudioSectionType {
  return selectedIds.length > 0 && (selectedEntityType === "zone" || selectedEntityType === "actor")
    ? selectedEntityType
    : "encounter";
}
