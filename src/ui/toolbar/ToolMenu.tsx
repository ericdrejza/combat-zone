import { Fragment } from "react";
import type { ReactNode } from "react";
import type { ToolId } from "@interaction/tools/toolRegistry";
import { TOOLBAR_ITEMS } from "./toolbarItems";
import { useToolMenuReveal } from "./useToolMenuReveal";

type Props = {
  dropdown: boolean;
  compactScroller?: HTMLElement | null;
  activeToolId: ToolId;
  onSelect: (tool: ToolId) => void;
  renderTool: (item: (typeof TOOLBAR_ITEMS)[number]) => ReactNode;
};

/** Keep tool components mounted so changing presentation preserves dialogs and drafts. */
export function ToolMenu({ dropdown, compactScroller = null, activeToolId, onSelect, renderTool }: Props) {
  const reveal = useToolMenuReveal(dropdown, compactScroller);
  return <>
    {dropdown ? <select aria-label="Choose tool" value={activeToolId}
      className="h-11 max-w-40 shrink-0 rounded-full border border-canvas-line bg-canvas-surface px-3 text-sm text-canvas-ink hover:bg-canvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-canvas-ink lg:h-auto lg:py-1.5"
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
        onClick={event => reveal(event, TOOLBAR_ITEMS[index + 1]?.id, TOOLBAR_ITEMS[index - 1]?.id)}
        hidden={dropdown && tool.id !== activeToolId}
        className={dropdown && tool.id !== activeToolId ? "hidden" : "contents"}>
        {renderTool(tool)}
      </div>
    </Fragment>)}
  </>;
}
