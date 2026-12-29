import { useLiveSceneMotion } from '@ui/player_view/LiveSceneMotion';
import { usePlayerAudience } from '@ui/player_view/PlayerSceneSource';
import { useEffect } from 'react';
import { Swords } from 'lucide-react';
import {
  animate,
  motion,
  useMotionValue
} from 'motion/react';

import type { LayoutPoint } from '@core/layout/types';
import type { RootState } from '@store/store';
import { getReadableTextColor } from '../canvasLuminance';
import type { EngagementDragState } from '../canvasInteractionTypes';
import {
  ENGAGEMENT_TOKEN_RADIUS,
  type EngagementConnector
} from './engagementGeometry';
import { EngagementConnectorLine } from './EngagementConnectorLine';

type EngagementVisualProps = {
  activeToolId: RootState['interaction']['activeToolId'];
  color: string;
  connectors: EngagementConnector[];
  drag: EngagementDragState | null;
  engagementId: string;
  followActorMotion?: boolean;
  retractingActorIds?: ReadonlySet<string>;
  isDropTarget: boolean;
  onDrag: (point: LayoutPoint) => void;
  onDragEnd: () => void;
  onDragReturnComplete: () => void;
  onDragStart: (engagementId: string, point: LayoutPoint) => void;
  onSelect: (engagementId: string, toggle?: boolean) => void;
  selected: boolean;
  targetOutlineColor: string;
  token: LayoutPoint;
};

/**
 * Keeps pointer-rate token movement inside MotionValues so dragging does not
 * rerender the canvas layout on every pointer event.
 */
export function EngagementVisual({
  activeToolId,
  color,
  connectors,
  drag,
  engagementId,
  followActorMotion = false,
  retractingActorIds,
  isDropTarget,
  onDrag,
  onDragEnd,
  onDragReturnComplete,
  onDragStart,
  onSelect,
  selected,
  targetOutlineColor,
  token
}: EngagementVisualProps) {
  const isActiveDrag = drag?.engagementId === engagementId;
  const initialPoint =
    isActiveDrag && drag.phase === 'dragging' ? drag.current : token;
  const player = usePlayerAudience();
  const localX = useMotionValue(initialPoint.x), localY = useMotionValue(initialPoint.y);
  const tokenX = useLiveSceneMotion(`engagement-${engagementId}-x`, localX);
  const tokenY = useLiveSceneMotion(`engagement-${engagementId}-y`, localY);

  useEffect(() => {
    if (!player && !isActiveDrag) {
      tokenX.set(token.x);
      tokenY.set(token.y);
    }
  }, [isActiveDrag, token.x, token.y, tokenX, tokenY, player]);

  useEffect(() => {
    if (player || !isActiveDrag || drag.phase !== 'returning') {
      return;
    }

    const xAnimation = animate(tokenX, token.x, {
      duration: 0.15,
      ease: 'easeOut'
    });
    const yAnimation = animate(tokenY, token.y, {
      duration: 0.15,
      ease: 'easeOut'
    });
    void Promise.all([xAnimation, yAnimation]).then(() => {
      onDragReturnComplete();
    });

    return () => {
      xAnimation.stop();
      yAnimation.stop();
    };
  }, [
    player,
    drag?.phase,
    isActiveDrag,
    onDragReturnComplete,
    token.x,
    token.y,
    tokenX,
    tokenY
  ]);

  const canDrag = !player && (activeToolId === 'actor' || activeToolId === 'select');

  return (
    <g
      aria-label="Engagement"
      className={player ? undefined : 'cursor-pointer'}
      data-entity-id={engagementId}
      data-entity-type="engagement"
    >
      {connectors.map((connector) => (
            <EngagementConnectorLine
              key={connector.actorId}
              color={color}
              connector={connector}
              followActors={followActorMotion}
              retract={Boolean(retractingActorIds?.has(connector.actorId) ||
                (connector.viaActorId && retractingActorIds?.has(connector.viaActorId)))}
              tokenX={tokenX}
              tokenY={tokenY}
            />
        ))}
      <motion.g
        className={canDrag ? 'cursor-grab active:cursor-grabbing' : undefined}
        drag={canDrag}
        dragElastic={0}
        dragMomentum={false}
        initial={false}
        onDrag={() => onDrag({ x: tokenX.get(), y: tokenY.get() })}
        onDragEnd={onDragEnd}
        onDragStart={() => onDragStart(engagementId, token)}
        onClick={(event) => {
          event.stopPropagation();
          onSelect(
            engagementId,
            event.shiftKey || event.ctrlKey || event.metaKey
          );
        }}
        style={{ x: tokenX, y: tokenY }}
      >
        {isDropTarget ? (
          <motion.circle
            animate={{ opacity: 1, r: ENGAGEMENT_TOKEN_RADIUS + 5 }}
            className="pointer-events-none fill-none"
            data-engagement-drop-target="true"
            initial={{ opacity: 0, r: ENGAGEMENT_TOKEN_RADIUS + 2 }}
            stroke={targetOutlineColor}
            strokeWidth="3"
            transition={{ duration: 0.12 }}
          />
        ) : null}
        <circle
          fill={color}
          r={ENGAGEMENT_TOKEN_RADIUS}
          stroke={color}
          strokeWidth={selected ? 3 : 2}
        />
        <Swords
          aria-label="Crossed swords"
          height="14"
          stroke={getReadableTextColor(color)}
          width="14"
          x="-7"
          y="-7"
        />
      </motion.g>
    </g>
  );
}
