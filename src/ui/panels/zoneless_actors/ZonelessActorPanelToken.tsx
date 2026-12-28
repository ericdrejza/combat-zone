import { useRollableTargeting } from "@ui/dice/RollableTargetingProvider";
import { ImageFocusFrame } from "@core/rendering/ImageFocusFrame";
import { motion } from "motion/react";
import type { DragEvent, MouseEvent, PointerEvent } from "react";
import { useLayoutEffect, useRef } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "@store/store";
import { findEntities, findHighlight } from "@ui/canvas/locator/findEntities";
import { useMotionPreference } from "@ui/motion_preferences/MotionPreferenceProvider";
import { revealZonelessToken, useZonelessActorReveal } from "./zonelessActorReveal";

import { ACTOR_LAYOUT_GROUP_COLORS, ACTOR_SIZE_MULTIPLIERS } from "@entities/actor/actorVisuals";
import type { Actor } from "@entities/actor/types";
import { getReadableTextColor } from "@ui/canvas/canvasLuminance";
import { useResolvedImageSource } from "@core/assets/ImageAssetResolver";

function actorSizeClass(actor: Actor): string {
  const size = ACTOR_SIZE_MULTIPLIERS[actor.size ?? "medium"];

  if (size >= 3) {
    return "h-12 w-12";
  }

  if (size >= 2) {
    return "h-10 w-10";
  }

  if (size < 1) {
    return "h-7 w-7";
  }

  return "h-9 w-9";
}

export function ZonelessActorPanelToken({
  actor,
  selectedIds,
  onSelect,
  onDragStart,
  onDragEnd,
  onPointerDown
}: {
  actor: Actor;
  selectedIds: string[];
  onSelect: (actorId: string, event: MouseEvent<HTMLButtonElement>) => void;
  onDragStart: (actorId: string, event: DragEvent<HTMLButtonElement>) => void;
  onDragEnd: () => void;
  onPointerDown?: (
    actorId: string,
    event: PointerEvent<HTMLButtonElement>
  ) => void;
}) {
  const targeting = useRollableTargeting();
  const picking = Boolean(targeting?.draft);
  const targeted = Boolean(targeting?.draft?.targetIds.includes(actor.id));
  const touchMultiSelect = useSelector((state: RootState) => state.interaction.touchMultiSelect);
  const pointerBatch = useRef(false);
  const selected = selectedIds.includes(actor.id);
  const locating = useSelector((state: RootState) => (state.interaction.actorLocate?.actorId === actor.id && state.interaction.actorLocate.zoneless) || (state.interaction.entityFind?.selected?.kind === "actor" && state.interaction.entityFind.selected.id === actor.id));
  const preview = useSelector((state: RootState) => {
    const find = state.interaction.actorLocate ? null : state.interaction.entityFind;
    return findHighlight(find, findEntities(state.encounter.present, find), { kind: "actor", id: actor.id });
  });
  const highlight = locating ? "glow" : preview;
  const glow = highlight === "glow";
  const { animationsDisabled } = useMotionPreference();
  const tokenRef = useRef<HTMLButtonElement>(null);
  const reveal = useZonelessActorReveal();
  useLayoutEffect(() => {
    if ((!selected && !locating) || reveal?.actorId !== actor.id) return;
    const show = () => { if (tokenRef.current) revealZonelessToken(tokenRef.current); };
    show();
    // Tabs retain hidden tokens; their owning sidebar reveals the tab later in this commit.
    const frame = requestAnimationFrame(show);
    return () => cancelAnimationFrame(frame);
  }, [selected, locating, reveal, actor.id]);
  const colors = ACTOR_LAYOUT_GROUP_COLORS[actor.layoutGroup];
  const imageUrl = useResolvedImageSource(actor.image);

  return (
    <button
      ref={tokenRef}
      aria-label={actor.name}
      aria-pressed={picking ? targeted : selected}
      className={`group relative flex min-w-16 touch-none select-none flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 hover:bg-canvas ${picking ? "rollable-targeting-cursor" : "cursor-grab active:cursor-grabbing"} ${
        selected ? "bg-canvas ring-2 ring-canvas-ink/30" : ""
      }`}
      draggable={false}
      onClick={event => {
        const batch = event.shiftKey || event.ctrlKey || (event.detail !== 0 && pointerBatch.current);
        pointerBatch.current = false;
        if (!picking) onSelect(actor.id, event);
        else targeting?.pick(actor.id, batch ? "toggle" : "immediate");
      }}
      onDragEnd={onDragEnd}
      onDragStart={picking ? undefined : event => onDragStart(actor.id, event)}
      onPointerDown={event => {
        pointerBatch.current = event.button === 0 && (event.shiftKey || event.ctrlKey || (event.pointerType === "touch" && touchMultiSelect));
        if (!picking) onPointerDown?.(actor.id, event);
      }}
      type="button"
    >
      {targeted ? <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-xl ring-2 ring-canvas-ink" /> : null}
      {highlight ? <motion.span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-xl border-2"
        style={{ borderColor: colors.outline, boxShadow: glow ? `0 0 8px ${colors.outline}` : undefined }} initial={false}
        animate={{ opacity: animationsDisabled || !glow ? 1 : [1, 0.35, 1] }} transition={{ duration: 1, repeat: animationsDisabled || !glow ? 0 : Infinity }} /> : null}
      <span
        className={`flex ${actorSizeClass(actor)} items-center justify-center overflow-hidden text-[9px] font-bold ${
          actor.shape === "transparent" ? "" : `border-2 border-white shadow-sm ${actor.shape === "rectangle" ? "rounded-md" : "rounded-full"}`
        }`}
        style={{
          backgroundColor: actor.shape === "transparent" ? undefined : colors.fill,
          color: actor.shape === "transparent" ? undefined : getReadableTextColor(colors.fill)
        }}
      >
        {imageUrl ? (
          <motion.span className="block h-full w-full" initial={false} animate={{ scaleX: actor.imageFlippedHorizontal ? -1 : 1 }}>
            <ImageFocusFrame focus={actor.shape === "transparent" ? undefined : actor.imageFocus}>
              <img alt="" className={`h-full w-full ${actor.shape === "transparent" ? "object-contain" : "object-cover"}`}
                draggable={false} src={imageUrl} />
            </ImageFocusFrame>
          </motion.span>
        ) : (
          actor.name.slice(0, 2).toUpperCase()
        )}
      </span>
      <span
        className="max-w-20 truncate rounded px-1 text-[11px] font-medium"
        style={{
          backgroundColor: colors.fill,
          color: getReadableTextColor(colors.fill)
        }}
      >
        {actor.name}
      </span>
    </button>
  );
}
