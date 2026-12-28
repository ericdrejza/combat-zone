import { UsersRound } from "lucide-react";
import { TOOL_ICONS } from "@ui/toolbar/toolbarItems";
import { forwardRef, useEffect, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useSelector } from "react-redux";
import type { RootState } from "@store/store";
import { chatSuggestions, targetArrowSuffix, type ChatSuggestion } from "@core/dice/chatSuggestions";
import { referenceQuote } from "@core/dice/referenceSyntax";
import { suggestionSuffix } from "@core/dice/suggestionMatching";

const EMPTY_IDS: string[] = [];
const EMPTY_BINDINGS: Record<string, string> = {};
import { TARGET_PREVIEW_EVENT } from "@ui/canvas/locator/targetPreviewEvent";
export { TARGET_PREVIEW_EVENT } from "@ui/canvas/locator/targetPreviewEvent";
let currentPreviewOwner: symbol | undefined;
export function previewDiceTarget(ids: string[] | string | null, owner?: symbol) {
  const actorIds = typeof ids === "string" ? [ids] : ids ?? [];
  // A dismissed suggestion must not clear a newer preview from a focused reference.
  if (!actorIds.length && owner !== undefined && currentPreviewOwner !== owner) return;
  currentPreviewOwner = actorIds.length ? owner : undefined;
  window.dispatchEvent(new CustomEvent(TARGET_PREVIEW_EVENT, { detail: actorIds }));
}
export type SuggestionKeys = {
  handleKeyDown: (event: KeyboardEvent<HTMLElement>) => boolean;
  resumeEditing: (restore?: boolean) => void;
  onDraftEdit: (nextDraft: string, nextCaret: number) => void;
  onDraftRestore: () => void;
};
function suggestionFragment(choice: ChatSuggestion, draft: string, caret: number) {
  const raw = draft.slice(choice.start, caret);
  return choice.kind === "command" ? raw : raw.replace(/^@/, "").replace(/^["']/, "");
}
function completionSuffix(choice: ChatSuggestion, draft: string, caret: number) {
  return suggestionSuffix(choice.name, suggestionFragment(choice, draft, caret),
    choice.kind !== "command" && !referenceQuote(draft.slice(choice.start, caret)));
}
/** Pointer and keyboard selection share completion, scrolling, and canvas target previews. */
export const MentionSuggestions = forwardRef<SuggestionKeys, {
  draft: string; caret: number; sourceId?: string; inputRef: RefObject<HTMLTextAreaElement>;
  bindings?: Record<string, string>;
  disabled?: boolean;
  hideReferenceSuggestions?: boolean;
  children: (suffix: string) => ReactNode;
  onChoose: (text: string, binding: ChatSuggestion["binding"], caret: number) => void;
}>(function MentionSuggestions({ draft, caret, onChoose, children, disabled, hideReferenceSuggestions, sourceId, bindings = EMPTY_BINDINGS, inputRef }, ref) {
  const input = inputRef.current;
  const state = useSelector((s: RootState) => s.encounter.present);
  const selectedActorIds = useSelector((s: RootState) => s.interaction.selection.selectedEntityType === "actor" ? s.interaction.selection.selectedIds : EMPTY_IDS);
  const arrow = useMemo(() => disabled ? "" : targetArrowSuffix(state, draft, caret, bindings), [disabled, state, draft, caret, bindings]);
  const [spaceEdit, setSpaceEdit] = useState<{ draft: string; caret: number; choices: ChatSuggestion[] }>();
  const spaceChoices = spaceEdit?.draft === draft && spaceEdit.caret === caret ? spaceEdit.choices : undefined;
  const choices = useMemo(() => disabled || hideReferenceSuggestions || arrow ? [] : spaceChoices ?? chatSuggestions(state, draft, caret, sourceId, selectedActorIds, bindings), [disabled, hideReferenceSuggestions, arrow, spaceChoices, state, draft, caret, sourceId, selectedActorIds, bindings]);
  const signature = JSON.stringify(choices);
  const [navigation, setNavigation] = useState({ signature: "", index: -1, dismissed: false, keyboard: false });
  const [focused, setFocused] = useState(false);
  const [dismissedArrow, setDismissedArrow] = useState<string>();
  const previousMatch = useRef<{ key: string; start: number; prefix: string } | null>(null);
  const retainedIndex = choices.findIndex(choice => choice.key === previousMatch.current?.key && choice.start === previousMatch.current.start
    && draft.slice(0, choice.start) === previousMatch.current.prefix
    && completionSuffix(choice, draft, caret) !== null);
  const current = navigation.signature === signature ? navigation : { signature, index: retainedIndex >= 0 ? retainedIndex : choices.length ? 0 : -1, dismissed: false, keyboard: false };
  const visible = focused && !current.dismissed && choices.length > 0;
  const listId = useId();
  const list = useRef<HTMLDivElement>(null);
  const previewOwner = useRef(Symbol("chat-suggestions")).current;
  useLayoutEffect(() => {
    const editor = inputRef.current;
    if (!editor) return;
    const owner = editor.ownerDocument;
    let focusedWithin = false;
    const contains = (target: EventTarget | null) => target === editor || !!(target && "nodeType" in target && list.current?.contains(target as Node));
    const syncFocus = (target: EventTarget | null) => {
      const next = contains(target);
      if (next === focusedWithin) return;
      focusedWithin = next;
      setFocused(next);
      if (!next) setNavigation(previous => previous.dismissed ? previous : { signature: "", index: -1, dismissed: false, keyboard: false });
    };
    const focusIn = (event: FocusEvent) => syncFocus(event.target);
    const focusOut = (event: FocusEvent) => { if (contains(event.target)) syncFocus(event.relatedTarget); };
    const windowBlur = () => syncFocus(null);
    const windowFocus = () => syncFocus(owner.activeElement);
    syncFocus(owner.activeElement);
    // The suggestions live in a portal, so include their DOM subtree in the editor's focus boundary.
    owner.addEventListener("focusin", focusIn);
    owner.addEventListener("focusout", focusOut);
    owner.defaultView?.addEventListener("blur", windowBlur);
    owner.defaultView?.addEventListener("focus", windowFocus);
    return () => {
      owner.removeEventListener("focusin", focusIn);
      owner.removeEventListener("focusout", focusOut);
      owner.defaultView?.removeEventListener("blur", windowBlur);
      owner.defaultView?.removeEventListener("focus", windowFocus);
    };
  }, [inputRef]);
  const selection = useRef<{ start: number; end: number; direction: "forward" | "backward" | "none" } | null>(null);
  const active = visible ? choices[current.index] : undefined;
  const keyboardActive = !!active && current.keyboard;
  const inlineArrow = focused && dismissedArrow !== draft ? arrow : "";
  const suffix = active && caret === draft.length && caret === active.end && (!spaceChoices || referenceQuote(draft.slice(active.start, caret)))
    ? completionSuffix(active, draft, caret) ?? "" : inlineArrow;
  // Keep compact drawer suggestions within its modal accessibility tree.
  const overlayRoot = input?.closest<HTMLElement>('[role="dialog"][aria-modal="true"]') ?? input?.ownerDocument.body;
  useLayoutEffect(() => {
    const menu = list.current;
    const owner = input?.ownerDocument.defaultView;
    if (!visible || !input || !menu || !owner || !overlayRoot) return;
    const position = () => {
      const bounds = input.getBoundingClientRect();
      const inDocument = overlayRoot === input.ownerDocument.body;
      const rootBounds = overlayRoot.getBoundingClientRect();
      const left = inDocument ? owner.scrollX : overlayRoot.scrollLeft - rootBounds.left - overlayRoot.clientLeft;
      const top = inDocument ? owner.scrollY : overlayRoot.scrollTop - rootBounds.top - overlayRoot.clientTop;
      const availableTop = Math.max(inDocument ? 0 : rootBounds.top, owner.visualViewport?.offsetTop ?? 0);
      Object.assign(menu.style, {
        visibility: input.closest('[hidden]') ? "hidden" : "visible",
        left: `${bounds.left + left}px`,
        top: `${bounds.top + top - 4}px`,
        width: `${bounds.width}px`,
        maxHeight: `${Math.min(160, Math.max(0, bounds.top - availableTop - 8))}px`
      });
    };
    position();
    // The overlay is outside the scrolled dock, so track its anchor as the dock moves.
    owner.addEventListener("scroll", position, true);
    owner.addEventListener("resize", position);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(position);
    observer?.observe(input);
    return () => {
      owner.removeEventListener("scroll", position, true);
      owner.removeEventListener("resize", position);
      observer?.disconnect();
    };
  });
  useLayoutEffect(() => {
    previousMatch.current = active ? { key: active.key, start: active.start, prefix: draft.slice(0, active.start) } : null;
  });
  // Retain native textarea focus for typing and IME while active-descendant focus owns navigation.
  useLayoutEffect(() => {
    if (!input || !keyboardActive) return;
    const previous = input.style.caretColor;
    input.style.caretColor = "transparent";
    return () => { input.style.caretColor = previous; };
  }, [input, keyboardActive]);
  const preview = active?.actorIds.join("\0") ?? "";
  useEffect(() => {
    previewDiceTarget(preview ? preview.split("\0") : [], previewOwner);
    return () => previewDiceTarget(null, previewOwner);
  }, [preview, previewOwner]);
  useEffect(() => {
    if (!input || !visible && !inlineArrow) return;
    input.setAttribute("aria-autocomplete", inlineArrow ? "inline" : suffix ? "both" : "list");
    if (visible) {
      input.setAttribute("aria-controls", listId);
      input.setAttribute("aria-expanded", "true");
      if (active) input.setAttribute("aria-activedescendant", `${listId}-${current.index}`);
    }
    return () => { for (const attr of ["aria-controls", "aria-expanded", "aria-autocomplete", "aria-activedescendant"]) input.removeAttribute(attr); };
  }, [input, visible, active?.key, current.index, listId, suffix, inlineArrow]);
  useLayoutEffect(() => {
    const menu = list.current;
    const option = menu?.querySelector<HTMLElement>(`[data-index="${current.index}"]`);
    if (!active || !menu || !option) return;
    // Reveal the option only inside its menu; scrollIntoView can move the whole sidebar past its footer.
    const bounds = menu.getBoundingClientRect(), row = option.getBoundingClientRect();
    if (row.top < bounds.top) menu.scrollTop += row.top - bounds.top;
    else if (row.bottom > bounds.bottom) menu.scrollTop += row.bottom - bounds.bottom;
  }, [current.index, active?.key]);
  function focus(index: number, keyboard = false) {
    if (keyboard && !keyboardActive && input) selection.current = { start: input.selectionStart, end: input.selectionEnd, direction: input.selectionDirection };
    setNavigation({ signature, index, dismissed: false, keyboard });
    if (keyboard) input?.focus({ preventScroll: true });
  }
  function resumeEditing(restore = true, retainMatch = false) {
    if (restore && keyboardActive && input && selection.current) {
      input.focus({ preventScroll: true });
      input.setSelectionRange(selection.current.start, selection.current.end, selection.current.direction);
    }
    setNavigation({ signature, index: retainMatch ? current.index : -1, dismissed: false, keyboard: false });
  }
  function choose(choice: ChatSuggestion) {
    const text = draft.slice(0, choice.start) + choice.text + draft.slice(choice.end);
    onChoose(text, choice.binding, choice.start + choice.text.length);
    setDismissedArrow(undefined);
    setSpaceEdit(undefined);
    const nextBindings = choice.binding ? { ...bindings, [choice.binding.key]: choice.binding.id } : bindings;
    setNavigation({ signature: JSON.stringify(chatSuggestions(state, text, choice.start + choice.text.length, sourceId, selectedActorIds, nextBindings)), index: -1, dismissed: true, keyboard: false });
    previewDiceTarget(null, previewOwner);
  }
  function onDraftEdit(nextDraft: string, nextCaret: number) {
    // Native deletion can also come from a selection, cut, or a mobile keyboard.
    const removedSpacing = nextDraft.length < draft.length && nextDraft.trimEnd() === draft.trimEnd();
    setDismissedArrow(removedSpacing ? nextDraft : undefined);
    const added = nextDraft.slice(caret, nextCaret);
    const insertedSpace = /^ +$/.test(added) && nextDraft.slice(0, caret) === draft.slice(0, caret)
      && nextDraft.slice(nextCaret) === draft.slice(caret);
    if (!visible || !insertedSpace) {
      setSpaceEdit(undefined);
      return;
    }
    // Keep the same options in the same order while Space edits their text range.
    const adjusted = choices.map(choice => {
      const raw = draft.slice(choice.start, caret);
      const quote = referenceQuote(raw);
      const trailing = choice.end === caret && (!quote || raw.trimEnd().length > 1 && raw.trimEnd().endsWith(quote));
      const text = trailing ? (choice.kind === "command" && !spaceChoices ? choice.text.trimEnd() : choice.text) + added : choice.text;
      return { ...choice, end: choice.end + added.length, text };
    });
    setSpaceEdit({ draft: nextDraft, caret: nextCaret, choices: adjusted });
    setNavigation({ signature: JSON.stringify(adjusted), index: current.index, dismissed: false, keyboard: false });
  }
  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (!visible && !inlineArrow) return false;
    if (event.nativeEvent.isComposing || event.keyCode === 229) { resumeEditing(false); return false; }
    if (inlineArrow) {
      if (event.key === "Tab" && !event.shiftKey && event.currentTarget === input && input.selectionStart === input.selectionEnd) {
        event.preventDefault();
        onChoose(draft + inlineArrow, undefined, draft.length + inlineArrow.length);
        return true;
      }
      if (event.key === "Escape" || event.key === "Backspace") setDismissedArrow(draft);
      if (event.key === "Escape") { event.preventDefault(); return true; }
    }
    if (!visible) return false;
    if (event.key === "ArrowDown" || event.key === "ArrowUp" || keyboardActive && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      event.preventDefault();
      // Rows wrap upward from the composer, with ranked choices running left to right.
      const index = (event.key === "ArrowUp" || event.key === "ArrowRight") ? (current.index + 1) % choices.length : (current.index <= 0 ? choices.length : current.index) - 1;
      focus(index, true);
      return true;
    }
    if ((event.key === "Tab" || event.key === "Enter") && current.index >= 0) {
      event.preventDefault(); choose(choices[current.index]); return true;
    }
    // A focused option's native Space activation would bypass the shortcut above.
    if (event.key === " " && event.currentTarget === list.current) event.preventDefault();
    if (event.key === "Escape") { event.preventDefault(); resumeEditing(); setNavigation({ signature, index: -1, dismissed: true, keyboard: false }); return true; }
    if (keyboardActive) resumeEditing(true, true);
    return false;
  }
  useImperativeHandle(ref, () => ({ handleKeyDown, resumeEditing, onDraftEdit, onDraftRestore: () => {
    setDismissedArrow(undefined);
    setSpaceEdit(undefined);
  } }));
  // Render the preview with the editor so a commit can never pair a new draft with an old suffix.
  return <>{children(suffix)}{visible && overlayRoot ? createPortal(<div onKeyDown={handleKeyDown} ref={list} id={listId} role="listbox" aria-label="Chat suggestions" className="absolute z-[80] flex max-h-40 -translate-y-full flex-wrap-reverse gap-1 overflow-y-auto rounded-xl border border-canvas-line bg-canvas-panel p-2 shadow-lg">{choices.map((c, i) => {
    const Icon = c.kind === "actor" ? TOOL_ICONS.actor : c.kind === "zone" ? TOOL_ICONS.zone : c.kind === "faction" ? UsersRound : null;
    const kindLabel = c.kind === "actor" ? "Actor" : c.kind === "zone" ? "Zone" : c.kind === "faction" ? "Faction" : null;
    return <button key={c.key} id={`${listId}-${i}`} data-index={i} type="button" role="option" aria-label={kindLabel ? `${c.name} (${kindLabel}${c.detail ? `, ${c.detail}` : ""})` : c.name} aria-selected={current.index === i}
      className={`inline-flex max-w-full items-center gap-1.5 break-words rounded border p-2 text-sm hover:bg-canvas focus-visible:ring-2 focus-visible:ring-canvas-ink ${current.index === i ? "border-canvas-ink bg-canvas" : "border-canvas-line"}`}
      onMouseEnter={() => focus(i)} onMouseLeave={() => { if (!keyboardActive && !spaceChoices) focus(-1); }} onFocus={() => focus(i, true)} onBlur={event => { if (event.relatedTarget !== input) focus(-1); }} onMouseDown={e => e.preventDefault()} onClick={() => choose(c)}>
      {Icon ? <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-canvas-muted" /> : null}<span className="min-w-0 break-words">{c.name}</span>{c.detail ? <span className="text-xs text-canvas-muted">({c.detail})</span> : null}
    </button>;
  })}</div>, overlayRoot) : null}</>;
});
