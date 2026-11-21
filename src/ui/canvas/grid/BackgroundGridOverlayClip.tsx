import type { CanvasSize } from '@core/layout/polygonCanvasBounds';
import type { BackgroundGridClip } from '@core/rendering/backgroundGridClip';

/** Keep the grid's anchored margins and the stroke on its last complete boundary. */
export function BackgroundGridOverlayClip({ id, bounds, canvas, lineThickness }: {
  id: string;
  bounds: NonNullable<BackgroundGridClip['grid']>;
  canvas: CanvasSize;
  lineThickness: number;
}) {
  const { size: { width: right, height: bottom }, partialCells } = bounds;
  if (partialCells) {
    const limitId = `${id}-limits`;
    return <>
      <clipPath id={limitId}><rect width={right} height={bottom} /></clipPath>
      <clipPath id={id}>
        <path clipPath={`url(#${limitId})`} clipRule="evenodd"
          d={`M0,0H${canvas.width}V${canvas.height}H0Z${partialCells}`} />
      </clipPath>
    </>;
  }
  const strokeMargin = partialCells === undefined ? lineThickness / 2 : 0;
  return <clipPath id={id}><rect width={right + strokeMargin} height={bottom + strokeMargin} /></clipPath>;
}
