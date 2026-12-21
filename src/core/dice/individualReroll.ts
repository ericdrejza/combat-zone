import { evaluateDice, type DrawReplay } from "./evaluate";
import type { DiceNode, DiceResult } from "./types";
import { indexDicePools, parseDiceFormula, type Ast } from "./parser";

function visit(node: DiceNode, callback: (node: DiceNode) => void) {
  callback(node);
  if (node.parameters?.count) visit(node.parameters.count, callback);
  if (node.parameters?.sides) visit(node.parameters.sides, callback);
  node.children?.forEach(child => visit(child, callback));
}

export function diceFaces(result: DiceResult): DiceNode[] {
  const faces: DiceNode[] = [];
  for (const root of [result.node, ...(result.auxiliary ?? [])]) visit(root, node => {
    if (node.face !== undefined && !node.children?.length) faces.push(node);
  });
  return faces;
}

/** A changing size or count makes the entire pool and its parameter dice ineligible. */
export function blockedDiceFaces(result: DiceResult): Set<DiceNode> {
  const blocked = new Set<DiceNode>();
  for (const root of [result.node, ...(result.auxiliary ?? [])]) visit(root, node => {
    if (node.type !== "die" || !node.parameters) return;
    let dynamic = false;
    for (const parameter of [node.parameters.count, node.parameters.sides]) {
      if (parameter) visit(parameter, child => { if (child.face !== undefined) dynamic = true; });
    }
    if (dynamic) visit(node, child => { if (child.face !== undefined && !child.children?.length) blocked.add(child); });
  });
  // Formula-local pool identities also catch auxiliary rule dice used by a dynamic pool.
  if (blocked.size && diceFaces(result).some(face => face.drawKey)) {
    let pools: Map<object, number>;
    try { pools = indexDicePools(parseDiceFormula(result.formula)); } catch { return blocked; }
    const blockedIds = new Set<number>();
    for (const pool of pools.keys()) {
      const { count, die } = pool as Ast;
      if (indexDicePools(count).size || indexDicePools(die).size) {
        for (const nested of indexDicePools(pool).keys()) blockedIds.add(pools.get(nested)!);
      }
    }
    for (const face of diceFaces(result)) if (face.drawKey && blockedIds.has(Number(face.drawKey.split(".")[0]))) blocked.add(face);
  }
  return blocked;
}

/** A saved value can only become active if it is a physical face of the current die. */
export function canRestoreDieFace(node: DiceNode, index: number): boolean {
  const prior = node.priorFaces?.[index];
  if (!prior || !node.sides || prior.sides !== node.sides) return false;
  return node.type === "fateroll" ? prior.face >= -1 && prior.face <= 1 : prior.face >= 1 && prior.face <= node.sides;
}

/** Older rolls can be replayed only when their visible faces reproduce the saved result exactly. */
function restoreDrawKeys(result: DiceResult): DiceResult {
  const pools: DiceNode[][][] = [];
  for (const root of [result.node, ...(result.auxiliary ?? [])]) visit(root, node => {
    if (node.type !== "die") return;
    const chains: DiceNode[][] = [];
    let chain: DiceNode[] = [];
    for (const child of node.children ?? []) {
      if (child.children?.length) { chains.push(child.children); continue; }
      chain.push(child);
      if (!child.exploded && !(child.rerolled && !child.valid)) { chains.push(chain); chain = []; }
    }
    if (chain.length) chains.push(chain);
    pools.push(chains);
  });
  const resolvedPools = new Map<number, DiceNode[][]>();
  const usedPools = new Set<DiceNode[][]>();
  const replay: DrawReplay = (key, sides, fate, pool) => {
    if (!resolvedPools.has(pool)) {
      // Rule calculations may be displayed after the main result even though they ran earlier.
      const matches = (candidate: DiceNode[][] | undefined): candidate is DiceNode[][] => {
        const face = candidate?.[0]?.[0];
        return !!candidate && !usedPools.has(candidate) && face?.sides === sides && (face.type === "fateroll") === fate;
      };
      const candidate = matches(pools[pool]) ? pools[pool] : pools.find(matches);
      if (!candidate) throw new Error("This saved roll cannot be replayed exactly.");
      resolvedPools.set(pool, candidate);
      usedPools.add(candidate);
    }
    const [, , initial, extra] = key.split(".").map(Number);
    const saved = resolvedPools.get(pool)?.[initial]?.[extra];
    if (!saved || saved.face === undefined || saved.sides !== sides || (saved.type === "fateroll") !== fate) throw new Error("This saved roll cannot be replayed exactly.");
    return saved.face;
  };
  const restored = evaluateDice(result.formula, () => 0.5, undefined, replay);
  const withoutKeys = (value: unknown) => JSON.stringify(value, (key, item) => {
    if (key === "drawKey") return undefined;
    return item && typeof item === "object" && !Array.isArray(item) ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b))) : item;
  });
  if (withoutKeys([restored.node, restored.auxiliary]) !== withoutKeys([result.node, result.auxiliary])) throw new Error("This saved roll cannot be replayed exactly.");
  return restored;
}

