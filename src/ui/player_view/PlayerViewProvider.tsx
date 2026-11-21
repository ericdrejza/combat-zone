import { createContext, useContext, useEffect, useState, type PropsWithChildren, type Dispatch, type SetStateAction } from 'react';
import { createPortal } from 'react-dom';
import { usePanelPopout } from '@hooks/usePanelPopout';
import { useCanvasPreferences } from '@ui/canvas_preferences/useCanvasPreferences';
import { matchesKeybind, useKeybinds } from '@ui/keybinds';
import { ignoreShortcut } from '@ui/keybinds/keyboardGuards';
import type { CanvasSize } from '@core/layout/polygonCanvasBounds';
import { PlayerProjection } from './PlayerProjection';
import { CanvasViewportContext } from '@ui/canvas/CanvasViewportContext';
import { CanvasZoomControls } from '@ui/toolbar/CanvasZoomControls';
import { PlayerFullscreenButton } from './PlayerFullscreenButton';
import { usePlayerCamera } from './usePlayerCamera';
import { DEFAULT_PLAYER_ASPECT_RATIO, normalizePlayerAspectRatio, playerProjectionSize } from './playerAspectRatio';
import { useFullPlayerFrame } from './useFullPlayerFrame';
import { usePlayerFullscreen, type PlayerFullscreen } from './usePlayerFullscreen';

type PlayerView = {
  zoomOptionsOpen: boolean; setZoomOptionsOpen: Dispatch<SetStateAction<boolean>>;
  zoomOptionsPinned: boolean; setZoomOptionsPinned: Dispatch<SetStateAction<boolean>>;
  preview: boolean; togglePreview: () => void; popoutOpen: boolean; togglePopout: () => void;
  resolution: CanvasSize; aspectRatio: CanvasSize; fullView: boolean; setFullView: () => void; setAspectRatio: (ratio: CanvasSize) => void;
  setPreviewSurface: (element: HTMLDivElement | null) => void;
  fullscreen: PlayerFullscreen;
  camera: ReturnType<typeof usePlayerCamera>;
};
const Context = createContext<PlayerView | null>(null);

/** One shared session controls both outputs; the popup is a portal, never another application/writer. */
export function PlayerViewProvider({ children }: PropsWithChildren) {
  const { preferences } = useCanvasPreferences();
  const [framing, setFraming] = useState<{ mode?: 'full' | 'fixed'; fixedRatio?: CanvasSize }>({});
  const { popup, root, toggle } = usePanelPopout('player', 'Player view', 960);
  const [previewSurface, setPreviewSurface] = useState<HTMLDivElement | null>(null);
  const defaultRatio = preferences.playerAspectRatio;
  const fullView = framing.mode ? framing.mode === 'full' : defaultRatio === 'full';
  const measuredRatio = useFullPlayerFrame(fullView, popup, previewSurface);
  const aspectRatio = framing.fixedRatio ?? (defaultRatio === 'full' ? DEFAULT_PLAYER_ASPECT_RATIO : defaultRatio);
  const resolution = playerProjectionSize(measuredRatio ?? aspectRatio);
  const [preview, setPreview] = useState(false);
  const [zoomOptionsOpen, setZoomOptionsOpen] = useState(false);
  const [zoomOptionsPinned, setZoomOptionsPinned] = useState(false);
  const camera = usePlayerCamera(resolution);
  const fullscreen = usePlayerFullscreen(popup?.document ?? null);
  const { bindings } = useKeybinds();
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if (event.repeat || event.isComposing || ignoreShortcut(event, true)) return;
      if (matchesKeybind(event, bindings['player.preview'])) { event.preventDefault(); setPreview(value => !value); }
      else if (matchesKeybind(event, bindings['player.popout'])) { event.preventDefault(); toggle(); }
    };
    window.addEventListener('keydown', handle);
    popup?.addEventListener('keydown', handle);
    return () => { window.removeEventListener('keydown', handle); popup?.removeEventListener('keydown', handle); };
  }, [bindings, popup, toggle]);
  return <Context.Provider value={{ zoomOptionsOpen, setZoomOptionsOpen, zoomOptionsPinned, setZoomOptionsPinned, preview, togglePreview: () => setPreview(value => !value),
    popoutOpen: Boolean(popup), togglePopout: toggle, fullscreen, resolution, aspectRatio, fullView, setPreviewSurface,
    setFullView: () => setFraming(current => ({ ...current, mode: 'full' })),
    setAspectRatio: ratio => setFraming({ mode: 'fixed', fixedRatio: normalizePlayerAspectRatio(ratio) }), camera }}>
    {children}
    {root ? createPortal(<main className="relative flex h-dvh w-screen flex-col overflow-hidden bg-black text-canvas-ink">
      <PlayerProjection camera={camera} resolution={resolution} surface="popout" />
      <div className="absolute inset-x-2 top-2 z-10 flex items-start justify-end gap-2 pointer-events-none">
        {!camera.following ? <CanvasViewportContext.Provider value={camera.viewport}>
          <div className="pointer-events-auto min-w-0"><CanvasZoomControls surface="popout" /></div>
        </CanvasViewportContext.Provider> : null}
        <div className="pointer-events-auto shrink-0"><PlayerFullscreenButton control={fullscreen} surface="popout" /></div>
      </div>
    </main>, root) : null}
  </Context.Provider>;
}

export function usePlayerView() {
  const value = useContext(Context);
  if (!value) throw new Error('Player view requires PlayerViewProvider.');
  return value;
}

export function useOptionalPlayerView() { return useContext(Context); }
