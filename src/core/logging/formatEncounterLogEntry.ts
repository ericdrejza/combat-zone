import type { EncounterState } from "@core/encounter/types";
import type { EncounterActionRecord } from "@core/history/types";
import type { EncounterLogEntry } from "./types";
import { getEncounterLogCategory } from "./encounterLogCategory";
import { formatEncounterWarnings } from "./formatEncounterWarnings";
import { formatWithLogReferences, formatValidationReason } from "./logReferences";
import { formatCommittedEncounterAction, type EncounterSnapshots } from "./formatEncounterAction";

export { getEncounterLogCategory } from "./encounterLogCategory";
export { formatCommittedEncounterAction } from "./formatEncounterAction";

export function createCommittedEncounterLogEntry(
  action: EncounterActionRecord,
  snapshots: EncounterSnapshots
): EncounterLogEntry {
  const formatted = formatWithLogReferences((render) => {
    const warnings = formatEncounterWarnings(action, snapshots, render);
    return `${formatCommittedEncounterAction(action, snapshots, render)}${warnings.length ? ` Warning: ${warnings.join(" ")}` : ""}`;
  }, snapshots);
  const message = formatted.message;
  return {
    actionId: action.id,
    actionType: action.type,
    category: getEncounterLogCategory(action.type),
    id: `${action.id}:commit`,
    kind: "commit",
    message,
    ...(formatted.references.length ? { references: formatted.references } : {}),
    timestamp: action.timestamp
  };
}

/** Validation failures are logged only at the point the caller rejects them. */
export function createValidationBlockLogEntry(
  action: EncounterActionRecord,
  encounter: EncounterState
): EncounterLogEntry {
  const formatted = formatWithLogReferences((render) => {
    const reasons = action.validationResult?.messages.map(reason => formatValidationReason(reason, render)) ?? [];
    return `Blocked action: ${formatCommittedEncounterAction(action, { after: encounter, before: encounter }, render)}${reasons.length ? ` ${reasons.join(" ")}` : ""}`;
  }, { before: encounter, after: encounter });
  const message = formatted.message;
  return {
    actionId: action.id,
    actionType: action.type,
    category: "validation",
    id: `${action.id}:validation-block`,
    kind: "validation-block",
    message,
    ...(formatted.references.length ? { references: formatted.references } : {}),
    timestamp: action.timestamp
  };
}
