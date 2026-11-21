import type { BackgroundFrame } from '@core/encounter/backgroundFrame';
import type { LayoutPoint } from '@core/layout/types';
import type { CanvasSize } from '@core/layout/polygonCanvasBounds';
import { DEFAULT_CANVAS_SIZE } from '@core/layout/polygonCanvasBounds';
import type { ImageAssetSource } from '@core/assets/imageAssetSource';
import type { Zone } from '@entities/zone/types';
import {
  BACKGROUND_SAMPLE_COUNT,
  CANVAS_BACKGROUND_COLORS,
  type CanvasColorTheme,
  LOW_ZONE_OPACITY_THRESHOLD
} from './canvasConstants';
import { getPolygonBounds, isPointInPolygon } from './zones/zoneGeometry';

export function getReadableTextColor(backgroundColor: string): string {
  return getTextColorForLuminance(getHexLuminance(backgroundColor));
}

/** Selects whichever of black or white has the stronger WCAG contrast ratio. */
export function getTextColorForLuminance(luminance: number): string {
  const normalizedLuminance = Math.max(0, Math.min(1, luminance));
  const blackContrast = (normalizedLuminance + 0.05) / 0.05;
  const whiteContrast = 1.05 / (normalizedLuminance + 0.05);
  return blackContrast >= whiteContrast ? '#000000' : '#ffffff';
}

function linearizeSrgbChannel(channel: number): number {
  const normalized = channel / 255;
  return normalized <= 0.04045
    ? normalized / 12.92
    : ((normalized + 0.055) / 1.055) ** 2.4;
}

/** Returns WCAG relative luminance on a 0–1 scale for a #RRGGBB color. */
export function getHexLuminance(backgroundColor: string): number {
  const normalizedColor = backgroundColor.replace('#', '');
  const red = linearizeSrgbChannel(Number.parseInt(normalizedColor.slice(0, 2), 16));
  const green = linearizeSrgbChannel(Number.parseInt(normalizedColor.slice(2, 4), 16));
  const blue = linearizeSrgbChannel(Number.parseInt(normalizedColor.slice(4, 6), 16));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function usesBackgroundLuminanceForZoneName(zone: Zone): boolean {
  return (
    zone.opacity < LOW_ZONE_OPACITY_THRESHOLD ||
    zone.shape === 'circle' ||
    zone.shape === 'hexagon'
  );
}

/**
 * Keeps labels associated with a zone readable against the same visual
 * background used by the zone name itself.
 */
export function getZoneNameTextColor(
  zone: Zone,
  backgroundLuminance?: number
): string {
  return usesBackgroundLuminanceForZoneName(zone)
    ? getTextColorForLuminance(
        backgroundLuminance ?? getFallbackCanvasLuminance()
      )
    : getReadableTextColor(zone.colorFill);
}

export function createDeterministicSamplePoints(
  polygon: LayoutPoint[],
  sampleCount: number
): LayoutPoint[] {
  const bounds = getPolygonBounds(polygon);
  const points: LayoutPoint[] = [];
  let seed = Math.round(bounds.x * 13 + bounds.y * 17 + bounds.width * 19);

  for (
    let attempts = 0;
    points.length < sampleCount && attempts < sampleCount * 20;
    attempts += 1
  ) {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    const xRatio = seed / 4294967296;
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    const yRatio = seed / 4294967296;
    const point = {
      x: bounds.x + bounds.width * xRatio,
      y: bounds.y + bounds.height * yRatio
    };

    if (isPointInPolygon(point, polygon)) {
      points.push(point);
    }
  }

  return points.length > 0
    ? points
    : [{ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }];
}

export function drawCanvasBackgroundImage(
  context: CanvasRenderingContext2D,
  image: CanvasImageSource,
  canvasSize: CanvasSize = DEFAULT_CANVAS_SIZE,
  frame: BackgroundFrame = { ...canvasSize, x: 0, y: 0 },
  theme: CanvasColorTheme = 'light',
  clipPath?: string
) {
  // Transparent pixels reveal the themed canvas, including in full-size images.
  context.fillStyle = CANVAS_BACKGROUND_COLORS[theme];
  context.fillRect(0, 0, canvasSize.width, canvasSize.height);
  if (clipPath === '') return;
  if (clipPath === undefined) {
    context.drawImage(image, frame.x, frame.y, frame.width, frame.height);
    return;
  }
  context.save();
  try {
    context.clip(new Path2D(clipPath), 'evenodd');
    context.drawImage(image, frame.x, frame.y, frame.width, frame.height);
  } finally {
    context.restore();
  }
}

export function getAverageCanvasLuminance(
  context: CanvasRenderingContext2D,
  points: LayoutPoint[],
  canvasSize: CanvasSize = DEFAULT_CANVAS_SIZE
): number {
  return (
    points.reduce((total, point) => {
      const pixel = context.getImageData(
        Math.max(0, Math.min(canvasSize.width - 1, Math.floor(point.x))),
        Math.max(0, Math.min(canvasSize.height - 1, Math.floor(point.y))),
        1,
        1
      ).data;

      return total +
        0.2126 * linearizeSrgbChannel(pixel[0]) +
        0.7152 * linearizeSrgbChannel(pixel[1]) +
        0.0722 * linearizeSrgbChannel(pixel[2]);
    }, 0) / points.length
  );
}

export function sampleZoneBackgroundLuminance(
  context: CanvasRenderingContext2D,
  zone: Zone,
  canvasSize: CanvasSize = DEFAULT_CANVAS_SIZE
): number {
  return getAverageCanvasLuminance(
    context,
    createDeterministicSamplePoints(zone.polygon, BACKGROUND_SAMPLE_COUNT),
    canvasSize
  );
}

export function createCanvasBackgroundSamplePoints(
  canvasSize: CanvasSize = DEFAULT_CANVAS_SIZE
): LayoutPoint[] {
  // The zoneless panel is centered over the canvas. Keep the sample window
  // inside that footprint so bright edges of a background do not outweigh
  // the pixels immediately behind the panel.
  const xPositions = [0.3, 0.5, 0.7].map(
    (ratio) => canvasSize.width * ratio
  );
  // The collapsed panel is anchored 12px from the bottom and is 48px tall;
  // sample its visual center instead of mixing in pixels above or below it.
  const yPositions = [canvasSize.height - 36];

  return yPositions.flatMap((y) => xPositions.map((x) => ({ x, y })));
}

export function sampleCanvasBackgroundLuminance(
  context: CanvasRenderingContext2D,
  canvasSize: CanvasSize = DEFAULT_CANVAS_SIZE
): number {
  return getAverageCanvasLuminance(
    context,
    createCanvasBackgroundSamplePoints(canvasSize),
    canvasSize
  );
}

export function getFallbackCanvasLuminance(
  theme: CanvasColorTheme = 'light'
): number {
  return getHexLuminance(CANVAS_BACKGROUND_COLORS[theme]);
}

/**
 * Remote images can be displayed without granting the browser permission to
 * read their pixels. Treat that unreadable case as a dark canvas so the
 * luminance-derived panel ink remains visible over image-only backgrounds.
 */
export function getImageLuminanceFallback(
  source: ImageAssetSource | null | undefined,
  theme: CanvasColorTheme = 'light'
): number {
  return source?.kind === 'url' ? 0 : getFallbackCanvasLuminance(theme);
}
