import { Swords, Unlink2 } from 'lucide-react';
import { motion } from 'motion/react';

import type { EncounterState } from '@core/encounter/types';
import type { ActorRenderPlacement } from '@ui/canvas/actors/actorCanvasLayout';
import type { ActorDragState } from '@ui/canvas/canvasInteractionTypes';
import { getZoneEngagementColor } from '@entities/zone/zoneColors';
import { useEngagementPreviewPulse } from './EngagementPreviewPulse';
import { isWithinEngagementTether } from './engagementDragRules';
import { findOverlappedOriginalEngagement } from './engagementHitTesting';

/** Shows the predicted drop action above the lead actor in the drag overlay. */
export function EngagementIntentPreview({ actorDrag, encounter, offset, placements }: {
  actorDrag: ActorDragState;
  encounter: EncounterState;
  offset: number;
  placements: readonly ActorRenderPlacement[];
}) {
  const pulse = useEngagementPreviewPulse();
  if (!encounter.movementRules.zoneLocked || actorDrag.phase !== 'dragging') return null;
  const targetActor = actorDrag.engagementIntentActorId
    ? encounter.actors.byId[actorDrag.engagementIntentActorId]
    : undefined;
  const targetEngagement = actorDrag.engagementIntentEngagementId
    ? encounter.engagements.byId[actorDrag.engagementIntentEngagementId]
    : undefined;
  const originalEngagement = pulse?.action === 'disengage' && !targetActor && !targetEngagement &&
    !isWithinEngagementTether(actorDrag.start, actorDrag.current)
    ? findOverlappedOriginalEngagement(encounter, placements, actorDrag)
    : undefined;
  const disengaging = Boolean(originalEngagement);
  const zoneId = originalEngagement?.parentZoneId ?? targetActor?.currentZoneId ?? targetEngagement?.parentZoneId;
  const zone = zoneId ? encounter.zones.byId[zoneId] : undefined;
  if (!zone) return null;
  const Icon = disengaging ? Unlink2 : Swords;
  const scale = pulse?.action === (disengaging ? 'disengage' : 'engage') ? pulse.scale : undefined;
  return <g aria-label={disengaging ? 'Disengagement drop intent' : 'Engagement drop intent'} transform={`translate(0 ${-offset})`}>
    <motion.g style={{ scale, transformBox: 'fill-box', transformOrigin: 'center' }}>
      <circle fill="rgba(255,255,255,0.75)" r="12" stroke={getZoneEngagementColor(zone)} strokeWidth="2" />
      <Icon aria-label={disengaging ? 'Broken link' : 'Crossed swords'} stroke="#111827" height="14" width="14" x="-7" y="-7" />
    </motion.g>
  </g>;
}
