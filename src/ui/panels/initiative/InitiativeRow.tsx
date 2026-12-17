import { ChevronLeft, ChevronRight, GripVertical, Link } from "lucide-react";
import { Reorder, motion, useDragControls } from "motion/react";
import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type MouseEvent,
  type ReactNode
} from "react";

import { RepeatButton } from "@ui/controls/RepeatButton";
import { INITIATIVE_MAX, INITIATIVE_MIN } from "@core/encounter/initiativeMutations";
import type { Actor } from "@entities/actor/types";
import { getActorStatus } from "@entities/actor/actorStatus";
import { useInterfacePreferences } from "@ui/interface_preferences/InterfacePreferenceProvider";
import { InitiativeActorLabel } from "./InitiativeActorLabel";
import { TouchTooltip } from "@ui/toolbar/TouchTooltip";

const activeFactionClasses: Record<Actor["layoutGroup"], string> = {
  ally: "border-green-500 bg-green-50 dark:border-green-400 dark:bg-green-950",
  enemy: "border-red-500 bg-red-50 dark:border-red-400 dark:bg-red-950",
  hero: "border-blue-500 bg-blue-50 dark:border-blue-400 dark:bg-blue-950",
  neutral: "border-yellow-500 bg-yellow-50 dark:border-yellow-400 dark:bg-yellow-950"
};

const activeIndicatorClasses: Record<Actor["layoutGroup"], string> = {
  ally: "bg-green-600 dark:bg-green-400",
  enemy: "bg-red-600 dark:bg-red-400",
  hero: "bg-blue-600 dark:bg-blue-400",
  neutral: "bg-yellow-600 dark:bg-yellow-400"
};

type InitiativeRowProps = {
  actor?: Actor;
  entryId: string;
  displayName: string;
  linked: boolean;
  disabled: boolean;
  active: boolean;
  initiativeValue: number | undefined;
  selected: boolean;
  onClick: (event: MouseEvent<HTMLElement>) => void;
  onDoubleClick: (event: MouseEvent<HTMLElement>) => void;
  onDrag: (pointerClientY: number) => void;
  onDragEnd: () => void;
  onInitiativeChange: (initiative: number | undefined) => void;
  onInvalidInitiative: (input: string) => void;
  quickSelect: ReactNode;
};

