import { getEncounterLogCategory } from './encounterLogCategory';
export { getEncounterLogCategory } from './encounterLogCategory';
import { formatEncounterWarnings } from './formatEncounterWarnings';
import { formatSpatialAction } from './formatSpatialAction';
import { stringValue, stringValues, numberValue, objectStringValue, listNames } from "./logValueReaders";
import { formatActorMovementDestinations } from "./formatActorMovementDestinations";
import { formatStatusAction } from "./formatStatusAction";
import { ZONELESS_ACTOR_ZONE_ID } from "@core/encounter/types";
import { getInitiativeEntry, getInitiativeEntryName } from "@core/encounter/initiativeEntries";
import type { EncounterState } from "@core/encounter/types";
import type { EncounterActionRecord } from "@core/history/types";
import type {
  EncounterLogEntry
} from "./types";

type EncounterSnapshots = {
  before: EncounterState;
  after: EncounterState;
};

function namesForActorIds(
  actorIds: readonly string[],
  { before, after }: EncounterSnapshots
): string[] {
  return actorIds.map(
    (actorId) =>
      after.actors.byId[actorId]?.name ??
      before.actors.byId[actorId]?.name ??
      actorId
  );
}

function priorNamesForActorIds(
  actorIds: readonly string[],
  { before, after }: EncounterSnapshots
): string[] {
  return actorIds.map(
    (actorId) =>
      before.actors.byId[actorId]?.name ??
      after.actors.byId[actorId]?.name ??
      actorId
  );
}

function namesForZoneIds(
  zoneIds: readonly string[],
  { before, after }: EncounterSnapshots
): string[] {
  return zoneIds.map(
    (zoneId) =>
      after.zones.byId[zoneId]?.name ?? before.zones.byId[zoneId]?.name ?? zoneId
  );
}

function actorIdsFrom(action: EncounterActionRecord): string[] {
  const ids = stringValues(action.payload.actorIds);
  const actorId = stringValue(action.payload.actorId);
  return ids.length > 0 ? ids : actorId ? [actorId] : [];
}

function zoneIdsFrom(action: EncounterActionRecord): string[] {
  const ids = stringValues(action.payload.zoneIds);
  const zoneId = stringValue(action.payload.zoneId);
  return ids.length > 0 ? ids : zoneId ? [zoneId] : [];
}


function destinationName(
  action: EncounterActionRecord,
  snapshots: EncounterSnapshots
): string {
  const firstMovedActorId = actorIdsFrom(action)[0];
  const destinationZoneId =
    stringValue(action.payload.destinationZoneId) ??
    (firstMovedActorId
      ? snapshots.after.actors.byId[firstMovedActorId]?.currentZoneId
      : undefined);
  if (!destinationZoneId || destinationZoneId === ZONELESS_ACTOR_ZONE_ID) {
    return "the zoneless area";
  }
  const zoneName = namesForZoneIds([destinationZoneId], snapshots)[0];
  return `the ${zoneName}`;
}

function engagementActorIds(
  action: EncounterActionRecord,
  { before, after }: EncounterSnapshots
): string[] {
  const payloadIds = [
    ...stringValues(action.payload.participantIds),
    ...actorIdsFrom(action)
  ];
  if (payloadIds.length > 0) return [...new Set(payloadIds)];

  const targetId = stringValue(action.payload.targetEngagementId);
  const sourceId = stringValue(action.payload.sourceEngagementId);
  return [...new Set(
    [sourceId, targetId].flatMap((engagementId) =>
      engagementId
        ? after.engagements.byId[engagementId]?.participantIds ??
          before.engagements.byId[engagementId]?.participantIds ??
          []
        : []
    )
  )];
}

function changedPropertyNames(action: EncounterActionRecord): string[] {
  const properties = action.payload.properties;
  return properties && !Array.isArray(properties) && typeof properties === "object"
    ? Object.keys(properties)
    : [];
}

