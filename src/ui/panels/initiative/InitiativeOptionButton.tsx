import type { ButtonHTMLAttributes } from "react";
import { Delete, type LucideIcon } from "lucide-react";
import { TouchTooltip } from "@ui/toolbar/TouchTooltip";

export function InitiativeOptionButton({ label, icon: Icon, outlined, destructive, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  icon: LucideIcon;
  outlined?: boolean;
  destructive?: boolean;
}) {
  return <TouchTooltip label={props.title ?? label}>
    <button
      {...props}
      aria-label={label}
      className={`rounded-lg p-2 text-canvas-muted enabled:hover:bg-canvas-surface focus-visible:ring-2 focus-visible:ring-canvas-ink disabled:cursor-not-allowed disabled:opacity-40 ${
        destructive ? "enabled:hover:text-red-700 dark:enabled:hover:text-red-500" : "enabled:hover:text-canvas-ink"
      }`}
      title={props.title ?? label}
      type="button"
    >
      <Icon aria-hidden="true" className={`h-4 w-4 ${outlined ? "rounded border border-current" : ""}`} />
    </button>
  </TouchTooltip>;
}

export function InitiativeRemoveButton({ name, linked, onClick }: {
  name: string;
  linked: boolean;
  onClick: () => void;
}) {
  const target = linked ? `link to ${name}` : name;
  return <InitiativeOptionButton autoFocus destructive icon={Delete} label={`Remove ${target} from initiative`} onClick={onClick} />;
}