/** Renders one selectable, reorderable initiative participant. */
export function InitiativeRow({
  actor,
  entryId,
  displayName,
  linked,
  disabled,
  active,
  initiativeValue,
  selected,
  onClick,
  onDoubleClick,
  onDrag,
  onDragEnd,
  onInitiativeChange,
  onInvalidInitiative,
  quickSelect
}: InitiativeRowProps) {
  const dragControls = useDragControls();
  const { strikethroughDeadInitiativeNames } = useInterfacePreferences();
  const [draftValue, setDraftValue] = useState(initiativeValue?.toString() ?? "");
  const editSourceRef = useRef<"chevron" | "manual" | null>(null);
  const dead = actor !== undefined && getActorStatus(actor) === 0;
  const faction = actor?.layoutGroup ?? "neutral";

  useEffect(() => {
    if (editSourceRef.current === null) {
      setDraftValue(initiativeValue?.toString() ?? "");
    }
  }, [initiativeValue]);

  function parseDraft(): number | undefined | null {
    const trimmedValue = draftValue.trim();
    if (trimmedValue === "") return undefined;
    const value = Number(trimmedValue);
    return Number.isInteger(value) &&
      value >= INITIATIVE_MIN &&
      value <= INITIATIVE_MAX
      ? value
      : null;
  }

  function finalizeInitiativeEdit() {
    if (editSourceRef.current === null) return;
    editSourceRef.current = null;
    const value = parseDraft();
    if (value === null) {
      onInvalidInitiative(draftValue);
      setDraftValue(initiativeValue?.toString() ?? "");
      return;
    }
    onInitiativeChange(value);
  }

  function adjustInitiative(delta: -1 | 1) {
    const parsedDraft = parseDraft();
    const baseValue =
      parsedDraft === undefined ? 0 : parsedDraft ?? initiativeValue ?? 0;
    const nextValue = baseValue + delta;
    if (nextValue < INITIATIVE_MIN || nextValue > INITIATIVE_MAX) return;
    editSourceRef.current = "chevron";
    setDraftValue(nextValue.toString());
  }

  function handleEditorBlur(event: FocusEvent<HTMLSpanElement>) {
    if (
      event.relatedTarget &&
      event.currentTarget.contains(event.relatedTarget)
    ) {
      return;
    }
    finalizeInitiativeEdit();
  }

  const parsedDraft = parseDraft();

  const chevronVisibilityClasses = initiativeValue === undefined
    ? "group-hover/row:pointer-events-auto group-hover/row:opacity-100"
    : "group-hover/initiative:pointer-events-auto group-hover/initiative:opacity-100";

  return (
    <Reorder.Item
      aria-current={active ? "step" : undefined}
      className={`group/row relative flex items-center gap-2 rounded-xl border px-2 py-2 text-sm ${dead ? "text-canvas-muted" : ""}
        cursor-pointer ${
        active ? activeFactionClasses[faction] : "border-canvas-line bg-canvas-surface"
      }`}
      dragControls={dragControls}
      dragListener={false}
      data-initiative-entry-id={entryId}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onDrag={(event) => {
        if ("clientY" in event) onDrag(event.clientY);
      }}
      onDragEnd={onDragEnd}
      onMouseLeave={() => {
        if (editSourceRef.current === "chevron") finalizeInitiativeEdit();
      }}
      onMouseDown={(event) => {
        if (
          event.shiftKey &&
          !(event.target as Element).closest("input,button")
        ) {
          event.preventDefault();
        }
      }}
      value={entryId}
    >
      <TouchTooltip label={`Reorder ${displayName}`}><button
        aria-label={`Reorder ${displayName}`}
        className="rounded touch-none text-canvas-muted enabled:cursor-grab enabled:hover:bg-canvas enabled:hover:text-canvas-ink enabled:active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-canvas-ink disabled:cursor-not-allowed disabled:opacity-40"
        disabled={disabled}
        onClick={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
        onPointerDown={(event) => dragControls.start(event)}
        title={`Reorder ${displayName}`}
        type="button"
      >
        <GripVertical aria-hidden="true" className="h-4 w-4" />
      </button></TouchTooltip>
      {linked ? <Link aria-label="Linked entry" className="h-3.5 w-3.5 shrink-0 text-canvas-muted" role="img" /> : null}
      {actor
        ? <InitiativeActorLabel actor={actor} displayName={displayName} selected={selected} strikethrough={dead && strikethroughDeadInitiativeNames} />
        : <button
          aria-pressed={selected}
          className={`min-w-0 flex-1 truncate rounded px-1 text-left hover:bg-canvas focus-visible:ring-2 focus-visible:ring-canvas-ink ${selected ? "font-bold" : "font-medium"}`}
          type="button"
        >{displayName}</button>}
      {active ? (
        <motion.span
          aria-label={actor ? "Current actor" : "Current participant"}
          className={`h-2.5 w-2.5 shrink-0 rounded-full ${activeIndicatorClasses[faction]}`}
          layoutId="initiative-current-actor"
        />
      ) : null}
      <span
        className="group/initiative flex items-center gap-0"
        onBlur={handleEditorBlur}
      >
        <RepeatButton
          aria-label={`Decrease ${displayName} initiative`}
          className={`pointer-events-none rounded opacity-0 text-canvas-muted enabled:hover:text-canvas-ink focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-canvas-ink disabled:cursor-not-allowed ${chevronVisibilityClasses}`}
          disabled={disabled || (parsedDraft !== null && parsedDraft !== undefined && parsedDraft <= INITIATIVE_MIN)}
          onClick={(event) => {
            event.stopPropagation();
            adjustInitiative(-1);
          }}
          onDoubleClick={(event) => event.stopPropagation()}
          title={`Decrease ${displayName} initiative`}
          type="button"
        >
          <ChevronLeft aria-hidden="true" className="h-4 w-4" />
        </RepeatButton>
        <input
          aria-label={`${displayName} initiative`}
          disabled={disabled}
          className="w-9 border-0 bg-transparent px-0 py-1 text-center outline-none focus:ring-1 focus:ring-canvas-line"
          onChange={(event) => {
            editSourceRef.current = "manual";
            setDraftValue(event.currentTarget.value);
          }}
          inputMode="numeric"
          onBlur={() => {
            if (editSourceRef.current === "manual") finalizeInitiativeEdit();
          }}
          onClick={(event) => event.stopPropagation()}
          onDoubleClick={(event) => event.stopPropagation()}
          onFocus={(event) => event.target.select()}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              finalizeInitiativeEdit();
              event.currentTarget.blur();
            }
          }}
          type="text"
          value={draftValue}
        />
        <RepeatButton
          aria-label={`Increase ${displayName} initiative`}
          className={`pointer-events-none rounded opacity-0 text-canvas-muted enabled:hover:text-canvas-ink focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-canvas-ink disabled:cursor-not-allowed ${chevronVisibilityClasses}`}
          disabled={disabled || (parsedDraft !== null && parsedDraft !== undefined && parsedDraft >= INITIATIVE_MAX)}
          onClick={(event) => {
            event.stopPropagation();
            adjustInitiative(1);
          }}
          onDoubleClick={(event) => event.stopPropagation()}
          title={`Increase ${displayName} initiative`}
          type="button"
        >
          <ChevronRight aria-hidden="true" className="h-4 w-4" />
        </RepeatButton>
      </span>
      {quickSelect}
    </Reorder.Item>
  );
}
