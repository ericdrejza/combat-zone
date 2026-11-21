import { useEffect, useState } from 'react';
import type { CanvasSize } from '@core/layout/polygonCanvasBounds';
import { normalizePlayerAspectRatio, validPlayerAspectRatio } from './playerAspectRatio';

import { AspectRatioOptions, ASPECT_RATIO_PRESETS, aspectRatioOption, findAspectRatioPreset } from '@ui/controls/AspectRatioOptions';

const control = 'min-w-0 rounded-lg border border-canvas-line bg-canvas-surface px-2 py-1 text-sm text-canvas-ink hover:border-canvas-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canvas-ink';

/** Custom drafts never replace a valid frame until both dimensions are valid. */
export function PlayerAspectRatioControl({ value, onChange, fullFrame, label = 'Player aspect ratio', id, selectClassName = control, 'aria-describedby': describedBy }: {
  value: CanvasSize; onChange: (size: CanvasSize) => void; fullFrame?: { selected: boolean; select: () => void }; label?: string;
  id?: string; selectClassName?: string; 'aria-describedby'?: string;
}) {
  const preset = findAspectRatioPreset(value);
  const [custom, setCustom] = useState(false);
  const [width, setWidth] = useState(String(value.width));
  const [height, setHeight] = useState(String(value.height));
  const fullSelected = fullFrame?.selected ?? false;
  useEffect(() => {
    setCustom(false);
    setWidth(String(value.width));
    setHeight(String(value.height));
  }, [value.width, value.height, fullSelected]);
  const draft = { width: Number(width), height: Number(height) };
  const valid = /^\d+$/.test(width) && /^\d+$/.test(height) && validPlayerAspectRatio(draft);
  const full = fullSelected && !custom;
  return <fieldset className="flex min-w-0 flex-wrap items-center gap-2">
    <legend className="sr-only">{label}</legend>
    <select id={id} aria-label={id ? undefined : label} aria-describedby={describedBy} className={selectClassName} value={full ? 'full' : custom || !preset ? 'custom' : aspectRatioOption(preset)} onChange={event => {
      const selected = event.currentTarget.value;
      setCustom(selected === 'custom');
      if (selected === 'full') fullFrame?.select();
      const nextPreset = ASPECT_RATIO_PRESETS.find(ratio => aspectRatioOption(ratio) === selected);
      if (nextPreset) onChange(normalizePlayerAspectRatio(nextPreset));
    }}>
      <AspectRatioOptions allowFull={Boolean(fullFrame)} />
    </select>
    {!full && (custom || !preset) ? <>
      <input aria-label={`${label} width`} aria-invalid={!valid} className={`${control} w-24`} inputMode="numeric" value={width} onChange={event => setWidth(event.currentTarget.value)} />
      <span aria-hidden="true">:</span>
      <input aria-label={`${label} height`} aria-invalid={!valid} className={`${control} w-24`} inputMode="numeric" value={height} onChange={event => setHeight(event.currentTarget.value)} />
      <button className={`${control} disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-canvas-line`} disabled={!valid} onClick={() => onChange(normalizePlayerAspectRatio(draft))} type="button">Apply ratio</button>
      {!valid ? <span className="text-sm text-canvas-muted" role="alert">Enter positive whole numbers for the ratio.</span> : null}
    </> : null}
  </fieldset>;
}
