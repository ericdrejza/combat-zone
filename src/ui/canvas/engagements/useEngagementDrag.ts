import { isPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import { consumeEncounterPreparation } from "@core/history/encounterOperations";
import { useCallback, useMemo, useRef, useState } from 'react';

import { createEncounterActionRecord } from '@core/history/createEncounterActionRecord';
import type { EncounterState } from '@core/encounter/types';
import type { LayoutPoint } from '@core/layout/types';
import { prepareValidatedEncounterChangeForRuntime } from '@core/validation/runtimeEncounterChange';
import { joinEngagement, mergeEngagements } from '@entities/engagement/engagementMutations';
import { selectEntity } from '@interaction/interactionState';
import { notifyCanvasActorSelection } from '@interaction/selection/canvasActorSelectionEvent';
import { commitEncounterChange } from '@store/encounterSlice';
import { logEncounterValidationBlock } from '@store/encounterLogSlice';
import type { AppDispatch } from '@store/store';
import type { ActorRenderPlacement } from '../actors/actorCanvasLayout';
import type { EngagementDragState } from '../canvasInteractionTypes';
import { createEngagementTokenDragTargetLookup } from './engagementHitTesting';

/** Handles validated joins and merges when an Engagement token is dropped. */
export function useEngagementDrag(
  dispatch: AppDispatch,
  encounter: EncounterState,
  placements: ActorRenderPlacement[]
) {
  const [engagementDrag, setEngagementDrag] =
    useState<EngagementDragState | null>(null);
  const engagementDragRef = useRef<EngagementDragState | null>(null);
  const currentPointRef = useRef<LayoutPoint | null>(null);
  const targetAt = useMemo(() => createEngagementTokenDragTargetLookup(encounter, placements), [encounter, placements]);
  const updateDragState = useCallback((next: EngagementDragState | null) => {
    engagementDragRef.current = next;
    setEngagementDrag(next);
  }, []);
  const handleEngagementSelect = (
    engagementId: string,
    toggle = false
  ) => {
    const engagement = encounter.engagements.byId[engagementId];
    dispatch(
      selectEntity({
        entityType: 'actor',
        ids: engagement?.participantIds ?? [],
        toggle
      })
    );
    if (engagement?.participantIds.length) notifyCanvasActorSelection({ kind: "engagement", ids: engagement.participantIds, toggle });
  };
  const handleEngagementDragStart = (
    engagementId: string,
    point: LayoutPoint
  ) => {
    if (engagementDragRef.current?.phase === 'validating') return;
    currentPointRef.current = point;
    updateDragState({
      current: point,
      engagementId,
      hasMoved: false,
      phase: 'dragging',
      start: point
    });
  };
  const handleEngagementDrag = (point: LayoutPoint) => {
    const drag = engagementDragRef.current;
    if (!drag || drag.phase !== 'dragging') return;
    currentPointRef.current = point;
    const { engagementId, actorId } = targetAt(drag.engagementId, point);
    if (drag.hoverTargetEngagementId !== engagementId || drag.hoverTargetActorId !== actorId) {
      updateDragState({ ...drag, hoverTargetEngagementId: engagementId, hoverTargetActorId: actorId });
    }
  };
  const handleEngagementDragEnd = (point?: LayoutPoint) => {
    const drag = engagementDragRef.current;
    if (!drag || drag.phase !== 'dragging') return;
    const current = point ?? currentPointRef.current ?? drag.start;
    const hasMoved = Math.hypot(current.x - drag.start.x, current.y - drag.start.y) >= 1;
    if (!hasMoved) {
      currentPointRef.current = null;
      updateDragState(null);
      return;
    }

    const release = { engagementId: drag.engagementId, start: drag.start, current, hasMoved };
    const { engagementId, actorId } = targetAt(drag.engagementId, current);
    const nextEncounter = engagementId ? mergeEngagements(encounter, drag.engagementId, engagementId)
      : actorId ? joinEngagement(encounter, drag.engagementId, [actorId]) : encounter;
    if (nextEncounter === encounter) {
      updateDragState({ ...release, phase: 'returning' });
      return;
    }

    updateDragState({ ...release, phase: 'validating' });
    const prepared = prepareValidatedEncounterChangeForRuntime({
      action: engagementId
        ? createEncounterActionRecord('engagement.merge', {
          sourceEngagementId: drag.engagementId, targetEngagementId: engagementId
        })
        : createEncounterActionRecord('engagement.join', {
          engagementId: drag.engagementId, actorIds: actorId ? [actorId] : []
        }),
      currentEncounter: encounter,
      nextEncounter
    });
    const commit = (resolved: Awaited<typeof prepared>) => dispatch((_dispatch, getState) => {
      if (!isPersistenceWritable() || getState().encounter.present !== encounter) {
        currentPointRef.current = null;
        updateDragState(null);
        return;
      }
      logEncounterValidationBlock(dispatch, resolved);
      if (!resolved.blocked) {
        dispatch(
          commitEncounterChange({
            action: resolved.action,
            nextEncounter: resolved.nextEncounter
          })
        );
        currentPointRef.current = null;
        updateDragState(null);
      } else {
        updateDragState({ ...release, phase: 'returning' });
      }
    });
    void consumeEncounterPreparation(prepared, commit, () => { currentPointRef.current = null; updateDragState(null); });
  };
  const handleEngagementDragReturnComplete = useCallback(() => {
    if (engagementDragRef.current?.phase !== 'returning') return;
    currentPointRef.current = null;
    updateDragState(null);
  }, [updateDragState]);
  return {
    engagementDrag,
    handleEngagementDrag,
    handleEngagementDragEnd,
    handleEngagementDragReturnComplete,
    handleEngagementDragStart,
    handleEngagementSelect
  };
}
