import { useLayoutEffect, useRef } from "react";
import { motion, type Transition } from "motion/react";
import type { ActorShape } from "@entities/actor/types";

const DEFAULT_FONT_SIZE = 10;
const MIN_FONT_SIZE = 7;
const MAX_CACHED_LABELS = 256;
const measuredFontSizes = new WeakMap<Document, Map<string, number>>();

function fontSizeCache(document: Document) {
  let cache = measuredFontSizes.get(document);
  if (!cache) {
    cache = new Map();
    measuredFontSizes.set(document, cache);
    const sizes = cache;
    document.fonts?.addEventListener('loading', () => sizes.clear());
  }
  return cache;
}

/** Wrap fallback names, shrinking only when needed and preserving a readable minimum. */
export function ActorTokenName({ name, shape, radius, color, transition }: {
  name: string;
  shape: ActorShape;
  radius: number;
  color: string;
  transition: Transition;
}) {
  // An inscribed square keeps wrapped lines clear of a circular token's curved edges.
  const width = Math.max(1, radius * (shape === "circle" ? Math.SQRT2 : 2) - 6);
  const height = shape === "circle" ? width : Math.max(1, radius * 2 - 6);
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const text = textRef.current;
    if (!container || !text) return;
    let disposed = false;
    const document = container.ownerDocument;
    const cache = fontSizeCache(document);
    const fontsLoaded = () => document.fonts?.status !== 'loading';
    let fittedKey: string | undefined;
    const applyFontSize = (size: number) => {
      text.style.fontSize = `${size}px`;
      text.style.lineHeight = `${size * 1.2}px`;
    };
    const fit = (actualWidth: number, actualHeight: number) => {
      if (disposed || !actualWidth || !actualHeight) return;
      const key = JSON.stringify([name, Math.round(actualWidth), Math.round(actualHeight)]);
      if (fontsLoaded() && fittedKey === key) return;
      const cached = fontsLoaded() ? cache.get(key) : undefined;
      if (cached !== undefined) {
        applyFontSize(cached);
        fittedKey = key;
        return;
      }
      let size = DEFAULT_FONT_SIZE;
      // Measure in local CSS pixels so canvas zoom does not change the chosen size.
      for (; size >= MIN_FONT_SIZE; size -= 0.5) {
        applyFontSize(size);
        if (text.scrollWidth <= actualWidth && text.scrollHeight <= actualHeight) break;
      }
      if (fontsLoaded()) {
        const oldest = cache.keys().next().value;
        if (cache.size >= MAX_CACHED_LABELS && oldest !== undefined) cache.delete(oldest);
        cache.set(key, Math.max(size, MIN_FONT_SIZE));
        fittedKey = key;
      }
    };
    // Selecting or dragging a token can mount the same label in another SVG.
    // Reuse its measured fit before paint, avoiding synchronous browser layout.
    const key = JSON.stringify([name, Math.round(width), Math.round(height)]);
    const cached = fontsLoaded() ? cache.get(key) : undefined;
    if (cached !== undefined) { applyFontSize(cached); fittedKey = key; }
    else fit(container.clientWidth, container.clientHeight);
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(entries => {
      const rect = entries[0]?.contentRect;
      if (rect) fit(Math.round(rect.width), Math.round(rect.height));
    });
    observer?.observe(container);
    if (!fontsLoaded()) void document.fonts.ready.then(() => {
      if (!disposed) fit(container.clientWidth, container.clientHeight);
    });
    return () => { disposed = true; observer?.disconnect(); };
  }, [name, width, height]);
  return <motion.foreignObject
    className="pointer-events-none overflow-visible"
    pointerEvents="none"
    initial={false}
    animate={{ attrX: -width / 2, attrY: -height / 2, width, height }}
    transition={transition}
  >
    <div ref={containerRef} className="flex h-full w-full items-center justify-center text-center text-[10px] font-bold leading-[12px]"
      style={{ color }}>
      <span ref={textRef} className="min-w-0 [overflow-wrap:anywhere]">{name.toUpperCase()}</span>
    </div>
  </motion.foreignObject>;
}
