import { expect, it } from "vitest";
import { canvasReferencePick } from "@core/dice/canvasReferencePick";
import { resolveInvocation } from "@core/dice/resolveInvocation";
import { chatSuggestions } from "@core/dice/chatSuggestions";
import { diceEncounter, scopedReferenceEncounter } from "./fixtures";
import { renderCanvasReferenceEdit, startCanvasReferenceEdit, updateCanvasReferenceEdit } from "@core/dice/canvasReferenceList";

it('prioritizes the current combat actor, then selected actors, only for a bare reference', () => {
  const state = diceEncounter();
  state.initiativeTracker = { entries: [{ actorId: 'b' }, { actorId: 'c' }], currentEntryId: 'b', currentRound: 1 };
  const names = (draft: string) => chatSuggestions(state, draft, draft.length, undefined, ['c']).map(c => c.name);
  expect(names('@')).toEqual(['Guard', 'Scout', 'Goblin Chief', 'neutrals']);
  expect(names('Hello @')).toEqual(['Guard', 'Scout', 'Goblin Chief', 'neutrals']);
  expect(names('@G')).toEqual(['Goblin Chief', 'Guard']);
  expect(names('@o')).toEqual(['Goblin Chief', 'Scout']);
  state.initiativeTracker.entries.push({ id: 'link', sourceEntryId: 'b' }, { id: 'event', name: 'Reinforcements' });
  state.initiativeTracker.currentEntryId = 'link';
  expect(names('@')).toEqual(['Guard', 'Scout', 'Goblin Chief', 'neutrals']);
  state.initiativeTracker.currentEntryId = 'event';
  expect(names('@')).toEqual(['Scout', 'Goblin Chief', 'Guard', 'neutrals']);
  state.initiativeTracker.currentRound = null;
  state.initiativeTracker.currentEntryId = null;
  expect(names('@')).toEqual(['Scout', 'Goblin Chief', 'Guard', 'neutrals']);
});
it('fills a bare reference while preserving the surrounding prompt', () => {
  const state = diceEncounter();
  expect(canvasReferencePick(state, 'Hello @, welcome', 7, 'actor', 'a')).toMatchObject({ text: 'Hello @"Goblin Chief", welcome', bindings: { 'mention:6': 'a' } });
  expect(canvasReferencePick(state, '@Gu', 3, 'actor', 'b')).toBeNull();
  expect(canvasReferencePick(state, 'hello', 5, 'actor', 'b')).toBeNull();
});
it('expands engagement participants into a target list with exact identities, including duplicate names', () => {
  const state = diceEncounter();
  state.actors.byId.c.name = 'Guard';
  state.engagements = { allIds: ['e'], byId: { e: { id: 'e', participantIds: ['b', 'c'], parentZoneId: 'z', layoutOrientation: 'LEFT_RIGHT', layoutStrategy: 'FLEX' } } };
  const draft = '@"Goblin Chief"/Slash -> @';
  const pick = canvasReferencePick(state, draft, draft.length, 'engagement', 'e')!;
  expect(pick.text).toBe('@"Goblin Chief"/Slash -> [@Guard, @Guard]');
  expect(resolveInvocation(state, pick.text, pick.bindings).targets.map(t => t.id)).toEqual(['b', 'c']);
  const list = '@"Goblin Chief"/Slash -> [@Guard, @]';
  const nested = canvasReferencePick(state, list, list.length - 1, 'engagement', 'e')!;
  expect(nested.text).toBe('@"Goblin Chief"/Slash -> [@Guard, @Guard, @Guard]');
  expect(nested.bindings).toEqual({ 'target:1': 'b', 'target:2': 'c' });
});

it('inserts into an existing list and rekeys later duplicate-name targets when entries are removed', () => {
  const state = diceEncounter();
  state.actors.byId.c.name = 'Guard';
  const draft = '@"Goblin Chief"/Slash -> [@, @Guard]';
  const bindings = { 'target:1:path:0:0': 'c' };
  const caret = draft.indexOf('@,') + 1;
  const edit = startCanvasReferenceEdit(state, draft, caret, bindings, true)!;
  const added = updateCanvasReferenceEdit(state, edit, { kind: 'actors', add: ['a', 'b'], batch: true });
  const first = renderCanvasReferenceEdit(draft, bindings, added);
  expect(first.text).toBe('@"Goblin Chief"/Slash -> [@"Goblin Chief", @Guard, @Guard]');
  expect(resolveInvocation(state, first.text, first.bindings).targets.map(t => t.id)).toEqual(['a', 'b', 'c']);

  const removed = updateCanvasReferenceEdit(state, { ...added, end: added.end + first.text.length - draft.length },
    { kind: 'actors', add: [], remove: ['b'] });
  const second = renderCanvasReferenceEdit(first.text, first.bindings, removed);
  expect(second.text).toBe('@"Goblin Chief"/Slash -> [@"Goblin Chief", @Guard]');
  expect(resolveInvocation(state, second.text, second.bindings).targets.map(t => t.id)).toEqual(['a', 'c']);
});

it('appends to a root selector list and keeps bindings for prose after it', () => {
  const state = diceEncounter();
  state.actors.byId.c.name = 'Guard';
  const draft = 'Pick @[Guard] next to @Guard';
  const bindings = { 'mention:5:path:0:0': 'b', [`mention:${draft.lastIndexOf('@')}`]: 'c' };
  const edit = startCanvasReferenceEdit(state, draft, draft.indexOf(']') + 1, bindings, true)!;
  const next = renderCanvasReferenceEdit(draft, bindings,
    updateCanvasReferenceEdit(state, edit, { kind: 'actors', add: ['b', 'c'], batch: true }));
  expect(next.text).toBe('Pick @[Guard, Guard] next to @Guard');
  expect(next.bindings).toEqual({
    'mention:5:path:0:0': 'b',
    'mention:5:path:0:1': 'c',
    [`mention:${next.text.lastIndexOf('@')}`]: 'c',
  });
});

it('adds only in-scope Actors to a scoped selector list', () => {
  const state = scopedReferenceEncounter();
  state.actors.byId.d.name = 'Guard';
  const draft = '@"Goblin Chief"/Slash -> @Zone1.[Guard, ]';
  const bindings = { 'target:0:path:0:0': 'z1', 'target:0:path:1:0': 'b' };
  const edit = startCanvasReferenceEdit(state, draft, draft.indexOf(']'), bindings, true)!;
  const next = renderCanvasReferenceEdit(draft, bindings,
    updateCanvasReferenceEdit(state, edit, { kind: 'actors', add: ['c', 'd'], batch: true }));
  expect(next.text).toBe('@"Goblin Chief"/Slash -> @Zone1.[Guard, Guard]');
  expect(resolveInvocation(state, next.text, next.bindings).targets.map(t => t.id)).toEqual(['b', 'd']);
});