/** Converts a committed domain action into concise, user-facing audit text. */
export function formatCommittedEncounterAction(
  action: EncounterActionRecord,
  snapshots: EncounterSnapshots
): string {
  const movementMessage = formatActorMovementDestinations(action, snapshots, formatCommittedEncounterAction);
  if (movementMessage !== null) return movementMessage;
  const statusMessage = formatStatusAction(action, snapshots);
  if (statusMessage) return statusMessage;
  const actorNames = () => listNames(namesForActorIds(actorIdsFrom(action), snapshots));
  const initiativeName = () => {
    const entryId = stringValue(action.payload.entryId);
    if (!entryId) return actorNames();
    for (const state of [snapshots.after, snapshots.before]) {
      const entry = getInitiativeEntry(state, entryId);
      const name = entry && getInitiativeEntryName(state, entry);
      if (name !== undefined) return name;
    }
    return "Initiative entry";
  };
  const spatialMessage = formatSpatialAction(action, snapshots.after, actorNames);
  if (spatialMessage) return spatialMessage;
  const zoneNames = () => listNames(namesForZoneIds(zoneIdsFrom(action), snapshots));

  switch (action.type) {
    case "ruler.create": return "Ruler measurement locked.";
    case "ruler.edit": return "Ruler measurement updated.";
    case "ruler.delete": return "Ruler measurement deleted.";
    case "ruler.clear": return "Ruler measurements cleared.";
    case "ruler.rename": return "Ruler measurement renamed.";
    case "ruler.appearance": return "Ruler appearance updated.";
    case "actor.create":
      return `${actorNames()} added to ${destinationName(action, snapshots)}.`;
    case "actor.move":
    case "actor.moveMany":
      return `${actorNames()} moved to ${destinationName(action, snapshots)}.`;
    case "actor.delete":
      return `${actorNames()} deleted.`;
    case "actor.duplicate": {
      const duplicateId = stringValue(action.payload.duplicateActorId);
      const duplicateName = duplicateId
        ? namesForActorIds([duplicateId], snapshots)[0]
        : "a new actor";
      return `${actorNames()} duplicated as ${duplicateName}.`;
    }
    case "actor.renameMany":
      return `${listNames(priorNamesForActorIds(actorIdsFrom(action), snapshots))} renamed to ${stringValue(action.payload.name) ?? actorNames()}.`;
    case "actor.paint":
    case "actor.updateProperties": {
      const propertyNames = changedPropertyNames(action);
      const details = propertyNames.length > 0 ? `: ${listNames(propertyNames)}` : "";
      return `Updated ${actorNames()}${details}.`;
    }
    case "zone.create":
      return zoneIdsFrom(action).length > 0
        ? `${zoneNames()} created.`
        : "Zone creation requested.";
    case "zone.delete":
      return `${zoneNames()} deleted.`;
    case "zone.move":
      return `${zoneNames()} moved.`;
    case "zone.reshape":
      return `${zoneNames()} reshaped.`;
    case "zone.updateProperties": {
      const propertyNames = changedPropertyNames(action);
      const details = propertyNames.length > 0 ? `: ${listNames(propertyNames)}` : "";
      return `Updated ${zoneNames()}${details}.`;
    }
    case "zone.paintColors": {
      const targetIds = [
        ...stringValues(action.payload.targetZoneIds),
        ...zoneIdsFrom(action)
      ];
      const targets = listNames(
        namesForZoneIds([...new Set(targetIds)], snapshots)
      );
      return `Painted ${targets}.`;
    }
    case "zone.exportProperties": {
      const targetIds = stringValues(action.payload.targetZoneIds);
      const targets = listNames(namesForZoneIds(targetIds, snapshots));
      return `Copied zone properties to ${targets}.`;
    }
    case "engagement.create":
    case "engagement.groupSelected":
      return `${listNames(namesForActorIds(engagementActorIds(action, snapshots), snapshots))} engaged.`;
    case "engagement.join":
      return `${listNames(namesForActorIds(engagementActorIds(action, snapshots), snapshots))} joined an engagement.`;
    case "engagement.merge":
      return `${listNames(namesForActorIds(engagementActorIds(action, snapshots), snapshots))} merged into one engagement.`;
    case "engagement.leaveSelected":
      return `${actorNames()} disengaged.`;
    case "engagement.moveZone":
      return `${listNames(namesForActorIds(engagementActorIds(action, snapshots), snapshots))} moved to ${destinationName(action, snapshots)}.`;
    case "engagement.update":
      return `Updated the engagement for ${listNames(namesForActorIds(engagementActorIds(action, snapshots), snapshots))}${changedPropertyNames(action).length > 0 ? `: ${listNames(changedPropertyNames(action))}` : ""}.`;
    case "edge.create":
      return `Created an edge between ${listNames(namesForZoneIds([stringValue(action.payload.fromZoneId), stringValue(action.payload.toZoneId)].filter((id): id is string => Boolean(id)), snapshots))}.`;
    case "edge.replace":
      return `Replaced the edge between ${listNames(namesForZoneIds([stringValue(action.payload.fromZoneId), stringValue(action.payload.toZoneId)].filter((id): id is string => Boolean(id)), snapshots))}.`;
    case "edge.updateProperties":
      return `Updated ${stringValues(action.payload.edgeIds).length || 1} edge${stringValues(action.payload.edgeIds).length === 1 ? "" : "s"}.`;
    case "edge.delete":
      return `Deleted ${stringValues(action.payload.edgeIds).length || 1} edge${stringValues(action.payload.edgeIds).length === 1 ? "" : "s"}.`;
    case "edge.clearAll":
      return `Cleared ${stringValues(action.payload.edgeIds).length} edges.`;
    case "initiative.addActors":
      return `${actorNames()} added to initiative.`;
    case "initiative.removeActor":
      return `${actorNames()} removed from initiative.`;
    case "initiative.removeActors":
      return `${actorNames()} removed from initiative.`;
    case "initiative.addNamed":
      return `${initiativeName()} added to initiative.`;
    case "initiative.addLink":
      return `Added a linked initiative entry for ${initiativeName()}.`;
    case "initiative.renameEntry":
      return `Renamed initiative entry to ${initiativeName()}.`;
    case "initiative.removeEntry":
      return `${initiativeName()} removed from initiative.`;
    case "initiative.clear":
      return `Cleared ${snapshots.before.initiativeTracker.entries.length} initiative entries.`;
    case "initiative.updateValue":
      return action.payload.initiative === null
        ? `Cleared ${initiativeName()}'s initiative.`
        : `Set ${initiativeName()}'s initiative to ${numberValue(action.payload.initiative) ?? "an invalid value"}.`;
    case "initiative.reorder":
      return `${initiativeName()} reordered in initiative.`;
    case "initiative.start":
      return "Initiative started.";
    case "initiative.setCurrent":
      return `${initiativeName()} made the current initiative participant.`;
    case "initiative.end":
      return "Combat ended.";
    case "initiative.next":
      return "Advanced to the next initiative turn.";
    case "initiative.previous":
      return "Returned to the previous initiative turn.";
    case "background.add": {
      const name =
        objectStringValue(action.payload.backgroundImage, "name") ??
        snapshots.after.backgroundImage?.name;
      return name ? `${name} added as the background.` : "Background added.";
    }
    case "background.replace": {
      const name =
        objectStringValue(action.payload.backgroundImage, "name") ??
        snapshots.after.backgroundImage?.name;
      return name ? `Background replaced with ${name}.` : "Background replaced.";
    }
    case "background.delete": {
      const name =
        stringValue(action.payload.backgroundImageName) ??
        snapshots.before.backgroundImage?.name;
      return name ? `${name} background deleted.` : "Background deleted.";
    }
    case "canvas.resize":
      return "Canvas resized.";
    case "canvas.clipBackground":
      return snapshots.after.clipBackgroundToFilledGridCells ? "Canvas clipped to filled background grid cells." : "Canvas clipping turned off.";
    default:
      return `${action.type} committed.`;
  }
}

