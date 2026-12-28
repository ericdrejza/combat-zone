import { useEffect } from 'react';
import { useStore } from 'react-redux';
import { ignoreShortcut } from '@ui/keybinds/keyboardGuards';
import { getActorPasteDestination } from '@entities/actor/actorKeyboardMutations';
import { useKeyboardEncounterCommit } from './useKeyboardEncounterCommit';
import type { Dispatch } from 'redux';

import { duplicateActor } from '@entities/actor/actorMutations';
import { deleteSelectedEntities } from '@interaction/selection/deleteSelectedEntities';
import { notifyCanvasActorSelection } from '@interaction/selection/canvasActorSelectionEvent';
import {
  clearActorPaintBrush,
  clearZonePaintBrush,
  selectEntity,
  setActorClipboardActor,
  setActorToolLayoutGroup,
  setActorToolShape,
  setActorToolSize,
  setZoneShapeMode
} from '@interaction/interactionState';
import type { RootState } from '@store/store';
import { matchesKeybind, useKeybinds } from '@ui/keybinds';
import { sortZoneIdsByPosition } from './zones/zoneGeometry';

type UseCanvasKeyboardInput = {
  activeToolId: RootState['interaction']['activeToolId'];
  actorPaintBrush: RootState['interaction']['actorPaintBrush'];
  actorTool: RootState['interaction']['actorTool'];
  clearShapeDraft: () => void;
  clearZoneDraftPoints: () => void;
  closeZoneShapeMenu: () => void;
  dispatch: Dispatch;
  encounter: RootState['encounter']['present'];
  selection: RootState['interaction']['selection'];
  zonePaintBrush: RootState['interaction']['zonePaintBrush'];
};

