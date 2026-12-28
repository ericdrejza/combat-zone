import type { EncounterState } from "@core/encounter/types";
import { endsWithBareReference, type ReferencePick } from "./canvasReferencePick";
import { referenceBindingKey, referenceItemKey, referenceTokens } from "./referencePath";
import { resolveReferenceScope } from "./referenceScopeResolution";
import { referenceScopeChildren } from "./referenceScopes";
import { formatReferenceName, splitReference } from "./referenceSyntax";

type Entry = {
  text: string;
  bindings: Record<string, string>;
  entity?: { kind: "actor" | "zone"; id: string };
};
type List = {
  start: number; end: number; selector: boolean; closed: boolean;
  scope?: { tokenStart: number; index: number };
};
export type CanvasReferenceEdit = {
  start: number; end: number; list?: List;
  before: Entry[]; picked: Entry[]; after: Entry[];
  scopedActorIds?: ReadonlySet<string>;
  wrap: boolean; lastZone?: string;
};
export type CanvasReferenceGesture =
  | { kind: "zone"; id: string; selected: boolean }
  | { kind: "actors"; add: readonly string[]; remove?: readonly string[]; replace?: boolean; batch?: boolean; expandedZone?: string };

function delimiters(text: string, delimiter: string) {
  let offset = -1;
  return splitReference(text, delimiter).slice(0, -1).map(part => offset += part.length + 1);
}

/** Locate the bracket pair currently being edited without treating quotes or scoped lists as outer target lists. */
function listAt(draft: string, caret: number): List | null | undefined {
  const opens = delimiters(draft, "[");
  const closes = delimiters(draft, "]");
  const stack: number[] = [];
  const lists: Array<{ open: number; close: number }> = [];
  for (const position of [...opens, ...closes].sort((a, b) => a - b)) {
    if (draft[position] === "[") stack.push(position);
    else if (stack.length) lists.push({ open: stack.pop()!, close: position });
  }
  for (const open of stack) lists.push({ open, close: draft.length });
  const pair = lists.filter(({ open, close }) => open < caret && caret <= close + Number(draft[close] === "]"))
    .sort((a, b) => b.open - a.open)[0];
  if (!pair) return;
  const { open, close } = pair;
  if (draft[close + 1] === "." || draft[close + 1] === "/") return null;
  const token = draft[open - 1] === "." && referenceTokens(draft, true).find(token => token.start < open && token.end > open);
  if (draft[open - 1] === "." && !token) return null;
  const scope = token ? { tokenStart: token.start, index: splitReference(draft.slice(token.start, open - 1), ".").length } : undefined;
  const rootSelector = draft[open - 1] === "@";
  const selector = rootSelector || !!scope;
  const closed = draft[close] === "]";
  return { start: rootSelector ? open - 1 : open, end: close + Number(closed), selector, closed, scope };
}

function bindingsAt(bindings: Record<string, string>, key: string) {
  return Object.fromEntries(Object.entries(bindings)
    .filter(([name]) => name === key || name.startsWith(key + ":"))
    .map(([name, id]) => [name.slice(key.length), id]));
}

function entryKey(draft: string, list: List | undefined, index: number, position: number) {
  return list?.selector
    ? referenceItemKey(referenceBindingKey(draft, list.scope?.tokenStart ?? list.start), list.scope?.index ?? 0, index)
    : referenceBindingKey(draft, position);
}

export function startCanvasReferenceEdit(state: EncounterState, draft: string, caret: number, bindings: Record<string, string>, allowList: boolean): CanvasReferenceEdit | null {
  const bare = endsWithBareReference(draft.slice(0, caret));
  const standalone = bare ? { start: caret - 1, end: caret, before: [], picked: [], after: [], wrap: false } : null;
  const inside = listAt(draft, caret);
  if (inside === null) return null;
  if (!inside) return standalone;
  if (!bare && !allowList) return null;
  const scope = inside.scope;
  let scopedActorIds: ReadonlySet<string> | undefined;
  let scopedItems: ReturnType<typeof resolveReferenceScope>["segments"][number]["selected"] | undefined;
  if (scope) {
    try {
      const key = referenceBindingKey(draft, scope.tokenStart);
      const parent = resolveReferenceScope(state, draft.slice(scope.tokenStart, inside.start - 1), key, bindings);
      scopedActorIds = new Set(referenceScopeChildren(state, parent.nodes).filter(node => node.kind === "actor").map(node => node.id));
      scopedItems = resolveReferenceScope(state, draft.slice(scope.tokenStart, inside.end), key, bindings, true).segments[scope.index]?.selected;
    } catch { return null; }
  }
  let position = inside.start + (inside.selector && !scope ? 2 : 1);
  const content = draft.slice(position, inside.end - Number(inside.closed));
  const before: Entry[] = [], after: Entry[] = [];
  let passedPlaceholder = false;
  for (const [index, part] of splitReference(content, ",").entries()) {
    const start = position + part.length - part.trimStart().length;
    position += part.length + 1;
    const text = part.trim();
    if (text === "@" && start + 1 === caret) { passedPlaceholder = true; continue; }
    if (!text) continue;
    if (!inside.selector && !text.startsWith("@")) return standalone;
    const saved = bindingsAt(bindings, entryKey(draft, inside, index, start));
    const entry: Entry = { text, bindings: saved };
    try {
      const nodes = scope ? scopedItems?.find(item => item.item.index === index)?.nodes ?? []
        : resolveReferenceScope(state, inside.selector ? "@" + text : text, "item",
          Object.fromEntries(Object.entries(saved).map(([key, id]) => ["item" + key, id]))).nodes;
      if (nodes.length === 1) {
        const [node] = nodes;
        if (node.kind !== "faction") entry.entity = { kind: node.kind, id: node.id };
      }
    } catch { /* Preserve typed entries whose identities have not been resolved. */ }
    (passedPlaceholder ? after : before).push(entry);
  }
  return { start: inside.start, end: inside.end, list: inside, before, after, picked: [], scopedActorIds, wrap: true };
}

