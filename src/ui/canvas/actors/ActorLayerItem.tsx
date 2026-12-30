import { memo, useState, type MutableRefObject } from "react";
import type { ActorLayerProps } from "./ActorLayer";
import { ActorTargetPreview } from "@ui/canvas/locator/ActorTargetPreview";
import { usePlayerAudience, useSceneId } from '@ui/player_view/PlayerSceneSource';
import { getDraggedPoint } from './actorDragPoint';
import { ActorTrim } from './ActorTrim';
import { useActorBackgroundPixel } from './ActorSurfaceProvider';
import { createActorSurfaceContrast } from './actorSurfaceContrast';
import { ActorDragMotionGroup } from './ActorDragMotionGroup';

import { ACTOR_LAYOUT_GROUP_COLORS } from "@entities/actor/actorVisuals";
import type { RootState } from "@store/store";
import type { ActorRenderPlacement } from "./actorCanvasLayout";
import { transformZoneActorPoint } from "./actorPlacementTranslation";
import {
  getTextColorForLuminance,
  getZoneNameTextColor
} from "@ui/canvas/canvasLuminance";
import { ActorVisual } from "./ActorVisual";
import { ActorMotionTrack } from "./ActorMotionTrack";
import { getCanvasTransition } from "@ui/canvas/canvasMotion";
import { useMotionPreference } from "@ui/motion_preferences/MotionPreferenceProvider";
import { clearOptimisticActorPlacement } from "./actorPlacementOptimisticState";

type ActorItemProps = Pick<ActorLayerProps, 'activeToolId' | 'actorDrag' | 'encounter' | 'backgroundLuminanceByZoneId' | 'canvasBackgroundLuminance' | 'showFactionOutlines' | 'zoneActorTranslation'> & {
  liveDrag: boolean;
  placement: ActorRenderPlacement;
  name: string;
  projectionRotation?: number;
  selected: boolean;
  rollableTargeting: boolean;
  rollableTargeted: boolean;
  audioDropTargeted: boolean;
  surfaceZones: RootState['encounter']['present']['zones'];
  callbacks: MutableRefObject<ActorLayerProps>;
};

