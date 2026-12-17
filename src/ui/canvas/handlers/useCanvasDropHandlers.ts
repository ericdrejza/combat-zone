import { createZonelessActorDropHandlers } from "@ui/panels/zoneless_actors/zonelessActorDropHandlers";
import { isSpatial } from '@core/movement/movementStrategies';
import { useState, type DragEvent } from 'react';

import { ZONELESS_ACTOR_ZONE_ID } from '@core/encounter/types';
import type { AppDispatch } from '@store/store';
import type { RootState } from '@store/store';
import {
  ACTOR_CREATION_DRAG_TYPE,
  type NewActorDragData
} from '../../toolbar/actor/actorCreationDrag';
import { getDroppedImageFile } from '../../toolbar/background/readImageFile';
import {
  hasExternalFiles,
  LIBRARY_NODE_DRAG_TYPE
} from '../../library/libraryDrag';
import { findZoneIdAtPoint } from '../actors/actorCanvasLayout';
import {
  commitActorFromCreation,
  commitActorFromImage,
  commitActorFromLibraryNode,
  commitBackgroundFromFile,
  getMovableActorIds,
  moveActorsToZone
} from '../canvasDropMutations';
import {
  hasZonelessActorDrag,
  readZonelessActorIds
} from '../../panels/zoneless_actors/zonelessActorDrag';
import { toSvgPoint } from '../zones/zoneGeometry';
import { useCanvasViewport } from '../CanvasViewportContext';
import { resolveLibraryAsset } from '@library/librarySlice';
import { useAudioCueAssignment } from '@ui/audio/useAudioCueAssignment';
import { getAudioOwner } from '@ui/audio/audioDestinations';
import { getAudioDropOwner, type AudioDropOwner } from '../audioDropTarget';

type PendingAudioDrop = {
  encounterId: string;
  entityId: string;
  entityType: 'actor' | 'zone';
  groupIds: string[];
  nodeId: string;
};

type UseCanvasDropHandlersInput = {
  activeToolId: RootState['interaction']['activeToolId'];
  actorTool: RootState['interaction']['actorTool'];
  dispatch: AppDispatch;
  encounter: RootState['encounter']['present'];
  library: RootState['library'];
};

