import { RulerPropertiesPanel } from './RulerPropertiesPanel';
import { selectRulerPropertiesArtifact } from '@interaction/rulerState';
import { usePanelSelectionType } from "./usePanelSelectionType";
import { useSelector } from "react-redux";

import type { LibrarySectionId } from "@library/types";
import type { RootState } from "@store/store";
import { ActorPropertiesPanel } from "./ActorPropertiesPanel";
import { BackgroundPropertiesPanel } from "./BackgroundPropertiesPanel";
import { EdgePropertiesPanel } from "./EdgePropertiesPanel";
import { EngagementPropertiesPanel } from "./EngagementPropertiesPanel";
import { ZonePropertiesPanel } from "./ZonePropertiesPanel";
import { GridPropertiesPanel } from "./GridPropertiesPanel";
import { AudioPropertiesPanel } from "./AudioPropertiesPanel";

export type PropertiesLibraryLocation = {
  folderId: string;
  nodeId?: string;
  sectionId: LibrarySectionId;
};

type PropertiesPanelProps = {
  onOpenLibraryLocation?: (location: PropertiesLibraryLocation) => void;
  onOpenTokenLibraryForActor?: (
    actorId: string,
    location?: PropertiesLibraryLocation
  ) => void;
};

export function PropertiesPanel({
  onOpenLibraryLocation,
  onOpenTokenLibraryForActor
}: PropertiesPanelProps) {
  const ruler = useSelector(selectRulerPropertiesArtifact);
  const selection = useSelector((state: RootState) => state.interaction.selection);
  const type = usePanelSelectionType(selection.selectedEntityType);
  const activeToolId = useSelector(
    (state: RootState) => state.interaction.activeToolId
  );

  if (activeToolId === "ruler" || ruler) return <RulerPropertiesPanel />;

  if (activeToolId === "background") {
    return (
      <BackgroundPropertiesPanel
        onOpenLibraryLocation={onOpenLibraryLocation}
      />
    );
  }

  if (activeToolId === "grid") return <GridPropertiesPanel />;

  if (activeToolId === "audio") return <AudioPropertiesPanel />;

  if (activeToolId === "select" && selection.selectedIds.length === 0) {
    return (
      <p className="text-sm text-canvas-muted">
        Select an actor, zone, or edge to edit its properties.
      </p>
    );
  }

  if (type === "actor") {
    return (
      <ActorPropertiesPanel
        onOpenTokenLibrary={(location) =>
          onOpenTokenLibraryForActor?.(
            selection.selectedIds[0] as string,
            location
          )
        }
      />
    );
  }

  if (type === "engagement") {
    return <EngagementPropertiesPanel />;
  }

  if (type === "edge") {
    return <EdgePropertiesPanel />;
  }

  return <ZonePropertiesPanel />;
}
