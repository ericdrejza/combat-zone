import { ChevronDown, ChevronUp } from "lucide-react";

import { TouchTooltip } from "@ui/toolbar/TouchTooltip";

type CompactPanelMenuChevronProps = {
  expanded: boolean;
  menuId: string;
  onActivate: () => void;
};

export function CompactPanelMenuChevron({ expanded, menuId, onActivate }: CompactPanelMenuChevronProps) {
  const Icon = expanded ? ChevronDown : ChevronUp;
  const label = expanded ? "Collapse panel menu" : "Expand panel menu";

  return (
    <TouchTooltip label={label}>
      <span
        aria-controls={menuId}
        aria-expanded={expanded}
        aria-haspopup={expanded ? undefined : "menu"}
        aria-label={label}
        className="flex h-11 w-11 cursor-pointer select-none items-center justify-center text-canvas-ink hover:text-canvas-muted focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-canvas-ink"
        onClick={onActivate}
        onKeyDown={(event) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          if (!event.repeat) onActivate();
        }}
        role="button"
        tabIndex={0}
        title={label}
      >
        <Icon aria-hidden="true" className="h-5 w-5" />
      </span>
    </TouchTooltip>
  );
}
