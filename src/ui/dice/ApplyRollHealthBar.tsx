import type { PresentedHealth } from "./rollApplicationPresentation";
import type { Actor } from "@entities/actor/types";
import { actorResourceBars } from "@entities/actor/resourceBars";
import { useInterfacePreferences } from "@ui/interface_preferences/InterfacePreferenceProvider";
import { defaultPreferences } from "@ui/interface_preferences/interfacePreferenceStorage";
import { resourceBarFill } from "@ui/interface_preferences/resourceBarColors";
import { motion } from "motion/react";

/** Display live HP using the same fill and bounds as the token resource bar. */
export function ApplyRollHealthBar({ actor, displayHealth }: { actor: Actor; displayHealth?: PresentedHealth }) {
  const { resourceBar1Color, resourceBar1Gradient } = useInterfacePreferences();
  const hp = displayHealth ?? actor.hitPoints;
  if (!hp) return null;
  const displayedCurrent = displayHealth ? Math.round(hp.current) : hp.current;
  const fraction = displayHealth?.fillFraction ?? (hp.maximum > 0 ? Math.max(0, Math.min(1, hp.current / hp.maximum)) : 0);
  const color = actorResourceBars(actor).first?.kind === "health"
    ? resourceBarFill(resourceBar1Color, resourceBar1Gradient, fraction)
    : defaultPreferences.resourceBar1Color;
  return <span role="progressbar" aria-label={`${actor.name} health`} aria-valuemin={0} aria-valuemax={hp.maximum}
    aria-valuenow={Math.max(0, Math.min(hp.maximum, displayedCurrent))} aria-valuetext={`${displayedCurrent} / ${hp.maximum}`}
    className="relative mt-0.5 block w-full overflow-hidden rounded border border-canvas-line bg-gray-800 text-center text-xs font-medium text-white">
    {displayHealth ? <span className="absolute inset-y-0 left-0" style={{ width: `${fraction * 100}%`, backgroundColor: color }} /> :
      <motion.span className="absolute inset-y-0 left-0" initial={false} animate={{ width: `${fraction * 100}%` }}
        transition={{ duration: 0.6, ease: "easeOut" }} style={{ backgroundColor: color }} />}
    <span className="relative px-1 [text-shadow:0_1px_3px_#000,0_0_3px_#000]">{displayedCurrent} / {hp.maximum}</span>
  </span>;
}
