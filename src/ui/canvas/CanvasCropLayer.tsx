import { useId, type PropsWithChildren } from 'react';
import type { CanvasSize } from '@core/layout/polygonCanvasBounds';
import type { BackgroundGridClip } from '@core/rendering/backgroundGridClip';
import { useInterfacePreferences } from '@ui/interface_preferences/InterfacePreferenceProvider';
import { BackgroundGridOverlayClip } from './grid/BackgroundGridOverlayClip';

export function CanvasCropLayer({ clip, canvasSize, preserveGridStroke = false, children }: PropsWithChildren<{
  clip: BackgroundGridClip['grid'] | undefined;
  canvasSize: CanvasSize;
  preserveGridStroke?: boolean;
}>) {
  const id = `canvas-crop-${useId().replace(/:/g, '')}`;
  const { gridLineThickness } = useInterfacePreferences();
  if (clip === undefined) return children;
  if (clip === null) return null;
  return <>
    <defs><BackgroundGridOverlayClip id={id} bounds={clip} canvas={canvasSize} lineThickness={preserveGridStroke ? gridLineThickness : 0} /></defs>
    <g clipPath={`url(#${id})`}>{children}</g>
  </>;
}
