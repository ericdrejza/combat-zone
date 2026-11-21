import type { CanvasSize } from '@core/layout/polygonCanvasBounds';
import { PlayerScene } from './PlayerSceneSource';
import { playerFrame } from './playerCamera';
import { useCallback } from 'react';
import type { usePlayerCamera } from './usePlayerCamera';
import { useProjectionInput } from './useProjectionInput';
import { FocusLightLayer } from '@ui/canvas/focus/FocusLightLayer';
import { useFocusSurface } from '@ui/canvas/focus/useFocusSurface';
import { projectedFocusPoint } from '@ui/canvas/focus/focusCoordinates';
import { getCanvasCrop, getEncounterCanvasClip, pointFitsCanvasCrop } from '@core/encounter/canvasCrop';
import { CanvasCropLayer } from '@ui/canvas/CanvasCropLayer';
import { useSelector } from 'react-redux';
import type { RootState } from '@store/store';

/** Resolution is a logical frame; preview and browser windows only scale its presentation. */
export function PlayerProjection({ camera, resolution, surface, onSurface }: {
  camera: ReturnType<typeof usePlayerCamera>; resolution: CanvasSize;
  surface: 'preview' | 'popout'; onSurface?: (element: HTMLDivElement | null) => void;
}) {
  const { region } = camera;
  const preview = surface === 'preview';
  const interactive = preview || !camera.following;
  const inputRef = useProjectionInput(camera, resolution, interactive, !preview || camera.viewport.panEnabled);
  const ref = useCallback((element: HTMLDivElement | null) => {
    inputRef.current = element;
    onSurface?.(element);
  }, [inputRef, onSurface]);
  const encounter = useSelector((state: RootState) => state.encounter.present);
  const crop = getCanvasCrop(encounter);
  useFocusSurface(inputRef, (point, element) => {
    const mapped = preview ? projectedFocusPoint(point, element, region, resolution) : null;
    return mapped && (crop === undefined || (crop !== null && pointFitsCanvasCrop(mapped, crop))) ? mapped : null;
  });
  const frame = playerFrame(region, resolution);
  return <div ref={ref} aria-label={preview ? 'Player preview viewport' : 'Player viewport'}
    data-focus-surface={preview ? '' : undefined}
    className="min-h-0 flex-1 overflow-hidden bg-black outline-none focus-visible:ring-2 focus-visible:ring-canvas-ink"
    style={{ touchAction: interactive ? 'none' : undefined }} tabIndex={interactive ? 0 : undefined}>
    <svg role="img" aria-label="Player encounter view" className="h-full w-full"
      viewBox={`0 0 ${resolution.width} ${resolution.height}`}>
      <svg x={frame.x} y={frame.y} width={region.width * frame.scale} height={region.height * frame.scale}
        viewBox={`${region.x} ${region.y} ${region.width} ${region.height}`} overflow="hidden">
        <PlayerScene />
        <CanvasCropLayer clip={getEncounterCanvasClip(encounter)?.grid} canvasSize={encounter.canvasSize}><FocusLightLayer /></CanvasCropLayer>
      </svg>
    </svg>
  </div>;
}