/** Keep unrelated actors out of the pointer-driven render path. */
export const ActorLayerItem = memo(function ActorLayerItem({
  activeToolId = 'actor', actorDrag, liveDrag, encounter, backgroundLuminanceByZoneId,
  canvasBackgroundLuminance, showFactionOutlines, zoneActorTranslation,
  placement: { actor, incomingPoint: placementIncomingPoint, point, radius },
  name, selected, rollableTargeting, rollableTargeted, audioDropTargeted, surfaceZones, callbacks, projectionRotation
}: ActorItemProps) {
  const player = usePlayerAudience();
  const [pointerOver, setPointerOver] = useState(false);
  const clipPrefix = useSceneId('');
  const { animationsDisabled } = useMotionPreference();
  const readBackground = useActorBackgroundPixel();
  const canDrag = !player && ['actor', 'select', 'grid'].includes(activeToolId);
  const cursor = canDrag ? 'cursor-grab active:cursor-grabbing' : player ? '' : 'cursor-pointer';
  const zoneMovedPoint = transformZoneActorPoint(
    point,
    actor.currentZoneId,
    zoneActorTranslation
  );
  const isMotionDraggedActor = liveDrag ||
    actorDrag?.phase === "dragging" &&
    actorDrag.actorId === actor.id;
  const renderedPoint = getDraggedPoint(actor.id, zoneMovedPoint, actorDrag);
  const placementDropPoint = placementIncomingPoint
    ? getDraggedPoint(
        actor.id,
        transformZoneActorPoint(
          placementIncomingPoint,
          actor.currentZoneId,
          zoneActorTranslation
        ),
        actorDrag
      )
    : undefined;
  const incomingPoint = placementDropPoint;
  const isDirectManipulation = liveDrag || Boolean(
    (actorDrag?.phase === "dragging" &&
      actorDrag.actorIds.includes(actor.id)) ||
      (zoneActorTranslation && zoneActorTranslation.direct !== false &&
        actor.currentZoneId === zoneActorTranslation.zoneId)
  );
  const colors = ACTOR_LAYOUT_GROUP_COLORS[actor.layoutGroup];
  const actorZone = encounter.zones.byId[actor.currentZoneId];
  const selectedActorTextColor = actorZone
    ? getZoneNameTextColor(
        actorZone,
        backgroundLuminanceByZoneId[actorZone.id]
      )
    : getTextColorForLuminance(canvasBackgroundLuminance);
  const hidden = liveDrag || (!player && !!actorDrag?.hasMoved && actorDrag.phase !== "returning");
  const surfaceContrast = readBackground
    ? createActorSurfaceContrast(renderedPoint, surfaceZones, readBackground)
    : undefined;
  const clipId = `${clipPrefix}${actor.id}-clip`;
  const actorTransition = getCanvasTransition(
    isDirectManipulation,
    animationsDisabled
  );
  return (
    <ActorMotionTrack
      key={actor.id}
      direct={isDirectManipulation}
      incomingPoint={incomingPoint}
      target={renderedPoint}
    >
      {(animatePoint, completeTrack) => (
        <ActorDragMotionGroup
          sceneMotionKey={actor.id}
          aria-label={name}
          className={`select-none ${cursor}`}
          data-entity-id={actor.id}
          data-entity-type="actor"
          onPointerEnter={player ? undefined : event => {
            if (event.pointerType !== "touch") setPointerOver(true);
          }}
          onPointerLeave={player ? undefined : () => setPointerOver(false)}
          onMouseEnter={
            activeToolId === "zone"
              ? undefined
              : () => callbacks.current.onActorMouseEnter(actor.id)
          }
          onMouseLeave={
            activeToolId === "zone"
              ? undefined
              : () => callbacks.current.onActorMouseLeave(actor.id)
          }
          drag={canDrag}
          dragMomentum={false}
          dragElastic={0}
          dragOrigin={zoneMovedPoint}
          dragCallbacks={{
            onDragStart: event => callbacks.current.onActorDragStart?.(actor.id, zoneMovedPoint, event),
            onDrag: point => callbacks.current.onActorDrag?.(point),
            onDragEnd: event => callbacks.current.onActorDragEnd?.(event)
          }}
          initial={false}
          // Removing animate entirely makes Motion restore its base x/y values.
          // Suspend animation while its drag gesture owns these coordinates.
          animate={!player && isMotionDraggedActor ? false : animatePoint}
          transition={actorTransition}
          onAnimationComplete={() => {
            const completedMotion = completeTrack();

            if (
              completedMotion === "track" &&
              placementIncomingPoint
            ) {
              if (!player) clearOptimisticActorPlacement(actor.id, placementIncomingPoint);
              if (!player) callbacks.current.onIncomingPointCommitted?.(actor.id);
            }

            if (
              completedMotion &&
              actorDrag?.phase === "returning" &&
              actorDrag.actorIds.includes(actor.id) &&
              (completedMotion === "track" ||
                Boolean(actorDrag.returnPointsByActorId?.[actor.id]))
            ) {
              if (!player) callbacks.current.onActorReturnComplete?.(actor.id);
            }
          }}
        >
          <ActorTrim encounter={encounter} actor={actor} point={renderedPoint}>{artworkClipId => <ActorVisual showResourceBars showConditions
            hidden={hidden}
            artworkClipId={artworkClipId}
            actor={actor} displayName={name}
            projectionRotation={projectionRotation} projectionAngle={encounter.grid.isometricAngle}
            clipId={clipId}
            fillColor={colors.fill}
            outlineColor={colors.outline}
            radius={radius}
            audioDropTargeted={!player && audioDropTargeted}
            selected={selected}
            selectedTextColor={selectedActorTextColor}
            surfaceContrast={surfaceContrast}
            showFactionOutline={!player && showFactionOutlines}
            transition={actorTransition}
          />}
          </ActorTrim>
          {rollableTargeting && !hidden && (pointerOver || rollableTargeted) ? <ActorTargetPreview
            actorId={actor.id} radius={radius} color={colors.outline}
            rectangle={actor.shape === "rectangle"} active pulse={false} glow={rollableTargeted} /> : null}
          {!player ? <ActorTargetPreview actorId={actor.id} radius={radius} color={colors.outline} rectangle={actor.shape === "rectangle"} /> : null}
        </ActorDragMotionGroup>
      )}
    </ActorMotionTrack>
  );
});
