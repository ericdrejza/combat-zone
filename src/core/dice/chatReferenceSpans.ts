import type { EncounterState } from "@core/encounter/types";
import type { ChatReference } from "@core/chat/types";
import { factionSelectors, type FactionSelector } from "./factionSelectors";
import { parseReferencePath, referenceTokens, type ReferenceToken } from "./referencePath";

export type ChatReferenceSpan = { start: number; end: number } & ({ reference: ChatReference } | { faction: FactionSelector });

/** Both sent cards and drafts render the same entity and faction text spans. */
export function chatReferenceSpans(state: EncounterState, message: string, references: readonly ChatReference[]): ChatReferenceSpan[] {
  return referenceDisplaySpans(references, factionSelectors(state, message, references));
}

export function referenceDisplaySpans(references: readonly ChatReference[], factions: readonly FactionSelector[]): ChatReferenceSpan[] {
  return [...references.filter(reference => !factions.some(faction => faction.start === reference.start && faction.end === reference.end))
    .map(reference => ({ start: reference.start, end: reference.end, reference })),
    ...factions.map(faction => ({ start: faction.start, end: faction.end, faction }))].sort((a, b) => a.start - b.start);
}

/** A scoped list's parent segment supplies every item in that scope. */
export function subreferenceParentStarts(message: string, start: number, tokens: readonly ReferenceToken[] = referenceTokens(message)): number[] {
  const token = tokens.find(token => token.start <= start && start < token.end);
  if (!token) return [];
  const segments = parseReferencePath(token.text, true);
  const parents: number[] = [];
  for (const [index, segment] of segments.entries()) {
    const starts = segment.items.map(item => index === 0 && !segment.list ? token.start : token.start + item.start);
    if (starts.includes(start)) return parents;
    parents.push(...starts);
  }
  return [];
}