export function createCommittedEncounterLogEntry(
  action: EncounterActionRecord,
  snapshots: EncounterSnapshots
): EncounterLogEntry {
  const warnings = formatEncounterWarnings(action, snapshots);
  return {
    actionId: action.id,
    actionType: action.type,
    category: getEncounterLogCategory(action.type),
    id: `${action.id}:commit`,
    kind: "commit",
    message: `${formatCommittedEncounterAction(action, snapshots)}${warnings.length ? ` Warning: ${warnings.join(" ")}` : ""}`,
    timestamp: action.timestamp
  };
}

/** Validation failures are logged only at the point the caller rejects them. */
export function createValidationBlockLogEntry(
  action: EncounterActionRecord,
  encounter: EncounterState
): EncounterLogEntry {
  const reasons = action.validationResult?.messages.map(({ message }) => message) ?? [];
  const attemptedMessage = formatCommittedEncounterAction(action, {
    after: encounter,
    before: encounter
  });
  return {
    actionId: action.id,
    actionType: action.type,
    category: "validation",
    id: `${action.id}:validation-block`,
    kind: "validation-block",
    message: `Blocked action: ${attemptedMessage}${reasons.length > 0 ? ` ${reasons.join(" ")}` : ""}`,
    timestamp: action.timestamp
  };
}
