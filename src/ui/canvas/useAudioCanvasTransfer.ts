import { getCanvasCrop, pointFitsCanvasCrop } from "@core/encounter/canvasCrop";
import type { EncounterState } from "@core/encounter/types";
import { resolveLibraryAsset } from "@library/librarySlice";
import type { LibraryImageAsset, LibrarySection } from "@library/types";
import { useMotionValue, type MotionValue } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { getAudioDropOwner, type AudioDropOwner } from "./audioDropTarget";
import { COMPACT_CANVAS_TRANSFER_EVENT, type CompactCanvasTransferDetail } from "./compactCanvasTransfer";
import { toSvgPoint } from "./zones/zoneGeometry";

export type AudioCanvasDropTarget = AudioDropOwner | "encounter" | null;

export type AudioCanvasTransferPreview = {
  asset: LibraryImageAsset;
  label: string;
  x: MotionValue<number>;
  y: MotionValue<number>;
};

type Options = {
  enabled: boolean;
  canvasRef: { current: SVGSVGElement | null };
  encounter: EncounterState;
  library: LibrarySection;
  onDrop: (nodeId: string, owner: AudioDropOwner | null) => void;
};

function getPointerTarget(svg: SVGSVGElement | null, encounter: EncounterState, event: Pick<PointerEvent, "clientX" | "clientY">): AudioCanvasDropTarget {
  if (!svg) return null;
  const bounds = svg.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) return null;
  const hit = svg.ownerDocument.elementFromPoint?.(event.clientX, event.clientY) ?? null;
  if (hit && !svg.contains(hit)) return null;
  const point = toSvgPoint(event, svg);
  const crop = getCanvasCrop(encounter);
  if (crop === null || (crop && !pointFitsCanvasCrop(point, crop))) return null;
  return getAudioDropOwner(encounter, hit, point) ?? "encounter";
}

function sameTarget(left: AudioCanvasDropTarget, right: AudioCanvasDropTarget): boolean {
  return left === right || (typeof left === "object" && left !== null && typeof right === "object" && right !== null
    && left.sectionType === right.sectionType && left.selectedEntityId === right.selectedEntityId);
}

/** Pointer transfer keeps the browser's native copy badge out of the audio drag. */
export function useAudioCanvasTransfer({ enabled, canvasRef, encounter, library, onDrop }: Options) {
  const [preview, setPreview] = useState<AudioCanvasTransferPreview | null>(null);
  const [target, setTarget] = useState<AudioCanvasDropTarget>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const drop = useRef(onDrop);
  useLayoutEffect(() => { drop.current = onDrop; }, [onDrop]);

  useEffect(() => {
    if (!enabled) return;
    let cancelTransfer: (() => void) | undefined;

    function handleStart(event: Event) {
      const { detail } = event as CustomEvent<CompactCanvasTransferDetail>;
      const { payload, pointerId } = detail;
      if (payload.kind !== "audio-node") return;
      cancelTransfer?.();

      const nodeId = payload.nodeId;
      const asset = resolveLibraryAsset(library, nodeId);
      if (!asset) return;
      let currentTarget = getPointerTarget(canvasRef.current, encounter, detail);
      setTarget(currentTarget);
      x.set(detail.clientX);
      y.set(detail.clientY);
      setPreview({ asset, label: library.nodesById[nodeId]?.name ?? asset.name, x, y });

      function finish() {
        window.removeEventListener("pointermove", handleMove);
        window.removeEventListener("pointerup", handleUp);
        window.removeEventListener("pointercancel", handleCancel);
        window.removeEventListener("keydown", handleKeyDown);
        window.removeEventListener("blur", finish);
        cancelTransfer = undefined;
        setTarget(null);
        setPreview(null);
      }
      function handleMove(move: PointerEvent) {
        if (move.pointerId !== pointerId) return;
        x.set(move.clientX);
        y.set(move.clientY);
        const nextTarget = getPointerTarget(canvasRef.current, encounter, move);
        if (sameTarget(currentTarget, nextTarget)) return;
        currentTarget = nextTarget;
        setTarget(nextTarget);
      }
      function handleUp(up: PointerEvent) {
        if (up.pointerId !== pointerId) return;
        const destination = getPointerTarget(canvasRef.current, encounter, up);
        finish();
        if (destination) drop.current(nodeId, destination === "encounter" ? null : destination);
      }
      function handleCancel(cancel: PointerEvent) {
        if (cancel.pointerId === pointerId) finish();
      }
      function handleKeyDown(key: KeyboardEvent) {
        if (key.key === "Escape") finish();
      }

      cancelTransfer = finish;
      window.addEventListener("pointermove", handleMove);
      window.addEventListener("pointerup", handleUp);
      window.addEventListener("pointercancel", handleCancel);
      window.addEventListener("keydown", handleKeyDown);
      window.addEventListener("blur", finish);
    }

    window.addEventListener(COMPACT_CANVAS_TRANSFER_EVENT, handleStart);
    return () => {
      window.removeEventListener(COMPACT_CANVAS_TRANSFER_EVENT, handleStart);
      cancelTransfer?.();
    };
  }, [canvasRef, enabled, encounter, library, x, y]);

  return { preview, target };
}
