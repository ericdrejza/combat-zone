import { useEffect, useRef } from 'react';
import { CANVAS_ZOOM_STEP, getPointerDistance, getPointerMidpoint } from '@ui/canvas/canvasViewportMath';
import { useKeybinds } from '@ui/keybinds';
import type { CanvasSize } from '@core/layout/polygonCanvasBounds';
import { projectPlayerPoint } from './playerCamera';
import type { usePlayerCamera } from './usePlayerCamera';

/** Project input through both letterboxes before applying the existing canvas camera operations. */
export function useProjectionInput(camera: ReturnType<typeof usePlayerCamera>, resolution: CanvasSize, interactive: boolean, rightDragEnabled = camera.viewport.panEnabled) {
  const ref = useRef<HTMLDivElement | null>(null);
  const { ctrlWheelZoomEnabled } = useKeybinds();
  const latest = useRef({ camera, resolution, ctrlWheelZoomEnabled, rightDragEnabled });
  latest.current = { camera, resolution, ctrlWheelZoomEnabled, rightDragEnabled };
  useEffect(() => {
    const element = ref.current;
    if (!element || !interactive) return;
    const pointers = new Map<number, { x: number; y: number }>();
    let pinch: { point: { x: number; y: number }; zoom: number; distance: number } | null = null;
    let rightDrag: { id: number; x: number; y: number } | null = null;
    const coordinates = (x: number, y: number) =>
      projectPlayerPoint({ x, y }, element.getBoundingClientRect(), latest.current.camera.region, latest.current.resolution);
    const wheel = (event: WheelEvent) => {
      const { camera, ctrlWheelZoomEnabled } = latest.current;
      if (event.ctrlKey && (!ctrlWheelZoomEnabled || !event.deltaY)) return;
      event.preventDefault();
      const point = coordinates(event.clientX, event.clientY);
      if (event.ctrlKey) camera.zoomBy(event.deltaY < 0 ? CANVAS_ZOOM_STEP : -CANVAS_ZOOM_STEP, point);
      else camera.panBy((event.shiftKey ? event.deltaY || event.deltaX : event.deltaX) / point.scale,
        (event.shiftKey ? 0 : event.deltaY) / point.scale);
    };
    const down = (event: PointerEvent) => {
      if (event.pointerType === 'touch') {
        pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (pointers.size === 2) {
          const points = [...pointers.values()], center = getPointerMidpoint(points[0], points[1]);
          pinch = { point: coordinates(center.x, center.y), zoom: latest.current.camera.viewport.zoom, distance: Math.max(1, getPointerDistance(points[0], points[1])) };
          event.preventDefault();
        }
      } else if (event.button === 2 && latest.current.rightDragEnabled) {
        event.preventDefault(); rightDrag = { id: event.pointerId, x: event.clientX, y: event.clientY };
      } else return;
      latest.current.camera.viewport.stopPanAnimation();
      element.setPointerCapture?.(event.pointerId);
    };
    const move = (event: PointerEvent) => {
      const { camera } = latest.current;
      const point = { x: event.clientX, y: event.clientY };
      if (event.pointerType === 'touch' && pointers.has(event.pointerId)) {
        pointers.set(event.pointerId, point);
        const after = [...pointers.values()];
        if (!pinch || after.length !== 2) return;
        event.preventDefault();
        const center = getPointerMidpoint(after[0], after[1]);
        camera.zoomAt(pinch.zoom * getPointerDistance(after[0], after[1]) / pinch.distance, pinch.point, coordinates(center.x, center.y));
      } else if (rightDrag?.id === event.pointerId && latest.current.rightDragEnabled) {
        const scale = coordinates(point.x, point.y).scale;
        camera.panBy((rightDrag.x - point.x) / scale, (rightDrag.y - point.y) / scale);
        rightDrag = { ...point, id: event.pointerId };
      }
    };
    const up = (event: PointerEvent) => {
      pointers.delete(event.pointerId);
      if (rightDrag?.id === event.pointerId) rightDrag = null;
      if (pointers.size < 2) pinch = null;
      if (element.hasPointerCapture?.(event.pointerId)) element.releasePointerCapture(event.pointerId);
    };
    const context = (event: Event) => event.preventDefault();
    element.addEventListener('wheel', wheel, { passive: false });
    element.addEventListener('pointerdown', down);
    element.addEventListener('pointermove', move);
    element.addEventListener('pointerup', up);
    element.addEventListener('pointercancel', up);
    element.addEventListener('lostpointercapture', up);
    element.addEventListener('contextmenu', context);
    return () => {
      element.removeEventListener('wheel', wheel); element.removeEventListener('pointerdown', down);
      element.removeEventListener('pointermove', move); element.removeEventListener('pointerup', up);
      element.removeEventListener('pointercancel', up); element.removeEventListener('lostpointercapture', up);
      element.removeEventListener('contextmenu', context);
    };
  }, [interactive]);
  return ref;
}
