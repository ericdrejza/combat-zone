import { ZONELESS_ACTOR_ZONE_ID, type EncounterState } from "@core/encounter/types";
import type { LayoutPoint } from "@core/layout/types";
import { findZoneIdAtPoint } from "./actors/actorCanvasLayout";

export type AudioDropOwner = {
  sectionType: "actor" | "zone";
  selectedEntityId: string;
};

export function getAudioDropOwner(encounter: EncounterState, element: Element | null, point: LayoutPoint): AudioDropOwner | null {
  const target = element?.closest<SVGElement>("[data-entity-id]");
  const id = target?.dataset.entityId;
  if (target?.dataset.entityType === "actor" && id && encounter.actors.byId[id]) {
    return { sectionType: "actor", selectedEntityId: id };
  }
  const zoneId = target?.dataset.entityType === "zone" ? id : findZoneIdAtPoint(encounter, point);
  return zoneId && zoneId !== ZONELESS_ACTOR_ZONE_ID && encounter.zones.byId[zoneId]
    ? { sectionType: "zone", selectedEntityId: zoneId }
    : null;
}
