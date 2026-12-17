import { Fragment } from "react";
import type { ReactNode } from "react";
import type { ToolId } from "@interaction/tools/toolRegistry";
import { TOOLBAR_ITEMS } from "./toolbarItems";
import { useToolMenuReveal } from "./useToolMenuReveal";

type Props = {
  dropdown: boolean;
  compactScroller?: HTMLElement | null;
  activeToolId: ToolId;
  keepFocusUntilToolClick?: boolean;
  onSelect: (tool: ToolId) => void;
  renderTool: (item: (typeof TOOLBAR_ITEMS)[number]) => ReactNode;
};

/** Keep tool components mounted so changing presentation preserves dialogs and drafts. */
function getPrimaryToolButton(target: EventTarget, group: HTMLElement) {
  if (!(target instanceof Element) || target.closest("[data-toolbar-subtools]")) return null;
  const button = target.closest<HTMLButtonElement>("button[aria-pressed]");
  return button && group.contains(button) ? button : null;
}

export function ToolMenu({ dropdown, compactScroller = null, activeToolId, keepFocusUntilToolClick, onSelect, renderTool }: Props) {
  const reveal = useToolMenuReveal(dropdown, compactScroller);
  const toolGroupClassName = dropdown ? "contents [&_[data-toolbar-tool-label]]:hidden" : "contents";
  return <>
    {dropdown ? <select aria-label="Choose tool" value={activeToolId}
      className="h-11 max-w-40 shrink-0 rounded-full border border-canvas-line bg-canvas-surface px-3 text-sm text-canvas-ink hover:bg-canvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-canvas-ink lg:h-auto lg:py-1.5"
      onChange={event => onSelect(event.currentTarget.value as ToolId)}>
      {TOOLBAR_ITEMS.map(tool =>
        <option key={tool.id} value={tool.id}>{tool.label}</option>)}
    </select> : null}
    {TOOLBAR_ITEMS.map((tool, index) => <Fragment key={tool.id}>
      {!dropdown && index > 0 ? <span
        aria-orientation="vertical"
        className="mx-1 h-8 w-px shrink-0 self-center bg-canvas-line"
        role="separator"
      /> : null}
      <div data-toolbar-tool={tool.id}
        onMouseDown={event => {
          // Let the tool handle the click before blur ends inline title editing.
          if (keepFocusUntilToolClick && event.button === 0 && getPrimaryToolButton(event.target, event.currentTarget)) {
            event.preventDefault();
          }
        }}
        onClick={event => {
          if (keepFocusUntilToolClick) getPrimaryToolButton(event.target, event.currentTarget)?.focus();
          reveal(event, TOOLBAR_ITEMS[index + 1]?.id, TOOLBAR_ITEMS[index - 1]?.id);
        }}
        hidden={dropdown && tool.id !== activeToolId}
        className={dropdown && tool.id !== activeToolId ? "hidden" : toolGroupClassName}>
        {renderTool(tool)}
      </div>
    </Fragment>)}
  </>;
}
