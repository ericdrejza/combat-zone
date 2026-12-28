import { useRollableTargeting } from "@ui/dice/RollableTargetingProvider";
import { RollableTargetingTip } from "@ui/dice/RollableTargetingTip";
import { useSelector } from "react-redux";
import type { RootState } from "@store/store";
import { useRulerToolHint } from './ruler/useRulerToolHint';
type CanvasToolStatusBadgeProps = {
  compact?: boolean;
  movementSummary?: string;
  actorNames: string[];
  activeToolId: string;
  edgeStatuses: string[];
  zoneStatuses: string[];
  zoneShapeMode: string;
};

export function CanvasToolStatusBadge({
  compact = false,
  movementSummary,
  actorNames,
  activeToolId,
  edgeStatuses,
  zoneStatuses,
  zoneShapeMode
}: CanvasToolStatusBadgeProps) {
  const targeting = Boolean(useRollableTargeting()?.draft);
  const audioSourceName = useSelector((state: RootState) => {
    const brush = state.interaction.audioPaintBrush;
    if (!brush) return null;
    const entities = brush.entityType === "actor" ? state.encounter.present.actors : state.encounter.present.zones;
    return entities.byId[brush.entityId]?.name ?? null;
  });
  const locatingName = useSelector((state: RootState) => {
    const locating = state.interaction.actorLocate;
    return locating ? state.encounter.present.actors.byId[locating.actorId]?.name ?? null : null;
  });
  const rulerHint = useRulerToolHint(activeToolId);
  const actorStatus =
    (["actor", "select", "grid"].includes(activeToolId)) && actorNames.length > 0
      ? actorNames.join(", ")
      : null;
  const zoneStatus =
    (activeToolId === "zone" || activeToolId === "select") &&
    zoneStatuses.length > 0
      ? zoneStatuses.join("; ")
      : null;
  const edgeStatus =
    (activeToolId === "edge" || activeToolId === "select") &&
    edgeStatuses.length > 0
      ? edgeStatuses.join("; ")
      : null;

  const info = locatingName ? `Locating ${locatingName}. Click or press any non-zoom key to stop locating.` : audioSourceName !== null ? `Applying audio properties from ${audioSourceName}` : activeToolId === 'ruler' ? rulerHint : movementSummary ??
    actorStatus ??
    zoneStatus ??
    edgeStatus ??
    (activeToolId === "zone" ? `Zone shape: ${zoneShapeMode}` : null);

  return (
    <div hidden={!targeting && info == null} role={!targeting && locatingName ? "status" : undefined} className={`relative ${targeting ? "pointer-events-auto z-30" : "pointer-events-none"} ${locatingName ? "z-50" : ""}
      max-h-full min-w-0 overflow-y-auto break-words rounded-xl border border-canvas-line bg-canvas-panel/90 ${compact ? "min-h-10 content-center" : ""}
      px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-canvas-muted`}
    >
      {targeting ? <RollableTargetingTip /> : info}
    </div>
  );
}
