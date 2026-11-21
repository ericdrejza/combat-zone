import { useLayoutEffect, useState } from 'react';

/** Preview mirrors the popout when open and measures its own drawable area otherwise. */
export function useFullPlayerFrame(enabled: boolean, popup: Window | null, preview: HTMLElement | null) {
  const source = popup ?? preview;
  const [measurement, setMeasurement] = useState<{ source: Window | HTMLElement; aspect: number } | null>(null);

  useLayoutEffect(() => {
    if (!enabled || !source) return;
    const ownerWindow = popup ?? preview?.ownerDocument.defaultView;
    const update = () => {
      const bounds = preview?.getBoundingClientRect();
      const width = popup?.innerWidth ?? bounds?.width ?? 0;
      const height = popup?.innerHeight ?? bounds?.height ?? 0;
      const aspect = width > 0 && height > 0 ? width / height : 0;
      setMeasurement(current => !aspect ? null : current?.source === source && current.aspect === aspect
        ? current : { source, aspect });
    };
    update();
    ownerWindow?.addEventListener('resize', update);
    const observer = !popup && preview && typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(update) : null;
    if (observer && preview) observer.observe(preview);
    return () => {
      observer?.disconnect();
      ownerWindow?.removeEventListener('resize', update);
    };
  }, [enabled, popup, preview, source]);

  return enabled && measurement?.source === source ? { width: measurement.aspect, height: 1 } : null;
}
