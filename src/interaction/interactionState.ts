import { namePreviewReducers, type NamePreview } from './namePreviewState';
import { reconcileZoneLayoutBlocks, type ZoneLayoutBlocks, type ZoneLayoutChoice } from './zoneLayoutBlocks';
import { commitEncounterChange, loadEncounterState, resetEncounterState } from '@store/encounterSlice';
import { getInitiativeEntry } from '@core/encounter/initiativeEntries';
import { rulerReducers } from './rulerState';
import { DEFAULT_RULER_OPTIONS, type RulerOptions, type RulerDraft, type LockedRuler } from '@core/measurement/types';
import type { EncounterState } from "@core/encounter/types";
import { reconcileReferences } from "./history_operations/reconcileReferences";
import { calibrationVertexCount } from '@core/movement/gridProjection';
import type { GridConfiguration } from '@core/movement/types';
import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';

import type {
  ActorLayoutGroup,
  ActorShape,
  ActorSize
} from '@entities/actor/types';
import type {
  EntitySelection,
  SelectableEntityType,
  SelectionState
} from './selection/types';
import { canToolSelectEntityType, type ToolId } from './tools/toolRegistry';
import type { ZoneShape } from '@entities/zone/types';
import { getAudioScope, type AudioCueTypeChoice } from './audioToolTypes';
import {
  DEFAULT_EDGE_PRESET,
  type EdgePreset
} from '@entities/edge/edgeMutations';
import type {
  EdgeDirectionality,
  EdgeMovementRule,
  EdgeShape,
  EdgeVisibilityRule
} from '@entities/edge/types';

export type BoxSelection = {
  start: {
    x: number;
    y: number;
  };
  current: {
    x: number;
    y: number;
  };
};

export type ContextualActionRequest = {
  entityId: string;
  entityType: SelectableEntityType;
  toolId: ToolId;
};

export type InteractionDraftState = {
  boxSelection: BoxSelection | null;
  polygonPointIds: string[];
};

export type ZonePaintBrushState = {
  sourceZoneId: string;
};

export type ZoneColorPreview = {
  zoneId: string;
  property: "colorFill" | "colorBorder" | "colorEngagement";
  color: string;
};

export type ZoneOpacityPreview = {
  opacity: number;
  zoneId: string;
};

export type ActorToolState = {
  clipboardActorId: string | null;
  layoutGroup: ActorLayoutGroup;
  shape: ActorShape;
  size: ActorSize;
  targetZoneId: string | null;
};

export type FindEntityReference = { kind: "actor" | "zone" | "ruler"; id: string };

export type EntityFindState = {
  query: string;
  selected: FindEntityReference | null;
  activeIndex: number;
  hovered: FindEntityReference | null;
  focused: FindEntityReference | null;
};

export type InteractionState = {
  entityFind: EntityFindState | null;
  actorLocate: { actorId: string; zoneless: boolean } | null;
  editingRuler: LockedRuler | null;
  rulerPropertiesId: string | null;
  namePreview: NamePreview | null;
  rulerAppearancePreview: { encounterId: string; id: string; color: string | null; opacity: number } | null;
  rulerOptions: RulerOptions;
  rulerDraft: RulerDraft | null;
  gridPreview: GridConfiguration | null;
  gridAppearancePreview: Pick<GridConfiguration, 'color' | 'opacity'> | null;
  gridCalibrationActive: boolean;
  gridCalibrationPoints: import('@core/layout/types').LayoutPoint[];
  gridCalibrationMode: 'simple' | 'quadrants' | 'detect';
  gridCalibrationType: GridConfiguration['type'];
  audioPaintBrush: { entityType: "actor" | "zone"; entityId: string } | null;
  actorPaintBrush: boolean;
  actorTool: ActorToolState;
  audioTool: {
    encounterCueType: AudioCueTypeChoice;
  };
  activeToolId: ToolId;
  /** Session-only modifier used by touch selection controls. */
  touchMultiSelect: boolean;
  dragActionPreview: 'engage' | 'mergeEngagements' | 'disengage' | null;
  edgeTool: EdgePreset;
  selection: SelectionState;
  initiativeEntrySelectionId: string | null;
  draft: InteractionDraftState;
  contextualActionRequest: ContextualActionRequest | null;
  zoneOpacityPreview: ZoneOpacityPreview | null;
  zoneColorPreview: ZoneColorPreview | null;
  zonePaintBrush: ZonePaintBrushState | null;
  blockedZoneLayouts: ZoneLayoutBlocks;
  cellTracerActive: boolean;
  zoneShapeMode: ZoneShape;
};