export function useCanvasKeyboard({
  activeToolId,
  actorPaintBrush,
  actorTool,
  clearShapeDraft,
  clearZoneDraftPoints,
  closeZoneShapeMenu,
  dispatch,
  encounter,
  selection,
  zonePaintBrush
}: UseCanvasKeyboardInput) {
  const { bindings } = useKeybinds();
  const commit = useKeyboardEncounterCommit();
  const store = useStore<RootState>();

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (ignoreShortcut(event)) return;

      if (
        event.key === 'Delete' &&
        selection.selectedEntityType === 'edge' &&
        selection.selectedIds.length > 0
      ) {
        event.preventDefault();
        deleteSelectedEntities(dispatch, encounter, selection);
        return;
      }

      if (
        event.key === 'Delete' &&
        selection.selectedEntityType === 'actor' &&
        selection.selectedIds.length > 0
      ) {
        event.preventDefault();

        deleteSelectedEntities(dispatch, encounter, selection);
        return;
      }

      if (
        event.key === 'Delete' &&
        selection.selectedEntityType === 'zone' &&
        selection.selectedIds.length > 0
      ) {
        event.preventDefault();

        deleteSelectedEntities(dispatch, encounter, selection);
        return;
      }

      if (
        matchesKeybind(event, bindings['actor.copy']) &&
        selection.selectedEntityType === 'actor' &&
        selection.selectedIds.length === 1
      ) {
        event.preventDefault();
        dispatch(setActorClipboardActor(selection.selectedIds[0]));
        return;
      }

      if (
        matchesKeybind(event, bindings['actor.paste']) &&
        actorTool.clipboardActorId
      ) {
        event.preventDefault();
        const sourceActor = encounter.actors.byId[actorTool.clipboardActorId];

        if (!sourceActor) {
          dispatch(setActorClipboardActor(null));
          return;
        }

        const duplicateActorId = `actor-${crypto.randomUUID()}`;
        const destinationZoneId = getActorPasteDestination(encounter, sourceActor.id, actorTool.targetZoneId);
        const isCurrent = () => store.getState().encounter.present === encounter;
        void commit('actor.duplicate', {
          actorId: sourceActor.id, destinationZoneId, duplicateActorId
        }, (state) => duplicateActor(state, sourceActor.id, duplicateActorId, destinationZoneId), isCurrent,
          () => dispatch(selectEntity({ entityType: 'actor', ids: [duplicateActorId] })));
        return;
      }

      if (
        matchesKeybind(event, bindings['selection.selectAll']) &&
        (['actor', 'select', 'grid', 'free'].includes(activeToolId))
      ) {
        event.preventDefault();
        dispatch(
          selectEntity({
            entityType: 'actor',
            ids: encounter.actors.allIds
          })
        );
        if (encounter.actors.allIds.length) notifyCanvasActorSelection({ kind: "all", ids: encounter.actors.allIds });
        return;
      }

      if (
        matchesKeybind(event, bindings['selection.selectAll']) &&
        activeToolId === 'zone'
      ) {
        event.preventDefault();
        dispatch(
          selectEntity({
            entityType: 'zone',
            ids: encounter.zones.allIds
          })
        );
        return;
      }

      if (
        event.key === 'Tab' &&
        selection.selectedEntityType === 'zone' &&
        selection.selectedIds.length > 0
      ) {
        const sortedZoneIds = sortZoneIdsByPosition(encounter.zones);
        const selectedIndex = sortedZoneIds.indexOf(selection.selectedIds[0]);

        if (selectedIndex >= 0 && sortedZoneIds.length > 0) {
          event.preventDefault();
          const direction = event.shiftKey ? -1 : 1;
          const nextIndex =
            (selectedIndex + direction + sortedZoneIds.length) %
            sortedZoneIds.length;

          dispatch(
            selectEntity({
              entityType: 'zone',
              ids: [sortedZoneIds[nextIndex]]
            })
          );
          return;
        }
      }

      if (event.key === 'Escape' && zonePaintBrush) {
        event.preventDefault();
        dispatch(clearZonePaintBrush());
        return;
      }

      if (event.key === 'Escape' && actorPaintBrush) {
        event.preventDefault();
        dispatch(clearActorPaintBrush());
        return;
      }

      if (activeToolId !== 'zone') {
        if (activeToolId === 'actor') {
          if (event.key === '1') {
            event.preventDefault();
            dispatch(setActorToolLayoutGroup('hero'));
          }

          if (event.key === '2') {
            event.preventDefault();
            dispatch(setActorToolLayoutGroup('ally'));
          }

          if (event.key === '3') {
            event.preventDefault();
            dispatch(setActorToolLayoutGroup('neutral'));
          }

          if (event.key === '4') {
            event.preventDefault();
            dispatch(setActorToolLayoutGroup('enemy'));
          }

          if (event.key === '5') {
            event.preventDefault();
            dispatch(setActorToolSize('small'));
          }

          if (event.key === '6') {
            event.preventDefault();
            dispatch(setActorToolSize('medium'));
          }

          if (event.key === '7') {
            event.preventDefault();
            dispatch(setActorToolSize('large'));
          }

          if (event.key === '8') {
            event.preventDefault();
            dispatch(setActorToolSize('xLarge'));
          }

          if (event.key === '9') {
            event.preventDefault();
            dispatch(setActorToolShape('circle'));
          }

          if (event.key === '0') {
            event.preventDefault();
            dispatch(setActorToolShape('rectangle'));
          }
        }

        return;
      }

      if (event.key === 'Escape') {
        event.preventDefault();
        dispatch(clearZonePaintBrush());
        clearShapeDraft();
        clearZoneDraftPoints();
      }

      if (event.key === '1') {
        event.preventDefault();
        dispatch(setZoneShapeMode('rectangle'));
        closeZoneShapeMenu();
        clearZoneDraftPoints();
      }

      if (event.key === '2') {
        event.preventDefault();
        dispatch(setZoneShapeMode('circle'));
        closeZoneShapeMenu();
        clearZoneDraftPoints();
      }

      if (event.key === '3') {
        event.preventDefault();
        dispatch(setZoneShapeMode('hexagon'));
        closeZoneShapeMenu();
        clearZoneDraftPoints();
      }

      if (event.key === '4') {
        event.preventDefault();
        dispatch(setZoneShapeMode('polygon'));
        closeZoneShapeMenu();
        clearShapeDraft();
      }
    }

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    activeToolId,
    actorPaintBrush,
    actorTool,
    bindings,
    commit,
    store,
    clearShapeDraft,
    clearZoneDraftPoints,
    closeZoneShapeMenu,
    dispatch,
    encounter,
    selection.selectedEntityType,
    selection.selectedIds,
    zonePaintBrush
  ]);
}
