import { animate } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";
import type { HitPoints } from "@entities/actor/actorResources";
import { useOptionalAudioPlayback } from "@ui/audio/AudioPlaybackProvider";
import { useMotionPreference } from "@ui/motion_preferences/MotionPreferenceProvider";
import type { PresentedHealth, RollApplicationPresentation } from "./rollApplicationPresentation";

const healthSnapshot = (presentation: RollApplicationPresentation | undefined, endpoint: "before" | "after") =>
  Object.fromEntries((presentation ?? []).map(item => [item.actorId, item[endpoint]]));
// A full-width health change takes 1.8 seconds, regardless of maximum HP.
const FULL_BAR_SECONDS = 1.8;
const healthFraction = (hp: HitPoints) => hp.maximum > 0 ? Math.max(0, Math.min(1, hp.current / hp.maximum)) : 0;
const hasChange = (item: RollApplicationPresentation[number]) => item.before.current !== item.after.current || item.before.maximum !== item.after.maximum;

/** Replay committed HP changes in the order the actor tiles are rendered. */
export function useRollApplicationPresentation(presentation?: RollApplicationPresentation) {
  const listRef = useRef<HTMLDivElement>(null);
  const [health, setHealth] = useState<Record<string, PresentedHealth>>(() => healthSnapshot(presentation, "before"));
  const [running, setRunning] = useState(() => !!presentation?.some(item => hasChange(item) || item.audio.length));
  const [activeActorId, setActiveActorId] = useState<string | null>(null);
  const cancel = useRef<(() => void) | null>(null);
  const playback = useOptionalAudioPlayback();
  const { animationsDisabled } = useMotionPreference();
  const preferences = useRef({ play: playback?.playTriggeredBatch, animationsDisabled });
  preferences.current = { play: playback?.playTriggeredBatch, animationsDisabled };

  function finish() {
    setHealth(healthSnapshot(presentation, "after"));
    setActiveActorId(null);
    setRunning(false);
  }

  function skip() {
    cancel.current?.();
    finish();
  }

  useLayoutEffect(() => {
    setHealth(healthSnapshot(presentation, "before"));
    const hasSequence = !!presentation?.some(item => hasChange(item) || item.audio.length);
    setRunning(hasSequence);
    if (!hasSequence) return;
    let cancelled = false;
    let stopAnimation: (() => void) | undefined;
    function animateValue(from: number, to: number, duration: number, update: (value: number) => void, ease: "linear" | "easeOut" = "easeOut") {
      if (preferences.current.animationsDisabled || from === to || duration === 0) { update(to); return Promise.resolve(); }
      return new Promise<void>(resolve => {
        const animation = animate(from, to, { duration, ease, onUpdate: value => { if (!cancelled) update(value); }, onComplete: resolve });
        stopAnimation = () => { animation.stop(); resolve(); };
      });
    }
    function reveal(row: HTMLElement, list: HTMLDivElement) {
      const bounds = list.getBoundingClientRect();
      const tile = row.getBoundingClientRect();
      let target = list.scrollTop;
      if (tile.top < bounds.top || tile.height > bounds.height) target += tile.top - bounds.top;
      else if (tile.bottom > bounds.bottom) target += tile.bottom - bounds.bottom;
      target = Math.max(0, Math.min(list.scrollHeight - list.clientHeight, target));
      return animateValue(list.scrollTop, target, 0.18, value => { list.scrollTop = value; });
    }
    async function run() {
      const list = listRef.current;
      const rows = Array.from(list?.querySelectorAll<HTMLElement>("[data-apply-actor-id]") ?? []);
      for (const row of rows) {
        if (cancelled) return;
        const item = presentation!.find(change => change.actorId === row.dataset.applyActorId);
        if (!item || (!hasChange(item) && !item.audio.length)) continue;
        setActiveActorId(hasChange(item) ? item.actorId : null);
        if (list) await reveal(row, list);
        if (cancelled) return;
        const sound = (async () => {
          try { await preferences.current.play?.(item.audio); } catch { /* An unavailable sound must not hold up the confirmation. */ }
        })();
        const beforeFraction = healthFraction(item.before);
        const afterFraction = healthFraction(item.after);
        const duration = Math.abs(afterFraction - beforeFraction) * FULL_BAR_SECONDS;
        const bar = animateValue(0, 1, duration, progress => {
          setHealth(previous => ({ ...previous, [item.actorId]: {
            current: item.before.current + progress * (item.after.current - item.before.current),
            maximum: item.after.maximum,
            fillFraction: beforeFraction + progress * (afterFraction - beforeFraction)
          } }));
        }, "linear");
        await Promise.all([bar, sound]);
        if (cancelled) return;
        setHealth(previous => ({ ...previous, [item.actorId]: item.after }));
      }
      if (!cancelled) finish();
    }
    // Mount all tiles with their pre-application HP before starting the first animation.
    const frame = requestAnimationFrame(() => { void run(); });
    const stop = () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      stopAnimation?.();
    };
    cancel.current = stop;
    return () => { stop(); if (cancel.current === stop) cancel.current = null; };
  }, [presentation]);

  return { listRef, health, running, activeActorId, skip };
}
