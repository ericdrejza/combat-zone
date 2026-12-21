import { evaluateDice } from "./evaluate";
import { parseDiceFormula } from "./parser";
import { rerollIndividualDie } from "./individualReroll";
import type { DiceResult } from "./types";

self.onmessage = (event: MessageEvent<string[] | { result: DiceResult; faceIndex: number; restoreIndex?: number }>) => {
  try {
    if (!Array.isArray(event.data)) {
      self.postMessage({ results: [rerollIndividualDie(event.data.result, event.data.faceIndex, undefined, undefined, event.data.restoreIndex)] });
      return;
    }
    event.data.forEach(parseDiceFormula);
    self.postMessage({ results: event.data.map(formula => evaluateDice(formula)) });
  } catch (error) { self.postMessage({ error: error instanceof Error ? error.message : "Dice roll failed." }); }
};
