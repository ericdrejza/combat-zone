import type { CanvasSize } from '@core/layout/polygonCanvasBounds';
import { runEncounterOperation } from "@core/history/encounterOperations";
import { getGridCoverage } from '@core/movement/gridCoverage';
import { useState } from "react";
import { useDispatch } from "react-redux";

import type { EncounterState } from "@core/encounter/types";
import { createEncounterActionRecord } from "@core/history/createEncounterActionRecord";
import { setActiveTool } from "@interaction/interactionState";
import { createWebImageAsset } from "@library/webImageAsset";
import { commitEncounterChange } from "@store/encounterSlice";
import { useCanvasViewport } from "@ui/canvas/CanvasViewportContext";
import {
  getActiveBackgroundFitMode,
  getCanvasAspectResizeSize,
  canvasMatchesBackgroundFitMode,
  getBackgroundFitCanvasSize,
  getLogicalViewportSize,
  scaleCanvasSize,
  type BackgroundAspectResize,
  type BackgroundFitMode
} from "./backgroundSizing";
import {
  commitBackgroundImage,
  commitCanvasResize
} from "./backgroundCanvasActions";
import { readImageAssetDimensions } from "./readImageFile";

export function useBackgroundTool(encounter: EncounterState) {
  const dispatch = useDispatch();
  const coverage = getGridCoverage(encounter);
  const { getViewportSize, viewportSize, zoom } = useCanvasViewport();
  const [preferredFitMode, setPreferredFitMode] =
    useState<BackgroundFitMode | null>("fit");

  async function addBackgroundFromUrl(url: string, name?: string) {
    return runEncounterOperation(async () => {
      const asset = createWebImageAsset(url);
      const nextBackgroundImage = await readImageAssetDimensions(
        { ...asset, name: name?.trim() ?? "" }
      );
      setPreferredFitMode("fit");
      commitBackgroundImage({
        backgroundImage: nextBackgroundImage,
        dispatch,
        encounter,
        viewportSize: getViewportSize(),
        viewportZoom: zoom
      });
      dispatch(setActiveTool("zone"));
    });
  }

  function deleteBackground() {
    if (!encounter.backgroundImage) {
      return;
    }

    dispatch(
      commitEncounterChange({
        action: createEncounterActionRecord("background.delete", {
          backgroundImageName: encounter.backgroundImage.name
        }),
        nextEncounter: {
          ...encounter,
          backgroundImage: null,
          gridCoverage: getGridCoverage(encounter)
        }
      })
    );
    setPreferredFitMode("fit");
  }

  function getAvailableSize(size: CanvasSize, fallback = encounter.canvasSize) {
    return size.width > 0 && size.height > 0 ? getLogicalViewportSize(size, zoom) : fallback;
  }

  function resizeBackground(mode: BackgroundFitMode) {
    setPreferredFitMode(mode);
    const availableSize = getAvailableSize(getViewportSize());
    const requestedCanvasSize = getBackgroundFitCanvasSize(
      encounter.backgroundImage ?? coverage,
      availableSize,
      mode
    );
    commitCanvasResize({
      actionType: "canvas.resize",
      dispatch,
      encounter,
      payload: { mode },
      requestedCanvasSize
    });
  }

  function scaleBackground(scale: number) {
    setPreferredFitMode(null);
    commitCanvasResize({
      actionType: "canvas.resize",
      dispatch,
      encounter,
      payload: { scale },
      requestedCanvasSize: scaleCanvasSize(coverage, scale),
      requestedZoneScale: scale
    });
  }

  function applyAspectRatio(ratio: BackgroundAspectResize, isCurrent?: () => boolean) {
    const available = getAvailableSize(getViewportSize(), coverage);
    const requestedCanvasSize = getCanvasAspectResizeSize(ratio, available, encounter.backgroundImage);
    if (!requestedCanvasSize) return false;
    const mode = typeof ratio === 'string' ? ratio : 'aspect-ratio';
    return commitCanvasResize({
      actionType: "canvas.resize",
      dispatch,
      encounter,
      payload: { mode },
      requestedCanvasSize,
      matchBackgroundSize: ratio === 'match-background',
      isCurrent
    });
  }

  const availableSize = getAvailableSize(viewportSize);
  const aspectRatioSource = encounter.backgroundImage ?? coverage;
  const derivedFitMode = getActiveBackgroundFitMode(
    coverage,
    aspectRatioSource,
    availableSize
  );
  const activeFitMode =
    preferredFitMode &&
    canvasMatchesBackgroundFitMode(
      coverage,
      aspectRatioSource,
      availableSize,
      preferredFitMode
    )
      ? preferredFitMode
      : derivedFitMode;

  return {
    activeFitMode,
    applyAspectRatio,
    availableSize: getAvailableSize(viewportSize, coverage),
    addBackgroundFromUrl,
    deleteBackground,
    resizeBackground,
    scaleBackground
  };
}