export type SelectEntityPayload = EntitySelection & {
  toggle?: boolean;
  userInitiated?: boolean;
};

export type FinishBoxSelectionPayload = EntitySelection & {
  additive?: boolean;
};

const initialSelection: SelectionState = {
  selectedEntityType: null,
  selectedIds: [],
  overlayTargets: []
};

const initialDraft: InteractionDraftState = {
  boxSelection: null,
  polygonPointIds: []
};

const initialState: InteractionState = {
  entityFind: null,
  actorLocate: null,
  namePreview: null,
  editingRuler: null, rulerPropertiesId: null, rulerAppearancePreview: null, rulerOptions: DEFAULT_RULER_OPTIONS, rulerDraft: null,
  gridAppearancePreview: null, gridPreview: null, gridCalibrationActive: false, gridCalibrationPoints: [], gridCalibrationMode: 'simple', gridCalibrationType: 'square',
  audioPaintBrush: null,
  actorPaintBrush: false,
  actorTool: {
    clipboardActorId: null,
    layoutGroup: 'hero',
    shape: 'circle',
    size: 'medium',
    targetZoneId: null
  },
  audioTool: { encounterCueType: 'track' },
  activeToolId: 'zone',
  touchMultiSelect: false,
  dragActionPreview: null,
  edgeTool: DEFAULT_EDGE_PRESET,
  selection: initialSelection,
  initiativeEntrySelectionId: null,
  draft: initialDraft,
  contextualActionRequest: null,
  zoneOpacityPreview: null,
  zoneColorPreview: null,
  zonePaintBrush: null,
  blockedZoneLayouts: {},
  cellTracerActive: false,
  zoneShapeMode: 'rectangle'
};

function unique(ids: string[]): string[] {
  return Array.from(new Set(ids));
}

function replaceSelectedIds(
  state: InteractionState,
  entityType: SelectableEntityType,
  ids: string[],
  requestedIds: string[]
) {
  if (requestedIds.length) state.entityFind = null;
  const selectedEntityType = ids.length > 0 ? entityType : null;
  state.initiativeEntrySelectionId = null;
  state.selection.selectedEntityType = selectedEntityType;
  const previous = state.selection.selectedIds;
  // A drag can reselect the current actor. Keep selection subscribers idle.
  if (previous.length !== ids.length || ids.some((id, index) => previous[index] !== id)) {
    state.selection.selectedIds = ids;
  }
  if (state.audioPaintBrush && state.audioPaintBrush.entityType !== selectedEntityType) {
    state.audioPaintBrush = null;
  }
}

function selectIds(
  state: InteractionState,
  entityType: SelectableEntityType,
  ids: string[],
  additive: boolean
) {
  if (!canToolSelectEntityType(state.activeToolId, entityType)) {
    return;
  }

  const nextIds =
    additive && state.selection.selectedEntityType === entityType
      ? unique([...state.selection.selectedIds, ...ids])
      : unique(ids);

  replaceSelectedIds(state, entityType, nextIds, ids);
}

