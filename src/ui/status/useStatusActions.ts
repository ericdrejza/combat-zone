import { runEncounterOperation } from "@core/history/encounterOperations";
import { useStore } from "react-redux";
import type { EncounterState } from "@core/encounter/types";
import { createEncounterActionRecord } from "@core/history/createEncounterActionRecord";
import type { EncounterActionRecord, JsonObject } from "@core/history/types";
import { prepareValidatedEncounterChangeForRuntime } from "@core/validation/runtimeEncounterChange";
import { commitEncounterChange } from "@store/encounterSlice";
import { logEncounterValidationBlock } from "@store/encounterLogSlice";
import { isPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import type { RootState } from "@store/store";

/** Rebase queued status commands after asynchronous validation rather than overwrite newer state. */
export function useStatusActions() {
  const store = useStore<RootState>();
  async function commit(type: string, payload: JsonObject, mutate: (state: EncounterState) => EncounterState, isCurrent: () => boolean = () => true, onCommitted?: (before: EncounterState, after: EncounterState, action: EncounterActionRecord) => void): Promise<boolean> {
    if (!isPersistenceWritable() || !isCurrent()) return false;
    const currentEncounter = store.getState().encounter.present;
    const nextEncounter = mutate(currentEncounter);
    if (nextEncounter === currentEncounter) return false;
    const prepared = await prepareValidatedEncounterChangeForRuntime({
      currentEncounter, nextEncounter, action: createEncounterActionRecord(type, payload)
    });
    if (!isPersistenceWritable() || !isCurrent()) return false;
    const latest = store.getState().encounter.present;
    if (latest.id !== currentEncounter.id) return false;
    if (latest !== currentEncounter) return commit(type, payload, mutate, isCurrent, onCommitted);
    if (logEncounterValidationBlock(store.dispatch, prepared)) return false;
    if (prepared.blocked) return false;
    store.dispatch(commitEncounterChange({ action: prepared.action, nextEncounter: prepared.nextEncounter }));
    onCommitted?.(currentEncounter, store.getState().encounter.present, prepared.action);
    return true;
  }
  return (...args: Parameters<typeof commit>) => runEncounterOperation(() => commit(...args));
}
