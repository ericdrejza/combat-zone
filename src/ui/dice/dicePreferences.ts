import { useEffect, useState } from "react";
export type DicePresentation = "text" | "images" | "3d";
export type ResultDetailsView = "formula" | "empirical";
export const DICE_PREFERENCES_KEY = "combat-zone.dice-presentation";
export const DICE_RESULT_DETAILS_KEY = "combat-zone.dice-result-details-view";
const EVENT = "combat-zone:dice-preferences";
export function readDicePresentation(): DicePresentation {
  try { const saved = localStorage.getItem(DICE_PREFERENCES_KEY); return saved === "images" || saved === "3d" ? saved : "text"; } catch { return "text"; }
}
export function saveDicePresentation(value: DicePresentation) {
  try { localStorage.setItem(DICE_PREFERENCES_KEY, value); } catch { /* Current-tab preference remains usable. */ }
  window.dispatchEvent(new Event(EVENT));
}
export function useDicePresentation() {
  return useDicePreference(readDicePresentation);
}
export function readResultDetailsView(): ResultDetailsView {
  try { return localStorage.getItem(DICE_RESULT_DETAILS_KEY) === "formula" ? "formula" : "empirical"; } catch { return "empirical"; }
}
export function saveResultDetailsView(value: ResultDetailsView) {
  try { localStorage.setItem(DICE_RESULT_DETAILS_KEY, value); } catch { /* Storage may be unavailable. */ }
  window.dispatchEvent(new Event(EVENT));
}
export function useResultDetailsView() {
  return useDicePreference(readResultDetailsView);
}
function useDicePreference<T>(read: () => T) {
  const [mode, setMode] = useState(read);
  useEffect(() => {
    const update = () => setMode(read());
    window.addEventListener(EVENT, update); window.addEventListener("storage", update); window.addEventListener("combat-zone:preferences-reset", update);
    return () => { window.removeEventListener(EVENT, update); window.removeEventListener("storage", update); window.removeEventListener("combat-zone:preferences-reset", update); };
  }, [read]);
  return mode;
}
