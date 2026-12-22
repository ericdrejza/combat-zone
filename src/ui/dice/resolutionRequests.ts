import type { DiceResult } from "@core/dice/types";

/** The main window owns launch dialogs even when Log is collapsed; isolated panel tests use the fallback. */
export const newlyLaunchedRolls = new Set<string>();
export type RollApplicationRequest = { result: DiceResult; kind: "damage" | "healing" };
let host: ((id: string, application?: RollApplicationRequest) => void) | null = null;
export function registerResolutionHost(open: (id: string, application?: RollApplicationRequest) => void) { host = open; return () => { if (host === open) host = null; }; }
export function requestRollResolution(id: string): boolean {
  if (host) { host(id); return true; }
  newlyLaunchedRolls.add(id);
  return false;
}

/** Keep an Apply dialog mounted while Locate reveals a different compact panel. */
export function requestRollApplication(id: string, application: RollApplicationRequest): boolean {
  if (!host) return false;
  host(id, application);
  return true;
}
