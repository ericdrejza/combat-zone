import { createContext, useContext, useCallback, type ReactNode } from 'react';
import { useTheme } from '@ui/theme/ThemeProvider';
import { CANVAS_BACKGROUND_COLORS } from '@ui/canvas/canvasConstants';
import type { BackgroundPixelReader } from './actorSurfaceContrast';

const Context = createContext<BackgroundPixelReader | null>(null);

/** Share the decoded map pixels between stationary tokens and drag portal visuals. */
export function ActorSurfaceProvider({ readBackground, children }: {
  readBackground?: BackgroundPixelReader;
  children: ReactNode;
}) {
  const { theme } = useTheme();
  const fallback = useCallback(() => CANVAS_BACKGROUND_COLORS[theme], [theme]);
  return <Context.Provider value={readBackground ?? fallback}>
    {children}
  </Context.Provider>;
}

export const useActorBackgroundPixel = () => useContext(Context);
