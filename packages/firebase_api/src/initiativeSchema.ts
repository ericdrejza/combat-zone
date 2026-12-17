export const INITIATIVE_MIN = -10;
export const INITIATIVE_MAX = 99;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

/** Applies the same entry and reference checks at local and cloud document boundaries. */
export function validInitiativeTracker(value: unknown, actorIds: readonly string[]): boolean {
  if (!isRecord(value) || !Array.isArray(value.entries) || "currentActorId" in value) return false;
  const actors = new Set(actorIds);
  const ids = new Set<string>();
  const sourceIds = new Set<string>();
  const references: string[] = [];
  let previousScore = Infinity;
  for (const entry of value.entries) {
    if (!isRecord(entry)) return false;
    const score = entry.value;
    if (score !== undefined && (typeof score !== "number" || !Number.isInteger(score) || score < INITIATIVE_MIN || score > INITIATIVE_MAX)) return false;
    const sortScore = score ?? -Infinity;
    if (sortScore > previousScore) return false;
    previousScore = sortScore;

    const isActor = "actorId" in entry;
    const id = isActor ? entry.actorId : entry.id;
    if (!validId(id) || ids.has(id)) return false;
    ids.add(id);
    if (isActor) {
      if (!actors.has(id) || "id" in entry || "name" in entry || "sourceEntryId" in entry) return false;
      sourceIds.add(id);
    } else {
      if (actors.has(id)) return false;
      if ("sourceEntryId" in entry) {
        if ("name" in entry || !validId(entry.sourceEntryId)) return false;
        references.push(entry.sourceEntryId);
      } else {
        if (typeof entry.name !== "string" || !entry.name.trim()) return false;
        sourceIds.add(id);
      }
    }
  }
  if (!references.every((sourceId) => sourceIds.has(sourceId))) return false;

  const { currentRound, currentEntryId } = value;
  if (currentRound === null) return currentEntryId === null;
  if (typeof currentRound !== "number" || !Number.isInteger(currentRound) || currentRound < 1) return false;
  return ids.size === 0 ? currentEntryId === null : validId(currentEntryId) && ids.has(currentEntryId);
}
