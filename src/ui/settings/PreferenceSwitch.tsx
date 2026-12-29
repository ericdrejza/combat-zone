import { SettingsRow } from "./SettingsLayout";
import { type ReactNode, useId } from "react";
import { motion } from "motion/react";
import { TouchTooltip } from "@ui/toolbar/TouchTooltip";

export function PreferenceSwitch({
  ariaLabel,
  disabled = false,
  title,
  checked,
  label,
  onChange,
  compact = false,
  description,
  secondaryControl
}: {
  ariaLabel?: string;
  disabled?: boolean;
  title?: string;
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
  compact?: boolean;
  description?: string;
  secondaryControl?: ReactNode;
}) {
  const controlId = useId();
  const helpId = `${controlId}-help`;
  const switchButton = <button
        id={controlId}
        disabled={disabled}
        title={title}
        aria-describedby={description ? helpId : undefined}
        aria-checked={checked}
        aria-label={ariaLabel ?? label}
        className={`${title ? "disabled:pointer-events-none" : ""} disabled:cursor-not-allowed disabled:opacity-40 enabled:hover:ring-2 enabled:hover:ring-canvas-muted focus-visible:ring-2 focus-visible:ring-canvas-ink relative h-6 w-11 shrink-0 rounded-full border transition-colors ${
          checked
            ? "border-canvas-ink bg-canvas-ink"
            : "border-canvas-line bg-canvas"
        }`}
        onClick={() => onChange(!checked)}
        role="switch"
        type="button"
      >
        <motion.span
          animate={{ x: checked ? 20 : 0 }}
          aria-hidden="true"
          className={`absolute left-0.5 top-0.5 h-[18px] w-[18px] rounded-full ${
            checked ? "bg-canvas-on-ink" : "bg-canvas-muted"
          }`}
          initial={false}
          transition={{ duration: 0.18, ease: "easeOut" }}
        />
      </button>;
  return (
    <SettingsRow controlId={controlId} label={label} descriptionId={helpId} description={description} compact={compact} inline alignment="center">
      <div className={`flex items-center gap-3 ${secondaryControl ? "w-full justify-between" : "justify-end"}`}>
      {secondaryControl}
      {title ? <TouchTooltip label={title} title={title}>{switchButton}</TouchTooltip> : switchButton}
      </div>
    </SettingsRow>
  );
}
