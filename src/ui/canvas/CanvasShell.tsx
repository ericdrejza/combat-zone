import { RollableTargetingActions } from "@ui/dice/RollableTargetingActions";
import { useRollableTargeting } from "@ui/dice/RollableTargetingProvider";
import { RollResolutionHost } from "@ui/dice/RollResolutionHost";
import { DiceTray } from "@ui/dice/DiceTray";
import { useGrabbingCursor } from "@hooks/useGrabbingCursor";
import { CanvasActorDragVisual } from "./CanvasActorDragVisual";
import { ActorSurfaceProvider } from './actors/ActorSurfaceProvider';
import { RulerLockButton } from './ruler/RulerLockButton';
import { EncounterHistoryControls } from "@ui/history/EncounterHistoryControls";
import { useEncounterOperation } from "@ui/history/useEncounterOperation";
import { useGridMapPreview } from './grid/useGridMapPreview';
import { GridCalibrationOverlay } from './grid/GridCalibrationOverlay';
import { useActorKeyboardMovement } from "./actors/useActorKeyboardMovement";
import { ActorHealthKeyboard } from "./actors/ActorHealthKeyboard";
import { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import type { LayoutPoint } from "@core/layout/types";
import { useHeldKeybind } from "@hooks/useHeldKeybind";
import { useCompactLayout } from "@hooks/useCompactLayout";
import { useMobileControls } from "@hooks/useMobileControls";
import { deleteSelectedEntities } from "@interaction/selection/deleteSelectedEntities";
import type { AppDispatch, RootState } from "@store/store";
import { useInterfacePreferences } from "@ui/interface_preferences/InterfacePreferenceProvider";
import { ZonelessActorPanel } from "../panels/zoneless_actors/ZonelessActorPanel";
import { closeZoneShapeMenu } from "../toolbar/events";
import { CanvasDragOverlay } from "./CanvasDragOverlay";
import { EntityFindBar } from "./locator/EntityFindBar";
import { CanvasToolStatusBadge } from "./CanvasToolStatusBadge";
import { CompactEngagementActionButtons } from "./CompactEngagementActionButtons";
import { CompactSelectionDeleteButton } from "./CompactSelectionDeleteButton";
import { getCanvasNavigationSize, getEncounterCanvasClip } from "@core/encounter/canvasCrop";
import { CanvasWorkspace } from "./CanvasWorkspace";
import { CanvasTransferPreview } from "./CanvasTransferPreview";
import { CanvasViewport } from "./CanvasViewport";
import { getTextColorForLuminance } from "./canvasLuminance";
import type {
  PendingZoneReshape,
  ActorDragState,
  EdgeDragState,
  ShapeDraftState,
  VertexDragState,
  ZoneDragState
} from "./canvasInteractionTypes";
import { useEngagementDrag } from './engagements/useEngagementDrag';
import { type LocalBoxSelectionState } from "./zones/zoneGeometry";
import { useAudioPaintBrush } from "@ui/audio/useAudioPaintBrush";
import { useActorPaintBrush } from "./actors/useActorPaintBrush";
import { useCanvasDropHandlers } from "./handlers/useCanvasDropHandlers";
import { useCanvasInteractionHandlers } from "./handlers/useCanvasInteractionHandlers";
import { useCanvasKeyboard } from "./useCanvasKeyboard";
import {
  useCanvasBackgroundLuminance,
  usePolygonDraftBackgroundLuminance
} from "./useCanvasLuminance";
import { useDragActionPreview } from './useDragActionPreview';
import { getCanvasStatus } from "./canvasStatus";
import { useActorReturnCompletion } from "./useActorReturnCompletion";
import { useZoneActorTranslation } from "./useZoneActorTranslation";
import { useColorSampler } from './color_sampler/ColorSamplerProvider';
import { useActorRenderPlacements } from "./actors/useActorRenderPlacements";
import { useZoneGestureActorPlacements } from './actors/useZoneGestureActorPlacements';
import { useCompactCanvasTransfer } from "./useCompactCanvasTransfer";
import { useAudioCanvasTransfer } from "./useAudioCanvasTransfer";
import { AudioTransferPreview } from "./AudioTransferPreview";
import { TOUCH_NAVIGATION_START_EVENT } from "./useCanvasTouchGestures";
import { TouchSelectionToggle } from "@ui/toolbar/TouchSelectionToggle";
import { useKeybinds } from "@ui/keybinds";
import {
  CompactPanelLauncher,
  type CompactPanelLauncherProps
} from "@ui/panels/CompactPanelLauncher";
import type { CompactPanelDefinition } from "@ui/panels/compactPanelMetadata";

type CanvasShellProps = {
  zonelessVisible?: boolean;
  compactPanels?: readonly CompactPanelDefinition[];
  renderCompactPanelContent?: CompactPanelLauncherProps["renderPanelContent"];
  renderCompactPanelHeaderActions?: CompactPanelLauncherProps["renderPanelHeaderActions"];
};

export function CanvasShell({
  zonelessVisible = true,
  compactPanels,
  renderCompactPanelContent,
  renderCompactPanelHeaderActions
}: CanvasShellProps) {
  const dispatch = useDispatch<AppDispatch>();
  const locatingCanvasActor = useSelector((state: RootState) => !!state.interaction.actorLocate && !state.interaction.actorLocate.zoneless);
  const colorSampler = useColorSampler();
  const {
    zoneColorDefaults,
    zoneOpacityDefault,
    zoneShowBorderDefault
  } = useInterfacePreferences();
  const encounter = useSelector((state: RootState) => state.encounter.present);
  const library = useSelector((state: RootState) => state.library);
  const activeToolId = useSelector(
    (state: RootState) => state.interaction.activeToolId
  );
  const actorTool = useSelector((state: RootState) => state.interaction.actorTool);
  const edgeTool = useSelector((state: RootState) => state.interaction.edgeTool);
  const actorPaintBrush = useSelector(
    (state: RootState) => state.interaction.actorPaintBrush
  );
  const zoneShapeMode = useSelector(
    (state: RootState) => state.interaction.zoneShapeMode
  );
  const { bindings } = useKeybinds();
  const zonePaintBrush = useSelector(
    (state: RootState) => state.interaction.zonePaintBrush
  );
  const zoneOpacityPreview = useSelector(
    (state: RootState) => state.interaction.zoneOpacityPreview
  );
  const selection = useSelector((state: RootState) => state.interaction.selection);
  const touchMultiSelect = useSelector(
    (state: RootState) => state.interaction.touchMultiSelect
  );
  const compactLayout = useCompactLayout();
  const touchControls = useMobileControls(false);
  const showMobileControls = compactLayout || touchControls;
  const targeting = useRollableTargeting()?.draft;
  const showTouchTargetingActions = touchControls && Boolean(targeting);
  const [actorDrag, setActorDrag] = useState<ActorDragState | null>(null);
  const [edgeDrag, setEdgeDrag] = useState<EdgeDragState | null>(null);
  const [hoveredActorId, setHoveredActorId] = useState<string | null>(null);
  const [zoneDraftPoints, setZoneDraftPoints] = useState<LayoutPoint[]>([]);
  const [shapeDraft, setShapeDraft] = useState<ShapeDraftState | null>(null);
  const [vertexDrag, setVertexDrag] = useState<VertexDragState | null>(null);
  const [zoneDrag, setZoneDrag] = useState<ZoneDragState | null>(null);
  const [boxSelection, setBoxSelection] = useState<LocalBoxSelectionState | null>(
    null
  );
  const [canvasShellElement, setCanvasShellElement] =
    useState<HTMLElement | null>(null);
  const canvasRef = useRef<SVGSVGElement | null>(null);
  const suppressNextCanvasClickRef = useRef(false);
  const zoneGestureRevisionRef = useRef(0);
  const pendingZoneReshapeRef = useRef<PendingZoneReshape | null>(null);
  const suppressNextCanvasClickUnconditionallyRef = useRef(false);
  const suppressNextCanvasClickPointRef = useRef<LayoutPoint | null>(null);
  const suppressNextEntityClickRef = useRef<string | null>(null);
  const cancelZoneRotation = useCallback(() => { ++zoneGestureRevisionRef.current; setVertexDrag(null); }, []);
  const showFactionOutlinesKeyDown = useHeldKeybind(
    bindings["actor.showFactionOutlines"]
  );
  const compactTransferPreview = useCompactCanvasTransfer({
    activeToolId,
    actorTool,
    canvasRef,
    dispatch,
    encounter,
    library
  });
  const gridCalibrationActive = useSelector((state: RootState) => state.interaction.gridCalibrationActive);
  const renderEncounter = useGridMapPreview(encounter);
  const backgroundImage = renderEncounter.backgroundImage;
  const { placements, refreshPlacements } =
    useActorRenderPlacements(renderEncounter);
  const actorRenderPlacements = useZoneGestureActorPlacements(renderEncounter, placements, zoneDrag, vertexDrag);
  const {
    engagementDrag,
    handleEngagementDrag,
    handleEngagementDragEnd,
    handleEngagementDragReturnComplete,
    handleEngagementDragStart,
    handleEngagementSelect
  } = useEngagementDrag(dispatch, encounter, actorRenderPlacements);
  useDragActionPreview(dispatch, encounter, actorDrag, engagementDrag);
  const zoneActorTranslation = useZoneActorTranslation(encounter, zoneDrag, vertexDrag);
  const backgroundGridClip = getEncounterCanvasClip(renderEncounter);
  const backgroundLuminance = useCanvasBackgroundLuminance(
    backgroundImage,
    renderEncounter.zones,
    renderEncounter.canvasSize,
    backgroundGridClip?.mediaPath
  );
  const keyboardMovement = useActorKeyboardMovement(backgroundLuminance.byZoneId);
  const polygonDraftBackgroundLuminance = usePolygonDraftBackgroundLuminance(
    backgroundImage,
    zoneDraftPoints,
    renderEncounter.canvasSize,
    backgroundGridClip?.mediaPath
  );

  useEffect(() => {
    const cancelEditingForTouchNavigation = () => {
      setActorDrag(null);
      setBoxSelection(null);
      setEdgeDrag(null);
      setShapeDraft(null);
      setVertexDrag(null);
      setZoneDrag(null);
      setZoneDraftPoints([]);
      suppressNextCanvasClickUnconditionallyRef.current = true;
    };
    window.addEventListener(
      TOUCH_NAVIGATION_START_EVENT,
      cancelEditingForTouchNavigation
    );
    return () =>
      window.removeEventListener(
        TOUCH_NAVIGATION_START_EVENT,
        cancelEditingForTouchNavigation
      );
  }, []);

  useCanvasKeyboard({
    activeToolId,
    actorPaintBrush,
    actorTool,
    clearShapeDraft: () => setShapeDraft(null),
    clearZoneDraftPoints: () => setZoneDraftPoints([]),
    closeZoneShapeMenu,
    dispatch,
    encounter,
    selection,
    zonePaintBrush
  });

  useAudioPaintBrush();

  useActorPaintBrush({
    actorPaintBrush,
    actorTool,
    dispatch,
    encounter,
    selection
  });

  const {
    getDisplayedPolygon,
    handleCanvasClick,
    handleCanvasContextMenu,
    handleCanvasDoubleClick,
    handleCanvasMouseDown,
    handleCanvasMouseMove,
    handleCanvasMouseUp,
    handleActorDrag,
    handleActorDragEnd,
    handleActorDragStart,
    handleResizeHandleDrag,
    handleResizeHandleDragEnd,
    handleResizeHandleMouseDown,
  } = useCanvasInteractionHandlers({
    activeToolId,
    actorDrag,
    actorRenderPlacements,
    actorPaintBrush,
    actorTool,
    boxSelection,
    canvasRef,
    dispatch,
    encounter,
    edgeDrag,
    edgeTool,
    selection,
    setActorDrag,
    setBoxSelection,
    setEdgeDrag,
    setShapeDraft,
    setVertexDrag,
    setZoneDraftPoints,
    setZoneDrag,
    shapeDraft,
    suppressNextCanvasClickPointRef,
    zoneGestureRevisionRef,
    pendingZoneReshapeRef,
    suppressNextCanvasClickRef,
    suppressNextCanvasClickUnconditionallyRef,
    suppressNextEntityClickRef,
    vertexDrag,
    zoneDraftPoints,
    zoneDrag,
    zonePaintBrush,
    zoneColorDefaults,
    zoneOpacityDefault,
    zoneShowBorderDefault,
    zoneShapeMode,
    touchMultiSelect
  });

  const {
    cancelPendingAudioDrop,
    choosePendingAudioGroup,
    handleActorCreationDragOverZoneless,
    handleActorCreationDropToZoneless,
    handleAudioDrop,
    handleCanvasDragOver,
    handleCanvasDrop,
    pendingAudioDrop,
    audioDestinationDialog
  } = useCanvasDropHandlers({
    activeToolId,
    actorTool,
    dispatch,
    encounter,
    library
  });
  const audioTransfer = useAudioCanvasTransfer({
    enabled: activeToolId === "audio",
    canvasRef,
    encounter,
    library: library.sections.audio,
    onDrop: handleAudioDrop
  });

  useGrabbingCursor(
    actorDrag?.phase === "dragging" || zoneDrag?.phase === "dragging" ||
      engagementDrag?.phase === "dragging" || Boolean(compactTransferPreview || audioTransfer.preview),
    canvasShellElement?.ownerDocument
  );
  useEncounterOperation(Boolean(actorDrag?.phase === "dragging" || actorDrag?.phase === "validating" || edgeDrag || zoneDrag?.phase === "dragging" || vertexDrag || shapeDraft || boxSelection || zoneDraftPoints.length || engagementDrag?.phase === "dragging" || compactTransferPreview || gridCalibrationActive || pendingAudioDrop));

  const polygonDraftColor = getTextColorForLuminance(
    polygonDraftBackgroundLuminance
  );
  const showFactionOutlines =
    showFactionOutlinesKeyDown &&
    (activeToolId === "actor" || activeToolId === "select");
  const canvasStatus = getCanvasStatus(encounter, selection, hoveredActorId);
  const isDraggingCanvasEntity = Boolean(
    actorDrag?.phase === "dragging" ||
      zoneDrag?.phase === "dragging" ||
      vertexDrag
  );

  const { handleActorReturnComplete, resetActorReturnCompletion } =
    useActorReturnCompletion(actorDrag, () => setActorDrag(null));

  const isZoneEditing = activeToolId === "zone" && Boolean(shapeDraft || zoneDraftPoints.length || vertexDrag || zoneDrag);
  const zonelessOnCanvas = !compactLayout && zonelessVisible && !isZoneEditing;
  const panelLauncherVisible = compactLayout && !locatingCanvasActor && compactPanels?.length !== 0;
  const centerTouchTargetingActions = showTouchTargetingActions && (panelLauncherVisible || zonelessOnCanvas);

  return (
    <ActorSurfaceProvider readBackground={backgroundLuminance.readBackgroundPixel}>
    <section
      aria-label="Encounter canvas"
      data-sampler={colorSampler.session?.kind}
      className={`${colorSampler.session ? 'canvas-color-sampler ' : ''}relative min-h-0 overflow-hidden rounded-3xl border border-canvas-line bg-canvas-panel shadow-sm ${
        isDraggingCanvasEntity ? "select-none" : ""
      }`}
      ref={setCanvasShellElement}
      role="main"
    >
      <RollResolutionHost />
      <DiceTray />
      <CanvasViewport canvasSize={getCanvasNavigationSize(renderEncounter)}>
        <CanvasWorkspace
          rotationPreview={vertexDrag && (vertexDrag.rotation ?? vertexDrag.editingRotation) !== undefined
            ? { zoneId: vertexDrag.zoneId, rotation: (vertexDrag.rotation ?? vertexDrag.editingRotation)!, active: vertexDrag.rotation !== undefined && vertexDrag.phase !== "validating" }
            : zoneDrag?.rotation === undefined ? undefined : { zoneId: zoneDrag.zoneId, rotation: zoneDrag.rotation, active: false }}
          onZoneRotationCancel={cancelZoneRotation}
          keyboardOverlay={keyboardMovement.overlay}
        activeToolId={activeToolId}
        actorDrag={actorDrag}
        actorRenderPlacements={actorRenderPlacements}
        zoneActorTranslation={zoneActorTranslation}
        zoneOpacityPreview={zoneOpacityPreview}
        actorTargetZoneId={actorTool.targetZoneId}
        engagementDrag={engagementDrag}
        backgroundImage={backgroundImage}
        backgroundGridClip={backgroundGridClip}
        backgroundLuminanceByZoneId={backgroundLuminance.byZoneId}
        boxSelection={boxSelection}
        canvasBackgroundLuminance={backgroundLuminance.canvas}
        canvasRef={canvasRef}
        directManipulationZoneId={
          (vertexDrag?.phase === "dragging" ? vertexDrag.zoneId : null) ??
          (zoneDrag?.phase === "dragging" ? zoneDrag.zoneId : null)
        }
        encounter={renderEncounter}
        edgeDrag={edgeDrag}
        edgeTool={edgeTool}
        getDisplayedPolygon={renderEncounter === encounter ? getDisplayedPolygon : zone => zone.polygon}
        onActorDrag={handleActorDrag}
        onActorDragEnd={handleActorDragEnd}
        onActorDragStart={(actorId, point, event) => {
          resetActorReturnCompletion();
          handleActorDragStart(actorId, point, {
            ...event,
            touchMultiSelect
          });
        }}
        onActorIncomingPointCommitted={refreshPlacements}
        onActorReturnComplete={handleActorReturnComplete}
        onEngagementDrag={handleEngagementDrag}
        onEngagementDragEnd={handleEngagementDragEnd}
        onEngagementDragReturnComplete={handleEngagementDragReturnComplete}
        onEngagementDragStart={handleEngagementDragStart}
        onEngagementSelect={handleEngagementSelect}
        handleCanvasClick={handleCanvasClick}
        handleCanvasContextMenu={handleCanvasContextMenu}
        handleCanvasDoubleClick={handleCanvasDoubleClick}
        audioDropTarget={audioTransfer.target}
        handleCanvasDragOver={handleCanvasDragOver}
        handleCanvasDrop={handleCanvasDrop}
        handleCanvasMouseDown={handleCanvasMouseDown}
        handleCanvasMouseMove={handleCanvasMouseMove}
        handleCanvasMouseUp={handleCanvasMouseUp}
        handleResizeHandleMouseDown={handleResizeHandleMouseDown}
        onResizeHandleDrag={handleResizeHandleDrag}
        onResizeHandleDragEnd={handleResizeHandleDragEnd}
        onZoneMotionComplete={() => setZoneDrag(null)}
        onActorMouseEnter={setHoveredActorId}
        onActorMouseLeave={(actorId) =>
          setHoveredActorId((current) =>
            current === actorId ? null : current
          )
        }
        polygonDraftColor={polygonDraftColor}
        selection={selection}
        shapeDraft={shapeDraft}
        showFactionOutlines={showFactionOutlines}
        zoneDraftPoints={zoneDraftPoints}
        zoneShapeMode={zoneShapeMode}
        zoneDrag={zoneDrag}
        />
        {actorDrag ? (
          <CanvasDragOverlay
            actorDrag={actorDrag}
            actorRenderPlacements={actorRenderPlacements}
            canvasSize={encounter.canvasSize}
            encounter={encounter}
          />
        ) : null}
      </CanvasViewport>
      {gridCalibrationActive ? <GridCalibrationOverlay /> : null}
      {keyboardMovement.dialog}
      <ActorHealthKeyboard />
      <EntityFindBar />
      <div className={`pointer-events-none absolute flex h-[30%] items-start ${compactLayout ? "inset-x-3 top-3 gap-3" : "inset-x-4 top-4"}`}>
        {compactLayout ? <div className="pointer-events-auto relative z-30 shrink-0"><EncounterHistoryControls /></div> : null}
        <CanvasToolStatusBadge
          compact={compactLayout}
          movementSummary={keyboardMovement.summary}
          activeToolId={activeToolId}
          actorNames={canvasStatus.actorNames}
          edgeStatuses={canvasStatus.edgeStatuses}
          zoneStatuses={canvasStatus.zoneStatuses}
          zoneShapeMode={zoneShapeMode}
        />
      </div>
      {showMobileControls ? (
        <div className={`absolute bottom-3 left-2 right-2 items-end gap-2 ${centerTouchTargetingActions
          ? "grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"
          : "flex"}`}>
          <div className={`relative z-30 flex items-center gap-2 ${showTouchTargetingActions ? "min-w-0 flex-wrap" : "shrink-0"}`}>
            <RulerLockButton />
            <TouchSelectionToggle toolId={activeToolId} />
            <CompactSelectionDeleteButton
              activeToolId={activeToolId}
              inline
              onDelete={() => deleteSelectedEntities(dispatch, encounter, selection)}
              selection={selection}
            />
            {compactLayout ? <CompactEngagementActionButtons
              activeToolId={activeToolId}
              encounter={encounter}
              selection={selection}
            /> : null}
          </div>
          {showTouchTargetingActions ? (
            <div className={`relative z-30 flex min-w-max ${centerTouchTargetingActions ? "justify-center" : "ml-auto"}`}>
              <RollableTargetingActions touch />
            </div>
          ) : null}
          {!compactLayout ? (
            <div className={showTouchTargetingActions && !zonelessOnCanvas ? "hidden" : "relative z-30 flex min-w-0 flex-1 justify-center"}>
              <ZonelessActorPanel
                visible={zonelessVisible}
                isZoneEditing={isZoneEditing}
                canvasBackgroundLuminance={backgroundLuminance.canvas}
                isActorDragActive={Boolean(actorDrag?.hasMoved)}
                isInBottomRow
                onActorCreationDragOver={handleActorCreationDragOverZoneless}
                onActorCreationDrop={handleActorCreationDropToZoneless}
              />
            </div>
          ) : null}
          {compactLayout ? (
            <div className={showTouchTargetingActions && !panelLauncherVisible ? "hidden" : "relative z-50 ml-auto shrink-0"}>
              <CompactPanelLauncher
                inline
                suspended={locatingCanvasActor}
                overlayContainer={canvasShellElement}
                panels={compactPanels}
                renderPanelContent={renderCompactPanelContent}
                renderPanelHeaderActions={renderCompactPanelHeaderActions}
              />
            </div>
          ) : null}
        </div>
      ) : null}
      {!showMobileControls ? (
        <div className="absolute bottom-3 left-3 z-30"><RulerLockButton /></div>
      ) : null}
      {!compactLayout && !showMobileControls ? (
        <ZonelessActorPanel
          visible={zonelessVisible}
          isZoneEditing={isZoneEditing}
          canvasBackgroundLuminance={backgroundLuminance.canvas}
          isActorDragActive={Boolean(actorDrag?.hasMoved)}
          onActorCreationDragOver={handleActorCreationDragOverZoneless}
          onActorCreationDrop={handleActorCreationDropToZoneless}
        />
      ) : null}
      <CanvasActorDragVisual drag={actorDrag} placements={actorRenderPlacements} canvas={canvasRef.current}
        encounter={encounter} canvasLuminance={backgroundLuminance.canvas}
        zoneLuminance={backgroundLuminance.byZoneId} showFactionOutlines={showFactionOutlines} />
      {compactTransferPreview ? (
        <CanvasTransferPreview preview={compactTransferPreview} />
      ) : null}
      {audioTransfer.preview ? <AudioTransferPreview preview={audioTransfer.preview} /> : null}
      {audioDestinationDialog}
      {pendingAudioDrop ? (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/30 p-4" role="presentation">
          <div aria-label="Choose audio group" aria-modal="true" className="w-full max-w-sm space-y-4 rounded-2xl border border-canvas-line bg-canvas-panel p-5 shadow-xl" role="dialog">
            <div><h2 className="font-display text-lg font-semibold">Choose an audio group</h2><p className="mt-1 text-sm text-canvas-muted">This entity inherits multiple groups. Choose the destination.</p></div>
            <div className="space-y-2">{pendingAudioDrop.groupIds.map((groupId) => {
              const group = encounter.audioCueGroups.byId[groupId];
              const cueNames = encounter.audioCues.allIds.filter((id) => encounter.audioCues.byId[id].placement.type === 'group' && encounter.audioCues.byId[id].placement.groupId === groupId).map((id) => library.sections.audio.nodesById[encounter.audioCues.byId[id].libraryNodeId]?.name).filter(Boolean);
              return <button className="block w-full rounded-xl border border-canvas-line p-3 text-left" key={groupId} onClick={() => choosePendingAudioGroup(groupId)} type="button"><span className="block font-semibold">{group?.name ?? "Missing group"}</span><span className="block text-xs text-canvas-muted">{cueNames.join(", ") || "No cues"}</span></button>;
            })}</div>
            <div className="flex justify-end"><button className="rounded-full border border-canvas-line px-4 py-2 text-sm" onClick={cancelPendingAudioDrop} type="button">Cancel</button></div>
          </div>
        </div>
      ) : null}
    </section>
    </ActorSurfaceProvider>
  );
}
