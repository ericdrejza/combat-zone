import type { EncounterState } from "@core/encounter/types";
import type { EncounterActionRecord } from "@core/history/types";
import { listNames, stringValue, stringValues } from "./logValueReaders";

type Snapshots = { before: EncounterState; after: EncounterState };
type RenderEntityName = (id: string, kind: "actor" | "zone", name: string) => string;

function formatAudioAction(action: EncounterActionRecord, { before, after }: Snapshots, render: RenderEntityName): string | undefined {
  const groupId = stringValue(action.payload.groupId);
  const cueId = stringValue(action.payload.cueId);
  const cue = cueId ? after.audioCues.byId[cueId] ?? before.audioCues.byId[cueId] : undefined;
  const effectiveGroupId = groupId ?? cue?.placement.groupId;
  const group = effectiveGroupId ? after.audioCueGroups.byId[effectiveGroupId] ?? before.audioCueGroups.byId[effectiveGroupId] : undefined;
  const groupName = group?.name || "audio group";
  const cueLocation = group ? ` in ${groupName}` : "";
  const entityId = stringValue(action.payload.entityId);
  const entityIds = entityId ? [entityId] : stringValues(action.payload.entityIds);
  const kind = action.payload.entityType ?? group?.section;
  const entityNames = () => listNames(entityIds.map(id => {
    if (kind === "actor" || kind === "zone") {
      const collection = kind === "actor" ? "actors" : "zones";
      const entity = after[collection].byId[id] ?? before[collection].byId[id];
      if (entity) return render(id, kind, entity.name);
    }
    return "selected entity";
  }));
  switch (action.type) {
    case "audio.assignGroup": {
      const collection = kind === "actor" ? after.actors : kind === "zone" ? after.zones : undefined;
      const assigned = entityId && groupId && collection?.byId[entityId]?.audioGroupIds?.includes(groupId);
      return `${assigned ? "Assigned" : "Removed"} audio group ${groupName} ${assigned ? "to" : "from"} ${entityNames()}.`;
    }
    case "audio.paintGroups": return `Copied audio groups to ${entityNames()}.`;
    case "audio.reorderGroups": return entityIds.length ? `Reordered audio groups for ${entityNames()}.` : `Reordered audio group ${groupName}.`;
    case "audio.createGroup": return `Created audio group ${groupName}.`;
    case "audio.createGroupWithCue": return `Created audio group ${groupName} with a cue.`;
    case "audio.createGroupWithCues": return `Created audio group ${groupName} with ${stringValues(action.payload.cueIds).length} cues.`;
    case "audio.createCue": return `Added an audio cue${cueLocation}.`;
    case "audio.createCues": return `Added ${stringValues(action.payload.cueIds).length} audio cues${cueLocation}.`;
    case "audio.deleteCue": return `Deleted an audio cue${cueLocation}.`;
    case "audio.deleteGroup": return `Deleted audio group ${groupName}.`;
    case "audio.deleteUnlinkedCues": return "Removed unlinked audio cues.";
    case "audio.moveCue": return `Moved an audio cue${cueLocation}.`;
    case "audio.moveGroup": return `Moved audio group ${groupName}.`;
    case "audio.renameGroup": return `Renamed audio group to ${groupName}.`;
    case "audio.relinkCue": return `Relinked an audio cue${cueLocation}.`;
    case "audio.setGroupRepeat": return `${group?.repeat ? "Enabled" : "Disabled"} repeat for ${groupName}.`;
    case "audio.setGroupShuffle": return `${group?.shuffleTriggers ? "Enabled" : "Disabled"} shuffle for ${groupName}.`;
    case "audio.setRepeat": return `${cue?.repeat ? "Enabled" : "Disabled"} repeat for an audio cue${cueLocation}.`;
    case "audio.setRepeatDelay": return `Changed repeat delay for an audio cue${cueLocation}.`;
    case "audio.setTriggers": return `Updated triggers for an audio cue${cueLocation}.`;
    case "audio.setTriggersEnabled": return `${cue?.triggersEnabled ? "Enabled" : "Disabled"} triggers for an audio cue${cueLocation}.`;
    case "audio.setType": return `Changed audio cue type${cueLocation}.`;
    case "audio.setVolume": return `Changed audio cue volume${cueLocation}.`;
    case "audio.updateCue": return `Updated an audio cue${cueLocation}.`;
    default: return undefined;
  }
}

/** Audit descriptions for commands outside the main encounter manipulation flows. */
export function formatAdditionalAction(action: EncounterActionRecord, snapshots: Snapshots, render: RenderEntityName = (_id, _kind, name) => name): string | undefined {
  const { before, after } = snapshots;
  if (action.type.startsWith("audio.")) return formatAudioAction(action, snapshots, render);
  switch (action.type) {
    case "actor.editRollables": {
      const id = stringValue(action.payload.actorId);
      const actor = id ? after.actors.byId[id] ?? before.actors.byId[id] : undefined;
      return actor ? `Updated Rollables for ${render(actor.id, "actor", actor.name)}.` : "Updated Actor Rollables.";
    }
    case "encounter.rename": return `Renamed the encounter to ${after.name}.`;
    case "background.rename": return `Renamed the background to ${after.backgroundImage?.name ?? stringValue(action.payload.name) ?? "a new name"}.`;
    case "grid.completeEdges": return "Completed the grid at the canvas edges.";
    case "movement.settings": return "Updated movement tracking settings.";
    case "ruler.shape": return "Changed the ruler measurement shape.";
    case "chat.send": return "Sent a chat message.";
    case "chat.delete": return "Deleted a chat message.";
    case "chat.clear": return "Cleared chat messages.";
    case "library.asset.changeSource": return "Updated a linked library asset source.";
    case "interface.applyPanelOrder": return "Applied the default panel order.";
    case "interface.movePanel": return "Moved a workspace panel.";
    case "interface.setPanelCollapsed": return `${action.payload.collapsed ? "Collapsed" : "Expanded"} a workspace panel.`;
    case "edge.adjustRoute": {
      const id = stringValues(action.payload.edgeIds)[0];
      const edge = id ? after.edges.byId[id] ?? before.edges.byId[id] : undefined;
      if (!edge) return "Adjusted an edge route.";
      const zones = [edge.fromZoneId, edge.toZoneId].map(zoneId => {
        const zone = after.zones.byId[zoneId] ?? before.zones.byId[zoneId];
        return zone ? render(zoneId, "zone", zone.name) : "a zone";
      });
      return `Adjusted the edge route between ${listNames(zones)}.`;
    }
    default: return undefined;
  }
}
