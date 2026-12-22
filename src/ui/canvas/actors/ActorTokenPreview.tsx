import { useId } from "react";
import type { Actor } from "@entities/actor/types";
import { ACTOR_LAYOUT_GROUP_COLORS } from "@entities/actor/actorVisuals";
import { ActorVisual } from "./ActorVisual";

/** Reuse canvas token artwork, shape and faction colors across dialogs and panels. */
export function ActorTokenPreview({ actor, displayName = actor.name, compact = false, className }: { actor: Actor; displayName?: string; compact?: boolean; className?: string }) {
  const clipId = useId();
  const colors = ACTOR_LAYOUT_GROUP_COLORS[actor.layoutGroup];
  return <svg role="img" aria-label={`${displayName} token`} viewBox="-36 -36 72 72"
    className={`shrink-0 overflow-visible ${className ?? (compact ? "h-12 w-12" : "h-16 w-16")}`}>
    <ActorVisual actor={actor} displayName={displayName} fillColor={colors.fill} outlineColor={colors.outline} radius={30}
      selected={false} selectedTextColor="#ffffff" showFactionOutline={false} clipId={clipId} transition={{ duration: 0 }} />
  </svg>;
}
