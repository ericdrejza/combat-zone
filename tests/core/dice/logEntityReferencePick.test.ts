import { expect, it } from "vitest";
import { logEntityReferencePick } from "@core/dice/logEntityReferencePick";
import { snapshotReferences } from "@core/dice/referenceSnapshots";
import { scopedReferenceEncounter } from "./fixtures";

it.each(['@', '@Gu', '@"Gu'])('replaces the unfinished %s with the clicked named entity', fragment => {
  const state = scopedReferenceEncounter();
  const pick = logEntityReferencePick(state, fragment, fragment.length, {}, 'zone', 'z1');
  expect(pick?.text).toBe(fragment.includes('"') ? '@"Zone1"' : '@Zone1');
  expect(pick?.bindings.source).toBe('z1');
});

it('replaces the partial reference at the caret and shifts later saved identities', () => {
  const state = scopedReferenceEncounter(); state.actors.byId.c.name = 'Guard';
  const draft = 'Hi @Go, then @Guard';
  const pick = logEntityReferencePick(state, draft, 6, { 'mention:13:path:0:0': 'c' }, 'actor', 'a')!;
  expect(pick.text).toBe('Hi @"Goblin Chief", then @Guard');
  expect(pick.caret).toBe('Hi @"Goblin Chief"'.length);
  expect(snapshotReferences(state, pick.text, pick.bindings).map(reference => reference.entityId)).toEqual(['a', 'c']);
});

it('preserves a qualified scope and rejects actors outside it', () => {
  const state = scopedReferenceEncounter();
  const draft = '@Zone1.Gu';
  expect(logEntityReferencePick(state, draft, draft.length, {}, 'actor', 'b')?.text).toBe('@Zone1.Guard');
  expect(logEntityReferencePick(state, draft, draft.length, {}, 'actor', 'c')).toBeNull();
});

it('leaves complete references and ordinary text unchanged', () => {
  const state = scopedReferenceEncounter();
  expect(logEntityReferencePick(state, '@Guard', 3, {}, 'actor', 'c')).toBeNull();
  expect(logEntityReferencePick(state, 'Hello there', 11, {}, 'actor', 'c')).toBeNull();
});

it('quotes clicked names containing reference syntax', () => {
  const state = scopedReferenceEncounter(); state.actors.byId.b.name = 'Guard/Captain';
  const pick = logEntityReferencePick(state, '@', 1, {}, 'actor', 'b')!;
  expect(pick.text).toBe('@"Guard/Captain"');
  expect(snapshotReferences(state, pick.text, pick.bindings)[0].entityId).toBe('b');
});