/** Apply a canvas gesture to the open draft without overwriting manually entered list items. */
export function updateCanvasReferenceEdit(state: EncounterState, edit: CanvasReferenceEdit, gesture: CanvasReferenceGesture): CanvasReferenceEdit {
  const remove = new Set(gesture.kind === "actors" ? gesture.remove : gesture.selected ? [] : [gesture.id]);
  const removedKind = gesture.kind === "actors" ? "actor" : "zone";
  const keep = (entry: Entry) => entry.entity?.kind !== removedKind || !remove.has(entry.entity.id);
  const before = edit.before.filter(keep);
  const after = edit.after.filter(keep);
  const picked = edit.picked.filter(entry => {
    if (!keep(entry)) return false;
    if (gesture.kind === "zone" || !entry.entity) return true;
    if (gesture.expandedZone && gesture.expandedZone === edit.lastZone && entry.entity.kind === "zone" && entry.entity.id === edit.lastZone) return false;
    return !gesture.replace || entry.entity.kind !== "actor" || gesture.add.includes(entry.entity.id);
  });
  const kind = gesture.kind === "actors" ? "actor" : "zone";
  const ids = gesture.kind === "actors" ? gesture.add : gesture.selected ? [gesture.id] : [];
  const existing = new Set([...before, ...picked, ...after].filter(entry => entry.entity?.kind === kind).map(entry => entry.entity!.id));
  for (const id of ids) {
    const entity = (kind === "actor" ? state.actors : state.zones).byId[id];
    if (!entity || existing.has(id) || edit.scopedActorIds && (kind !== "actor" || !edit.scopedActorIds.has(id))) continue;
    const text = (edit.list?.selector ? "" : "@") + formatReferenceName(entity.name);
    picked.push({ text, bindings: { "": id }, entity: { kind, id } });
    existing.add(id);
  }
  const count = before.length + picked.length + after.length;
  const wrap = !!edit.list || count > 0 && (edit.wrap || count > 1 || gesture.kind === "actors" && !!gesture.batch);
  const lastZone = gesture.kind === "zone" && gesture.selected && picked.some(entry => entry.entity?.kind === "zone" && entry.entity.id === gesture.id)
    ? gesture.id : undefined;
  const sameEntries = (old: Entry[], next: Entry[]) => old.length === next.length && old.every((entry, index) => entry === next[index]);
  if (wrap === edit.wrap && lastZone === edit.lastZone && sameEntries(edit.before, before)
    && sameEntries(edit.picked, picked) && sameEntries(edit.after, after)) return edit;
  return { ...edit, before, picked, after, wrap, lastZone };
}

export function renderCanvasReferenceEdit(draft: string, bindings: Record<string, string>, edit: CanvasReferenceEdit): ReferencePick {
  const entries = [...edit.before, ...edit.picked, ...edit.after];
  const prefix = edit.list?.selector && !edit.list.scope ? "@[" : edit.wrap ? "[" : "";
  const suffix = edit.wrap && (edit.list?.closed ?? true) ? "]" : "";
  const content = entries.length ? entries.map(entry => entry.text).join(", ") : edit.list?.selector ? "" : "@";
  const replacement = prefix + content + suffix;
  const text = draft.slice(0, edit.start) + replacement + draft.slice(edit.end);
  const shift = edit.start + replacement.length - edit.end;
  const nextBindings = { ...bindings };
  const oldTokens = referenceTokens(draft, true);
  // Re-key unaffected references after a list insertion, including later invocation targets.
  for (const token of oldTokens) {
    const key = referenceBindingKey(draft, token.start);
    for (const suffix of Object.keys(bindingsAt(bindings, key))) delete nextBindings[key + suffix];
  }
  function restore(key: string, values: Record<string, string>) {
    for (const [suffix, id] of Object.entries(values)) nextBindings[key + suffix] = id;
  }
  for (const token of oldTokens) {
    if (token.start >= edit.start && token.start < edit.end) continue;
    const values = bindingsAt(bindings, referenceBindingKey(draft, token.start));
    if (edit.list?.scope?.tokenStart === token.start) {
      const prefix = `:path:${edit.list.scope.index}:`;
      for (const key of Object.keys(values)) if (key.startsWith(prefix)) delete values[key];
    }
    restore(referenceBindingKey(text, token.start >= edit.end ? token.start + shift : token.start), values);
  }
  let position = edit.start + prefix.length;
  entries.forEach((entry, index) => {
    restore(entryKey(text, edit.list, index, position), entry.bindings);
    position += entry.text.length + 2;
  });
  const caret = edit.start + replacement.length - (edit.list ? suffix.length : 0);
  return { text, caret, bindings: nextBindings };
}
