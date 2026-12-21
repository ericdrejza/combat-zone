import type { ChatReference } from "@core/chat/types";
import { ACTOR_LAYOUT_GROUP_COLORS } from "@entities/actor/actorVisuals";
import type { EncounterState } from "@core/encounter/types";
import { zoneReferenceColor } from "@core/dice/referenceSnapshots";
import { formatReferenceName } from "@core/dice/referenceSyntax";
import type { ValidationMessage } from "@core/validation/types";

type Snapshots = { before: EncounterState; after: EncounterState };
export type LogEntityRenderer = (id: string, kind: ChatReference["kind"], name: string, state?: EncounterState) => string;

function referenceColor(state: EncounterState, entityId: string, kind: ChatReference["kind"]) {
  if (kind === "actor") {
    const actor = state.actors.byId[entityId];
    return actor ? ACTOR_LAYOUT_GROUP_COLORS[actor.layoutGroup].fill : undefined;
  }
  const zone = state.zones.byId[entityId];
  return zone ? zoneReferenceColor(zone) : undefined;
}

/** Reserve markers absent from the literal formatted text. Each interpolation owns
 * its identity and spelling, even when several entities share a name. */
export function formatWithLogReferences(formatter: (render: LogEntityRenderer) => string, snapshots: Snapshots) {
  const plain = formatter((_id, _kind, name) => name);
  let prefix = "\uE000";
  while (plain.includes(`${prefix}\uE001`)) prefix += "\uE000";
  prefix += "\uE001";
  const records: Array<{ text: string; entityId: string; kind: ChatReference["kind"]; color: string | null }> = [];
  const marked = formatter((entityId, kind, name, state) => {
    const currentColor = referenceColor(state ?? snapshots.after, entityId, kind);
    const color = currentColor === undefined ? referenceColor(snapshots.before, entityId, kind) : currentColor;
    const index = records.length;
    records.push({ text: `@${formatReferenceName(name)}`, entityId, kind, color: color ?? null });
    return `${prefix}${index}\uE002`;
  });
  const references: ChatReference[] = [];
  let message = "", cursor = 0;
  for (let index = marked.indexOf(prefix, cursor); index >= 0; index = marked.indexOf(prefix, cursor)) {
    const end = marked.indexOf("\uE002", index + prefix.length);
    const record = records[Number(marked.slice(index + prefix.length, end))];
    message += marked.slice(cursor, index);
    const start = message.length;
    message += record.text;
    references.push({ start, end: message.length, entityId: record.entityId, kind: record.kind, color: record.color });
    cursor = end + 1;
  }
  return { message: message + marked.slice(cursor), references };
}

/** Validation spans are generated alongside the original message by the validator. */
export function formatValidationReason(reason: ValidationMessage, render: LogEntityRenderer): string {
  let text = "", cursor = 0;
  for (const reference of reason.references ?? []) {
    text += reason.message.slice(cursor, reference.start);
    text += render(reference.entityId, reference.kind, reason.message.slice(reference.start, reference.end));
    cursor = reference.end;
  }
  return text + reason.message.slice(cursor);
}
