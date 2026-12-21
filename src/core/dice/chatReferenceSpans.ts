import type { EncounterState } from "@core/encounter/types";
import type { ChatReference } from "@core/chat/types";
import { factionSelectors, type FactionSelector } from "./factionSelectors";
import type { ReferenceToken } from "./referencePath";

export type ChatReferenceSpan = { start: number; end: number } & ({ reference: ChatReference } | { faction: FactionSelector });

/** Both sent cards and drafts render the same entity and faction text spans. */
export function chatReferenceSpans(state: EncounterState, message: string, references: readonly ChatReference[], tokens?: readonly ReferenceToken[]): ChatReferenceSpan[] {
  const factions = factionSelectors(state, message, references, tokens);
  return [...references.filter(reference => !factions.some(faction => faction.start === reference.start && faction.end === reference.end))
    .map(reference => ({ start: reference.start, end: reference.end, reference })),
    ...factions.map(faction => ({ start: faction.start, end: faction.end, faction }))].sort((a, b) => a.start - b.start);
}
