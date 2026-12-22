import { useId } from "react";
import { useSelector } from "react-redux";
import { motion } from "motion/react";
import type { RootState } from "@store/store";
import type { EncounterState } from "@core/encounter/types";
import type { CanvasSize } from "@core/layout/polygonCanvasBounds";
import { ACTOR_LAYOUT_GROUP_COLORS } from "@entities/actor/actorVisuals";
import { useCanvasPreferences } from "@ui/canvas_preferences/useCanvasPreferences";
import { useMotionPreference } from "@ui/motion_preferences/MotionPreferenceProvider";
import { ActorTargetPreview } from "./ActorTargetPreview";
import { actorOverlayId } from "@ui/canvas/actors/ActorOverlayLayers";
import { useInterfacePreferences } from "@ui/interface_preferences/InterfacePreferenceProvider";
import { ActorProjection } from "@ui/canvas/actors/ActorProjection";
import type { ActorRenderPlacement } from "@ui/canvas/actors/actorCanvasLayout";
import { rulerGraphicId } from "@ui/canvas/ruler/rulerGraphicId";
import { findEntities, findHighlight } from "./findEntities";

/** Presentation-only mask allows all canvas tools to retain their normal hit testing. */
export function EntityLocateOverlay({ placements, encounter, size }: {
  placements: ActorRenderPlacement[]; encounter: EncounterState; size: CanvasSize;
}) {
  const locating = useSelector((state: RootState) => state.interaction.actorLocate);
  const find = useSelector((state: RootState) => state.interaction.entityFind);
  const { preferences } = useCanvasPreferences();
  const { animationsDisabled } = useMotionPreference();
  const { actorSelectionOutlineWidth } = useInterfacePreferences();
  const maskId = `locate-mask-${useId().replace(/:/g, "")}`;
  const detailMaskFilterId = `${maskId}-details`;
  const rulerMaskFilterId = `${maskId}-ruler`;
  const rulerOutlineFilterId = `${maskId}-ruler-outline`;
  if (!locating && !find) return null;
  const findMatches = findEntities(encounter, find);
  const matches = locating ? [{ kind: "actor", id: locating.actorId }] : findMatches;
  const actors = (locating?.zoneless ? [] : placements).filter(placement => matches.some(match => match.kind === "actor" && match.id === placement.actor.id));
  const zones = Object.values(encounter.zones.byId).filter(zone => matches.some(match => match.kind === "zone" && match.id === zone.id));
  const rulers = Object.values(encounter.rulers.byId).filter(ruler => matches.some(match => match.kind === "ruler" && match.id === ruler.id));
  const rotation = encounter.grid.type === "isometric" && preferences.projectIsometricTokens ? encounter.grid.rotation : undefined;
  const projection = { rotation, angle: encounter.grid.isometricAngle, transition: { duration: 0 } };
  const bounds = { x: 0, y: 0, width: size.width, height: size.height };
  return <g aria-hidden="true" data-actor-locate-overlay={locating?.actorId} data-entity-find-overlay={find ? "" : undefined} pointerEvents="none">
    <defs>
      {/* Preserve the actual shapes and positions of status bars, labels, and condition badges. */}
      <filter id={detailMaskFilterId}>
        <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" />
      </filter>
      <filter id={rulerMaskFilterId} x="-20%" y="-30%" width="140%" height="160%">
        <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 100 0" />
      </filter>
      <filter id={rulerOutlineFilterId} x="-20%" y="-30%" width="140%" height="160%">
        <feMorphology in="SourceAlpha" operator="dilate" radius={2} result="expanded" />
        <feComposite in="expanded" in2="SourceAlpha" operator="out" result="outline" />
        <feFlood floodColor="white" />
        <feComposite in2="outline" operator="in" />
      </filter>
      <mask id={maskId} maskUnits="userSpaceOnUse" {...bounds}>
        <rect {...bounds} fill="white" />
        {zones.map(zone => <polygon key={zone.id} data-find-zone={zone.id} points={zone.polygon.map(point => `${point.x},${point.y}`).join(" ")} fill="black" stroke="black" strokeWidth={8} />)}
        {actors.map(placement => {
          const radius = placement.radius + Math.max(11, 5 + actorSelectionOutlineWidth / 2);
          return <g key={placement.actor.id} data-find-actor={placement.actor.id} transform={`translate(${placement.point.x} ${placement.point.y})`}>
            <ActorProjection {...projection}>
              {placement.actor.shape === "circle" ? <circle r={radius} fill="black" /> : <rect x={-radius} y={-radius} width={radius * 2} height={radius * 2} rx={6} fill="black" />}
            </ActorProjection>
          </g>;
        })}
        {actors.map(({ actor }) => <use key={actor.id} href={`#${actorOverlayId(actor.id)}`} filter={`url(#${detailMaskFilterId})`} />)}
        {rulers.map(ruler => <use key={ruler.id} data-find-ruler={ruler.id} href={`#${rulerGraphicId(ruler.id)}`} filter={`url(#${rulerMaskFilterId})`} />)}
      </mask>
    </defs>
    <rect {...bounds} fill="black" opacity={0.5} mask={`url(#${maskId})`} />
    {actors.map(placement => {
      const highlight = locating ? "glow" : findHighlight(find, findMatches, { kind: "actor", id: placement.actor.id });
      if (!highlight) return null;
      return <g key={placement.actor.id} data-find-highlight={highlight} data-find-highlight-id={placement.actor.id} transform={`translate(${placement.point.x} ${placement.point.y})`}>
        <ActorProjection {...projection}>
          <ActorTargetPreview actorId={placement.actor.id} radius={placement.radius} color={ACTOR_LAYOUT_GROUP_COLORS[placement.actor.layoutGroup].outline}
            rectangle={placement.actor.shape !== "circle"} active glow={highlight === "glow"} pulse={highlight === "glow"} />
        </ActorProjection>
      </g>;
    })}
    {zones.map(zone => {
      const highlight = findHighlight(find, findMatches, { kind: "zone", id: zone.id });
      if (!highlight) return null;
      const glow = highlight === "glow";
      return <motion.polygon key={zone.id} data-find-highlight={highlight} data-find-highlight-id={zone.id} points={zone.polygon.map(point => `${point.x},${point.y}`).join(" ")} fill="none" stroke="white" strokeWidth={4}
        style={glow ? { filter: "drop-shadow(0 0 5px white)" } : undefined} initial={false} animate={{ opacity: animationsDisabled || !glow ? 1 : [1, 0.35, 1] }} transition={{ duration: 1, repeat: animationsDisabled || !glow ? 0 : Infinity }} />;
    })}
    {rulers.map(ruler => {
      const highlight = findHighlight(find, findMatches, { kind: "ruler", id: ruler.id });
      if (!highlight) return null;
      const glow = highlight === "glow";
      return <motion.g key={ruler.id} data-find-highlight={highlight} data-find-highlight-id={ruler.id}
        style={glow ? { filter: "drop-shadow(0 0 5px white)" } : undefined} initial={false}
        animate={{ opacity: animationsDisabled || !glow ? 1 : [1, 0.35, 1] }} transition={{ duration: 1, repeat: animationsDisabled || !glow ? 0 : Infinity }}>
        <use href={`#${rulerGraphicId(ruler.id)}`} filter={`url(#${rulerOutlineFilterId})`} />
      </motion.g>;
    })}
  </g>;
}
