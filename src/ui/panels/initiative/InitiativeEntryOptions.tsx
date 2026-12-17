import { ChevronsDown, ChevronsUp, SquarePen, Wrench } from "lucide-react";
import { InitiativeQuickSelect } from "./InitiativeQuickSelect";
import { InitiativeOptionButton, InitiativeRemoveButton } from "./InitiativeOptionButton";

export function InitiativeEntryOptions({ name, linked, disabled, atFirst, atLast, onRemove, onRename, onPlace }: {
  name: string;
  linked: boolean;
  disabled: boolean;
  atFirst: boolean;
  atLast: boolean;
  onRemove: () => void;
  onRename?: () => void;
  onPlace: (position: "first" | "last") => void;
}) {
  return <InitiativeQuickSelect label={`${name} options`} icon={Wrench} disabled={disabled}>
    {(choose) => <>
      <InitiativeRemoveButton name={name} linked={linked} onClick={() => choose(onRemove)} />
      {onRename ? <InitiativeOptionButton icon={SquarePen} label={`Edit ${name} text`} onClick={() => choose(onRename)} /> : null}
      <InitiativeOptionButton disabled={atFirst} icon={ChevronsUp} outlined label="Place first" onClick={() => choose(() => onPlace("first"))} />
      <InitiativeOptionButton disabled={atLast} icon={ChevronsDown} outlined label="Place last" onClick={() => choose(() => onPlace("last"))} />
    </>}
  </InitiativeQuickSelect>;
}
