import type { EncounterState } from '@core/encounter/types';
import { getZoneEngagementColor } from '@entities/zone/zoneColors';
import type { ActorRenderPlacement } from '@ui/canvas/actors/actorCanvasLayout';
import { actorLabelOffset } from '@ui/canvas/actors/actorLabelGeometry';
import type { EngagementDragState } from '@ui/canvas/canvasInteractionTypes';
import { readCanvasPreferences } from '@ui/canvas_preferences/canvasPreferenceStorage';
import { EngagementDropBadge } from './EngagementDropBadge';

/** Paint the same intent badge above the target Actor, in the canvas overlay layer. */
export function EngagementTokenActorPreview({ drag, encounter, placements }: {
  drag: EngagementDragState | null;
  encounter: EncounterState;
  placements: readonly ActorRenderPlacement[];
}) {
  if (drag?.phase !== 'dragging' || !drag.hoverTargetActorId) return null;
  const target = placements.find(({ actor }) => actor.id === drag.hoverTargetActorId);
  const zone = target && encounter.zones.byId[target.actor.currentZoneId];
  if (!target || !zone) return null;

  const { grid } = encounter;
  const projectionRotation = grid.type === 'isometric' && readCanvasPreferences().projectIsometricTokens ? grid.rotation : undefined;
  const offset = actorLabelOffset(target.actor.shape, target.radius, projectionRotation, grid.isometricAngle);
  return <g transform={`translate(${target.point.x} ${target.point.y})`} pointerEvents="none">
    <EngagementDropBadge offset={offset} color={getZoneEngagementColor(zone)} />
  </g>;
}
