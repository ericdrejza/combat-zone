import { validationReferenceText } from "@core/validation/validationReferenceText";
import type { EncounterState } from "@core/encounter/types";
import { getCanvasCrop, polygonFitsCanvasCrop } from "@core/encounter/canvasCrop";
import { isPolygonWithinCanvas } from "@core/layout/polygonCanvasBounds";
import type { Validator } from "./types";
import { result } from "./validatorUtils";

/** Canvas mutations may not leave persisted zone geometry outside its bounds. */
export const CanvasBoundsValidator: Validator<EncounterState> = {
  id: "CanvasBoundsValidator",
  runsInOffMode: true,
  validate(action, { nextState }) {
    if (!nextState) return result([]);
    const crop = getCanvasCrop(nextState);
    if (crop === undefined && !["movement.updateRules", "zone.create", "zone.move", "zone.reshape", "canvas.resize", "background.add", "background.replace", "grid.completeEdges", "grid.update", "grid.calibrate"].includes(action.type)) {
      return result([]);
    }
    if (crop === null) return { ...result([{
      code: "canvas.noFilledGridCells",
      message: "The background must cover at least one grid cell to clip the canvas.",
      severity: "error"
    }]), blocked: true };
    const outsideZone = nextState.zones.allIds
      .map((zoneId) => nextState.zones.byId[zoneId])
      .find((zone) => zone && !(crop ? polygonFitsCanvasCrop(zone.polygon, crop) : isPolygonWithinCanvas(zone.polygon, nextState.canvasSize)));
    const messages = outsideZone
      ? [{
          code: "canvas.zoneOutsideBounds",
          ...(validationReferenceText`Zone ${{ ...outsideZone, kind: "zone" }} would be outside the ${crop ? "clipped" : "resized"} canvas.`), severity: "error" as const
        }]
      : [];
    return { ...result(messages), blocked: messages.length > 0 };
  }
};
