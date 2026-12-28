import { useSelector } from "react-redux";
import type { RootState } from "@store/store";
import { TouchSelectionToggle } from "@ui/toolbar/TouchSelectionToggle";
import { useMobileControls } from "@hooks/useMobileControls";
import { RollableTargetingActions } from "./RollableTargetingActions";
import { useRollableTargeting } from "./RollableTargetingProvider";

export function RollableTargetingTip({ compact = false }: { compact?: boolean }) {
  const activeToolId = useSelector((state: RootState) => state.interaction.activeToolId);
  const touch = useMobileControls(false);
  const targeting = useRollableTargeting();
  if (!targeting?.draft) return null;
  const { batch, targetIds } = targeting.draft;
  const count = targetIds.length;
  const confirmHint = touch
    ? compact
      ? "Close the drawer to use the checkmark at the bottom of the canvas, or press Space or Enter."
      : "Tap the checkmark at the bottom of the canvas, or press Space or Enter to confirm."
    : "Press Space or Enter, or use the checkmark to confirm.";
  return <div className="flex flex-wrap items-center gap-x-3 gap-y-1 normal-case tracking-normal">
    <div className="min-w-0 flex-1" role="status">
      <div className="font-semibold">{batch ? `${count} ${count === 1 ? "target" : "targets"} selected` : "Select target(s)"}</div>
      <div>{batch
        ? confirmHint
        : "Click an actor, Zone, or Engagement. To batch groups, Shift-click to add or Ctrl-click to toggle members. You can also Shift-drag or use Touch multi-select."}</div>
    </div>
    {compact ? <TouchSelectionToggle toolId={activeToolId} /> : null}
    {!touch ? <RollableTargetingActions /> : null}
  </div>;
}
