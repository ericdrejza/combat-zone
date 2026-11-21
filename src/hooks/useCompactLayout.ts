import { useEffect, useState } from "react";

export const COMPACT_LAYOUT_BREAKPOINT_PX = 1024;
export const COMPACT_LAYOUT_QUERY = `(width < ${COMPACT_LAYOUT_BREAKPOINT_PX}px)`;
const MEDIUM_LAYOUT_BREAKPOINT_PX = 768;

function useViewportQuery(query: string, matchesWidth: (width: number) => boolean): boolean {
  const [matches, setMatches] = useState(() => typeof window !== "undefined" &&
    (window.matchMedia?.(query).matches ?? matchesWidth(window.innerWidth)));

  useEffect(() => {
    const media = window.matchMedia?.(query);
    const update = () => setMatches(media?.matches ?? matchesWidth(window.innerWidth));
    update();
    if (media) {
      media.addEventListener("change", update);
      return () => media.removeEventListener("change", update);
    }
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [query, matchesWidth]);

  return matches;
}

const isCompact = (width: number) => width < COMPACT_LAYOUT_BREAKPOINT_PX;
const isMediumOrLarger = (width: number) => width >= MEDIUM_LAYOUT_BREAKPOINT_PX;

/** Keeps behavior and accessible DOM composition aligned with the lg breakpoint. */
export function useCompactLayout(): boolean {
  return useViewportQuery(COMPACT_LAYOUT_QUERY, isCompact);
}

export function useMediumLayout(): boolean {
  return useViewportQuery(`(width >= ${MEDIUM_LAYOUT_BREAKPOINT_PX}px)`, isMediumOrLarger);
}
