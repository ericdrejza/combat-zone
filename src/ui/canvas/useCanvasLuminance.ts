import { getBackgroundMediaFrame } from '@core/encounter/backgroundFrame';
import { useEffect, useState } from "react";

import type { LayoutPoint } from "@core/layout/types";
import type { Zone } from "@entities/zone/types";
import type { RootState } from "@store/store";
import { useResolvedImageSource } from "@core/assets/ImageAssetResolver";
import type { CanvasSize } from "@core/layout/polygonCanvasBounds";
import { BACKGROUND_SAMPLE_COUNT } from "./canvasConstants";
import { useTheme } from "@ui/theme/ThemeProvider";
import { isVideoMediaType } from "@library/mediaAsset";
import {
  createDeterministicSamplePoints,
  drawCanvasBackgroundImage,
  getAverageCanvasLuminance,
  getFallbackCanvasLuminance,
  getImageLuminanceFallback,
  sampleCanvasBackgroundLuminance,
  sampleZoneBackgroundLuminance,
  usesBackgroundLuminanceForZoneName
} from "./canvasLuminance";

type BackgroundImage = RootState["encounter"]["present"]["backgroundImage"];
type ZoneCollection = RootState["encounter"]["present"]["zones"];

function releaseCanvasMedia(media: HTMLImageElement | HTMLVideoElement) {
  if (media instanceof HTMLVideoElement) {
    media.pause();
    media.removeAttribute("src");
    media.load();
  }
}

export type CanvasBackgroundLuminance = {
  byZoneId: Record<string, number>;
  canvas: number;
  readBackgroundPixel?: (point: LayoutPoint) => string;
};

export function useCanvasBackgroundLuminance(
  backgroundImage: BackgroundImage,
  zones: ZoneCollection,
  canvasSize: CanvasSize,
  backgroundClipPath?: string
): CanvasBackgroundLuminance {
  const { theme } = useTheme();
  const fallbackLuminance = getImageLuminanceFallback(
    backgroundImage?.source,
    theme
  );
  const sourceUrl = useResolvedImageSource(backgroundImage?.source);
  const [backgroundLuminance, setBackgroundLuminance] =
    useState<CanvasBackgroundLuminance>({
      byZoneId: {},
      canvas: fallbackLuminance
    });

  useEffect(() => {
    const backgroundTextZones = zones.allIds
      .map((zoneId) => zones.byId[zoneId])
      .filter(
        (zone): zone is Zone =>
          Boolean(zone) && usesBackgroundLuminanceForZoneName(zone)
      );

    const fallbackByZoneId = Object.fromEntries(
      backgroundTextZones.map((zone) => [zone.id, fallbackLuminance])
    );

    if (!backgroundImage) {
      setBackgroundLuminance({
        byZoneId: fallbackByZoneId,
        canvas: fallbackLuminance
      });
      return;
    }

    let cancelled = false;
    const isVideo = isVideoMediaType(backgroundImage.mediaType);
    const image = isVideo ? document.createElement("video") : new Image();
    // Allow CORS-enabled URL images to remain readable by the luminance
    // canvas. Embedded and blob-backed images are unaffected by this flag.
    image.crossOrigin = "anonymous";

    image.addEventListener("error", () => {
      if (!cancelled) {
        setBackgroundLuminance({
          byZoneId: fallbackByZoneId,
          canvas: fallbackLuminance
        });
      }
      releaseCanvasMedia(image);
    });

    image.addEventListener(isVideo ? "loadeddata" : "load", () => {
      if (cancelled) {
        releaseCanvasMedia(image);
        return;
      }

      // Drawing and sampling below are synchronous, so the decoder can be
      // released immediately after this event handler completes.
      queueMicrotask(() => releaseCanvasMedia(image));

      const canvas = document.createElement("canvas");
      canvas.width = canvasSize.width;
      canvas.height = canvasSize.height;

      const context = canvas.getContext("2d", { willReadFrequently: true });

      if (!context) {
        setBackgroundLuminance({
          byZoneId: fallbackByZoneId,
          canvas: fallbackLuminance
        });
        return;
      }

      try {
        drawCanvasBackgroundImage(context, image, canvasSize, getBackgroundMediaFrame(backgroundImage, canvasSize), theme, backgroundClipPath);
        const luminanceByZoneId = Object.fromEntries(
          backgroundTextZones.map((zone) => [
            zone.id,
            sampleZoneBackgroundLuminance(context, zone, canvasSize)
          ])
        );

        setBackgroundLuminance({
          byZoneId: luminanceByZoneId,
          canvas: sampleCanvasBackgroundLuminance(context, canvasSize),
          readBackgroundPixel: point => {
            const pixel = context.getImageData(
              Math.max(0, Math.min(canvasSize.width - 1, Math.floor(point.x))),
              Math.max(0, Math.min(canvasSize.height - 1, Math.floor(point.y))), 1, 1
            ).data;
            return '#' + Array.from(pixel).slice(0, 3).map(value => value.toString(16).padStart(2, '0')).join('');
          }
        });
      } catch {
        // Remote hosts may allow display while blocking cross-origin pixel reads.
        setBackgroundLuminance({
          byZoneId: fallbackByZoneId,
          canvas: fallbackLuminance
        });
      }
    });
    if (image instanceof HTMLVideoElement) {
      image.muted = true;
      image.playsInline = true;
      image.preload = "auto";
    }
    if (!sourceUrl) return;
    image.src = sourceUrl;

    return () => {
      cancelled = true;
      releaseCanvasMedia(image);
    };
  }, [
    backgroundImage,
    backgroundClipPath,
    canvasSize,
    fallbackLuminance,
    sourceUrl,
    zones.allIds,
    zones.byId
  ]);

  return backgroundLuminance;
}