/** Re-evaluate the formula with one new face, keeping the saved draws at their original identities. */
export function rerollIndividualDie(result: DiceResult, faceIndex: number, random = Math.random, faceProvider?: (sides: number, fate: boolean) => number, restoreIndex?: number): DiceResult {
  const original = diceFaces(result);
  if (!original[faceIndex]) throw new Error("This die is no longer available.");
  const replayable = original.every(face => face.drawKey) ? result : restoreDrawKeys(result);
  const faces = diceFaces(replayable);
  const selected = faces[faceIndex];
  if (blockedDiceFaces(replayable).has(selected)) throw new Error("Individual rerolls are unavailable for dice with a changing size or count.");
  if (restoreIndex !== undefined && !canRestoreDieFace(selected, restoreIndex)) throw new Error("That previous face cannot be used for the current die.");
  const saved = new Map(faces.map(face => [face.drawKey, face]));
  let rerolled = false;
  const next = evaluateDice(result.formula, random, undefined, (key, sides, fate) => {
    if (key === selected.drawKey) { rerolled = true; return restoreIndex === undefined ? faceProvider?.(sides, fate) : selected.priorFaces![restoreIndex].face; }
    const prior = saved.get(key);
    if (prior?.sides === sides && (prior.type === "fateroll") === fate) return prior.face;
    return faceProvider?.(sides, fate);
  });
  if (!rerolled) throw new Error("This die is no longer part of the evaluated formula.");
  for (const die of diceFaces(next)) {
    const previous = saved.get(die.drawKey);
    if (!previous) continue;
    if (die.drawKey === selected.drawKey) {
      const inactive = previous.priorFaces ?? [];
      const activeIndex = previous.activeFaceIndex ?? inactive.length;
      const ordered = [...inactive.slice(0, activeIndex), { face: previous.face!, sides: previous.sides! }, ...inactive.slice(activeIndex)];
      if (restoreIndex === undefined) {
        die.priorFaces = ordered;
      } else {
        const restoredIndex = restoreIndex < activeIndex ? restoreIndex : restoreIndex + 1;
        die.priorFaces = ordered.filter((_, index) => index !== restoredIndex);
        if (restoredIndex < die.priorFaces.length) die.activeFaceIndex = restoredIndex;
      }
    } else if (previous.priorFaces?.length) {
      die.priorFaces = previous.priorFaces;
      if (previous.activeFaceIndex !== undefined) die.activeFaceIndex = previous.activeFaceIndex;
    }
  }
  return { ...next, id: result.id, revisionId: next.id, ...(result.role ? { role: result.role } : {}), ...(result.historical ? { historical: true } : {}), ...(result.targetId ? { targetId: result.targetId } : {}), ...(result.assignmentFor ? { assignmentFor: result.assignmentFor, assignmentTargetName: result.assignmentTargetName } : {}) };
}
