import { motion, useIsPresent } from "motion/react";
import type { KeyboardEvent, RefObject } from "react";

import { CompactPanelMenuChevron } from "./CompactPanelMenuChevron";
import type { CompactPanelDefinition, CompactPanelId } from "./compactPanelMetadata";
import { useCompactPanelMenuSwipe } from "./useCompactPanelMenuSwipe";

type CompactPanelMenuProps = {
  menuId: string;
  menuRef: RefObject<HTMLDivElement>;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  onPanelSelect: (panelId: CompactPanelId) => void;
  onClose: () => void;
  panels: readonly CompactPanelDefinition[];
  selectedPanelId: CompactPanelId;
};

export function CompactPanelMenu({
  menuId,
  menuRef,
  onClose,
  onKeyDown,
  onPanelSelect,
  panels,
  selectedPanelId
}: CompactPanelMenuProps) {
  function selectPanel(panelId: CompactPanelId) {
    if (panelId !== selectedPanelId) onPanelSelect(panelId);
  }

  const swipe = useCompactPanelMenuSwipe(selectPanel);
  const isPresent = useIsPresent();

  return (
    <motion.div
      aria-hidden={!isPresent}
      className={`absolute bottom-16 right-2 flex max-h-[calc(100%-4.5rem)] flex-col items-end gap-1 ${isPresent ? "pointer-events-auto" : "pointer-events-none"}`}
      initial={{ opacity: 0, y: 12, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12, scale: 0.94 }}
      transition={{ duration: 0.15 }}
    >
      <CompactPanelMenuChevron expanded menuId={menuId} onActivate={onClose} />
      <div
        aria-label="Choose panel"
        className="min-h-0 overflow-y-auto rounded-2xl border border-canvas-line bg-canvas-panel/95 p-1.5 shadow-xl backdrop-blur"
        id={menuId}
        onKeyDown={onKeyDown}
        onLostPointerCapture={swipe.endPointer}
        onPointerCancel={swipe.endPointer}
        onPointerMove={swipe.onPointerMove}
        onPointerUp={swipe.endPointer}
        ref={menuRef}
        role="menu"
      >
        {panels.map(({ id, title, Icon }) => {
          const selected = selectedPanelId === id;
          return (
            <button
              aria-label={title}
              aria-pressed={selected}
              className={`flex h-11 w-14 touch-none select-none flex-col items-center justify-center rounded-xl border text-canvas-ink focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-canvas-ink ${
                selected
                  ? "border-canvas-ink bg-canvas hover:bg-canvas-surface"
                  : "border-transparent hover:bg-canvas"
              }`}
              data-compact-panel-item={id}
              key={id}
              onClick={(event) => {
                if (swipe.consumesClick(event)) return;
                selectPanel(id);
                onClose();
              }}
              onPointerDown={(event) => swipe.onPointerDown(event, id)}
              role="menuitem"
              title={title}
              type="button"
            >
              <Icon aria-hidden="true" className="h-5 w-5" />
              {selected ? <span className="max-w-full truncate text-[11px] font-medium">{title}</span> : null}
            </button>
          );
        })}
      </div>
    </motion.div>
  );
}
