import { ROLLABLE_TARGETING_FOCUS_EVENT } from "@ui/dice/RollableTargetingProvider";
import { AnimatePresence, motion } from "motion/react";
import type { KeyboardEvent, ReactNode } from "react";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { COMPACT_CANVAS_TRANSFER_EVENT } from "@ui/canvas/compactCanvasTransfer";
import {
  COMPACT_PANEL_DEFINITIONS,
  type CompactPanelDefinition,
  type CompactPanelId
} from "./compactPanelMetadata";
import { CompactPanelDrawer } from "./CompactPanelDrawer";
import { CompactPanelMenu } from "./CompactPanelMenu";
import { CompactPanelMenuChevron } from "./CompactPanelMenuChevron";
import { useCompactPanelLauncherHold } from "./useCompactPanelLauncherHold";
import { useZonelessActorReveal } from "./zoneless_actors/zonelessActorReveal";
import { useChatReferenceRequest } from "@ui/dice/ChatReferenceShortcutProvider";

export type CompactPanelLauncherProps = {
  inline?: boolean;
  suspended?: boolean;
  overlayContainer?: Element | null;
  renderPanelContent?: (panel: CompactPanelDefinition) => ReactNode;
  renderPanelHeaderActions?: (panel: CompactPanelDefinition) => ReactNode;
  onPanelChange?: (panelId: CompactPanelId) => void;
  onDrawerChange?: (open: boolean) => void;
  selectedPanelId?: CompactPanelId;
  panels?: readonly CompactPanelDefinition[];
};

