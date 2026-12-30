import { ZoneShapeSection } from "./zone_properties/ZoneShapeSection";
import { useZoneShapeConversion } from "./zone_properties/useZoneShapeConversion";
import { useState } from "react";

import { calculateZoneLayout } from "@core/layout/encounterLayout";
import { ZoneColorSection } from "./zone_properties/ZoneColorSection";
import { PropertiesDeleteButton } from "./PropertiesDeleteButton";
import { ZoneLayoutDescriptor } from "./zone_properties/ZoneLayoutDescriptor";
import { ZoneLayoutSection } from "./zone_properties/ZoneLayoutSection";
import { ZoneNameSection } from "./zone_properties/ZoneNameSection";
import { ZonePropertiesHeaderActions } from "./zone_properties/ZonePropertiesHeaderActions";
import { useZonePropertiesActions } from "./zone_properties/useZonePropertiesActions";

export { ZonePropertiesHeaderActions };

export function ZonePropertiesPanel() {
  const convertShape = useZoneShapeConversion();
  const [colorSectionOpen, setColorSectionOpen] = useState(true);
  const {
    activateZonePaintBrush,
    blockedLayoutChoices,
    cancelZoneOpacityPreview,
    commitZoneDelete,
    commitZoneProperties,
    encounter,
    previewZoneOpacity,
    selectedZone,
    zonePaintBrush
  } = useZonePropertiesActions();

  if (!selectedZone) {
    return (
      <p className="text-sm text-canvas-muted">
        Select a zone to edit its name, layout strategy, appearance, and deletion.
      </p>
    );
  }

  const layoutDescriptor = calculateZoneLayout(encounter, selectedZone.id).descriptor;

  return (
    <div key={selectedZone.id} className="space-y-4 text-sm">
      <ZoneNameSection
        onCommitZoneProperties={commitZoneProperties}
        zone={selectedZone}
      />
      <ZoneLayoutSection
        blockedLayoutChoices={blockedLayoutChoices}
        onCommitZoneProperties={commitZoneProperties}
        zone={selectedZone}
      />
      <ZoneColorSection
        colorSectionOpen={colorSectionOpen}
        onActivateZonePaintBrush={activateZonePaintBrush}
        onCancelZoneOpacityPreview={cancelZoneOpacityPreview}
        onCommitZoneProperties={commitZoneProperties}
        onPreviewZoneOpacity={previewZoneOpacity}
        onToggleColorSection={() => setColorSectionOpen((isOpen) => !isOpen)}
        zone={selectedZone}
        zonePaintBrush={zonePaintBrush}
      />
      <ZoneShapeSection zone={selectedZone} onConvert={convertShape} />
      <ZoneLayoutDescriptor descriptor={layoutDescriptor} />
      <PropertiesDeleteButton entity="zone" onDelete={commitZoneDelete} />
    </div>
  );
}
