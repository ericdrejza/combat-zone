import { consumeEncounterChange } from "@store/consumeEncounterChange";
import { useDispatch, useSelector } from "react-redux";

import {
  INITIATIVE_MAX,
  INITIATIVE_MIN
} from "@core/encounter/initiativeMutations";
import type { EncounterState } from "@core/encounter/types";
import { createEncounterActionRecord } from "@core/history/createEncounterActionRecord";
import type { JsonObject } from "@core/history/types";
import { prepareValidatedEncounterChangeForRuntime } from "@core/validation/runtimeEncounterChange";
import { commitEncounterChange } from "@store/encounterSlice";
import {
  logEncounterValidationBlock,
  logEncounterValidationFailure
} from "@store/encounterLogSlice";
import type { RootState } from "@store/store";

/** Commits initiative mutations through validation and snapshot history. */
export function useInitiativeActions() {
  const dispatch = useDispatch();
  const encounter = useSelector((state: RootState) => state.encounter.present);

  function commitInitiativeChange(
    actionType: string,
    payload: JsonObject,
    nextEncounter: EncounterState,
    onCommit?: (committed: EncounterState) => void
  ) {
    if (nextEncounter === encounter) return;

    const prepared = prepareValidatedEncounterChangeForRuntime({
      action: createEncounterActionRecord(actionType, payload),
      currentEncounter: encounter,
      nextEncounter
    });
    const handlePrepared = (resolved: Awaited<typeof prepared>) => {
      if (logEncounterValidationBlock(dispatch, resolved)) return;
      if (!resolved.blocked) {
        dispatch(
          commitEncounterChange({
            action: resolved.action,
            nextEncounter: resolved.nextEncounter
          })
        );
        onCommit?.(resolved.nextEncounter);
      }
    };

    void consumeEncounterChange(prepared, encounter, dispatch, handlePrepared);
  }

  function logInvalidInitiativeValue(target: JsonObject, input: string) {
    const numericInput = Number(input);
    logEncounterValidationFailure(dispatch, encounter, {
      actionType: "initiative.updateValue",
      code: "initiative.valueInvalid",
      message: `Initiative must be a whole number from ${INITIATIVE_MIN} through ${INITIATIVE_MAX}.`,
      payload: {
        ...target,
        initiative: Number.isFinite(numericInput) ? numericInput : input
      }
    });
  }

  return { commitInitiativeChange, encounter, logInvalidInitiativeValue };
}
