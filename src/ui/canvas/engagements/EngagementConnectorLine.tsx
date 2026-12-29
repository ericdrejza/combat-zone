import { useEffect, useLayoutEffect, useRef } from 'react';
import { animate, useMotionValue, type MotionValue } from 'motion/react';

import { useMotionPreference } from '@ui/motion_preferences/MotionPreferenceProvider';
import { useRegisteredSceneMotion } from '@ui/player_view/LiveSceneMotion';
import type { EngagementConnector } from './engagementGeometry';

/** Keep a routed line attached while its actors and token animate into place. */
export function EngagementConnectorLine({
  color, connector, followActors, retract, tokenX, tokenY
}: {
  color: string;
  connector: EngagementConnector;
  followActors: boolean;
  retract: boolean;
  tokenX: MotionValue<number>;
  tokenY: MotionValue<number>;
}) {
  const lineRef = useRef<SVGLineElement>(null);
  const { animationsDisabled } = useMotionPreference();
  const retraction = useMotionValue(retract ? 1 : 0);
  const parentX = useRegisteredSceneMotion<number>(`actor-${connector.viaActorId}-x`);
  const parentY = useRegisteredSceneMotion<number>(`actor-${connector.viaActorId}-y`);
  const actorX = useRegisteredSceneMotion<number>(`actor-${connector.actorId}-x`);
  const actorY = useRegisteredSceneMotion<number>(`actor-${connector.actorId}-y`);
  const startX = connector.viaActorId ? (followActors ? parentX : undefined) : tokenX;
  const startY = connector.viaActorId ? (followActors ? parentY : undefined) : tokenY;
  const endX = followActors ? actorX : undefined;
  const endY = followActors ? actorY : undefined;
  const { from, to } = connector;

  useEffect(() => {
    const target = retract ? 1 : 0;
    if (animationsDisabled) {
      retraction.set(target);
      return;
    }
    if (retraction.get() === target) return;
    const animation = animate(retraction, target, { duration: 0.15, ease: 'easeOut' });
    return () => animation.stop();
  }, [animationsDisabled, retract, retraction]);

  useLayoutEffect(() => {
    const line = lineRef.current;
    if (!line) return;
    const update = () => {
      const fraction = retraction.get();
      const x = tokenX.get();
      const y = tokenY.get();
      const towardToken = (position: number, center: number) =>
        String(position + (center - position) * fraction);
      line.setAttribute('x1', towardToken(startX?.get() ?? from.x, x));
      line.setAttribute('y1', towardToken(startY?.get() ?? from.y, y));
      line.setAttribute('x2', towardToken(endX?.get() ?? to.x, x));
      line.setAttribute('y2', towardToken(endY?.get() ?? to.y, y));
    };
    update();
    const tracks = new Set([startX, startY, endX, endY, tokenX, tokenY, retraction]);
    const dispose = Array.from(tracks, track => track?.on('change', update));
    return () => dispose.forEach(stop => stop?.());
  }, [startX, startY, endX, endY, tokenX, tokenY, retraction, from.x, from.y, to.x, to.y]);

  return <line
    data-engagement-connector="true"
    ref={lineRef}
    pointerEvents="none"
    stroke={color}
    strokeLinecap="round"
    strokeOpacity="0.8"
    strokeWidth="2"
  />;
}
