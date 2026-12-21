import type { EncounterState } from "@core/encounter/types";
import type { EncounterActionRecord } from "@core/history/types";
import type { LogEntityRenderer } from "./logReferences";
import { stringValue } from "./logValueReaders";

/** Resolve the original source from the saved roll ID, independent of mutable names. */
export function formatRollApplicationAction(action: EncounterActionRecord, { before, after }: { before: EncounterState; after: EncounterState }, render: LogEntityRenderer = (_id, _kind, name) => name): string {
  const applications = Array.isArray(action.payload.applications) ? action.payload.applications : [];
  const messages = before.chatMessages.allIds.map(id => before.chatMessages.byId[id]);
  const descriptions = applications.flatMap(item => {
    if (!item || typeof item !== "object" || Array.isArray(item) || typeof item.actorId !== "string" || typeof item.resultId !== "string" || typeof item.amount !== "number") return [];
    if (before !== after && typeof item.id === "string" && (!after.rollApplications.byId[item.id] || before.rollApplications.byId[item.id])) return [];
    const target = after.actors.byId[item.actorId] ?? before.actors.byId[item.actorId];
    if (!target) return [];
    const invocation = messages.find(message => message.rolls?.some(roll => roll.id === item.resultId))?.invocation;
    const sourceId = stringValue(action.payload.sourceActorId) ?? invocation?.actorId;
    const actor = sourceId ? after.actors.byId[sourceId] ?? before.actors.byId[sourceId] : undefined;
    const sourceName = actor?.name ?? stringValue(action.payload.sourceActorName) ?? invocation?.actorName;
    const source = sourceId && sourceName ? render(sourceId, "actor", sourceName) : undefined;
    const recipient = render(target.id, "actor", target.name);
    if (item.kind === "healing") return [source ? `${source} healed ${recipient} for ${item.amount} hit points.` : `Applied ${item.amount} healing to ${recipient}.`];
    return [source ? `${source} dealt ${item.amount} damage to ${recipient}.` : `Applied ${item.amount} damage to ${recipient}.`];
  });
  return descriptions.join(" ") || "Applied a roll result.";
}
