import type { CanvasSize } from '@core/layout/polygonCanvasBounds';

export const ASPECT_RATIO_PRESETS: readonly CanvasSize[] = [
  { width: 16, height: 9 },
  { width: 16, height: 10 },
  { width: 4, height: 3 },
  { width: 21, height: 9 }
];

export function aspectRatioOption(ratio: CanvasSize): string {
  return `${ratio.width}:${ratio.height}`;
}

export function findAspectRatioPreset(ratio: CanvasSize): CanvasSize | undefined {
  return ASPECT_RATIO_PRESETS.find(preset => preset.width / preset.height === ratio.width / ratio.height);
}

/** Both the player frame and encounter canvas expose the same ratio choices. */
export function AspectRatioOptions({ allowFull = false }: { allowFull?: boolean }) {
  return <>
    {allowFull ? <option value="full">Full</option> : null}
    {ASPECT_RATIO_PRESETS.map(ratio => {
      const option = aspectRatioOption(ratio);
      return <option key={option} value={option}>{option}</option>;
    })}
    <option value="custom">Custom</option>
  </>;
}
