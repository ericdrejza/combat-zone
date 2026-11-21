import type { EncounterState } from "@core/encounter/types";
import type { EncounterActionRecord } from "@core/history/types";
import { listNames } from "./logValueReaders";

export function formatEncounterWarnings(
  action: EncounterActionRecord,
  { before, after }: { before: EncounterState; after: EncounterState }
): string[] {
  const warnings = action.validationResult?.messages.map(({ message }) => message) ?? [];
  if (!["canvas.resize", "canvas.clipBackground", "background.add", "background.replace"].includes(action.type) ||
      after.movementRules.zoneLocked) return warnings;

  // In a spatial encounter a missing position puts the actor in the Zoneless panel.
  const moved = before.actors.allIds.flatMap(id => {
    const actor = after.actors.byId[id];
    return before.actors.byId[id]?.spatialPosition && actor && !actor.spatialPosition ? [actor.name] : [];
  });
  if (moved.length) {
    const names = listNames(moved);
    const canvas = action.type === "canvas.clipBackground" ? "clipped canvas" : "resized canvas";
    warnings.push(`${names} ${moved.length === 1 ? "was" : "were"} moved to the Zoneless panel because they could not fit on the ${canvas}.`);
  }
  return warnings;
}
