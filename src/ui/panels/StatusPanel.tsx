import { ActorStatusNavigationProvider } from "./status_panel/ActorStatusNavigationProvider";
import { EdgeStatusPanel } from "./status_panel/EdgeStatusPanel";
import { EncounterStatusPanel } from "./status_panel/EncounterStatusPanel";
import { usePanelSelectionType } from "./usePanelSelectionType";
import { useSelector } from "react-redux";
import type { RootState } from "@store/store";
import { ActorStatusPanel } from "./status_panel/ActorStatusPanel";
import { ZoneStatusPanel } from "./status_panel/ZoneStatusPanel";

/** Route selection to focused entity status controls in every panel layout. */
export function StatusPanel() {
  const selectedType = useSelector((state: RootState) => state.interaction.selection.selectedEntityType);
  const type = usePanelSelectionType(selectedType);
  if (!type) return <EncounterStatusPanel />;
  if (type === "zone") return <ZoneStatusPanel />;
  if (type === "actor") return <ActorStatusNavigationProvider><ActorStatusPanel /></ActorStatusNavigationProvider>;
  if (type === "edge") return <EdgeStatusPanel />;
  return <p className="p-4 text-sm text-canvas-muted">Select an actor or one zone to view status.</p>;
}