/** Keeps the mobile drawer and panel selection independent of the desktop docks. */
export function CompactPanelLauncher({
  inline = false,
  suspended = false,
  onDrawerChange,
  onPanelChange,
  panels = COMPACT_PANEL_DEFINITIONS,
  renderPanelContent,
  renderPanelHeaderActions,
  overlayContainer,
  selectedPanelId: controlledSelectedPanelId
}: CompactPanelLauncherProps) {
  const [internalSelectedPanelId, setInternalSelectedPanelId] =
    useState<CompactPanelId>("library");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();
  const launcherRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const focusMenuOnOpen = useRef(false);
  const selectedPanelId = controlledSelectedPanelId ?? internalSelectedPanelId;
  const selectedPanel =
    panels.find((panel) => panel.id === selectedPanelId) ?? panels[0];
  const hold = useCompactPanelLauncherHold(() => setMenuOpen(true));

  const setDrawer = useCallback(
    (open: boolean) => {
      setDrawerOpen(open);
      onDrawerChange?.(open);
      if (!open) {
        requestAnimationFrame(() => launcherRef.current?.focus());
      }
    },
    [onDrawerChange]
  );

  const selectPanel = useCallback(
    (panelId: CompactPanelId) => {
      if (!controlledSelectedPanelId) {
        setInternalSelectedPanelId(panelId);
      }
      onPanelChange?.(panelId);
    },
    [controlledSelectedPanelId, onPanelChange]
  );

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
    focusMenuOnOpen.current = false;
  }, []);

  const dismissMenu = useCallback(() => {
    closeMenu();
    launcherRef.current?.focus();
  }, [closeMenu]);

  const reveal = useZonelessActorReveal();
  const hasZoneless = panels.some(panel => panel.id === "zoneless");
  useLayoutEffect(() => {
    if (!reveal || !hasZoneless) return;
    closeMenu();
    selectPanel("zoneless");
    setDrawer(true);
  }, [reveal, hasZoneless, closeMenu, selectPanel, setDrawer]);
  const chatReference = useChatReferenceRequest();
  const hasLog = panels.some(panel => panel.id === "log");
  useLayoutEffect(() => {
    if (!chatReference?.requested || !hasLog) return;
    closeMenu();
    selectPanel("log");
    setDrawer(true);
  }, [chatReference?.requested, hasLog, closeMenu, selectPanel, setDrawer]);

  const focusSelectedPanel = useCallback(() => {
    menuRef.current
      ?.querySelector<HTMLButtonElement>(`[data-compact-panel-item="${selectedPanel?.id}"]`)
      ?.focus();
  }, [selectedPanel?.id]);

  useLayoutEffect(() => {
    if (!menuOpen || !focusMenuOnOpen.current) return;
    focusMenuOnOpen.current = false;
    focusSelectedPanel();
  }, [focusSelectedPanel, menuOpen]);

  useEffect(() => {
    function onDocumentKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (menuOpen) {
        event.preventDefault();
        dismissMenu();
      } else if (drawerOpen) {
        event.preventDefault();
        setDrawer(false);
      }
    }
    document.addEventListener("keydown", onDocumentKeyDown);
    return () => document.removeEventListener("keydown", onDocumentKeyDown);
  }, [dismissMenu, drawerOpen, menuOpen, setDrawer]);

  useEffect(() => {
    const closeForCanvasTransfer = () => {
      closeMenu();
      setDrawer(false);
    };
    window.addEventListener(COMPACT_CANVAS_TRANSFER_EVENT, closeForCanvasTransfer);
    return () => window.removeEventListener(COMPACT_CANVAS_TRANSFER_EVENT, closeForCanvasTransfer);
  }, [closeMenu, setDrawer]);

  useEffect(() => {
    function exposeCanvas() {
      closeMenu();
      setDrawerOpen(false);
      onDrawerChange?.(false);
    }
    window.addEventListener(ROLLABLE_TARGETING_FOCUS_EVENT, exposeCanvas);
    return () => window.removeEventListener(ROLLABLE_TARGETING_FOCUS_EVENT, exposeCanvas);
  }, [closeMenu, onDrawerChange]);

  function openMenuWithFocus() {
    if (menuOpen) {
      focusSelectedPanel();
      return;
    }
    focusMenuOnOpen.current = true;
    setMenuOpen(true);
  }

  function onLauncherKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    openMenuWithFocus();
  }

  function onMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>(
      "[data-compact-panel-item]"
    ));
    if (buttons.length === 0) return;
    event.preventDefault();
    const focusedIndex = buttons.findIndex((button) => button === event.target);
    const selectedIndex = panels.findIndex(({ id }) => id === selectedPanel?.id);
    const current = focusedIndex < 0 ? selectedIndex : focusedIndex;
    const direction = event.key === "ArrowDown" ? 1 : -1;
    buttons[(Math.max(0, current) + direction + buttons.length) % buttons.length]?.focus();
  }

  if (!selectedPanel) return null;
  const launcherLabel = `${selectedPanel.title} panel`;
  const launcherButton = (
    <button
      ref={launcherRef}
      aria-expanded={drawerOpen}
      aria-haspopup="dialog"
      aria-label={launcherLabel}
      className={`flex h-11 w-11 items-center justify-center rounded-full border shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-canvas-ink ${
        drawerOpen
          ? "border-canvas-ink bg-canvas-ink text-canvas-on-ink hover:bg-canvas-ink/90"
          : "border-canvas-line bg-canvas-panel text-canvas-ink hover:bg-canvas-surface"
      }`}
      onClick={(event) => {
        if (!hold.consumesClick(event)) setDrawer(!drawerOpen);
      }}
      onKeyDown={onLauncherKeyDown}
      onPointerDown={hold.onPointerDown}
      onPointerLeave={hold.cancelHold}
      onPointerUp={hold.cancelHold}
      onPointerCancel={hold.cancelHold}
      title={launcherLabel}
      type="button"
    >
      <selectedPanel.Icon aria-hidden="true" className="h-5 w-5" />
    </button>
  );

  const launcherOverlay = (
    <div style={suspended ? { display: "none" } : undefined} className="pointer-events-none absolute inset-0 z-40" data-compact-panels>
      <AnimatePresence>
        {drawerOpen ? (
          <motion.button
            aria-label="Close panel drawer"
            className="pointer-events-auto absolute inset-0 bg-black/20"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDrawer(false)}
            onPointerDown={() => setDrawer(false)}
            tabIndex={-1}
            type="button"
          />
        ) : null}
      </AnimatePresence>
      <AnimatePresence>
        {drawerOpen ? (
          <CompactPanelDrawer
            onClose={() => setDrawer(false)}
            panel={selectedPanel}
            renderPanelContent={renderPanelContent}
            renderPanelHeaderActions={renderPanelHeaderActions}
          />
        ) : null}
      </AnimatePresence>
      <AnimatePresence>
        {menuOpen ? (
          <motion.button
            aria-label="Dismiss panel chooser"
            className="pointer-events-auto absolute inset-0 bg-transparent"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeMenu}
            onPointerDown={closeMenu}
            tabIndex={-1}
            type="button"
          />
        ) : null}
      </AnimatePresence>
      <AnimatePresence>
        {menuOpen ? (
          <CompactPanelMenu
            menuId={menuId}
            menuRef={menuRef}
            onClose={dismissMenu}
            onKeyDown={onMenuKeyDown}
            onPanelSelect={selectPanel}
            panels={panels}
            selectedPanelId={selectedPanel.id}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );

  return (
    <>
      {inline && overlayContainer ? createPortal(launcherOverlay, overlayContainer) : !inline && launcherOverlay}
      <div style={suspended ? { display: "none" } : undefined} className={inline ? "relative z-40" : "absolute bottom-3 right-2 z-50"}>
        {drawerOpen && !menuOpen ? (
          <div className="absolute bottom-full right-0 mb-2">
            <CompactPanelMenuChevron expanded={false} menuId={menuId} onActivate={openMenuWithFocus} />
          </div>
        ) : null}
        {launcherButton}
      </div>
    </>
  );
}