export const interactionSlice = createSlice({
  name: 'interaction',
  initialState,
  reducers: {
    ...rulerReducers,
    ...namePreviewReducers,
    setGridAppearancePreview(state, { payload }: PayloadAction<Pick<GridConfiguration, 'color' | 'opacity'> | null>) { state.gridAppearancePreview = payload; },
    setGridPreview(state, { payload }: PayloadAction<GridConfiguration | null>) { state.gridPreview = payload; },
    startGridCalibration: {
      prepare(type: GridConfiguration['type'] = 'square') { return { payload: type }; },
      reducer(state, { payload }: PayloadAction<GridConfiguration['type']>) { state.gridAppearancePreview = null; state.gridCalibrationActive = true; state.gridCalibrationPoints = []; state.gridPreview = null; state.gridCalibrationMode = 'simple'; state.gridCalibrationType = payload; }
    },
    setGridCalibrationMode(state, { payload }: PayloadAction<'simple' | 'quadrants' | 'detect'>) { state.gridCalibrationMode = payload; state.gridCalibrationPoints = []; state.gridPreview = null; },
    setGridCalibrationType(state, { payload }: PayloadAction<GridConfiguration['type']>) { state.gridCalibrationType = payload; state.gridCalibrationPoints = []; state.gridPreview = null; },
    addGridCalibrationPoint(state, { payload }: PayloadAction<import('@core/layout/types').LayoutPoint>) {
      if (state.gridCalibrationActive && state.gridCalibrationPoints.length < (state.gridCalibrationMode === 'detect' ? 0 : calibrationVertexCount(state.gridCalibrationType) * (state.gridCalibrationMode === 'quadrants' ? 4 : 1))) state.gridCalibrationPoints.push(payload);
    },
    removeGridCalibrationPoint(state) { if (state.gridCalibrationActive) state.gridCalibrationPoints.pop(); },
    cancelGridEditing(state) { state.gridPreview = null; state.gridCalibrationActive = false; state.gridCalibrationPoints = []; },
    setActiveTool(state, { payload }: PayloadAction<ToolId>) {
      state.activeToolId = payload;
      state.namePreview = null; state.rulerPropertiesId = null; state.rulerAppearancePreview = null;
      state.rulerDraft = null; state.editingRuler = null;
      state.gridAppearancePreview = null;
      state.gridPreview = null; state.gridCalibrationActive = false; state.gridCalibrationPoints = [];
      state.dragActionPreview = null;
      state.draft = initialDraft;
      state.contextualActionRequest = null;
      state.audioPaintBrush = null;
      state.actorPaintBrush = false;
      state.zonePaintBrush = null;
      state.zoneOpacityPreview = null;
      state.zoneColorPreview = null;
      state.actorTool.targetZoneId = null;

      if (
        state.selection.selectedEntityType &&
        !canToolSelectEntityType(payload, state.selection.selectedEntityType)
      ) {
        state.selection = initialSelection;
      }
    },
    setAudioCueType(state, { payload }: PayloadAction<AudioCueTypeChoice>) {
      if (getAudioScope(state.selection) === 'encounter') state.audioTool.encounterCueType = payload;
    },
    resetAudioCueType(state) {
      state.audioTool.encounterCueType = initialState.audioTool.encounterCueType;
    },
    setTouchMultiSelect(state, { payload }: PayloadAction<boolean>) {
      state.touchMultiSelect = payload;
    },
    toggleTouchMultiSelect(state) {
      state.touchMultiSelect = !state.touchMultiSelect;
    },
    clearInteractionDraft(state) {
      state.namePreview = null;
      state.rulerAppearancePreview = null;
      state.rulerDraft = null; state.editingRuler = null;
      state.draft = initialDraft;
      state.dragActionPreview = null;
      state.contextualActionRequest = null;
      state.audioPaintBrush = null;
      state.actorPaintBrush = false;
      state.zonePaintBrush = null;
      state.actorTool.targetZoneId = null;
    },
    setActorToolLayoutGroup(state, { payload }: PayloadAction<ActorLayoutGroup>) {
      state.actorTool.layoutGroup = payload;
    },
    setActorToolSize(state, { payload }: PayloadAction<ActorSize>) {
      state.actorTool.size = payload;
    },
    setActorToolShape(state, { payload }: PayloadAction<ActorShape>) {
      state.actorTool.shape = payload;
    },
    setActorToolTargetZone(state, { payload }: PayloadAction<string | null>) {
      state.actorTool.targetZoneId = payload;
    },
    setActorClipboardActor(state, { payload }: PayloadAction<string | null>) {
      state.actorTool.clipboardActorId = payload;
    },
    setCellTracerActive(state, { payload }: PayloadAction<boolean>) { state.cellTracerActive = payload; },
    setZoneShapeMode(state, { payload }: PayloadAction<ZoneShape>) {
      state.cellTracerActive = false;
      state.zoneShapeMode = payload;
      state.draft.polygonPointIds = [];
    },
    setEdgeDirectionality(state, { payload }: PayloadAction<EdgeDirectionality>) {
      state.edgeTool.directionality = payload;
    },
    setEdgeVisibilityRule(state, { payload }: PayloadAction<EdgeVisibilityRule>) {
      state.edgeTool.visibilityRule = payload;
    },
    setEdgeShape(state, { payload }: PayloadAction<EdgeShape>) {
      state.edgeTool.shape = payload;
    },
    toggleEdgeMovementRule(state, { payload }: PayloadAction<EdgeMovementRule>) {
      state.edgeTool.movementRules = state.edgeTool.movementRules.includes(payload)
        ? state.edgeTool.movementRules.filter((rule) => rule !== payload)
        : [...state.edgeTool.movementRules, payload];
    },
    resetEdgePreset(state) {
      state.edgeTool = DEFAULT_EDGE_PRESET;
    },
    setZoneColorPreview(state, { payload }: PayloadAction<ZoneColorPreview>) {
      state.zoneColorPreview = payload;
    },
    clearZoneColorPreview(state, { payload }: PayloadAction<{ zoneId: string; color?: string }>) {
      if (state.zoneColorPreview?.zoneId === payload.zoneId &&
        (payload.color === undefined || state.zoneColorPreview.color === payload.color)) state.zoneColorPreview = null;
    },
    setZoneOpacityPreview(
      state,
      { payload }: PayloadAction<ZoneOpacityPreview>
    ) {
      state.zoneOpacityPreview = payload;
    },
    clearZoneOpacityPreview(state) {
      state.zoneOpacityPreview = null;
    },
    toggleZonePaintBrush(
      state,
      { payload }: PayloadAction<ZonePaintBrushState>
    ) {
      state.zonePaintBrush = state.zonePaintBrush ? null : payload;
    },
    clearZonePaintBrush(state) {
      state.zonePaintBrush = null;
    },
    toggleAudioPaintBrush(state, { payload }: PayloadAction<NonNullable<InteractionState["audioPaintBrush"]>>) {
      state.audioPaintBrush = state.audioPaintBrush ? null : payload;
    },
    clearAudioPaintBrush(state) { state.audioPaintBrush = null; },
    toggleActorPaintBrush(state) {
      state.actorPaintBrush = !state.actorPaintBrush;
    },
    clearActorPaintBrush(state) {
      state.actorPaintBrush = false;
    },
    selectEntity(state, { payload }: PayloadAction<SelectEntityPayload>) {
      if (!canToolSelectEntityType(state.activeToolId, payload.entityType)) {
        return;
      }
      state.namePreview = null; state.rulerPropertiesId = null; state.rulerAppearancePreview = null;
      state.zoneOpacityPreview = null;
      state.zoneColorPreview = null;

      if (!payload.toggle) {
        selectIds(state, payload.entityType, payload.ids, false);
        return;
      }

      if (state.selection.selectedEntityType !== payload.entityType) {
        selectIds(state, payload.entityType, payload.ids, false);
        return;
      }

      const idsToToggle = new Set(payload.ids);
      const retainedIds = state.selection.selectedIds.filter(
        (id) => !idsToToggle.has(id)
      );
      const idsToAdd = payload.ids.filter(
        (id) => !state.selection.selectedIds.includes(id)
      );
      const nextIds = [...retainedIds, ...idsToAdd];

      replaceSelectedIds(state, payload.entityType, nextIds, idsToAdd);
    },
    clearSelection(state) {
      state.namePreview = null; state.rulerPropertiesId = null; state.rulerAppearancePreview = null;
      state.selection = initialSelection;
      state.initiativeEntrySelectionId = null;
      state.audioPaintBrush = null;
      state.contextualActionRequest = null;
      state.zoneOpacityPreview = null;
      state.zoneColorPreview = null;
    },
    selectInitiativeEntry(state, { payload }: PayloadAction<string>) {
      state.selection = initialSelection;
      state.namePreview = null;
      state.rulerPropertiesId = null;
      state.rulerAppearancePreview = null;
      state.audioPaintBrush = null;
      state.contextualActionRequest = null;
      state.zoneOpacityPreview = null;
      state.zoneColorPreview = null;
      state.initiativeEntrySelectionId = payload;
    },
    setDragActionPreview(
      state,
      { payload }: PayloadAction<InteractionState['dragActionPreview']>
    ) {
      state.dragActionPreview = payload;
    },
    requestContextualAction(
      state,
      {
        payload
      }: PayloadAction<Pick<ContextualActionRequest, 'entityId' | 'entityType'>>
    ) {
      if (!canToolSelectEntityType(state.activeToolId, payload.entityType)) {
        return;
      }

      state.contextualActionRequest = {
        ...payload,
        toolId: state.activeToolId
      };
    },
    startBoxSelection(
      state,
      { payload }: PayloadAction<BoxSelection['start']>
    ) {
      state.draft.boxSelection = {
        start: payload,
        current: payload
      };
    },
    updateBoxSelection(
      state,
      { payload }: PayloadAction<BoxSelection['current']>
    ) {
      if (!state.draft.boxSelection) {
        return;
      }

      state.draft.boxSelection.current = payload;
    },
    finishBoxSelection(
      state,
      { payload }: PayloadAction<FinishBoxSelectionPayload>
    ) {
      selectIds(
        state,
        payload.entityType,
        payload.ids,
        payload.additive ?? false
      );
      state.draft.boxSelection = null;
    },
    setPolygonDraftPointIds(state, { payload }: PayloadAction<string[]>) {
      state.draft.polygonPointIds = payload;
    },
    reconcileInteractionReferences(state, { payload }: PayloadAction<EncounterState>) {
      reconcileReferences(state, payload);
      reconcileZoneLayoutBlocks(state.blockedZoneLayouts, payload);
    },
    recordBlockedZoneLayout(state, { payload }: PayloadAction<{ zoneId: string; inputs: string; choice: ZoneLayoutChoice }>) {
      const { zoneId, inputs, choice } = payload;
      const block = state.blockedZoneLayouts[zoneId];
      if (block?.inputs !== inputs) state.blockedZoneLayouts[zoneId] = { inputs, choices: [choice] };
      else if (!block.choices.includes(choice)) block.choices.push(choice);
    },
    setEntityFind(state, { payload }: PayloadAction<InteractionState["entityFind"]>) {
      state.entityFind = payload;
    },
    setEntityFindPreview(state, { payload }: PayloadAction<Partial<Pick<EntityFindState, "activeIndex" | "hovered" | "focused">>>) {
      if (state.entityFind && !state.entityFind.selected) Object.assign(state.entityFind, payload);
    },
    setActorLocate(state, { payload }: PayloadAction<InteractionState["actorLocate"]>) {
      state.actorLocate = payload;
    },
    resetInteractionState() {
      return initialState;
    }
  },
  extraReducers: builder => {
    builder.addCase(commitEncounterChange, (state, { payload }) => {
      reconcileZoneLayoutBlocks(state.blockedZoneLayouts, payload.nextEncounter);
      if (state.initiativeEntrySelectionId && !getInitiativeEntry(payload.nextEncounter, state.initiativeEntrySelectionId)) {
        state.initiativeEntrySelectionId = null;
      }
    });
    builder.addCase(loadEncounterState, state => { state.namePreview = null; state.audioPaintBrush = null; state.initiativeEntrySelectionId = null; state.actorLocate = null; state.entityFind = null; state.blockedZoneLayouts = {}; });
    builder.addCase(resetEncounterState, state => { state.namePreview = null; state.audioPaintBrush = null; state.initiativeEntrySelectionId = null; state.actorLocate = null; state.entityFind = null; state.blockedZoneLayouts = {}; });
  }
});

