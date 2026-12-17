import { ENCOUNTER_SCHEMA_VERSION } from "@core/encounter/types";

/** Actor IDs already identify the legacy rows, so their active turn is preserved. */
export function migrateInitiativeTracker(state: Record<string, unknown>): void {
  const tracker = state.initiativeTracker;
  if (typeof tracker === "object" && tracker !== null && !Array.isArray(tracker)) {
    const legacy = tracker as Record<string, unknown>;
    legacy.currentEntryId = legacy.currentActorId ?? null;
    delete legacy.currentActorId;
  }
  state.schemaVersion = ENCOUNTER_SCHEMA_VERSION;
}
