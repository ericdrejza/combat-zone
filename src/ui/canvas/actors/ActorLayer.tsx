import { useRollableTargeting } from "@ui/dice/RollableTargetingProvider";
import { useRef } from 'react';
import { useCanvasPreferences } from '@ui/canvas_preferences/useCanvasPreferences';
import { usePlayerAudience } from '@ui/player_view/PlayerSceneSource';
import { previewedName, type NamePreview } from '@interaction/namePreviewState';
import type { LayoutPoint } from '@core/layout/types';
import type { RootState } from '@store/store';
import type { ActorDragEndEvent, ActorDragStartEvent, ActorDragState } from '@ui/canvas/canvasInteractionTypes';
import type { ActorRenderPlacement } from './actorCanvasLayout';
import type { ActorPlacementTranslation } from './actorPlacementTranslation';
import { ActorOverlayLayers } from './ActorOverlayLayers';
import { ActorLayerItem } from './ActorLayerItem';

export type ActorLayerProps = {
  namePreview?: NamePreview | null;
  activeToolId?: RootState["interaction"]["activeToolId"];
  actorDrag: ActorDragState | null;
  audioDropActorId?: string;
  backgroundLuminanceByZoneId: Record<string, number>;
  canvasBackgroundLuminance: number;
  showFactionOutlines: boolean;
  encounter: RootState["encounter"]["present"];
  surfaceZones?: RootState['encounter']['present']['zones'];
  placements: ActorRenderPlacement[];
  zoneActorTranslation?: ActorPlacementTranslation | null;
  onActorMouseEnter: (actorId: string) => void;
  onActorMouseLeave: (actorId: string) => void;
  onActorDragStart?: (
    actorId: string,
    point: LayoutPoint,
    event: ActorDragStartEvent
  ) => void;
  onActorDrag?: (point: LayoutPoint) => void;
  onActorDragEnd?: (event: ActorDragEndEvent) => void;
  onIncomingPointCommitted?: (actorId: string) => void;
  onActorReturnComplete?: (actorId: string) => void;
  selection: RootState["interaction"]["selection"];
};

export function ActorLayer(props: ActorLayerProps) {
  const {
    activeToolId = 'actor', actorDrag, audioDropActorId, backgroundLuminanceByZoneId,
    canvasBackgroundLuminance, encounter, namePreview = null, placements, selection,
    showFactionOutlines, surfaceZones = encounter.zones, zoneActorTranslation = null
  } = props;
  const player = usePlayerAudience();
  const targeting = useRollableTargeting()?.draft;
  const { preferences } = useCanvasPreferences();
  const projectionRotation = encounter.grid.type === 'isometric' && preferences.projectIsometricTokens
    ? encounter.grid.rotation : undefined;
  // Gesture callbacks must read the latest interaction state even when an actor's
  // visual props haven't changed and React skips rendering it.
  const callbacks = useRef(props);
  callbacks.current = props;
  return <ActorOverlayLayers>{placements.map(placement => {
    const actor = placement.actor;
    // The lead token and its portal already share MotionValues. Passing every
    // pointer sample through React makes Motion remeasure the draggable SVG.
    const liveDrag = !player && actorDrag?.phase === 'dragging' && actorDrag.hasMoved && actorDrag.actorId === actor.id;
    return <ActorLayerItem key={actor.id} placement={placement}
      activeToolId={activeToolId} encounter={encounter} surfaceZones={surfaceZones}
      liveDrag={liveDrag} actorDrag={!liveDrag && actorDrag?.actorIds.includes(actor.id) ? actorDrag : null}
      zoneActorTranslation={zoneActorTranslation?.zoneId === actor.currentZoneId ? zoneActorTranslation : null}
      name={previewedName(namePreview, encounter.id, 'actor', actor.id, actor.name)}
      selected={!player && selection.selectedEntityType === 'actor' && selection.selectedIds.includes(actor.id)}
      rollableTargeting={!player && Boolean(targeting)}
      rollableTargeted={!player && Boolean(targeting?.targetIds.includes(actor.id))}
      audioDropTargeted={audioDropActorId === actor.id}
      backgroundLuminanceByZoneId={backgroundLuminanceByZoneId}
      canvasBackgroundLuminance={canvasBackgroundLuminance}
      showFactionOutlines={showFactionOutlines} projectionRotation={projectionRotation} callbacks={callbacks} />;
  })}</ActorOverlayLayers>;
}