export function useCanvasDropHandlers({
  activeToolId,
  actorTool,
  dispatch,
  encounter,
  library
}: UseCanvasDropHandlersInput) {
  const audioAssignment = useAudioCueAssignment();
  const [pendingAudioDrop, setPendingAudioDrop] = useState<PendingAudioDrop | null>(null);
  const { getViewportSize, zoom: viewportZoom } = useCanvasViewport();
  const mutationContext = {
    actorTool,
    dispatch,
    encounter,
    library
  };

  function commitAudioDrop(nodeId: string, groupId: string) {
    const node = library.sections.audio.nodesById[nodeId];
    if (node) audioAssignment.addToGroup(node, { type: 'group', groupId }, 'effect');
  }

  function choosePendingAudioGroup(groupId: string) {
    if (pendingAudioDrop?.encounterId === encounter.id && pendingAudioDrop.groupIds.includes(groupId)) {
      const { entityId, entityType, nodeId } = pendingAudioDrop;
      if (getAudioOwner(encounter, entityType, entityId)?.audioGroupIds?.includes(groupId)) commitAudioDrop(nodeId, groupId);
    }
    setPendingAudioDrop(null);
  }

  function handleAudioDrop(nodeId: string, target: AudioDropOwner | null) {
    const node = library.sections.audio.nodesById[nodeId];
    if (!node || !resolveLibraryAsset(library.sections.audio, nodeId)) return;
    const owner = target && getAudioOwner(encounter, target.sectionType, target.selectedEntityId);
    if (target && !owner) return;
    const groupIds = owner ? owner.audioGroupIds ?? [] : [];
    if (target && groupIds.length > 1) {
      setPendingAudioDrop({ encounterId: encounter.id, entityId: target.selectedEntityId, entityType: target.sectionType, groupIds, nodeId });
    } else if (groupIds.length === 1) {
      commitAudioDrop(nodeId, groupIds[0]);
    } else {
      audioAssignment.requestDestination(node, target ?? { sectionType: 'encounter', selectedEntityId: null });
    }
  }

  const { handleActorCreationDropToZoneless, handleActorCreationDragOverZoneless } =
    createZonelessActorDropHandlers(mutationContext, activeToolId);

  function handleCanvasDragOver(event: DragEvent<SVGSVGElement>) {
    const externalFiles = hasExternalFiles(event);

    if (
      externalFiles &&
      (activeToolId === 'background' || activeToolId === 'actor')
    ) {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
      return;
    }

    if (activeToolId === 'audio' && Array.from(event.dataTransfer.types).includes(LIBRARY_NODE_DRAG_TYPE)) {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
      return;
    }

    if (!['actor', 'select', 'grid', 'free'].includes(activeToolId)) {
      return;
    }

    const libraryDrag = Array.from(event.dataTransfer.types).includes(
      LIBRARY_NODE_DRAG_TYPE
    );
    const actorCreationDrag = Array.from(event.dataTransfer.types).includes(
      ACTOR_CREATION_DRAG_TYPE
    );
    const zonelessActorDrag = hasZonelessActorDrag(event);
    // Some browsers expose the standard drag type during dragover but keep
    // its value protected until drop. Treat it as a provisional canvas drag
    // target; the drop handler still validates the namespaced actor payload.
    const standardTextDrag = Array.from(event.dataTransfer.types).includes(
      'text/plain'
    );

    if (
      !zonelessActorDrag &&
      !standardTextDrag &&
      (activeToolId !== 'actor' || (!libraryDrag && !actorCreationDrag))
    ) {
      return;
    }

    event.preventDefault();
    event.dataTransfer.dropEffect =
      (libraryDrag || actorCreationDrag) && activeToolId === 'actor'
        ? 'copy'
        : 'move';
  }

  function handleCanvasDrop(event: DragEvent<SVGSVGElement>) {
    const externalFiles = hasExternalFiles(event);
    const droppedImageFile = getDroppedImageFile(event.dataTransfer);

    if (activeToolId === 'background' && externalFiles) {
      event.preventDefault();
      if (droppedImageFile) {
        void commitBackgroundFromFile(
          mutationContext,
          droppedImageFile,
          getViewportSize,
          viewportZoom
        );
      }
      return;
    }

    if (activeToolId === 'audio') {
      const nodeId = event.dataTransfer.getData(LIBRARY_NODE_DRAG_TYPE);
      if (!nodeId || !resolveLibraryAsset(library.sections.audio, nodeId)) return;
      event.preventDefault();
      handleAudioDrop(nodeId, getAudioDropOwner(encounter, event.target as Element, toSvgPoint(event, event.currentTarget)));
      return;
    }

    if (!['actor', 'select', 'grid', 'free'].includes(activeToolId)) {
      return;
    }

    const point = toSvgPoint(event, event.currentTarget);
    const destinationZoneId = isSpatial(encounter) ? ZONELESS_ACTOR_ZONE_ID : findZoneIdAtPoint(encounter, point);

    if (hasZonelessActorDrag(event)) {
      event.preventDefault();

      if (!destinationZoneId) {
        return;
      }

      const actorIds = readZonelessActorIds(event).filter(
        (actorId) =>
          (isSpatial(encounter) ? !!encounter.actors.byId[actorId] && !encounter.actors.byId[actorId].spatialPosition : encounter.actors.byId[actorId]?.currentZoneId === ZONELESS_ACTOR_ZONE_ID)
      );

      if (actorIds.length > 0) {
        moveActorsToZone(
          mutationContext,
          actorIds,
          destinationZoneId,
          false,
          point,
          true
        );
      }
      return;
    }

    if (activeToolId !== 'actor') {
      return;
    }

    if (externalFiles) {
      event.preventDefault();
      if (droppedImageFile) {
        void commitActorFromImage(
          mutationContext,
          droppedImageFile,
          destinationZoneId ?? ZONELESS_ACTOR_ZONE_ID,
          point
        );
      }
      return;
    }

    const destination = destinationZoneId ?? ZONELESS_ACTOR_ZONE_ID;
    const actorCreationData = event.dataTransfer.getData(
      ACTOR_CREATION_DRAG_TYPE
    );

    if (actorCreationData) {
      event.preventDefault();
      try {
        commitActorFromCreation(
          mutationContext,
          JSON.parse(actorCreationData) as NewActorDragData,
          destination,
          point
        );
      } catch {
        return;
      }
      return;
    }

    const nodeId = event.dataTransfer.getData(LIBRARY_NODE_DRAG_TYPE);
    if (!nodeId) {
      return;
    }

    event.preventDefault();
    commitActorFromLibraryNode(mutationContext, nodeId, destination, point);
  }

  return {
    cancelPendingAudioDrop: () => setPendingAudioDrop(null),
    choosePendingAudioGroup,
    handleActorCreationDragOverZoneless,
    handleActorCreationDropToZoneless,
    handleAudioDrop,
    handleCanvasDragOver,
    handleCanvasDrop,
    pendingAudioDrop: pendingAudioDrop?.encounterId === encounter.id ? pendingAudioDrop : null,
    audioDestinationDialog: audioAssignment.dialog
  };
}
