import { createPortal } from "react-dom";
import { motion } from "motion/react";
import { AudioAssetIcon } from "@ui/library/AudioAssetIcon";
import type { AudioCanvasTransferPreview } from "./useAudioCanvasTransfer";

export function AudioTransferPreview({ preview }: { preview: AudioCanvasTransferPreview }) {
  return createPortal(
    <motion.div
      aria-label={`Dragging ${preview.label}`}
      className="pointer-events-none [&_*]:pointer-events-none fixed left-0 top-0 z-[90] -ml-4 -mt-4 flex h-8 w-8 items-center justify-center rounded-full border border-canvas-line bg-canvas-surface text-canvas-ink"
      role="status"
      style={{ x: preview.x, y: preview.y }}
    >
      <AudioAssetIcon asset={preview.asset} className="h-4 w-4" />
    </motion.div>,
    document.body
  );
}
