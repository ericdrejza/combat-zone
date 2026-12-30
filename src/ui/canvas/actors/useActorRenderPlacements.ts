import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { POLYGON_LAYOUT_SETTINGS } from "@core/layout/polygonFlexLayout";
import type { RootState } from "@store/store";
import {
  ACTOR_LAYOUT_COMPUTATION_STRATEGY,
  getActorRenderPlacements,
  type ActorRenderPlacement
} from "./actorCanvasLayout";
import { calculateNonSplitZonePlacementGeometry } from "./actorNonSplitLayout";
import { scheduleProactiveActorPlacementComputations } from "./proactiveActorPlacementCache";
import { subscribeToActorPlacementWorker } from "./actorPlacementWorkerClient";

/** Owns worker-backed actor placement revisions and proactive cache scheduling. */
export function useActorRenderPlacements(
  encounter: RootState["encounter"]["present"]
) {
  const [placementRevision, setPlacementRevision] = useState(0);
  const refreshPlacements = useCallback(
    () => setPlacementRevision((value) => value + 1),
    []
  );

  useEffect(() => subscribeToActorPlacementWorker(refreshPlacements), [refreshPlacements]);
  useEffect(() => {
    if (encounter.movementRules.zoneLocked && !encounter.movementRules.snapToGrid && ACTOR_LAYOUT_COMPUTATION_STRATEGY === "PROACTIVE") {
      scheduleProactiveActorPlacementComputations(
        encounter,
        POLYGON_LAYOUT_SETTINGS,
        calculateNonSplitZonePlacementGeometry
      );
    }
  }, [encounter]);

  const previous = useRef<{ id: string; placements: ActorRenderPlacement[] }>();
  const placements = useMemo(
    () => getActorRenderPlacements(encounter, ACTOR_LAYOUT_COMPUTATION_STRATEGY,
      previous.current?.id === encounter.id ? previous.current.placements : []),
    [encounter, placementRevision]
  );
  useEffect(() => { previous.current = { id: encounter.id, placements }; }, [encounter.id, placements]);

  return { placements, refreshPlacements };
}
