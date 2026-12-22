import { afterEach, describe, expect, it } from "vitest";
import { diceEncounter, slash } from "./fixtures";
import { resolveInvocation } from "@core/dice/resolveInvocation";
import { applyRollResult, saveRollables } from "@entities/actor/rollableMutations";
import { DEFAULT_COMBAT_RULES } from "@entities/actor/actorResources";
import { createAudioCue, deleteAudioCue, deleteAudioCueGroup, moveAudioCue, moveAudioCueGroup } from "@entities/audio/audioMutations";
import { createEncounterActionRecord } from "@core/history/createEncounterActionRecord";
import reducer, { commitEncounterChange, loadEncounterState, sendChatMessage, resolveChatRoll, rerollChatEffect, returnChatRollToCheck, undoEncounterChange, redoEncounterChange, setChatRollDecisions } from "@store/encounterSlice";
import { setPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import { store } from "@store/store";
import { evaluateDice } from "@core/dice/evaluate";
const commit = (state: ReturnType<typeof reducer>, next: typeof state.present) => reducer(state, commitEncounterChange({ action: createEncounterActionRecord("actor.editRollables"), nextEncounter: next }));
afterEach(() => setPersistenceWritable(true));
describe("Rollables and application history", () => {
  it("resolves quoted names and lists, including ambiguous-name choices", () => {
    const state = diceEncounter();
    expect(resolveInvocation(state, '@"Goblin Chief"/Slash -> [@Guard, @Scout]').targets.map(t => t.id)).toEqual(["b", "c"]);
    state.actors.byId.c.name = "Guard";
    expect(() => resolveInvocation(state, '@"Goblin Chief"/Slash -> @Guard')).toThrow(/Choose/);
    expect(resolveInvocation(state, '@"Goblin Chief"/Slash -> @Guard', { "target:0": "c" }).targets[0].id).toBe("c");
    expect(() => resolveInvocation(state, '@Missing/Slash')).toThrow(/No matching/);
  });
  it("commits complete definition order once and restores exact snapshots", () => {
    const initial = reducer(undefined, loadEncounterState(diceEncounter()));
    const second = { ...slash, id: "heal", name: "Heal", checkFormula: "", checkRollMode: "shared" as const, effectKind: "healing" as const };
    const edited = commit(initial, saveRollables(initial.present, "a", [second, slash]));
    expect(edited.past).toHaveLength(1);
    expect(edited.present.actors.byId.a.rollables?.allIds).toEqual(["heal", "slash"]);
    const undone = reducer(edited, undoEncounterChange()); expect(undone.present).toEqual(initial.present);
    expect(reducer(undone, redoEncounterChange()).present).toEqual(edited.present);
  });
  it("rolls and decisions stay outside history and survive older undo/redo", () => {
    const initial = reducer(undefined, loadEncounterState(diceEncounter()));
    const edited = commit(initial, saveRollables(initial.present, "a", [{ ...slash, name: "New name" }]));
    const invocation = resolveInvocation(initial.present, '@"Goblin Chief"/Slash -> @Guard');
    const sent = reducer(edited, sendChatMessage({ id: "m", timestamp: 1, message: "attack", sender: { id: "gm", name: "GM", color: null }, invocation, rolls: [evaluateDice("d20", () => .5)] }));
    const decided = reducer(sent, setChatRollDecisions({ id: "m", decisions: { b: "hit" } }));
    const resolved = reducer(decided, resolveChatRoll({ id: "m", invocation: { ...invocation, decisions: { b: "hit" }, phase: "resolved" }, rolls: [evaluateDice("d6", () => .5)] }));
    expect(resolved.past).toHaveLength(1);
    const undone = reducer(resolved, undoEncounterChange());
    expect(undone.present.chatMessages).toEqual(resolved.present.chatMessages);
    expect(reducer(undone, redoEncounterChange()).present.chatMessages).toEqual(resolved.present.chatMessages);
    expect(reducer(resolved, resolveChatRoll({ id: "m", invocation, rolls: [] }))).toBe(resolved);
  });
  it("applies different amounts atomically and undoes/redoes receipts with HP", () => {
    const initial = reducer(undefined, loadEncounterState(diceEncounter()));
    const applications = [{ id: "r1", resultId: "roll", actorId: "b", kind: "damage" as const, amount: 7 }, { id: "r2", resultId: "roll", actorId: "c", kind: "healing" as const, amount: 4 }];
    const next = applyRollResult(initial.present, applications, DEFAULT_COMBAT_RULES);
    const applied = commit(initial, next);
    expect(next.actors.byId.b.hitPoints?.current).toBe(13); expect(next.actors.byId.c.hitPoints?.current).toBe(24);
    expect(next.rollApplications.allIds).toEqual(["r1", "r2"]);
    const undone = reducer(applied, undoEncounterChange()); expect(undone.present).toEqual(initial.present);
    expect(reducer(undone, redoEncounterChange()).present).toEqual(next);
    expect(applyRollResult(next, applications, DEFAULT_COMBAT_RULES)).toBe(next);
    expect(() => applyRollResult(initial.present, [{ ...applications[0], amount: .5 }], DEFAULT_COMBAT_RULES)).toThrow();
  });
  it("allows effect rerolls until an application exists in current or recoverable history", () => {
    const initial = reducer(undefined, loadEncounterState(diceEncounter()));
    const invocation = resolveInvocation(initial.present, '@"Goblin Chief"/Slash -> @Guard');
    const effect = { ...evaluateDice("d6", () => .5), role: "effect" as const };
    const sent = reducer(initial, sendChatMessage({ id: "m", timestamp: 1, message: "attack", sender: { id: "gm", name: "GM", color: null }, invocation: { ...invocation, phase: "resolved", decisions: { b: "hit" } }, rolls: [effect] }));
    const replacement = { ...evaluateDice("d6", () => .1), role: "effect" as const };
    const reroll = rerollChatEffect({ id: "m", resultId: effect.id, roll: replacement });
    expect(reducer(sent, reroll).present.chatMessages.byId.m.rolls).toEqual([replacement]);
    const applied = commit(sent, applyRollResult(sent.present, [{ id: "receipt", resultId: effect.id, actorId: "b", kind: "damage", amount: 3 }], DEFAULT_COMBAT_RULES));
    expect(reducer(applied, reroll)).toBe(applied);
    const undone = reducer(applied, undoEncounterChange());
    expect(reducer(undone, reroll)).toBe(undone);
    expect(reducer(undone, redoEncounterChange()).present).toEqual(applied.present);
  });
  it("returns to a check with its rolls intact, unless the effect has a recoverable application", () => {
    const initial = reducer(undefined, loadEncounterState(diceEncounter()));
    const invocation = resolveInvocation(initial.present, '@"Goblin Chief"/Slash -> @Guard');
    const check = { ...evaluateDice("d20", () => .5), role: "check" as const };
    const effect = { ...evaluateDice("d6", () => .5), role: "effect" as const };
    const sent = reducer(initial, sendChatMessage({ id: "m", timestamp: 1, message: "attack", sender: { id: "gm", name: "GM", color: null }, invocation: { ...invocation, phase: "resolved", decisions: { b: "hit" } }, rolls: [check, effect] }));
    const reopen = returnChatRollToCheck({ id: "m", resultId: effect.id });
    const reopened = reducer(sent, reopen);
    expect(reopened.present.chatMessages.byId.m).toMatchObject({ rolls: [check, effect], invocation: { phase: "pending", decisions: { b: "hit" } } });
    expect(reopened.past).toEqual(sent.past);
    expect(reducer(reopened, reopen)).toBe(reopened);
    const applied = commit(sent, applyRollResult(sent.present, [{ id: "receipt", resultId: effect.id, actorId: "b", kind: "damage", amount: 3 }], DEFAULT_COMBAT_RULES));
    expect(reducer(applied, reopen)).toBe(applied);
    const undone = reducer(applied, undoEncounterChange());
    expect(reducer(undone, reopen)).toBe(undone);
    expect(reducer(undone, redoEncounterChange()).present).toEqual(applied.present);
    store.dispatch(loadEncounterState(sent.present));
    setPersistenceWritable(false);
    const before = store.getState();
    store.dispatch(reopen);
    expect(store.getState()).toBe(before);
  });
  it("clears audio links on group deletion or section move and restores them on undo", () => {
    const state = diceEncounter();
    state.audioCueGroups = { allIds: ["g"], byId: { g: { id: "g", name: "Attack", section: "actor", repeat: false } } };
    state.actors.byId.a.audioGroupIds = ["g"];
    state.actors.byId.a.rollables!.byId.slash.audioGroupId = "g";
    const initial = reducer(undefined, loadEncounterState(state));
    for (const next of [deleteAudioCueGroup(state, "g"), moveAudioCueGroup(state, "g", "zone")]) {
      expect(next.actors.byId.a.rollables!.byId.slash.audioGroupId).toBeNull();
      expect(reducer(commit(initial, next), undoEncounterChange()).present).toEqual(state);
    }
  });
  it("centrally blocks pending decisions and resolution in read-only tabs", () => {
    store.dispatch(loadEncounterState(diceEncounter()));
    const invocation = resolveInvocation(diceEncounter(), '@"Goblin Chief"/Slash');
    store.dispatch(sendChatMessage({ id: "m", timestamp: 1, message: "attack", sender: { id: "gm", name: "GM", color: null }, invocation }));
    setPersistenceWritable(false); const before = store.getState();
    store.dispatch(setChatRollDecisions({ id: "m", decisions: { untargeted: "hit" } }));
    store.dispatch(resolveChatRoll({ id: "m", invocation: { ...invocation, phase: "resolved" }, rolls: [] }));
    expect(store.getState()).toBe(before);
  });
});

it.each(["", "   "])("requires an effect roll even when a check exists (%j)", effectFormula => {
  const state = diceEncounter();
  expect(() => saveRollables(state, "a", [{ ...slash, checkFormula: "d20", checkRollMode: "shared", effectFormula }])).toThrow(/effect roll/);
  expect(state.actors.byId.a.rollables!.byId.slash).toEqual(slash);
});

it("clears a deleted sound cue and follows a moved cue only to an assigned Actor group", () => {
  let state = diceEncounter();
  state.audioCueGroups = { allIds: ["g", "assigned", "unassigned"], byId: Object.fromEntries(["g", "assigned", "unassigned"].map(id => [id, { id, name: id, section: "actor" as const, repeat: false }])) };
  state.actors.byId.a.audioGroupIds = ["g", "assigned"];
  state = createAudioCue(state, { id: "cue", libraryNodeId: "asset", placement: { type: "group", groupId: "g" }, type: "effect" });
  state = saveRollables(state, "a", [{ ...slash, audioGroupId: "g", audioCueId: "cue" }]);
  const initial = reducer(undefined, loadEncounterState(state));
  const invocation = resolveInvocation(state, '@"Goblin Chief"/Slash');
  const sent = reducer(initial, sendChatMessage({ id: "m", timestamp: 1, message: "attack", sender: { id: "gm", name: "GM", color: null }, invocation, rolls: [evaluateDice("d20", () => .5)] }));
  const current = (next: typeof state) => next.actors.byId.a.rollables!.byId.slash;
  for (const [next, expected] of [
    [deleteAudioCue(state, "cue"), { audioGroupId: null, audioCueId: null }],
    [moveAudioCue(state, "cue", { type: "group", groupId: "assigned" }), { audioGroupId: "assigned", audioCueId: "cue" }],
    [moveAudioCue(state, "cue", { type: "group", groupId: "unassigned" }), { audioGroupId: null, audioCueId: null }],
    [deleteAudioCueGroup(state, "g"), { audioGroupId: null, audioCueId: null }],
  ] as const) {
    expect(current(next)).toMatchObject(expected);
    const changed = commit(sent, { ...next, chatMessages: sent.present.chatMessages });
    expect(changed.present.chatMessages.byId.m.invocation?.rollable.audioCueId).toBe("cue");
    const undone = reducer(changed, undoEncounterChange());
    expect(current(undone.present)).toEqual(current(state));
    expect(current(reducer(undone, redoEncounterChange()).present)).toMatchObject(expected);
  }
});
