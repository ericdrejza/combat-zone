import { useEffect, useState } from "react";
export type DicePresentation = "text" | "images" | "3d";
export const DICE_PREFERENCES_KEY = "combat-zone.dice-presentation";
// Retain the legacy key for application-owned preference cleanup.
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
function useDicePreference<T>(read: () => T) {
  const [mode, setMode] = useState(read);
  useEffect(() => {
    const update = () => setMode(read());
    window.addEventListener(EVENT, update); window.addEventListener("storage", update); window.addEventListener("combat-zone:preferences-reset", update);
    return () => { window.removeEventListener(EVENT, update); window.removeEventListener("storage", update); window.removeEventListener("combat-zone:preferences-reset", update); };
  }, [read]);
  return mode;
}