export const {
  recordBlockedZoneLayout,
  setEntityFind, setEntityFindPreview, setActorLocate, setNamePreview, clearNamePreview,
  setRulerPropertiesTarget, setRulerAppearancePreview, patchEditingRuler, setRulerOptions, setRulerDraft, startRulerDraft, setEditingRuler, updateRulerPoint, removeRulerPoint,
  reconcileInteractionReferences,
  setGridAppearancePreview, setGridPreview, startGridCalibration, setGridCalibrationMode, setGridCalibrationType, addGridCalibrationPoint, removeGridCalibrationPoint, cancelGridEditing,
  clearActorPaintBrush,
  setAudioCueType,
  resetAudioCueType,
  setActorClipboardActor,
  setActorToolLayoutGroup,
  setActorToolShape,
  setActorToolSize,
  setActorToolTargetZone,
  clearZonePaintBrush,
  clearZoneOpacityPreview,
  clearZoneColorPreview,
  setZoneColorPreview,
  clearInteractionDraft,
  clearSelection,
  finishBoxSelection,
  requestContextualAction,
  resetInteractionState,
  selectEntity,
  selectInitiativeEntry,
  setActiveTool,
  setTouchMultiSelect,
  setDragActionPreview,
  setEdgeDirectionality,
  setEdgeShape,
  setEdgeVisibilityRule,
  setZoneOpacityPreview,
  setPolygonDraftPointIds,
  setCellTracerActive,
  setZoneShapeMode,
  resetEdgePreset,
  toggleEdgeMovementRule,
  toggleZonePaintBrush,
  toggleActorPaintBrush,
  toggleAudioPaintBrush,
  clearAudioPaintBrush,
  toggleTouchMultiSelect,
  startBoxSelection,
  updateBoxSelection
} = interactionSlice.actions;

export default interactionSlice.reducer;

export { lockRulerDraft, editLockedRuler, updateLockedRuler, convertLockedRuler, deleteLockedRuler, clearRulers } from "./rulerCommands";
