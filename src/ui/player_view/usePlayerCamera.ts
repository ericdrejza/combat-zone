import { useCanvasViewportSnapshot } from '@ui/canvas/useCanvasViewportSnapshot';
import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import type { RootState } from '@store/store';
import type { CanvasSize } from '@core/layout/polygonCanvasBounds';
import { getCanvasCrop, getCanvasNavigationSize } from '@core/encounter/canvasCrop';
import type { LayoutPoint } from '@core/layout/types';
import { useCanvasViewport, type CanvasViewportValue } from '@ui/canvas/CanvasViewportContext';
import { clampZoom, CANVAS_ZOOM_STEP } from '@ui/canvas/canvasViewportMath';
import { centeredPlayerRegion, clampPlayerRegion, expandPlayerRegionToAspect, getPlayerFitZoom, playerRegionCenter, visibleCanvasRegion, type PlayerRegion } from './playerCamera';

/** Project one committed GM camera snapshot; independent navigation stays session-only. */
export function usePlayerCamera(resolution: CanvasSize) {
  const gm = useCanvasViewport();
  const encounter = useSelector((state: RootState) => state.encounter.present);
  const canvas = getCanvasNavigationSize(encounter);
  const snapshot = useCanvasViewportSnapshot();
  const measured = snapshot.viewportSize;
  const gmSize = measured.width > 0 && measured.height > 0 ? measured : canvas;
  const gmRegion = visibleCanvasRegion(canvas, gmSize, snapshot.zoom, snapshot.scrollLeft, snapshot.scrollTop);
  const [freeCamera, setFreeCamera] = useState<{ region: PlayerRegion; zoom: number } | null>(null);
  const previousDocument = useRef({ id: encounter.id, canvas });

  useEffect(() => {
    const previous = previousDocument.current;
    previousDocument.current = { id: encounter.id, canvas };
    if (previous.id !== encounter.id) setFreeCamera(null);
    else if (previous.canvas.width !== canvas.width || previous.canvas.height !== canvas.height) {
      setFreeCamera(current => {
        if (!current) return current;
        const center = playerRegionCenter(current.region);
        return { ...current, region: bound(centeredPlayerRegion({
          x: center.x / previous.canvas.width * canvas.width,
          y: center.y / previous.canvas.height * canvas.height
        }, current.region)) };
      });
    }
  }, [encounter.id, canvas]);

  const following = freeCamera === null;
  const frame = expandPlayerRegionToAspect(freeCamera?.region ?? gmRegion, resolution);
  const region = getCanvasCrop(encounter) ? clampPlayerRegion(frame, canvas) : frame;
  const zoom = freeCamera?.zoom ?? snapshot.zoom;

  // Keep the original extent for future aspect changes, but constrain the visible frame.
  function bound(base: PlayerRegion): PlayerRegion {
    const frame = clampPlayerRegion(expandPlayerRegionToAspect(base, resolution), canvas);
    return centeredPlayerRegion(playerRegionCenter(frame), base);
  }

  function panBy(x: number, y: number) {
    if (following) {
      gm.stopPanAnimation();
      if (gm.element) { gm.element.scrollLeft += x * zoom; gm.element.scrollTop += y * zoom; }
    } else {
      setFreeCamera(current => current && { ...current, region: bound({
        ...current.region, x: current.region.x + x, y: current.region.y + y
      }) });
    }
  }

  function frameFraction(point: LayoutPoint) {
    return { x: (point.x - region.x) / region.width, y: (point.y - region.y) / region.height };
  }

  function gmViewportPoint(point: LayoutPoint) {
    return { x: (point.x - gmRegion.x) * zoom, y: (point.y - gmRegion.y) * zoom };
  }

  function zoomFree(requested: (currentZoom: number) => number, fraction: LayoutPoint, anchor?: LayoutPoint) {
    setFreeCamera(current => {
      if (!current) return current;
      const nextZoom = clampZoom(requested(current.zoom));
      const ratio = current.zoom / nextZoom;
      const frame = expandPlayerRegionToAspect(current.region, resolution);
      const origin = anchor ?? { x: frame.x + frame.width * fraction.x, y: frame.y + frame.height * fraction.y };
      return { zoom: nextZoom, region: bound(centeredPlayerRegion({
        x: origin.x + (0.5 - fraction.x) * frame.width * ratio,
        y: origin.y + (0.5 - fraction.y) * frame.height * ratio
      }, { width: current.region.width * ratio, height: current.region.height * ratio })) };
    });
  }

  function zoomAt(requested: number, point?: LayoutPoint, destination?: LayoutPoint) {
    const anchor = point ?? playerRegionCenter(region);
    const target = destination ?? anchor;
    if (following) gm.setZoomAtPoint(requested, gmViewportPoint(target), anchor);
    else zoomFree(() => requested, frameFraction(target), point);
  }

  // Relative commands compose before React renders, just like the GM's pending zoom and scroll.
  function zoomBy(delta: number, point = playerRegionCenter(region)) {
    if (following) gm.zoomByWheelAtPoint(-delta, gmViewportPoint(point));
    else zoomFree(current => current + delta, frameFraction(point));
  }

  function fit(axis?: 'width' | 'height') {
    const liveSize = following ? gm.getViewportSize() : gmSize;
    const viewportSize = liveSize.width > 0 && liveSize.height > 0 ? liveSize : gmSize;
    const frame = following
      ? expandPlayerRegionToAspect({ ...viewportSize, x: 0, y: 0 }, resolution)
      : resolution;
    const nextZoom = getPlayerFitZoom(frame, canvas, axis);
    const center = { x: canvas.width / 2, y: canvas.height / 2 };
    if (following) {
      gm.setZoomAtPoint(nextZoom, { x: viewportSize.width / 2, y: viewportSize.height / 2 }, center);
    } else {
      setFreeCamera({ zoom: nextZoom, region: centeredPlayerRegion(center, {
        width: frame.width / nextZoom, height: frame.height / nextZoom
      }) });
    }
  }
  const viewport: CanvasViewportValue = {
    ...gm, zoom, viewportSize: resolution, getViewportSize: () => resolution,
    stopPanAnimation: () => { if (following) gm.stopPanAnimation(); },
    pan: direction => panBy(direction === 'left' ? -40 / zoom : direction === 'right' ? 40 / zoom : 0,
      direction === 'up' ? -40 / zoom : direction === 'down' ? 40 / zoom : 0),
    zoomIn: following ? gm.zoomIn : () => zoomBy(CANVAS_ZOOM_STEP),
    zoomOut: following ? gm.zoomOut : () => zoomBy(-CANVAS_ZOOM_STEP),
    resetZoom: following ? gm.resetZoom : () => zoomAt(1), zoomToFit: () => fit(),
    zoomToFitWidth: () => fit('width'), zoomToFitHeight: () => fit('height')
  };
  return { region, following, viewport, panBy, zoomAt, zoomBy,
    toggleFollow: () => setFreeCamera(current => current ? null : { region: gmRegion, zoom: snapshot.zoom }) };
}
