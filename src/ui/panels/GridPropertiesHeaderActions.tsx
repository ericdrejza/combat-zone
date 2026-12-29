import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Eye, EyeOff, LayoutGrid } from 'lucide-react';
import type { RootState } from '@store/store';
import { cancelGridEditing, startGridCalibration } from '@interaction/interactionState';
import { selectRulerPropertiesArtifact } from '@interaction/rulerState';
import { useKeyboardEncounterCommit } from '@ui/canvas/useKeyboardEncounterCommit';
import { usePersistence } from '@ui/persistence/PersistenceProvider';
import { ToolbarOptionButton } from '@ui/toolbar/ToolbarOption';

export function GridPropertiesHeaderActions() {
  const encounter = useSelector((state: RootState) => state.encounter.present);
  const activeToolId = useSelector((state: RootState) => state.interaction.activeToolId);
  const aligning = useSelector((state: RootState) => state.interaction.gridCalibrationActive);
  const ruler = useSelector(selectRulerPropertiesArtifact);
  const { readOnly } = usePersistence();
  const dispatch = useDispatch(), commit = useKeyboardEncounterCommit();
  const [busy, setBusy] = useState(false), [error, setError] = useState(false);

  async function toggleVisibility() {
    setBusy(true);
    setError(false);
    try {
      const applied = await commit('grid.update', {}, state => ({ ...state, grid: { ...state.grid, visible: !state.grid.visible } }));
      if (!applied) setError(true);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  if (activeToolId !== 'grid' || ruler) return null;
  return <>
    <ToolbarOptionButton aria-label="Grid visibility" active={encounter.grid.visible} aria-pressed={encounter.grid.visible}
      disabled={readOnly || aligning || busy} onClick={() => void toggleVisibility()} type="button">
      {encounter.grid.visible ? <Eye size={16} /> : <EyeOff size={16} />}
    </ToolbarOptionButton>
    <ToolbarOptionButton aria-label="Grid alignment" active={aligning} aria-pressed={aligning} aria-expanded={aligning}
      disabled={readOnly || busy} onClick={() => dispatch(aligning ? cancelGridEditing() : startGridCalibration(encounter.grid.type))} type="button">
      <LayoutGrid size={16} />
    </ToolbarOptionButton>
    {error ? <span role="alert" className="text-xs text-red-600">Grid visibility could not be changed.</span> : null}
  </>;
}
