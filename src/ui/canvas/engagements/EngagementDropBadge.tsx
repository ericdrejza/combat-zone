import { Swords, Unlink2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useEngagementPreviewPulse } from './EngagementPreviewPulse';

export function EngagementDropBadge({ offset, color, disengaging = false }: {
  offset: number;
  color: string;
  disengaging?: boolean;
}) {
  const pulse = useEngagementPreviewPulse();
  const Icon = disengaging ? Unlink2 : Swords;
  const scale = pulse?.action === (disengaging ? 'disengage' : 'engage') ? pulse.scale : undefined;
  return <g aria-label={disengaging ? 'Disengagement drop intent' : 'Engagement drop intent'} transform={`translate(0 ${-offset})`} pointerEvents="none">
    <motion.g style={{ scale, transformBox: 'fill-box', transformOrigin: 'center' }}>
      <circle fill="rgba(255,255,255,0.75)" r="12" stroke={color} strokeWidth="2" />
      <Icon aria-label={disengaging ? 'Broken link' : 'Crossed swords'} stroke="#111827" height="14" width="14" x="-7" y="-7" />
    </motion.g>
  </g>;
}
