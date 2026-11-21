import { isPersistenceWritable } from '@store/persistenceWriteGuardMiddleware';
import { consumeEncounterChange } from "@store/consumeEncounterChange";
import { getGridCoverage } from '@core/movement/gridCoverage';
import { type BackgroundResizeOverflowBehavior } from '@core/encounter/backgroundResizeOverflow';
import { readBackgroundResizeOverflowPreference } from '@ui/interface_preferences/InterfacePreferenceProvider';
import { resizeCanvasToBackground } from '@core/encounter/resizeCanvasToBackground';
import { clampCanvasResizeToValidLayout } from "@core/encounter/clampCanvasResize";
export { clampCanvasResizeToValidLayout } from "@core/encounter/clampCanvasResize";
import type { EncounterState } from "@core/encounter/types";
import type { EncounterBackgroundImage } from "@core/encounter/types";
import type { CanvasSize } from "@core/layout/polygonCanvasBounds";
import { createEncounterActionRecord } from "@core/history/createEncounterActionRecord";
import type { JsonObject } from "@core/history/types";
import { prepareValidatedEncounterChangeForRuntime } from "@core/validation/runtimeEncounterChange";
import { commitEncounterChange } from "@store/encounterSlice";
import { logEncounterValidationBlock } from "@store/encounterLogSlice";
import type { AppDispatch } from "@store/store";
import {
  getBackgroundFitCanvasSize,
  getLogicalViewportSize
} from "./backgroundSizing";

type CanvasActionType =
  | "background.add"
  | "background.replace"
  | "canvas.resize";

type CommitCanvasResizeInput = {
  actionType: CanvasActionType;
  dispatch: AppDispatch;
  encounter: EncounterState;
  nextEncounterBase?: EncounterState;
  payload?: JsonObject;
  requestedCanvasSize: CanvasSize;
  requestedZoneScale?: number;
  matchBackgroundSize?: boolean;
  isCurrent?: () => boolean;
  overflowBehavior?: BackgroundResizeOverflowBehavior;
};

export function commitCanvasResize({
  actionType,
  dispatch,
  encounter,
  nextEncounterBase = encounter,
  payload = {},
  requestedCanvasSize,
  requestedZoneScale,
  matchBackgroundSize = false,
  isCurrent = () => true,
  overflowBehavior = readBackgroundResizeOverflowPreference()
}: CommitCanvasResizeInput): boolean | Promise<boolean> {
  if (!isPersistenceWritable() || !isCurrent()) return false;
  const coverage = getGridCoverage(encounter);
  const zoneScale =
    requestedZoneScale ??
    Math.min(
      requestedCanvasSize.width / coverage.width,
      requestedCanvasSize.height / coverage.height
    );
  const candidate = matchBackgroundSize
    ? { encounter: resizeCanvasToBackground(encounter, requestedCanvasSize, zoneScale), zoneScale }
    : clampCanvasResizeToValidLayout(
      encounter, nextEncounterBase, requestedCanvasSize, zoneScale, actionType, overflowBehavior
    );
  const action = createEncounterActionRecord(actionType, {
    ...payload,
    canvasSize: candidate.encounter.canvasSize,
    zoneScale: candidate.zoneScale,
    overflowBehavior: matchBackgroundSize ? 'proportional' : overflowBehavior
  });
  const prepared = prepareValidatedEncounterChangeForRuntime({
    action,
    currentEncounter: encounter,
    nextEncounter: candidate.encounter
  });
  let committed = false;
  const completion = consumeEncounterChange(prepared, encounter, dispatch, resolved => {
    if (!isCurrent() || logEncounterValidationBlock(dispatch, resolved) || resolved.blocked) return;
    dispatch(commitEncounterChange({ action: resolved.action, nextEncounter: resolved.nextEncounter }));
    committed = true;
  });
  return completion instanceof Promise ? completion.then(() => committed) : committed;
}

export function commitBackgroundImage(input: {
  backgroundImage: EncounterBackgroundImage;
  dispatch: AppDispatch;
  encounter: EncounterState;
  viewportSize: CanvasSize;
  viewportZoom: number;
}): void {
  const actionType = input.encounter.backgroundImage
    ? "background.replace"
    : "background.add";
  const availableSize =
    input.viewportSize.width > 0 && input.viewportSize.height > 0
      ? getLogicalViewportSize(input.viewportSize, input.viewportZoom)
      : input.encounter.canvasSize;
  const requestedCanvasSize = getBackgroundFitCanvasSize(
    input.backgroundImage,
    availableSize,
    "fit"
  );

  commitCanvasResize({
    actionType,
    dispatch: input.dispatch,
    encounter: input.encounter,
    nextEncounterBase: {
      ...input.encounter,
      gridCoverage: undefined,
      backgroundImage: { ...input.backgroundImage, frame: getGridCoverage(input.encounter) }
    },
    payload: { backgroundImage: input.backgroundImage },
    requestedCanvasSize
  });
}
