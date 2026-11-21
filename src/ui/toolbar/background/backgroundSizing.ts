import type { CanvasSize } from "@core/layout/polygonCanvasBounds";

export type BackgroundFitMode = "fit" | "fit-height" | "fit-width";
export type BackgroundAspectResize = CanvasSize | "full" | "match-background";
type AspectRatioSource = Pick<CanvasSize, "height" | "width">;

function roundSize(size: CanvasSize): CanvasSize {
  return {
    height: Math.max(1, Math.round(size.height)),
    width: Math.max(1, Math.round(size.width))
  };
}

export function getBackgroundFitCanvasSize(
  image: AspectRatioSource,
  viewport: CanvasSize,
  mode: BackgroundFitMode
): CanvasSize {
  if (image.width <= 0 || image.height <= 0) {
    return roundSize(viewport);
  }

  const widthScale = viewport.width / image.width;
  const heightScale = viewport.height / image.height;
  const scale =
    mode === "fit-width"
      ? widthScale
      : mode === "fit-height"
        ? heightScale
        : Math.min(widthScale, heightScale);

  return roundSize({
    height: image.height * scale,
    width: image.width * scale
  });
}

function sizesMatch(left: CanvasSize, right: CanvasSize): boolean {
  return (
    Math.abs(left.width - right.width) <= 1 &&
    Math.abs(left.height - right.height) <= 1
  );
}

export function canvasMatchesBackgroundFitMode(
  canvasSize: CanvasSize,
  image: AspectRatioSource,
  viewport: CanvasSize,
  mode: BackgroundFitMode
): boolean {
  return sizesMatch(
    canvasSize,
    getBackgroundFitCanvasSize(image, viewport, mode)
  );
}

/** Equivalent fit-width/height results intentionally resolve to Fit. */
export function getActiveBackgroundFitMode(
  canvasSize: CanvasSize,
  image: AspectRatioSource,
  viewport: CanvasSize
): BackgroundFitMode | null {
  const fit = getBackgroundFitCanvasSize(image, viewport, "fit");

  if (sizesMatch(canvasSize, fit)) {
    return "fit";
  }
  if (
    sizesMatch(
      canvasSize,
      getBackgroundFitCanvasSize(image, viewport, "fit-width")
    )
  ) {
    return "fit-width";
  }
  if (
    sizesMatch(
      canvasSize,
      getBackgroundFitCanvasSize(image, viewport, "fit-height")
    )
  ) {
    return "fit-height";
  }

  return null;
}

export function scaleCanvasSize(
  canvasSize: CanvasSize,
  scale: number
): CanvasSize {
  return roundSize({
    height: canvasSize.height * scale,
    width: canvasSize.width * scale
  });
}

export function getLogicalViewportSize(
  viewportSize: CanvasSize,
  zoom: number
): CanvasSize {
  return {
    height: viewportSize.height / zoom,
    width: viewportSize.width / zoom
  };
}

export function getCanvasAspectResizeSize(
  ratio: BackgroundAspectResize,
  available: CanvasSize,
  background: CanvasSize | null
): CanvasSize | null {
  if (ratio === 'match-background') return background ? { width: background.width, height: background.height } : null;
  if (ratio === 'full') return roundSize(available);
  const aspect = ratio.width / ratio.height;
  return roundSize({
    width: Math.min(available.width, available.height * aspect),
    height: Math.min(available.height, available.width / aspect)
  });
}
