import type { EncounterState } from "@core/encounter/types";
import type { ReferencePick } from "./canvasReferencePick";
import { referenceCompletionContext } from "./referenceCompletion";
import { resolveReferenceScope } from "./referenceScopeResolution";
import { referenceTokens } from "./referencePath";
import { formatReferenceName } from "./referenceSyntax";

/** Complete an unfinished mention with the clicked entity, preserving its surrounding scope and text. */
export function logEntityReferencePick(state: EncounterState, draft: string, caret: number, bindings: Record<string, string>, kind: "actor" | "zone", entityId: string): ReferencePick | null {
  const context = referenceCompletionContext(state, draft, caret, bindings);
  if (!context) return null;
  const entity = context.scope.find(node => node.kind === kind && node.id === entityId);
  if (!entity) return null;
  const fullToken = referenceTokens(draft, true).find(token => token.start === context.token.start);
  if (fullToken) {
    try {
      resolveReferenceScope(state, fullToken.text, context.key, bindings);
      return null; // A complete reference remains available for normal editing and navigation.
    } catch { /* Unfinished or ambiguous text can be completed by the explicit entity choice. */ }
  }
  const replacement = context.prefix + formatReferenceName(entity.name, context.quote);
  const text = draft.slice(0, context.start) + replacement + draft.slice(context.end);
  const shift = replacement.length - (context.end - context.start);
  const nextBindings: Record<string, string> = {};
  for (const [key, id] of Object.entries(bindings)) {
    const match = key.match(/^mention:(\d+)(.*)$/);
    const position = match ? Number(match[1]) : -1;
    nextBindings[match && position >= context.end ? `mention:${position + shift}${match[2]}` : key] = id;
  }
  nextBindings[context.itemKey] = entity.id;
  if (context.prefix) nextBindings[context.key] = entity.id;
  return { text, caret: context.start + replacement.length, bindings: nextBindings };
}
