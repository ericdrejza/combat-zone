import { useLiveSceneMotion } from '@ui/player_view/LiveSceneMotion';
import { usePlayerAudience, useSceneId } from '@ui/player_view/PlayerSceneSource';
import { createContext, useContext, useMemo, useState, type ComponentProps, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { motion, useMotionValue, type MotionValue } from "motion/react";

type OverlayTargets = { below: SVGGElement | null; above: SVGGElement | null };
const LayerContext = createContext<OverlayTargets | null>(null);
const PositionContext = createContext<{ x: MotionValue<number>; y: MotionValue<number> } | null>(null);

/** SVG paint order keeps unselected labels behind tokens and selected labels above them. */
export function ActorOverlayLayers({ children }: { children: ReactNode }) {
  const [below, setBelow] = useState<SVGGElement | null>(null);
  const [above, setAbove] = useState<SVGGElement | null>(null);
  const targets = useMemo(() => ({ below, above }), [below, above]);
  return <LayerContext.Provider value={targets}>
    <g ref={setBelow} aria-label="Unselected actor overlays" />
    {children}
    <g ref={setAbove} aria-label="Selected actor overlays" />
  </LayerContext.Provider>;
}

/** Share the token's live Motion coordinates, including pointer-driven dragging, with its overlays. */
export function ActorMotionGroup({ children, sceneMotionKey, ...props }: ComponentProps<typeof motion.g> & { sceneMotionKey: string }) {
  const localX = useMotionValue(0), localY = useMotionValue(0);
  const key = `actor-${sceneMotionKey}`;
  const x = useLiveSceneMotion(`${key}-x`, localX);
  const y = useLiveSceneMotion(`${key}-y`, localY);
  const player = usePlayerAudience();
  const position = useMemo(() => ({ x, y }), [x, y]);
  return <PositionContext.Provider value={position}>
    <motion.g {...props} animate={player ? undefined : props.animate} style={{ ...props.style, x, y }}>{children}</motion.g>
  </PositionContext.Provider>;
}

export function actorOverlayId(actorId: string) {
  return `actor-overlay-${actorId}`;
}

export function ActorOverlay({ actorId, selected, children, hidden }: { actorId: string; selected: boolean; children: ReactNode; hidden?: boolean }) {
  const id = useSceneId(actorOverlayId(actorId));
  const targets = useContext(LayerContext);
  const position = useContext(PositionContext);
  if (!targets || !position) return <>{children}</>;
  const target = selected ? targets.above : targets.below;
  // Wait for the layer refs rather than briefly painting at the token's stacking level.
  return target ? createPortal(
    <motion.g id={id} initial={false} inherit={false} style={position} visibility={hidden ? "hidden" : undefined}>{children}</motion.g>, target
  ) : null;
}
