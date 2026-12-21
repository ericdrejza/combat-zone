import type { DiceResult } from "@core/dice/types";
import { readDicePresentation } from "./dicePreferences";
import { getDiceTray } from "./diceTrayBridge";
/** A failed visual attempt is discarded as a whole; only one complete outcome is committed. */
export async function rollWithPresentation(formulas: string[], signal: AbortSignal, text: (formulas: string[], signal?: AbortSignal) => Promise<DiceResult[]>) {
  if (readDicePresentation() !== "3d" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return text(formulas, signal);
  try {
    const tray = getDiceTray();
    if (!tray) throw new Error("3D tray is unavailable in this window.");
    return await tray(formulas, signal);
  } catch (error) {
    if (signal.aborted) throw error;
    const results = await text(formulas, signal);
    const reason = error instanceof Error ? error.message : "3D presentation is unavailable.";
    return results.map(result => ({ ...result, presentationNote: `Text fallback: ${reason}` }));
  }
}

/** Render only the new physical draws needed to recalculate an individual die. */
export async function rerollWithPresentation(result: DiceResult, faceIndex: number, signal: AbortSignal, text: (result: DiceResult, faceIndex: number, signal?: AbortSignal, restoreIndex?: number) => Promise<DiceResult>, restoreIndex?: number) {
  if (readDicePresentation() !== "3d" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return text(result, faceIndex, signal, restoreIndex);
  try {
    const tray = getDiceTray();
    if (!tray) throw new Error("3D tray is unavailable in this window.");
    const [roll] = await tray([], signal, { result, faceIndex, restoreIndex });
    if (!roll) throw new Error("3D tray returned no result.");
    return roll;
  } catch (error) {
    if (signal.aborted) throw error;
    const roll = await text(result, faceIndex, signal, restoreIndex);
    return { ...roll, presentationNote: `Text fallback: ${error instanceof Error ? error.message : "3D presentation is unavailable."}` };
  }
}
