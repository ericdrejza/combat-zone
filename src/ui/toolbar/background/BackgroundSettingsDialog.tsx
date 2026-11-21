import { X } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import type { EncounterState } from '@core/encounter/types';
import type { CanvasSize } from '@core/layout/polygonCanvasBounds';
import { getGridCoverage } from '@core/movement/gridCoverage';
import { AspectRatioOptions, ASPECT_RATIO_PRESETS, aspectRatioOption, findAspectRatioPreset } from '@ui/controls/AspectRatioOptions';
import { usePersistence } from '@ui/persistence/PersistenceProvider';
import { ToolbarOptionButton } from '../ToolbarOption';
import { getCanvasAspectResizeSize, type BackgroundAspectResize } from './backgroundSizing';

type Props = {
  encounter: EncounterState;
  availableSize: CanvasSize;
  onApply: (ratio: BackgroundAspectResize, isCurrent: () => boolean) => boolean | Promise<boolean>;
  onClose: () => void;
};

const field = 'min-w-0 rounded-lg border border-canvas-line bg-canvas-surface px-2 py-1 hover:border-canvas-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-canvas-ink disabled:cursor-not-allowed disabled:opacity-50';

export function BackgroundSettingsDialog({ encounter, availableSize, onApply, onClose }: Props) {
  const { readOnly } = usePersistence();
  const initialEncounter = useRef(encounter);
  const active = useRef(false);
  const opener = useRef(document.activeElement as HTMLElement | null);
  const form = useRef<HTMLFormElement>(null);
  const coverage = getGridCoverage(encounter);
  const [width, setWidth] = useState(String(coverage.width));
  const [height, setHeight] = useState(String(coverage.height));
  const [ratioOption, setRatioOption] = useState(() => {
    const preset = findAspectRatioPreset(coverage);
    return preset ? aspectRatioOption(preset) : 'custom';
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ratio = { width: Number(width), height: Number(height) };
  const aspect = ratio.width / ratio.height;
  const valid = ratio.width > 0 && ratio.height > 0 && aspect > 0 && Number.isFinite(aspect);
  const preset = ASPECT_RATIO_PRESETS.find(candidate => aspectRatioOption(candidate) === ratioOption);
  const selection = ratioOption === 'full' || ratioOption === 'match-background'
    ? ratioOption : preset ?? (valid ? ratio : null);
  const requested = selection ? getCanvasAspectResizeSize(selection, availableSize, encounter.backgroundImage) : null;

  useLayoutEffect(() => {
    active.current = true;
    const previousFocus = opener.current;
    form.current?.querySelector("button")?.focus();
    return () => {
      active.current = false;
      previousFocus?.focus();
    };
  }, []);

  useLayoutEffect(() => {
    if (encounter !== initialEncounter.current) onClose();
  }, [encounter, onClose]);

  function close() {
    active.current = false;
    onClose();
  }

  function handleKey(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
    if (event.key !== 'Tab') return;
    const controls = event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled)');
    const first = controls[0], last = controls[controls.length - 1];
    if (event.shiftKey ? event.target === first : event.target === last) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  }

  async function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selection || !requested || busy || readOnly) return;
    setBusy(true);
    setError('');
    try {
      const committed = await onApply(selection, () => active.current);
      if (!active.current) return;
      if (committed) close();
      else setError('Canvas size could not be applied. Check canvas fit and validation messages.');
    } catch {
      if (active.current) setError('Canvas size could not be applied.');
    } finally {
      if (active.current) setBusy(false);
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-end bg-black/20 p-3">
      <form ref={form} aria-label="Background settings" aria-modal="true" role="dialog" onKeyDown={handleKey} onSubmit={apply}
        className="max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl border border-canvas-line bg-canvas-panel p-4 text-canvas-ink shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold">Background settings</h2>
          <ToolbarOptionButton aria-label="Close background settings" onClick={close} type="button"><X size={18} aria-hidden="true" /></ToolbarOptionButton>
        </div>
        <label className="grid gap-1">Canvas aspect ratio
          <select className={field} value={ratioOption} onChange={event => setRatioOption(event.target.value)} disabled={busy}>
            {encounter.backgroundImage ? <option value="match-background">Match background image size</option> : null}
            <AspectRatioOptions allowFull />
          </select>
        </label>
        {ratioOption === 'custom' ? <div className="grid grid-cols-2 gap-2">
          <label className="grid min-w-0 gap-1">Width proportion
            <input className={field} inputMode="decimal" value={width} onChange={event => setWidth(event.target.value)} disabled={busy} />
          </label>
          <label className="grid min-w-0 gap-1">Height proportion
            <input className={field} inputMode="decimal" value={height} onChange={event => setHeight(event.target.value)} disabled={busy} />
          </label>
        </div> : null}
        {requested ? <output aria-label="Requested canvas dimensions" className="block text-sm text-canvas-muted">
          {requested.width} × {requested.height}
        </output> : <p role="alert" className="text-sm text-canvas-muted">Enter positive width and height proportions.</p>}
        {error ? <p role="alert" className="text-sm text-red-600">{error}</p> : null}
        <div className="flex flex-wrap justify-end gap-2">
          <ToolbarOptionButton type="button" onClick={close}>Cancel</ToolbarOptionButton>
          <ToolbarOptionButton type="submit" disabled={!requested || readOnly || busy}>{busy ? 'Applying…' : 'Apply'}</ToolbarOptionButton>
        </div>
      </form>
    </div>,
    document.body
  );
}