export function usePolygonDraftBackgroundLuminance(
  backgroundImage: BackgroundImage,
  zoneDraftPoints: LayoutPoint[],
  canvasSize: CanvasSize,
  backgroundClipPath?: string
): number {
  const { theme } = useTheme();
  const sourceUrl = useResolvedImageSource(backgroundImage?.source);
  const [polygonDraftBackgroundLuminance, setPolygonDraftBackgroundLuminance] =
    useState(() => getFallbackCanvasLuminance(theme));

  useEffect(() => {
    if (zoneDraftPoints.length === 0) {
      setPolygonDraftBackgroundLuminance(getFallbackCanvasLuminance(theme));
      return;
    }

    if (!backgroundImage) {
      setPolygonDraftBackgroundLuminance(getFallbackCanvasLuminance(theme));
      return;
    }

    let cancelled = false;
    const isVideo = isVideoMediaType(backgroundImage.mediaType);
    const image = isVideo ? document.createElement("video") : new Image();
    const fallbackLuminance = getImageLuminanceFallback(
      backgroundImage.source,
      theme
    );
    image.crossOrigin = "anonymous";

    image.addEventListener("error", () => {
      if (!cancelled) {
        setPolygonDraftBackgroundLuminance(fallbackLuminance);
      }
      releaseCanvasMedia(image);
    });

    image.addEventListener(isVideo ? "loadeddata" : "load", () => {
      if (cancelled) {
        releaseCanvasMedia(image);
        return;
      }

      queueMicrotask(() => releaseCanvasMedia(image));

      const canvas = document.createElement("canvas");
      canvas.width = canvasSize.width;
      canvas.height = canvasSize.height;

      const context = canvas.getContext("2d", { willReadFrequently: true });

      if (!context) {
        setPolygonDraftBackgroundLuminance(fallbackLuminance);
        return;
      }

      try {
        drawCanvasBackgroundImage(context, image, canvasSize, getBackgroundMediaFrame(backgroundImage, canvasSize), theme, backgroundClipPath);
        const samplePoints =
          zoneDraftPoints.length >= 3
            ? createDeterministicSamplePoints(
                zoneDraftPoints,
                BACKGROUND_SAMPLE_COUNT
              )
            : zoneDraftPoints;
        setPolygonDraftBackgroundLuminance(
          getAverageCanvasLuminance(context, samplePoints, canvasSize)
        );
      } catch {
        setPolygonDraftBackgroundLuminance(fallbackLuminance);
      }
    });
    if (image instanceof HTMLVideoElement) {
      image.muted = true;
      image.playsInline = true;
      image.preload = "auto";
    }
    if (!sourceUrl) return;
    image.src = sourceUrl;

    return () => {
      cancelled = true;
      releaseCanvasMedia(image);
    };
  }, [backgroundImage, backgroundClipPath, canvasSize, sourceUrl, theme, zoneDraftPoints]);

  return polygonDraftBackgroundLuminance;
}
