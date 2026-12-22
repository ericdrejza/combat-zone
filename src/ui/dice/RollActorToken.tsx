import { useId } from "react";
import type { Actor } from "@entities/actor/types";
import { ACTOR_LAYOUT_GROUP_COLORS } from "@entities/actor/actorVisuals";
import { ActorVisual } from "@ui/canvas/actors/ActorVisual";

/** Reuse canvas token artwork, shape and faction colors across dice dialogs. */
export function RollActorToken({ actor, compact = false }: { actor: Actor; compact?: boolean }) {
  const clipId = useId();
  const colors = ACTOR_LAYOUT_GROUP_COLORS[actor.layoutGroup];
  return <svg role="img" aria-label={`${actor.name} token`} viewBox="-36 -36 72 72"
    className={`shrink-0 overflow-visible ${compact ? "h-12 w-12" : "h-16 w-16"}`}>
    <ActorVisual actor={actor} fillColor={colors.fill} outlineColor={colors.outline} radius={30}
      selected={false} selectedTextColor="#ffffff" showFactionOutline={false} clipId={clipId} transition={{ duration: 0 }} />
  </svg>;
}
