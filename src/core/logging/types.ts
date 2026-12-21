import type { ChatReference } from "@core/chat/types";

export type EncounterLogCategory =
  | "actor"
  | "zone"
  | "engagement"
  | "edge"
  | "annotation"
  | "initiative"
  | "background"
  | "encounter"
  | "validation";

export type EncounterLogEntryKind = "commit" | "history" | "validation-block";

/** Serializable audit entry kept outside encounter history. */
export type EncounterLogEntry = {
  id: string;
  timestamp: number;
  category: EncounterLogCategory;
  kind: EncounterLogEntryKind;
  message: string;
  actionId: string;
  actionType: string;
  /** Historical entity spans used by the shared log reference renderer. */
  references?: ChatReference[];
};

export type EncounterLogState = {
  showSystemLogs: boolean;
  encounterSession: number;
  entries: EncounterLogEntry[];
};
