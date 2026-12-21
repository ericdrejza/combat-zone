import { Pencil, RefreshCw, RotateCcw } from "lucide-react";
import { RepeatButton } from "@ui/controls/RepeatButton";
import { DICE_BUTTON, DICE_INPUT, DiceIconButton } from "./DiceIconButton";

/** Amount drafts remain independent per actor as tiles regroup or wrap. */
export function RollApplicationAmount({ name, value, original, editing, disabled, onChange, onEdit, onReroll }: {
  name: string; value: string; original: number; editing: boolean; disabled: boolean; onChange: (value: string) => void; onEdit: () => void; onReroll: () => void;
}) {
  const modified = !value.trim() || Number(value) !== original;
  return <div className="mt-1 min-w-0 space-y-1">
    <div className="grid min-h-8 grid-cols-[1.5rem_minmax(0,1fr)_1.5rem] items-center gap-0.5 text-center">
      <DiceIconButton unwrapped className={`!p-1 ${editing ? "bg-canvas-surface" : ""}`} label={`Edit amount for ${name}`} aria-pressed={editing} disabled={disabled} onClick={onEdit}><Pencil className="h-3 w-3" /></DiceIconButton>
      {editing ? <input className={`${DICE_INPUT} mx-auto !w-full max-w-[3.5rem] !px-1 !py-1 text-center [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`} aria-label={`Amount for ${name}`} type="number" min="0" step="1" value={value} disabled={disabled} onChange={e => onChange(e.target.value)} /> : <span>{value}</span>}
      {modified ? <DiceIconButton unwrapped className="!p-1" label={`Revert amount for ${name}`} disabled={disabled} onClick={() => onChange(String(original))}><RotateCcw className="h-3 w-3" /></DiceIconButton> : <DiceIconButton unwrapped className="!p-1" label={`Reroll amount for ${name}`} disabled={disabled} onClick={onReroll}><RefreshCw className="h-3 w-3" /></DiceIconButton>}
    </div>
    {editing ? <div className="grid grid-cols-4 gap-0.5 text-xs">
      <button className={`${DICE_BUTTON} !px-0 !py-1`} type="button" disabled={disabled} onClick={() => onChange(String(Math.floor(Number(value) / 2)))}>/2</button>
      <RepeatButton className={`${DICE_BUTTON} !px-0 !py-1`} type="button" disabled={disabled || Number(value) <= 0} aria-label={`Decrease amount for ${name}`} onClick={() => onChange(String(Number(value) - 1))}>−</RepeatButton>
      <RepeatButton className={`${DICE_BUTTON} !px-0 !py-1`} type="button" disabled={disabled} aria-label={`Increase amount for ${name}`} onClick={() => onChange(String(Number(value) + 1))}>+</RepeatButton>
      <button className={`${DICE_BUTTON} !px-0 !py-1`} type="button" disabled={disabled} onClick={() => onChange(String(Number(value) * 2))}>×2</button>
    </div> : null}
  </div>;
}
