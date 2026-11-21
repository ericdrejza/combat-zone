import { useState } from 'react';
import { useSelector } from 'react-redux';
import { clipCanvasToBackground } from '@core/encounter/clipCanvasToBackground';
import type { RootState } from '@store/store';
import { useKeyboardEncounterCommit } from '@ui/canvas/useKeyboardEncounterCommit';
import { usePersistence } from '@ui/persistence/PersistenceProvider';
import { PreferenceSwitch } from './PreferenceSwitch';

export function BackgroundClippingSetting() {
  const encounter = useSelector((state: RootState) => state.encounter.present);
  const commit = useKeyboardEncounterCommit();
  const { readOnly } = usePersistence();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ encounterId: string; message: string }>();
  async function change(checked: boolean) {
    setBusy(true);
    setProblem(undefined);
    try {
      let failure: string | undefined;
      const saved = await commit('canvas.clipBackground', { enabled: checked }, state => {
        if (state.id !== encounter.id) return state;
        if (!checked) {
          const next = { ...state };
          delete next.clipBackgroundToFilledGridCells;
          return next;
        }
        const result = clipCanvasToBackground(state);
        failure = result.error;
        return result.state;
      });
      if (!saved) {
        setProblem({ encounterId: encounter.id, message: failure ?? 'The canvas clipping change could not be applied. Check the System log.' });
      }
    } finally {
      setBusy(false);
    }
  }
  return <>
    <PreferenceSwitch
      label="Clip background image to filled grid cells"
      description="Applies to the current encounter."
      checked={encounter.clipBackgroundToFilledGridCells === true}
      disabled={readOnly || busy || (!encounter.backgroundImage && !encounter.clipBackgroundToFilledGridCells)}
      onChange={checked => void change(checked)}
    />
    {problem?.encounterId === encounter.id ? <p role="alert" className="text-sm text-red-600">{problem.message}</p> : null}
  </>;
}
