import { createPortal } from "react-dom";
import { cancelFrame, frame, motion } from "motion/react";

import type { EncounterState } from "@core/encounter/types";
import { ACTOR_LAYOUT_GROUP_COLORS } from "@entities/actor/actorVisuals";
import { useCanvasPreferences } from "@ui/canvas_preferences/useCanvasPreferences";
import type { ActorDragState } from "./canvasInteractionTypes";
import type { ActorRenderPlacement } from "./actors/actorCanvasLayout";
import { getTextColorForLuminance, getZoneNameTextColor } from "./canvasLuminance";
import { DIRECT_MANIPULATION_TRANSITION } from "./canvasMotion";
import { ActorVisual } from "./actors/ActorVisual";
import { ActorTrim } from "./actors/ActorTrim";
import { actorLabelOffset } from "./actors/actorLabelGeometry";
import { getDraggedPoint } from "./actors/actorDragPoint";
import { useActorBackgroundPixel } from './actors/ActorSurfaceProvider';
import { createActorSurfaceContrast } from './actors/actorSurfaceContrast';
import { EngagementIntentPreview } from './engagements/EngagementIntentPreview';
import { useRegisteredSceneMotion } from '@ui/player_view/LiveSceneMotion';
import type { LayoutPoint } from '@core/layout/types';
import { useLayoutEffect, useState, type ReactNode } from 'react';

/** The portal must follow the original token's live track, including its first drag frame. */
function ActorDragPosition({ actorId, target, children }: { actorId: string; target: LayoutPoint; children: ReactNode }) {
  const x = useRegisteredSceneMotion<number>(`actor-${actorId}-x`);
  const y = useRegisteredSceneMotion<number>(`actor-${actorId}-y`);
  const position = x && y ? { x, y } : undefined;
  return <motion.g initial={false} style={position} animate={position ? undefined : target} transition={DIRECT_MANIPULATION_TRANSITION}>
    {children}
  </motion.g>;
}

/** Read layout before Motion writes transforms. Doing this inside every React
 * pointer render can force layout of the entire newly selected panel tree. */
function DragViewport({ canvas, children }: { canvas: SVGSVGElement; children: ReactNode }) {
  const [bounds, setBounds] = useState(() => canvas.getBoundingClientRect());
  useLayoutEffect(() => {
    const measure = () => {
      const next = canvas.getBoundingClientRect();
      if (next.left !== bounds.left || next.top !== bounds.top ||
          next.width !== bounds.width || next.height !== bounds.height) setBounds(next);
    };
    frame.read(measure, true);
    return () => cancelFrame(measure);
  }, [canvas, bounds]);

  return (
    <svg
      aria-hidden="true"
      data-actor-drag-visual
      className="pointer-events-none [&_*]:pointer-events-none fixed z-[90] overflow-visible"
      style={{ left: bounds.left, top: bounds.top, width: bounds.width, height: bounds.height }}
      viewBox={canvas.getAttribute("viewBox") ?? undefined}
    >
      {children}
    </svg>
  );
}

type Props = {
  drag: ActorDragState | null;
  placements: ActorRenderPlacement[];
  canvas: SVGSVGElement | null;
  encounter: EncounterState;
  canvasLuminance: number;
  zoneLuminance: Record<string, number>;
  showFactionOutlines: boolean;
};

/** Keep live tokens above HTML panels without remounting their gestures. */
export function CanvasActorDragVisual({
  drag, placements, canvas, encounter, canvasLuminance, zoneLuminance, showFactionOutlines
}: Props) {
  const { preferences } = useCanvasPreferences();
  const readBackground = useActorBackgroundPixel();
  if (!drag?.hasMoved || drag.phase === "returning" || !canvas) return null;
  const projectionRotation = encounter.grid.type === "isometric" && preferences.projectIsometricTokens
    ? encounter.grid.rotation : undefined;
  const projectionAngle = encounter.grid.isometricAngle;
  return createPortal(
    <DragViewport canvas={canvas}>
      {placements.filter(p => drag.actorIds.includes(p.actor.id)).map(({ actor, point, radius }) => {
        const target = getDraggedPoint(actor.id, point, drag);
        const colors = ACTOR_LAYOUT_GROUP_COLORS[actor.layoutGroup];
        const zone = encounter.zones.byId[actor.currentZoneId];
        const selectedTextColor = zone
          ? getZoneNameTextColor(zone, zoneLuminance[zone.id])
          : getTextColorForLuminance(canvasLuminance);
        const surfaceContrast = readBackground
          ? createActorSurfaceContrast(target, encounter.zones, readBackground)
          : undefined;

        return (
          <ActorDragPosition key={actor.id} actorId={actor.id} target={target}>
            <ActorTrim idPrefix="drag-actor-trim" actor={actor} encounter={encounter} point={target}>
              {artworkClipId => (
                <ActorVisual
                  actor={actor}
                  floating
                  artworkClipId={artworkClipId}
                  clipId={`drag-visual-${actor.id}`}
                  fillColor={colors.fill}
                  outlineColor={colors.outline}
                  radius={radius}
                  selected
                  selectedTextColor={selectedTextColor}
                  surfaceContrast={surfaceContrast}
                  showFactionOutline={showFactionOutlines}
                  showResourceBars
                  showConditions
                  transition={DIRECT_MANIPULATION_TRANSITION}
                  projectionRotation={projectionRotation}
                  projectionAngle={projectionAngle}
                />
              )}
            </ActorTrim>
            {actor.id === drag.actorId ? (
              <EngagementIntentPreview actorDrag={drag} encounter={encounter} placements={placements}
                offset={actorLabelOffset(actor.shape, radius, projectionRotation, projectionAngle)} />
            ) : null}
          </ActorDragPosition>
        );
      })}
    </DragViewport>,
    canvas.ownerDocument.body
  );
}
