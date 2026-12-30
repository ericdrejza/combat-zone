import { useRollableTargetingGestures } from "./handlers/useRollableTargetingGestures";
import type { CanvasWorkspaceProps } from './canvasWorkspaceTypes';
import { FocusLightLayer } from './focus/FocusLightLayer';
import { useFocusSurface } from './focus/useFocusSurface';
import { getCanvasCrop, pointFitsCanvasCrop } from '@core/encounter/canvasCrop';
import { CanvasCropLayer } from './CanvasCropLayer';
import { canvasFocusPoint } from './focus/focusCoordinates';
import { ActorSurfaceProvider, useActorBackgroundPixel } from './actors/ActorSurfaceProvider';
import { PlayerSceneSource, EditorSceneOnly } from '@ui/player_view/PlayerSceneSource';
import { useZoneColorPreview } from "./zones/useZoneColorPreview";
import { actorSurfaceZones } from './actors/actorSurfaceZones';
import { ActorMovementOverlay } from './actors/ActorMovementOverlay';
import { RulerOverlay } from './ruler/RulerOverlay';
import { useMemo, useState } from 'react';
import { useCanvasColorSampler } from './color_sampler/useCanvasColorSampler';
import { buildCellGraph, traceCellRoute } from '@core/movement/cellTracer';
import { CLOSE_DISTANCE } from './canvasConstants';
import { useCanvasPaintCursor } from './useCanvasPaintCursor';
import { nearestGridVertex, pointDistance } from '@core/movement/gridTopology';
import { readCanvasPreferences } from '@ui/canvas_preferences/canvasPreferenceStorage';
import { useDispatch, useSelector } from 'react-redux';
import { addGridCalibrationPoint, removeGridCalibrationPoint } from '@interaction/interactionState';
import { toSvgPoint } from './zones/zoneGeometry';
import { GridLayer } from './grid/GridLayer';
import { GridCalibrationMarkers } from './grid/GridCalibrationOverlay';
import { MotionConfig, motion } from "motion/react";

import type { LayoutPoint } from "@core/layout/types";
import { RENDER_LAYERS } from "@core/rendering/types";
import type { RootState } from "@store/store";
import { ActorLayer } from "./actors/ActorLayer";
import { EntityLocateOverlay } from "./locator/EntityLocateOverlay";
import { CanvasBackgroundLayer } from "./background/CanvasBackgroundLayer";
import { CanvasOverlays } from "./CanvasOverlays";
import { ZoneLayer } from "./zones/ZoneLayer";
import { EngagementTokenActorPreview } from './engagements/EngagementTokenActorPreview';
import { EngagementLayer } from './engagements/EngagementLayer';
import { EdgeLayer } from "./edges/EdgeLayer";
import { createCanvasMotionPointTransform } from "./canvasCoordinates";


