import { snapshotReferences } from "@core/dice/referenceSnapshots";
// @vitest-environment node
import { afterAll, beforeAll, expect, it } from "vitest";
import { deleteApp, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { FirebaseApiService } from "../../functions/src/api/service";
import { CLOUD_RECORD_SCHEMA_VERSION, FIREBASE_API_VERSION } from "@combat-zone/firebase-api";
import { diceEncounter } from "../core/dice/fixtures";
import { evaluateDice } from "@core/dice/evaluate";
import { rerollIndividualDie } from "@core/dice/individualReroll";
import { resolveInvocation } from "@core/dice/resolveInvocation";
const projectId = "demo-combat-zone";
let environment: RulesTestEnvironment;
beforeAll(async () => {
  if (!getApps().length) initializeApp({ projectId });
  environment = await initializeTestEnvironment({ projectId });
});
afterAll(async () => { await environment.cleanup(); await Promise.all(getApps().map(deleteApp)); });
it("persists roll faces, pending definitions and applications, rejecting invalid replacement atomically", async () => {
  const state = diceEncounter();
  const roll = evaluateDice("d6!~2", () => .99);
  state.chatMessages = { allIds: ["m"], byId: { m: { id: "m", timestamp: 42, message: "attack @Guard", references: snapshotReferences(state, "attack @Guard"), sender: { id: "gm", name: "GM", color: null }, rolls: [roll], invocation: resolveInvocation(state, '@"Goblin Chief"/Slash -> @Guard') } } };
  state.rollApplications = { allIds: ["r", "zero"], byId: {
    r: { id: "r", resultId: roll.id, actorId: "b", kind: "damage", amount: 4 },
    zero: { id: "zero", resultId: roll.id, actorId: "c", kind: "damage", amount: 0 }
  } };
  const command = { apiVersion: FIREBASE_API_VERSION, mutationId: "dice-first", expectedRevision: null,
    payload: { schemaVersion: CLOUD_RECORD_SCHEMA_VERSION, encounterId: state.id, folderId: null, assetIds: [], state: JSON.parse(JSON.stringify(state)) } };
  const service = new FirebaseApiService();
  await service.commitEncounter("dice-emulator", command);
  const ref = getFirestore().doc(`users/dice-emulator/encounters/${state.id}`);
  expect((await ref.get()).data()?.state).toEqual(state);
  const invalid = structuredClone(command); invalid.mutationId = "dice-invalid";
  invalid.payload.state.chatMessages.byId.m.rolls[0].node.valid = "invalid";
  expect(() => service.commitEncounter("dice-emulator", invalid)).toThrow();
  expect((await ref.get()).data()?.state).toEqual(state);
  const invalidReference = structuredClone(command); invalidReference.mutationId = "reference-invalid";
  invalidReference.payload.state.chatMessages.byId.m.references[0].end = 1000;
  expect(() => service.commitEncounter("dice-emulator", invalidReference)).toThrow();
  expect((await ref.get()).data()?.state).toEqual(state);
});

it('persists independent check targets and rejects association corruption without replacing the save', async () => {
  const state = diceEncounter(); state.actors.byId.a.rollables!.byId.slash.checkRollMode = 'ask';
  const invocation = resolveInvocation(state, '@"Goblin Chief"/Slash -> [@Guard, @Scout]'); invocation.checkRollMode = 'perTarget';
  invocation.decisions = { b: 'hit' }; invocation.effectFormulas = { b: 'd4' };
  const rolls = invocation.targets.map((target, index) => ({ ...evaluateDice(String(index + 10)), targetId: target.id, role: 'check' as const }));
  state.chatMessages = { allIds: ['m'], byId: { m: { id: 'm', message: 'Check roll', timestamp: 1, sender: { id: 'gm', name: 'GM', color: null }, rolls, invocation } } };
  const service = new FirebaseApiService();
  const command = { apiVersion: FIREBASE_API_VERSION, mutationId: 'checks-first', expectedRevision: null,
    payload: { schemaVersion: CLOUD_RECORD_SCHEMA_VERSION, encounterId: state.id, folderId: null, assetIds: [], state: JSON.parse(JSON.stringify(state)) } };
  await service.commitEncounter('check-modes-emulator', command);
  const ref = getFirestore().doc(`users/check-modes-emulator/encounters/${state.id}`);
  expect((await ref.get()).data()?.state).toEqual(state);
  const invalid = structuredClone(command); invalid.mutationId = 'checks-invalid'; invalid.payload.state.chatMessages.byId.m.rolls[0].targetId = 'unknown';
  expect(() => service.commitEncounter('check-modes-emulator', invalid)).toThrow();
  expect((await ref.get()).data()?.state).toEqual(state);
});

it('persists independent effect rolls and their target assignment rerolls', async () => {
  const state = diceEncounter();
  state.actors.byId.a.rollables!.byId.slash.effectRollMode = 'perTarget';
  const invocation = resolveInvocation(state, '@"Goblin Chief"/Slash -> [@Guard, @Scout]');
  invocation.effectRollMode = 'perTarget';
  invocation.decisions = { b: 'hit', c: 'hit' };
  invocation.phase = 'resolved';
  const first = { ...evaluateDice('d4'), role: 'effect' as const, targetId: 'b' };
  const second = { ...evaluateDice('d6'), role: 'effect' as const, targetId: 'c' };
  const assignment = { ...evaluateDice('d4'), role: 'effect' as const, targetId: 'b', assignmentFor: first.id, assignmentTargetName: 'Guard' };
  state.chatMessages = { allIds: ['m'], byId: { m: { id: 'm', message: 'Rollable effects', timestamp: 1, sender: { id: 'gm', name: 'GM', color: null }, invocation, rolls: [{ ...evaluateDice('d20+5'), role: 'check' }, first, second, assignment] } } };
  const service = new FirebaseApiService();
  const command = { apiVersion: FIREBASE_API_VERSION, mutationId: 'effects-first', expectedRevision: null,
    payload: { schemaVersion: CLOUD_RECORD_SCHEMA_VERSION, encounterId: state.id, folderId: null, assetIds: [], state: JSON.parse(JSON.stringify(state)) } };
  await service.commitEncounter('effect-modes-emulator', command);
  const ref = getFirestore().doc(`users/effect-modes-emulator/encounters/${state.id}`);
  expect((await ref.get()).data()?.state).toEqual(state);
  const invalid = structuredClone(command); invalid.mutationId = 'effects-invalid';
  invalid.payload.state.chatMessages.byId.m.rolls[3].assignmentFor = 'unknown';
  expect(() => service.commitEncounter('effect-modes-emulator', invalid)).toThrow();
  expect((await ref.get()).data()?.state).toEqual(state);
});

it('preserves an applied previous effect and its die history after a failing re-adjudication', async () => {
  const state = diceEncounter();
  const invocation = resolveInvocation(state, '@"Goblin Chief"/Slash -> @Guard');
  invocation.phase = 'resolved'; invocation.decisions = { b: 'miss' };
  const initial = { ...evaluateDice('2d6', () => .5), role: 'effect' as const, historical: true as const };
  const effect = rerollIndividualDie(rerollIndividualDie(initial, 0, () => .99), 0, () => .5, undefined, 0);
  state.chatMessages = { allIds: ['m'], byId: { m: { id: 'm', timestamp: 1, message: 'Rollable effect', sender: { id: 'gm', name: 'GM', color: null }, invocation, rolls: [{ ...evaluateDice('d20+5'), role: 'check' }, effect] } } };
  state.rollApplications = { allIds: ['r'], byId: { r: { id: 'r', resultId: initial.id, actorId: 'b', kind: 'damage', amount: 8 } } };
  const service = new FirebaseApiService();
  const command = { apiVersion: FIREBASE_API_VERSION, mutationId: 'historical-effects-first', expectedRevision: null,
    payload: { schemaVersion: CLOUD_RECORD_SCHEMA_VERSION, encounterId: state.id, folderId: null, assetIds: [], state: JSON.parse(JSON.stringify(state)) } };
  await service.commitEncounter('historical-effects-emulator', command);
  const ref = getFirestore().doc(`users/historical-effects-emulator/encounters/${state.id}`);
  expect((await ref.get()).data()?.state).toEqual(state);
  const invalid = structuredClone(command); invalid.mutationId = 'historical-effects-invalid';
  invalid.payload.state.chatMessages.byId.m.rolls[1].node.children[0].priorFaces[0].face = 99;
  expect(() => service.commitEncounter('historical-effects-emulator', invalid)).toThrow();
  expect((await ref.get()).data()?.state).toEqual(state);
});

it('persists previous raw assignments while allowing one current assignment per target', async () => {
  const state = diceEncounter();
  const original = evaluateDice('d6', () => .5);
  const previous = { ...evaluateDice('d6', () => .1), historical: true as const, assignmentFor: original.id, targetId: 'b', assignmentTargetName: 'Guard' };
  const active = { ...evaluateDice('d6', () => .9), assignmentFor: original.id, targetId: 'b', assignmentTargetName: 'Guard' };
  state.chatMessages = { allIds: ['m'], byId: { m: { id: 'm', message: '/r d6', timestamp: 1, sender: { id: 'gm', name: 'GM', color: null }, rolls: [original, active, previous] } } };
  state.rollApplications = { allIds: ['receipt'], byId: { receipt: { id: 'receipt', resultId: previous.id, actorId: 'b', kind: 'damage', amount: previous.node.value } } };
  const service = new FirebaseApiService();
  const command = { apiVersion: FIREBASE_API_VERSION, mutationId: 'raw-assignments-first', expectedRevision: null,
    payload: { schemaVersion: CLOUD_RECORD_SCHEMA_VERSION, encounterId: state.id, folderId: null, assetIds: [], state: JSON.parse(JSON.stringify(state)) } };
  await service.commitEncounter('raw-assignments-emulator', command);
  const ref = getFirestore().doc(`users/raw-assignments-emulator/encounters/${state.id}`);
  expect((await ref.get()).data()?.state).toEqual(state);
  const invalid = structuredClone(command); invalid.mutationId = 'raw-assignments-invalid';
  delete invalid.payload.state.chatMessages.byId.m.rolls[2].historical;
  expect(() => service.commitEncounter('raw-assignments-emulator', invalid)).toThrow();
  expect((await ref.get()).data()?.state).toEqual(state);
});
