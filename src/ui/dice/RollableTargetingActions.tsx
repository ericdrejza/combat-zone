import { Check, X } from "lucide-react";
import { TooltipIconButton } from "@ui/controls/TooltipIconButton";
import { useRollableTargeting } from "./RollableTargetingProvider";

export function RollableTargetingActions({ touch = false }: { touch?: boolean }) {
  const targeting = useRollableTargeting();
  if (!targeting?.draft) return null;
  const { batch, targetIds } = targeting.draft;
  const className = touch ? "h-11 w-11 !rounded-full bg-canvas-panel shadow-lg" : "h-11 w-11";
  return <div className="flex gap-1" role="group" aria-label="Rollable targeting actions">
    <TooltipIconButton data-rollable-targeting-control label="Cancel targeting" className={className}
      onClick={targeting.cancel}><X aria-hidden="true" className="h-5 w-5" /></TooltipIconButton>
    {batch ? <TooltipIconButton data-rollable-targeting-control label="Confirm targets" className={className}
      onClick={targeting.confirm} disabled={!targetIds.length}><Check aria-hidden="true" className="h-5 w-5" /></TooltipIconButton> : null}
  </div>;
}
