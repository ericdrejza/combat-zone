import { useState, type MouseEvent } from "react";
import { motion } from "motion/react";
import { TouchTooltip } from "@ui/toolbar/TouchTooltip";
import { useMotionPreference } from "@ui/motion_preferences/MotionPreferenceProvider";
import { DICE_BUTTON } from "./DiceIconButton";

const FAILURE_COLOR = "!border-red-300 bg-red-50 enabled:text-red-700 enabled:hover:!bg-red-100 dark:!border-red-800 dark:bg-red-950 dark:enabled:text-red-300 dark:enabled:hover:!bg-red-900";
export const SUCCESS_COLOR = "!border-green-300 bg-green-50 enabled:text-green-700 enabled:hover:!bg-green-100 dark:!border-green-800 dark:bg-green-950 dark:enabled:text-green-300 dark:enabled:hover:!bg-green-900";
export const MODIFIED_SUCCESS_OUTLINE = "rounded-lg ring-2 ring-green-500 dark:ring-green-400";

/** Keep the committed decision visible while keyboard focus moves between choices. */
export function CheckDecisionButton({ decision, selected, modified = false, disabled, initialFocus, onClick }: {
  decision: "hit" | "miss";
  selected: boolean;
  modified?: boolean;
  disabled: boolean;
  initialFocus?: boolean;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  const [focused, setFocused] = useState(false);
  const { animationsDisabled } = useMotionPreference();
  const success = decision === "hit";
  const label = success ? "Roll effect dice" : "Do not roll effect dice";
  const focusOutline = success ? "focus-visible:!outline-green-500 dark:focus-visible:!outline-green-400" : "focus-visible:!outline-red-500 dark:focus-visible:!outline-red-400";
  const committedOutline = success ? "border-green-500 dark:border-green-400" : "border-red-500 dark:border-red-400";
  return <TouchTooltip label={label}>
    <button type="button" title={label} data-decision={decision} data-dialog-initial-focus={initialFocus || undefined}
      className={`${DICE_BUTTON} relative focus-visible:!ring-0 ${success ? `${SUCCESS_COLOR} !rounded-r-none` : FAILURE_COLOR} ${selected ? `focus-visible:!outline focus-visible:outline-2 focus-visible:outline-offset-2 ${focusOutline}` : ""}`}
      disabled={disabled} aria-pressed={selected} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onClick={onClick}>
      {success ? "Success" : "Failure"}
      {selected && !modified ? <span aria-hidden="true" className={`pointer-events-none absolute inset-0 rounded-[inherit] border-2 ${committedOutline}`} /> : null}
      {focused && !selected && !disabled ? <motion.span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit] border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.35)] dark:shadow-none"
        initial={false} animate={{ opacity: animationsDisabled ? 1 : [1, 0.35, 1] }} transition={animationsDisabled ? { duration: 0 } : { duration: 2.8, repeat: Infinity, ease: "easeInOut" }} /> : null}
    </button>
  </TouchTooltip>;
}
