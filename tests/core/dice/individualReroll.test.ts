import { describe, expect, it } from "vitest";
import { evaluateDice } from "@core/dice/evaluate";
import { blockedDiceFaces, diceFaces, rerollIndividualDie } from "@core/dice/individualReroll";
import { historicalEffects } from "@core/dice/effectReroll";
import { createEncounterHistoryState } from "@core/history/types";
import { diceEncounter } from "./fixtures";

function withFaces(formula: string, values: number[]) {
  let index = 0;
  return evaluateDice(formula, () => 0.5, () => values[index++]);
}

describe("individual die rerolls", () => {
  it("keeps the remaining dice and recomputes arithmetic", () => {
    const initial = withFaces("2d6+d8*2", [2, 3, 5]);
    const next = rerollIndividualDie(initial, 1, () => 0.99);
    expect(diceFaces(next).map(die => die.face)).toEqual([2, 6, 5]);
    expect(next.node.value).toBe(18);
  });

  it("reapplies keep and sort modifiers to the changed face", () => {
    const initial = withFaces("3d6kh2sa", [2, 5, 3]);
    const next = rerollIndividualDie(initial, 0, () => 0.99);
    expect(diceFaces(next).map(die => [die.face, die.valid])).toEqual([[3, false], [5, true], [6, true]]);
    expect(next.node.value).toBe(11);
  });

  it("adds an explosion without changing other initial dice or pools", () => {
    const initial = withFaces("2d6!~1+d8", [2, 3, 5]);
    const next = rerollIndividualDie(initial, 0, () => 0.99);
    expect(diceFaces(next).map(die => die.face)).toEqual([6, 6, 3, 5]);
    expect(next.node.value).toBe(20);
  });

  it("re-evaluates automatic rerolls and preserves unrelated pools when the threshold changes", () => {
    const initial = withFaces("d6r(d4)~2+d8", [2, 2, 5, 4]);
    const threshold = diceFaces(initial).findIndex(die => die.sides === 4);
    const next = rerollIndividualDie(initial, threshold, () => 0.99);
    expect(diceFaces(next).map(die => die.face)).toEqual([2, 4, 4]);
    expect(next.node.value).toBe(6);
    const legacy = JSON.parse(JSON.stringify(initial, (key, value) => key === "drawKey" ? undefined : value));
    expect(rerollIndividualDie(legacy, threshold, () => 0.99).node.value).toBe(6);
  });

  it("blocks dynamically sized or counted pools and their parameter dice, retaining independent rerolls", () => {
    const initial = withFaces("(d4)d6+d8", [2, 3, 4, 5]);
    expect([...blockedDiceFaces(initial)].map(die => die.face)).toEqual([2, 3, 4]);
    expect(() => rerollIndividualDie(initial, 0, () => 0.99)).toThrow(/changing size or count/);
    expect(() => rerollIndividualDie(initial, 1, () => 0.99)).toThrow(/changing size or count/);
    const next = rerollIndividualDie(initial, 3, () => 0.99);
    expect(diceFaces(next).map(die => die.face)).toEqual([2, 3, 4, 8]);
    const sized = withFaces("d(d4+4)+d6", [4, 7, 3]);
    expect(blockedDiceFaces(sized).size).toBe(2);
    expect(() => rerollIndividualDie(sized, 1)).toThrow(/changing size or count/);
  });

  it("keeps rerolls in an adjacent chain and restores a previously crossed-out face", () => {
    const initial = withFaces("2d6+3", [2, 4]);
    const first = rerollIndividualDie(initial, 0, () => 0.99);
    const second = rerollIndividualDie(first, 0, () => 0.1);
    expect(diceFaces(second)[0].priorFaces).toEqual([{ face: 2, sides: 6 }, { face: 6, sides: 6 }]);
    const restored = rerollIndividualDie(second, 0, () => 0.5, undefined, 0);
    expect(restored.id).toBe(initial.id);
    expect(restored.revisionId).not.toBe(second.revisionId);
    expect(diceFaces(restored).map(die => die.face)).toEqual([2, 4]);
    expect(diceFaces(restored)[0].priorFaces).toEqual([{ face: 6, sides: 6 }, { face: 1, sides: 6 }]);
    expect(diceFaces(restored)[0].activeFaceIndex).toBe(0);
    expect(restored.node.value).toBe(9);
    const middle = rerollIndividualDie(restored, 0, () => 0.5, undefined, 0);
    expect(diceFaces(middle)[0]).toMatchObject({ face: 6, activeFaceIndex: 1, priorFaces: [{ face: 2, sides: 6 }, { face: 1, sides: 6 }] });
    const unrelated = rerollIndividualDie(middle, 1, () => 0.5);
    expect(diceFaces(unrelated)[0]).toEqual(diceFaces(middle)[0]);
    const newest = rerollIndividualDie(middle, 0, () => 0.75);
    expect(diceFaces(newest)[0].priorFaces).toEqual([{ face: 2, sides: 6 }, { face: 6, sides: 6 }, { face: 1, sides: 6 }]);
    expect(diceFaces(newest)[0].activeFaceIndex).toBeUndefined();
  });

  it("preserves Fate faces and replays older rolls without draw identities", () => {
    const initial = evaluateDice("2dF", () => 0.1);
    const legacy = JSON.parse(JSON.stringify(initial, (key, value) => key === "drawKey" ? undefined : value));
    const next = rerollIndividualDie(legacy, 0, () => 0.99);
    expect(diceFaces(next).map(die => die.face)).toEqual([1, -1]);
    expect(next.node.value).toBe(0);
  });

  it("preserves the source of a previously applied assignment when a later check supersedes it", () => {
    const source = { ...evaluateDice("d6"), role: "effect" as const };
    const assignment = { ...evaluateDice("d6"), role: "effect" as const, assignmentFor: source.id, targetId: "b", assignmentTargetName: "Guard" };
    const unrelated = { ...evaluateDice("d6"), role: "effect" as const, targetId: "c" };
    const state = diceEncounter();
    state.rollApplications = { allIds: ["r"], byId: { r: { id: "r", resultId: assignment.id, actorId: "b", amount: 2, kind: "damage" } } };
    const history = createEncounterHistoryState(state);
    expect(historicalEffects(history, [source, assignment, unrelated], [source])).toEqual([{ ...assignment, historical: true }]);
    expect(historicalEffects(history, [source, assignment, unrelated], [])).toEqual([{ ...source, historical: true }, { ...assignment, historical: true }]);
  });
});
