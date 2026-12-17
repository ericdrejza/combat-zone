import { useInterfacePreferences } from "@ui/interface_preferences/InterfacePreferenceProvider";
import { getActorStatus } from "@entities/actor/actorStatus";
import type { Actor, ActorStatus } from "@entities/actor/types";
import { HEALTH_STATUSES as statuses } from "@ui/status/healthCatalog";
import { InitiativeOptionButton, InitiativeRemoveButton } from "./InitiativeOptionButton";
import { InitiativeQuickSelect } from "./InitiativeQuickSelect";

export function InitiativeStatusControl({ actor, displayName, linked, disabled, onRemove, onStatusChange }: {
  actor: Actor;
  displayName: string;
  linked: boolean;
  disabled: boolean;
  onRemove: () => void;
  onStatusChange: (status: ActorStatus) => void;
}) {
  const { reverseHealthStatusOrder } = useInterfacePreferences();
  const orderedStatuses = reverseHealthStatusOrder ? [...statuses].reverse() : statuses;
  const status = getActorStatus(actor);
  const current = statuses[status];
  return <InitiativeQuickSelect
    label={`${displayName} status: ${current.label}`}
    title={current.label}
    groupLabel={`${displayName} status options`}
    disabled={disabled}
    icon={current.Icon}
  >
    {(choose) => <>
      <InitiativeRemoveButton name={displayName} linked={linked} onClick={() => choose(onRemove)} />
      {orderedStatuses.map(({ value, label, Icon }) => <InitiativeOptionButton
        aria-pressed={status === value}
        icon={Icon}
        key={value}
        label={`Set ${displayName} status: ${label}`}
        onClick={() => choose(() => onStatusChange(value))}
        title={label}
      />)}
    </>}
  </InitiativeQuickSelect>;
}
