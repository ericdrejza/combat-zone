import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { TARGET_PREVIEW_EVENT } from "./targetPreviewEvent";
import { useMotionPreference } from "@ui/motion_preferences/MotionPreferenceProvider";
export function ActorTargetPreview({ actorId, radius, color, rectangle, active, glow = false, pulse = true }: { actorId: string; radius: number; color: string; rectangle: boolean; active?: boolean; glow?: boolean; pulse?: boolean }) {
  const [target, setTarget] = useState<string[]>([]);
  const { animationsDisabled } = useMotionPreference();
  useEffect(() => { if (active !== undefined) return; const listener = (e: Event) => setTarget((e as CustomEvent<string[]>).detail); window.addEventListener(TARGET_PREVIEW_EVENT, listener); return () => window.removeEventListener(TARGET_PREVIEW_EVENT, listener); }, [active]);
  if (!(active ?? target.includes(actorId))) return null;
  const props = { style: glow ? { filter: `drop-shadow(0 0 5px ${color}) drop-shadow(0 0 3px white)` } : undefined, fill: "none", stroke: color, strokeWidth: 4, pointerEvents: "none" as const, initial: false as const, animate: { opacity: animationsDisabled || !pulse ? 1 : [1, 0.35, 1] }, transition: { duration: 1, repeat: animationsDisabled || !pulse ? 0 : Infinity } };
  return rectangle ? <motion.rect {...props} x={-radius - 4} y={-radius - 4} width={(radius + 4) * 2} height={(radius + 4) * 2} /> : <motion.circle {...props} r={radius + 4} />;
}