export function CanvasWorkspace({
  rotationPreview, onZoneRotationCancel,
  keyboardOverlay,
  activeToolId,
  actorDrag,
  actorRenderPlacements,
  actorTargetZoneId,
  audioDropTarget,
  engagementDrag,
  backgroundImage,
  backgroundGridClip,
  backgroundLuminanceByZoneId,
  boxSelection,
  canvasBackgroundLuminance,
  canvasRef,
  directManipulationZoneId,
  encounter,
  edgeDrag,
  edgeTool,
  getDisplayedPolygon,
  onActorDrag,
  onActorDragEnd,
  onActorDragStart,
  onActorIncomingPointCommitted,
  onActorReturnComplete,
  onEngagementDrag,
  onEngagementDragEnd,
  onEngagementDragReturnComplete,
  onEngagementDragStart,
  onEngagementSelect,
  handleCanvasClick,
  handleCanvasContextMenu,
  handleCanvasDoubleClick,
  handleCanvasDragOver,
  handleCanvasDrop,
  handleCanvasMouseDown,
  handleCanvasMouseMove,
  handleCanvasMouseUp,
  handleResizeHandleMouseDown,
  onResizeHandleDrag,
  onResizeHandleDragEnd,
  onActorMouseEnter,
  onActorMouseLeave,
  polygonDraftColor,
  selection,
  shapeDraft,
  showFactionOutlines,
  zoneDraftPoints,
  zoneOpacityPreview,
  zoneShapeMode,
  zoneActorTranslation,
  zoneDrag,
  onZoneMotionComplete
}: CanvasWorkspaceProps) {
  const readBackground = useActorBackgroundPixel();
  const appearanceEncounter = useZoneColorPreview(encounter);
  // Snapped polygons can differ from stored geometry for the entire drag.
  // Keep those references stable while only the actor pointer changes.
  const surfaceZones = useMemo(
    () => actorSurfaceZones(appearanceEncounter.zones, getDisplayedPolygon, zoneDrag, zoneOpacityPreview),
    [appearanceEncounter.zones, getDisplayedPolygon, zoneDrag, zoneOpacityPreview]
  );
  const paintCursorClass = useCanvasPaintCursor();
  const colorSampler = useCanvasColorSampler(encounter, backgroundGridClip?.mediaPath);
  const dispatch = useDispatch();
  const namePreview = useSelector((state: RootState) => state.interaction.namePreview);
  const tracing = useSelector((state: RootState) => state.interaction.cellTracerActive);
  const [rulerHitTarget, setRulerHitTarget] = useState<SVGGElement | null>(null);
  const [tracerPointer, setTracerPointer] = useState<LayoutPoint | null>(null);
  const tracerGraph = useMemo(() => tracing ? buildCellGraph(encounter) : undefined, [tracing, encounter.grid, encounter.canvasSize]);
  const tracerTarget = tracerPointer ? nearestGridVertex(encounter, tracerPointer) : null;
  const closingTracer = !!tracerTarget && zoneDraftPoints.length >= 3 && pointDistance(tracerTarget, zoneDraftPoints[0]) <= CLOSE_DISTANCE;
  const tracerPreview = tracing && tracerTarget && zoneDraftPoints.length && tracerGraph ? traceCellRoute(encounter, zoneDraftPoints[zoneDraftPoints.length - 1], closingTracer ? zoneDraftPoints[0] : tracerTarget, zoneDraftPoints, readCanvasPreferences().tracerInvalidRoute, closingTracer, tracerGraph) : null;
  const calibrating = useSelector((state: RootState) => state.interaction.gridCalibrationActive);
  // Changing this callback invalidates Motion context for every canvas element.
  // The transform reads the current SVG geometry through the ref when invoked.
  const transformPagePoint = useMemo(() => createCanvasMotionPointTransform(canvasRef), [canvasRef]);
  const crop = getCanvasCrop(encounter);
  const navigationSize = crop?.size ?? encounter.canvasSize;
  function allowsPoint(point: LayoutPoint) {
    return crop === undefined || (crop !== null && pointFitsCanvasCrop(point, crop));
  }
  function rejectClippedEvent(event: {
    clientX: number; clientY: number; currentTarget: SVGSVGElement; preventDefault: () => void; stopPropagation: () => void;
  }) {
    if (crop === undefined || allowsPoint(toSvgPoint(event, event.currentTarget))) return false;
    event.preventDefault();
    event.stopPropagation();
    return true;
  }
  const targeting = useRollableTargetingGestures(actorRenderPlacements, zoneActorTranslation, allowsPoint);
  useFocusSurface(canvasRef, (point, element) => {
    const mapped = canvasFocusPoint(point, element);
    return mapped && allowsPoint(mapped) ? mapped : null;
  });
  return (
    <MotionConfig transformPagePoint={transformPagePoint}>
      <motion.svg
        aria-label="SVG encounter workspace"
        data-focus-surface
        className={`h-full min-h-0 w-full ${backgroundGridClip ? 'bg-canvas' : 'bg-canvas-panel'}${targeting.active ? ' rollable-targeting-cursor' : paintCursorClass}`}
        ref={(svg) => {
          canvasRef.current = svg;
        }}
        onClickCapture={event => {
          if (targeting.click(event) || rejectClippedEvent(event)) return;
          if (colorSampler.active) { colorSampler.captureClick(event); return; }
          if (calibrating) { event.stopPropagation(); dispatch(addGridCalibrationPoint(toSvgPoint(event, event.currentTarget))); }
        }}
        onClick={handleCanvasClick}
        onContextMenuCapture={rejectClippedEvent}
        onContextMenu={event => { if (colorSampler.captureContextMenu(event)) return; if (calibrating) { event.preventDefault(); dispatch(removeGridCalibrationPoint()); } else handleCanvasContextMenu(event); }}
        onMouseDownCapture={event => {
          if (targeting.active && event.button === 0) { event.preventDefault(); event.stopPropagation(); }
          else if (!rejectClippedEvent(event)) colorSampler.captureDown(event);
        }}
        onPointerDownCapture={event => {
          targeting.down(event);
          if (!targeting.active && !rejectClippedEvent(event)) colorSampler.captureDown(event);
        }}
        onPointerMoveCapture={targeting.move}
        onPointerUpCapture={targeting.up}
        onPointerCancelCapture={targeting.pointerCancel}
        // SVG zones and Motion-managed children can intercept native drag
        // events. Capture keeps the canvas the authoritative drop surface.
        onDragEnterCapture={event => { if (!rejectClippedEvent(event)) handleCanvasDragOver(event); else event.dataTransfer.dropEffect = 'none'; }}
        onDragOverCapture={event => { if (!rejectClippedEvent(event)) handleCanvasDragOver(event); else event.dataTransfer.dropEffect = 'none'; }}
        onDropCapture={event => { if (!rejectClippedEvent(event)) handleCanvasDrop(event); }}
        onDoubleClickCapture={event => { if (!targeting.doubleClick(event)) rejectClippedEvent(event); }}
        onDoubleClick={handleCanvasDoubleClick}
        onMouseDown={calibrating ? undefined : handleCanvasMouseDown}
        onMouseMove={event => {
          if (targeting.active) return;
          if (rejectClippedEvent(event)) { if (tracing) setTracerPointer(null); return; }
          if (tracing) setTracerPointer(toSvgPoint(event, event.currentTarget));
          handleCanvasMouseMove(event);
        }}
        onMouseUp={targeting.active ? undefined : handleCanvasMouseUp}
        onPointerDown={(event) => {
          if (!calibrating && event.pointerType !== "mouse") {
            handleCanvasMouseDown(event);
          }
        }}
        onPointerMove={(event) => {
          if (!calibrating && event.pointerType !== "mouse" && !rejectClippedEvent(event)) {
            handleCanvasMouseMove(event);
          }
        }}
        onPointerUp={(event) => {
          if (!calibrating && event.pointerType !== "mouse") {
            handleCanvasMouseUp(event);
          }
        }}
        role="img"
        viewBox={`0 0 ${navigationSize.width} ${navigationSize.height}`}
      >
        <PlayerSceneSource layer="canvas" scene={<CanvasCropLayer clip={backgroundGridClip?.grid} canvasSize={encounter.canvasSize} preserveGridStroke><ActorSurfaceProvider readBackground={readBackground ?? undefined}>{RENDER_LAYERS.map((layer) => (
          <g
            key={layer.id}
            aria-label={`${layer.label} layer`}
            data-layer={layer.id}
          >
            {layer.id === "background" ? (
              <CanvasBackgroundLayer
                backgroundImage={backgroundImage}
                backgroundClipPath={backgroundGridClip?.mediaPath}
                canvasSize={encounter.canvasSize}
              />
            ) : null}
            {layer.id === "grid" ? <GridLayer encounter={encounter} /> : null}
            {layer.id === "zones" ? (
              <ZoneLayer
                rotationPreview={rotationPreview} onZoneRotationCancel={onZoneRotationCancel}
                activeToolId={activeToolId}
                actorTargetZoneId={actorTargetZoneId}
                audioDropZoneId={audioDropTarget && audioDropTarget !== "encounter" && audioDropTarget.sectionType === "zone" ? audioDropTarget.selectedEntityId : undefined}
                backgroundLuminanceByZoneId={backgroundLuminanceByZoneId}
                directManipulationZoneId={directManipulationZoneId}
                encounter={appearanceEncounter}
                getDisplayedPolygon={getDisplayedPolygon}
                onResizeHandleMouseDown={handleResizeHandleMouseDown}
                onResizeHandleDrag={onResizeHandleDrag}
                onResizeHandleDragEnd={onResizeHandleDragEnd}
                onZoneMotionComplete={onZoneMotionComplete}
                selection={selection}
                zoneDrag={zoneDrag}
                zoneOpacityPreview={zoneOpacityPreview}
              />
            ) : null}
            {layer.id === "edges" ? (
              <EdgeLayer
                zoneEditPending={zoneDrag?.phase === "validating"}
                directManipulationZoneId={directManipulationZoneId}
                activeToolId={activeToolId}
                edgeDrag={edgeDrag}
                edgeTool={edgeTool}
                encounter={encounter}
                canvasBackgroundLuminance={canvasBackgroundLuminance}
                getDisplayedPolygon={getDisplayedPolygon}
                selection={selection}
              />
            ) : null}
            {layer.id === 'engagements' ? (
              <EngagementLayer activeToolId={activeToolId} actorDrag={actorDrag} backgroundLuminanceByZoneId={backgroundLuminanceByZoneId} encounter={appearanceEncounter} engagementDrag={engagementDrag} onEngagementDrag={onEngagementDrag} onEngagementDragEnd={onEngagementDragEnd} onEngagementDragReturnComplete={onEngagementDragReturnComplete} onEngagementDragStart={onEngagementDragStart} onEngagementSelect={onEngagementSelect} placements={actorRenderPlacements} selection={selection} zoneActorTranslation={zoneActorTranslation} />
            ) : null}
            {layer.id === "actors" ? (
              <g
                className={
                  activeToolId === "zone" && !targeting.active ? "pointer-events-none" : undefined
                }
              >
                <EditorSceneOnly><g ref={setRulerHitTarget} aria-label="Ruler hit targets" className="outline-none" /></EditorSceneOnly>
                <ActorLayer namePreview={namePreview}
                  audioDropActorId={audioDropTarget && audioDropTarget !== "encounter" && audioDropTarget.sectionType === "actor" ? audioDropTarget.selectedEntityId : undefined}
                  surfaceZones={surfaceZones}
                  activeToolId={calibrating ? "background" : activeToolId}
                  actorDrag={actorDrag}
                  placements={actorRenderPlacements}
                  zoneActorTranslation={zoneActorTranslation}
                  backgroundLuminanceByZoneId={backgroundLuminanceByZoneId}
                  canvasBackgroundLuminance={canvasBackgroundLuminance}
                  encounter={appearanceEncounter}
                  onActorDrag={onActorDrag}
                  onActorDragEnd={onActorDragEnd}
                  onActorDragStart={onActorDragStart}
                  onIncomingPointCommitted={onActorIncomingPointCommitted}
                  onActorReturnComplete={onActorReturnComplete}
                  onActorMouseEnter={onActorMouseEnter}
                  onActorMouseLeave={onActorMouseLeave}
                  selection={selection}
                  showFactionOutlines={showFactionOutlines}
                />
              </g>
            ) : null}
            {layer.id === "uiOverlays" ? (
              <EditorSceneOnly>
                <CanvasOverlays
                  boxSelection={targeting.active ? targeting.box : boxSelection}
                  boxSelectionLabel={targeting.active ? "Rollable target box" : undefined}
                  polygonDraftColor={polygonDraftColor}
                  shapeDraft={shapeDraft}
                  zoneDraftPoints={zoneDraftPoints}
                  zoneShapeMode={zoneShapeMode}
                />
                <EngagementTokenActorPreview drag={engagementDrag} encounter={appearanceEncounter} placements={actorRenderPlacements} />
              </EditorSceneOnly>
            ) : null}
          </g>
        ))}<ActorMovementOverlay encounter={encounter} drag={actorDrag} /></ActorSurfaceProvider></CanvasCropLayer>} />
        <CanvasCropLayer clip={backgroundGridClip?.grid} canvasSize={encounter.canvasSize}>
          {calibrating ? <GridCalibrationMarkers /> : null}
          {tracerPreview ? <polyline data-cell-tracer-preview points={tracerPreview.map(p => `${p.x},${p.y}`).join(" ")} fill="none" stroke={polygonDraftColor} strokeWidth={2} strokeDasharray="6 4" pointerEvents="none" /> : null}
          {keyboardOverlay}
        </CanvasCropLayer>
        <RulerOverlay targeting={targeting.active} encounter={encounter} hitTarget={rulerHitTarget} placements={actorRenderPlacements} actorDrag={actorDrag} zoneActorTranslation={zoneActorTranslation} />
        <CanvasCropLayer clip={backgroundGridClip?.grid} canvasSize={encounter.canvasSize}><FocusLightLayer /></CanvasCropLayer>
        {audioDropTarget === "encounter" ? <rect
          aria-hidden="true"
          className="audio-drop-glow pointer-events-none fill-none stroke-current text-canvas-line"
          data-audio-drop-glow="encounter"
          x={2}
          y={2}
          width={Math.max(0, navigationSize.width - 4)}
          height={Math.max(0, navigationSize.height - 4)}
          strokeWidth={3}
          vectorEffect="non-scaling-stroke"
        /> : null}
        <EntityLocateOverlay placements={actorRenderPlacements} encounter={encounter} size={navigationSize} />
      </motion.svg>
    </MotionConfig>
  );
}
