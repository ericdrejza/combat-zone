import { Link, UserRound } from "lucide-react";
import { useState } from "react";
import { ListEditDialog } from "@ui/controls/ListEditDialog";

type Props = {
  onClose: () => void;
  onSave: (name: string) => void;
  disabled: boolean;
} & (
  | { originalName: string }
  | { sourceName?: string; onLink: () => void }
);

export function InitiativeEntryDialog(props: Props) {
  const { disabled, onClose, onSave } = props;
  const originalName = "originalName" in props ? props.originalName : undefined;
  const [name, setName] = useState(originalName ?? "");
  const trimmedName = name.trim();
  const sourceName = "sourceName" in props ? props.sourceName : undefined;
  const onLink = "onLink" in props ? props.onLink : undefined;

  return <ListEditDialog
    title={originalName === undefined ? "Add initiative entry" : "Rename initiative entry"}
    onClose={onClose}
    onSave={() => onSave(trimmedName)}
    disabled={disabled}
    saveDisabled={!trimmedName || trimmedName === originalName}
  >
    <label className="block space-y-1 text-sm font-medium">
      Entry name
      <input
        className="w-full rounded-lg border border-canvas-line bg-canvas-surface px-3 py-2 focus-visible:ring-2 focus-visible:ring-canvas-ink"
        data-dialog-initial-focus="true"
        onChange={(event) => setName(event.currentTarget.value)}
        value={name}
      />
    </label>
    {onLink ? <button
      className="flex max-w-full items-center gap-2 rounded-lg border border-canvas-line px-3 py-2 text-left enabled:hover:bg-canvas-surface focus-visible:ring-2 focus-visible:ring-canvas-ink disabled:cursor-not-allowed disabled:text-canvas-muted disabled:opacity-40"
      disabled={sourceName === undefined}
      onClick={onLink}
      type="button"
    >
      <span aria-hidden="true" className="relative h-5 w-5 shrink-0">
        <UserRound className="h-4 w-4" />
        <Link className="absolute bottom-0 right-0 h-3 w-3 rounded bg-canvas-panel" />
      </span>
      <span className="break-all">{sourceName === undefined ? "Link to selected entry" : `Link to ${sourceName}`}</span>
    </button> : null}
  </ListEditDialog>;
}
