import { migrateCheckRollModes } from "./migrateCheckRollModes";
import { migrateRollableEffects } from "./migrateRollableEffects";
import { validInitiativeTracker, validateDiceState } from "@combat-zone/firebase-api";
import { migrateInitiativeTracker } from "./initiativeSchema";
import { assertChatMessages } from "./chatSchema";
import { isImageFocus } from "@core/assets/imageFocus";
import { migrateZonelessPanel } from "./zonelessPanelSchema";
import { migrateResourceBars } from "./resourceBarSchema";
import { migrateRulerArtifacts, assertRulerState } from './rulerSchema';
import { migrateMeasurementSettings, assertMeasurementState } from './measurementSchema';
import { migrateGridScale } from './migrateGridScale';
import { validBackgroundFrame } from '@core/encounter/backgroundFrame';
import { assertSpatialState } from '@core/movement/assertSpatialState';
import { DEFAULT_MOVEMENT_RULES, createDefaultGrid } from '@core/movement/types';
import { validCounters } from "@core/entity_resources/counters";
import { validClocks } from "@core/entity_resources/statusResources";
import { SECTION_AUDIO_TRIGGERS, type AudioCueGroupSection } from "@entities/audio/types";
import { validZoneResources } from "@entities/zone/zoneStatus";
import { validActorResources } from "@entities/actor/actorResources";
import { ENCOUNTER_SCHEMA_VERSION, type EncounterState } from "@core/encounter/types";
import {
  DEFAULT_ENCOUNTER_PANEL_LAYOUT,
  ENCOUNTER_PANEL_IDS
} from "@core/encounter/panelLayout";
import type { LibraryState } from "@library/types";
import { isImageAssetSource, migrateLegacyImageSource } from "@core/assets/imageAssetSource";
import { isAudioMediaType } from "@library/mediaAsset";
import { isActorStatus } from "@entities/actor/actorStatus";
import {
  EXPORT_SCHEMA_VERSION,
  PersistenceValidationError,
  WORKSPACE_SCHEMA_VERSION,
  type EncounterExportEnvelope,
  type ExportEnvelope,
  type WorkspaceExportEnvelope,
  type WorkspaceSnapshot
} from "./types";

type UnknownRecord = Record<string, unknown>;

const LEGACY_IMAGE_ENCOUNTER_SCHEMA_VERSION = 5;
const LEGACY_PANEL_LAYOUT_ENCOUNTER_SCHEMA_VERSION = 6;
const LEGACY_AUDIO_ENCOUNTER_SCHEMA_VERSION = 7;
const LEGACY_EXPORT_SCHEMA_VERSION = 1;
const LEGACY_MEDIA_EXPORT_SCHEMA_VERSION = 2;
const LEGACY_WORKSPACE_SCHEMA_VERSION = 1;
const LEGACY_MEDIA_WORKSPACE_SCHEMA_VERSION = 2;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(value: unknown, name: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new PersistenceValidationError(`${name} must be a non-empty string.`);
  }
  return value;
}

function requiredFiniteNumber(value: unknown, name: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new PersistenceValidationError(`${name} must be a finite number.`);
  }
  return value;
}

function validateEntityCollection(value: unknown, name: string): void {
  if (!isRecord(value) || !isRecord(value.byId) || !Array.isArray(value.allIds)) {
    throw new PersistenceValidationError(`${name} must be a normalized entity collection.`);
  }
  if (!value.allIds.every((id) => typeof id === "string")) {
    throw new PersistenceValidationError(`${name}.allIds must contain strings.`);
  }
  const ids = value.allIds as string[];
  const byId = value.byId as UnknownRecord;
  if (new Set(ids).size !== ids.length) {
    throw new PersistenceValidationError(`${name}.allIds must not contain duplicates.`);
  }
  if (
    ids.some((id) => !(id in byId)) ||
    Object.keys(byId).some((id) => !ids.includes(id))
  ) {
    throw new PersistenceValidationError(`${name}.byId and allIds must agree.`);
  }
}

function validatePanelLayout(value: unknown, name: string, version: number): void {
  const panelIds = version >= 31 ? ENCOUNTER_PANEL_IDS : ENCOUNTER_PANEL_IDS.filter(id => id !== "zoneless");
  if (!isRecord(value) || !Array.isArray(value.left) || !Array.isArray(value.right)) {
    throw new PersistenceValidationError(`${name} must contain left and right panel arrays.`);
  }
  const panels = [...value.left, ...value.right];
  if (
    panels.some(
      (panel) =>
        !isRecord(panel) ||
        !panelIds.some((id) => id === panel.id) ||
        typeof panel.collapsed !== "boolean"
    )
  ) {
    throw new PersistenceValidationError(`${name} contains an invalid panel.`);
  }
  const ids = panels.map((panel) => (panel as UnknownRecord).id);
  if (
    ids.length !== panelIds.length ||
    new Set(ids).size !== ids.length ||
    panelIds.some((id) => !ids.includes(id))
  ) {
    throw new PersistenceValidationError(`${name} must contain every panel exactly once.`);
  }
}

/** Performs the inexpensive structural checks needed before data reaches Redux. */
export function assertEncounterState(value: unknown, name = "encounter", expectedVersion: number = ENCOUNTER_SCHEMA_VERSION): asserts value is EncounterState {
  if (!isRecord(value)) {
    throw new PersistenceValidationError(`${name} must be an object.`);
  }
  if (value.schemaVersion !== expectedVersion) {
    throw new PersistenceValidationError(
      `${name}.schemaVersion ${String(value.schemaVersion)} is unsupported.`
    );
  }
  if (expectedVersion >= 34) {
    try { validateDiceState(value, expectedVersion === 34, expectedVersion); } catch { throw new PersistenceValidationError("Encounter chat or dice data is invalid."); }
  }
  if (expectedVersion >= 33) assertChatMessages(value.chatMessages);
  if (value.counters === undefined || value.clocks === undefined || !validCounters(value.counters) || !validClocks(value.clocks)) throw new PersistenceValidationError(`${name}.encounter resources are invalid.`);
  requiredString(value.id, `${name}.id`);
  if (typeof value.name !== "string") {
    throw new PersistenceValidationError(`${name}.name must be a string.`);
  }
  for (const collection of ["zones", "edges", "actors", "engagements", "annotations", "audioCues", "audioCueGroups"] as const) {
    validateEntityCollection(value[collection], `${name}.${collection}`);
  }
  if (!isRecord(value.initiativeTracker) || !Array.isArray(value.initiativeTracker.entries)) {
    throw new PersistenceValidationError(`${name}.initiativeTracker is invalid.`);
  }
  if (expectedVersion >= 39 && !validInitiativeTracker(value.initiativeTracker, (value.actors as { allIds: string[] }).allIds)) {
    throw new PersistenceValidationError(`${name}.initiativeTracker is invalid.`);
  }
  if (!isRecord(value.validationState) || typeof value.validationState.mode !== "string" || !Array.isArray(value.validationState.messages)) {
    throw new PersistenceValidationError(`${name}.validationState is invalid.`);
  }
  validatePanelLayout(value.panelLayout, `${name}.panelLayout`, expectedVersion);
  if (!isRecord(value.canvasSize) || typeof value.canvasSize.width !== "number" || typeof value.canvasSize.height !== "number") {
    throw new PersistenceValidationError(`${name}.canvasSize is invalid.`);
  }
  if (value.backgroundImage !== null && !isRecord(value.backgroundImage)) {
    throw new PersistenceValidationError(`${name}.backgroundImage is invalid.`);
  }
  if (value.clipBackgroundToFilledGridCells !== undefined &&
      (expectedVersion < 38 || value.clipBackgroundToFilledGridCells !== true)) {
    throw new PersistenceValidationError(`${name}.clipBackgroundToFilledGridCells is invalid.`);
  }
  if (
    isRecord(value.backgroundImage) &&
    !isImageAssetSource(value.backgroundImage.source)
  ) {
    throw new PersistenceValidationError(`${name}.backgroundImage.source is invalid.`);
  }
  if (isRecord(value.backgroundImage) && value.backgroundImage.frame !== undefined &&
      !validBackgroundFrame(value.backgroundImage.frame, value.canvasSize as EncounterState['canvasSize'])) {
    throw new PersistenceValidationError(`${name}.backgroundImage.frame is invalid.`);
  }
  if (value.gridCoverage !== undefined && (value.backgroundImage !== null || !validBackgroundFrame(value.gridCoverage, value.canvasSize as EncounterState['canvasSize']))) {
    throw new PersistenceValidationError(`${name}.gridCoverage is invalid.`);
  }
  assertSpatialState(value, name);
  for (const zone of Object.values((value.zones as { byId: UnknownRecord }).byId)) {
    if (expectedVersion >= 27 && (!isRecord(zone) || typeof zone.rotation !== 'number' || !Number.isFinite(zone.rotation) || zone.rotation < -180 || zone.rotation >= 180)) {
      throw new PersistenceValidationError(`${name}.zone rotation must be finite signed degrees.`);
    }
    if (!validZoneResources(zone)) throw new PersistenceValidationError(`${name}.zone resources are invalid.`);
  }
  if (expectedVersion >= 29) assertRulerState(value.rulers, name);
  if (expectedVersion >= 28) assertMeasurementState(value as unknown as EncounterState, name);
  for (const actorId of (value.actors as { allIds: string[] }).allIds) {
    const actor = (value.actors as { byId: UnknownRecord }).byId[actorId];
    if (isRecord(actor) && !validActorResources(actor)) {
      throw new PersistenceValidationError(`${name}.actors.${actorId}.resources are invalid.`);
    }
    if (isRecord(actor) && actor.status !== undefined && !isActorStatus(actor.status)) {
      throw new PersistenceValidationError(`${name}.actors.${actorId}.status is invalid.`);
    }
    if (isRecord(actor) && actor.imageFocus !== undefined && (!actor.image || !isImageFocus(actor.imageFocus))) {
      throw new PersistenceValidationError(`${name}.actors.${actorId}.imageFocus is invalid.`);
    }
    if (isRecord(actor) && actor.imageFlippedHorizontal !== undefined && typeof actor.imageFlippedHorizontal !== "boolean") {
      throw new PersistenceValidationError(`${name}.actors.${actorId}.imageFlippedHorizontal is invalid.`);
    }
    if (isRecord(actor) && actor.image !== undefined && !isImageAssetSource(actor.image)) {
      throw new PersistenceValidationError(`${name}.actors.${actorId}.image is invalid.`);
    }
  }
  for (const edge of Object.values((value.edges as { byId: UnknownRecord }).byId)) {
    if (!isRecord(edge)) continue;
    if (edge.color !== undefined && edge.color !== null && (typeof edge.color !== "string" || !/^#[0-9a-f]{6}$/i.test(edge.color))) {
      throw new PersistenceValidationError(`${name}.edge color is invalid.`);
    }
    if (edge.routePreferences === undefined) continue;
    const preferences = edge.routePreferences;
    if (!isRecord(preferences) || typeof preferences.flipped !== "boolean" || typeof preferences.curvature !== "number" || !Number.isFinite(preferences.curvature) || preferences.curvature < 0) {
      throw new PersistenceValidationError(`${name}.edge route preferences are invalid.`);
    }
  }
  const groups = value.audioCueGroups as { allIds: string[]; byId: UnknownRecord };
  if (!Array.isArray(value.musicGroupIds)) throw new PersistenceValidationError(`${name}.musicGroupIds is invalid.`);
  for (const groupId of groups.allIds) {
    const group = groups.byId[groupId];
    if (!isRecord(group) || group.id !== groupId || typeof group.name !== "string" || typeof group.repeat !== "boolean" || (group.shuffleTriggers !== undefined && typeof group.shuffleTriggers !== "boolean") || !["ambiance", "music", "zone", "actor"].includes(String(group.section))) {
      throw new PersistenceValidationError(`${name}.audioCueGroups.${groupId} is invalid.`);
    }
  }
  const musicIds = value.musicGroupIds as unknown[];
  const everyMusicGroup = groups.allIds.filter((id) => (groups.byId[id] as UnknownRecord | undefined)?.section === "music");
  if (new Set(musicIds).size !== musicIds.length || musicIds.length !== everyMusicGroup.length || musicIds.some((id) => typeof id !== "string" || !everyMusicGroup.includes(id))) {
    throw new PersistenceValidationError(`${name}.musicGroupIds contains invalid groups.`);
  }
  for (const entityType of ["zones", "actors"] as const) {
    const section = entityType === "zones" ? "zone" : "actor";
    const entities = value[entityType] as { allIds: string[]; byId: UnknownRecord };
    for (const entityId of entities.allIds) {
      const entity = entities.byId[entityId];
      if (!isRecord(entity) || !Array.isArray(entity.audioGroupIds) || new Set(entity.audioGroupIds).size !== entity.audioGroupIds.length || entity.audioGroupIds.some((id) => typeof id !== "string" || (groups.byId[id] as UnknownRecord | undefined)?.section !== section)) {
        throw new PersistenceValidationError(`${name}.${entityType}.${entityId}.audioGroupIds is invalid.`);
      }
    }
  }
  const cues = value.audioCues as { allIds: string[]; byId: UnknownRecord };
  for (const cueId of cues.allIds) {
    const cue = cues.byId[cueId];
    if (
      !isRecord(cue) ||
      cue.id !== cueId ||
      typeof cue.libraryNodeId !== "string" ||
      !["track", "effect"].includes(String(cue.type)) ||
      typeof cue.volume !== "number" ||
      !Number.isFinite(cue.volume) ||
      cue.volume < 0 ||
      cue.volume > 1 ||
      !Array.isArray(cue.triggers) ||
      cue.triggers.some((trigger) => !Object.values(SECTION_AUDIO_TRIGGERS).flat().some((allowed) => allowed === trigger)) ||
      typeof cue.repeat !== "boolean" ||
      typeof cue.triggersEnabled !== "boolean" ||
      (cue.triggersEnabled && cue.repeat) ||
      !isRecord(cue.repeatDelay) ||
      [cue.repeatDelay.minimumDelaySeconds, cue.repeatDelay.maximumDelaySeconds]
        .some((delay) => typeof delay !== "number" || !Number.isFinite(delay) || delay < 0) ||
      (typeof cue.repeatDelay.minimumDelaySeconds === "number" &&
        typeof cue.repeatDelay.maximumDelaySeconds === "number" &&
        cue.repeatDelay.maximumDelaySeconds < cue.repeatDelay.minimumDelaySeconds) ||
      !isRecord(cue.placement) ||
      cue.placement.type !== "group"
    ) {
      throw new PersistenceValidationError(`${name}.audioCues.${cueId} is invalid.`);
    }
    const group = typeof cue.placement.groupId === "string" ? groups.byId[cue.placement.groupId] : undefined;
    const groupSection = isRecord(group) ? group.section : undefined;
    const legalTriggers = (SECTION_AUDIO_TRIGGERS[groupSection as AudioCueGroupSection] ?? []) as string[];
    if (!isRecord(group) || (groupSection === "music" && cue.type !== "track") || (["actor", "zone"].includes(String(groupSection)) && cue.type === "track") || (cue.triggersEnabled && !["actor", "zone"].includes(String(groupSection))) || cue.triggers.some((trigger) => cue.type !== "effect" || !legalTriggers.includes(String(trigger)))) {
      throw new PersistenceValidationError(`${name}.audioCues.${cueId} has an invalid group placement.`);
    }
  }
}

export function assertLibraryState(value: unknown, name = "library"): asserts value is LibraryState {
  if (!isRecord(value) || !isRecord(value.sections)) {
    throw new PersistenceValidationError(`${name} must contain sections.`);
  }
  for (const sectionId of ["encounters", "backgrounds", "tokens", "audio"] as const) {
    const section = value.sections[sectionId];
    if (!isRecord(section) || typeof section.rootId !== "string" || !isRecord(section.nodesById)) {
      throw new PersistenceValidationError(`${name}.sections.${sectionId} is invalid.`);
    }
    const nodesById = section.nodesById as UnknownRecord;
    const root = nodesById[section.rootId];
    if (!isRecord(root) || root.type !== "folder") {
      throw new PersistenceValidationError(`${name}.sections.${sectionId} has no root folder.`);
    }
    for (const [nodeId, node] of Object.entries(nodesById)) {
      if (!isRecord(node) || node.id !== nodeId || node.sectionId !== sectionId) {
        throw new PersistenceValidationError(
          `${name}.sections.${sectionId}.nodesById.${nodeId} is invalid.`
        );
      }
      if (nodeId !== section.rootId) {
        if (typeof node.parentId !== "string" || !isRecord(nodesById[node.parentId])) {
          throw new PersistenceValidationError(`${name} node ${nodeId} has an invalid parent.`);
        }
      }
      if (
        node.type === "folder" &&
        (!Array.isArray(node.childIds) ||
          node.childIds.some(
            (childId) =>
              typeof childId !== "string" || !isRecord(nodesById[childId])
          ))
      ) {
        throw new PersistenceValidationError(`${name} folder ${nodeId} has invalid children.`);
      }
      if (
        node.type === "image" &&
        (!isRecord(node.asset) || !isImageAssetSource(node.asset.source))
      ) {
        throw new PersistenceValidationError(`${name} image ${nodeId} has an invalid source.`);
      }
      if (isRecord(node.asset) && node.asset.imageFocus !== undefined &&
        (sectionId !== "tokens" || node.type !== "image" || !isImageFocus(node.asset.imageFocus, node.asset))) {
        throw new PersistenceValidationError(`${name} asset ${nodeId} has an invalid image focus.`);
      }
      if (isRecord(node.asset) && node.asset.audioIcon !== undefined &&
        (node.type !== "image" || sectionId !== "audio" ||
          typeof node.asset.mediaType !== "string" || !isAudioMediaType(node.asset.mediaType) ||
          (node.asset.audioIcon !== "audio" && node.asset.audioIcon !== "music"))) {
        throw new PersistenceValidationError(`${name} asset ${nodeId} has an invalid audio icon.`);
      }
    }
  }
}

function assertWorkspaceSnapshot(value: unknown): asserts value is WorkspaceSnapshot {
  if (!isRecord(value) || !isRecord(value.manifest) || !Array.isArray(value.encounters)) {
    throw new PersistenceValidationError("workspace is invalid.");
  }
  const manifest = value.manifest;
  if (manifest.schemaVersion !== WORKSPACE_SCHEMA_VERSION) {
    throw new PersistenceValidationError("workspace.manifest has an unsupported schema version.");
  }
  if (manifest.activeEncounterId !== null && typeof manifest.activeEncounterId !== "string") {
    throw new PersistenceValidationError("workspace.manifest.activeEncounterId is invalid.");
  }
  requiredFiniteNumber(manifest.revision, "workspace.manifest.revision");
  requiredFiniteNumber(manifest.updatedAt, "workspace.manifest.updatedAt");
  const encounterIds = new Set<string>();
  for (const [index, record] of value.encounters.entries()) {
    if (!isRecord(record)) {
      throw new PersistenceValidationError(`workspace.encounters[${index}] is invalid.`);
    }
    requiredString(record.id, `workspace.encounters[${index}].id`);
    assertEncounterState(record.state, `workspace.encounters[${index}].state`);
    if (record.id !== record.state.id || encounterIds.has(record.id)) {
      throw new PersistenceValidationError(
        `workspace.encounters[${index}] has an invalid or duplicate ID.`
      );
    }
    encounterIds.add(record.id);
    requiredFiniteNumber(record.revision, `workspace.encounters[${index}].revision`);
    requiredFiniteNumber(record.createdAt, `workspace.encounters[${index}].createdAt`);
    requiredFiniteNumber(record.updatedAt, `workspace.encounters[${index}].updatedAt`);
    if (record.folderId !== null && typeof record.folderId !== "string") {
      throw new PersistenceValidationError(`workspace.encounters[${index}].folderId is invalid.`);
    }
  }
  if (value.recoveryDraft !== null) {
    if (!isRecord(value.recoveryDraft)) {
      throw new PersistenceValidationError("workspace.recoveryDraft is invalid.");
    }
    assertEncounterState(value.recoveryDraft.state, "workspace.recoveryDraft.state");
    requiredFiniteNumber(value.recoveryDraft.updatedAt, "workspace.recoveryDraft.updatedAt");
  }
  if (!isRecord(value.library)) {
    throw new PersistenceValidationError("workspace.library is invalid.");
  }
  assertLibraryState(value.library.state);
  requiredFiniteNumber(value.library.revision, "workspace.library.revision");
  requiredFiniteNumber(value.library.updatedAt, "workspace.library.updatedAt");
  if (
    manifest.activeEncounterId !== null &&
    !encounterIds.has(manifest.activeEncounterId)
  ) {
    throw new PersistenceValidationError(
      "workspace.manifest.activeEncounterId does not reference an encounter."
    );
  }
  const encounterFolders = value.library.state.sections.encounters.nodesById;
  for (const record of value.encounters) {
    if (
      record.folderId !== null &&
      encounterFolders[record.folderId]?.type !== "folder"
    ) {
      throw new PersistenceValidationError(
        `Encounter ${record.id} references an invalid Library folder.`
      );
    }
  }
}

function assertEnvelopeHeader(value: unknown): asserts value is UnknownRecord {
  if (!isRecord(value)) {
    throw new PersistenceValidationError("Export envelope must be an object.");
  }
  if (value.schemaVersion !== EXPORT_SCHEMA_VERSION) {
    throw new PersistenceValidationError(
      `Export schema version ${String(value.schemaVersion)} is unsupported.`
    );
  }
  requiredFiniteNumber(value.exportedAt, "exportedAt");
}

function assertPortableEncounter(state: EncounterState, name: string) {
  const sources = [
    state.backgroundImage?.source,
    ...Object.values(state.actors.byId).map((actor) => actor.image)
  ];
  if (sources.some((source) => source?.kind === "local_asset")) {
    throw new PersistenceValidationError(
      `${name} contains a device-local asset reference instead of embedded export data.`
    );
  }
}

function assertPortableLibrary(state: LibraryState, name: string) {
  for (const sectionId of ["backgrounds", "tokens", "audio"] as const) {
    for (const node of Object.values(state.sections[sectionId].nodesById)) {
      if (node.type === "image" && node.asset?.source.kind === "local_asset") {
        throw new PersistenceValidationError(
          `${name} contains a device-local asset reference instead of embedded export data.`
        );
      }
    }
  }
}

export function validateExportEnvelope(value: unknown): ExportEnvelope {
  assertEnvelopeHeader(value);
  if (value.kind === "workspace-export") {
    assertWorkspaceSnapshot(value.workspace);
    const workspace = value.workspace as unknown as WorkspaceSnapshot;
    for (const record of workspace.encounters) {
      assertPortableEncounter(record.state, `workspace encounter ${record.id}`);
    }
    if (workspace.recoveryDraft) {
      assertPortableEncounter(workspace.recoveryDraft.state, "workspace recovery draft");
    }
    assertPortableLibrary(workspace.library.state, "workspace library");
    return value as unknown as WorkspaceExportEnvelope;
  }
  if (value.kind === "encounter-export") {
    assertEncounterState(value.encounter);
    assertLibraryState(value.library);
    assertPortableEncounter(value.encounter as unknown as EncounterState, "encounter export");
    assertPortableLibrary(value.library as unknown as LibraryState, "encounter library");
    return value as unknown as EncounterExportEnvelope;
  }
  throw new PersistenceValidationError(`Unsupported export kind ${String(value.kind)}.`);
}

function migrateImageRecord(value: UnknownRecord): UnknownRecord {
  if (isImageAssetSource(value.source)) return value;
  if (typeof value.dataUrl !== "string") return value;
  const { dataUrl, ...record } = value;
  return { ...record, source: migrateLegacyImageSource(dataUrl) };
}

export function migrateLibraryState(value: unknown): unknown {
  if (!isRecord(value) || !isRecord(value.sections)) return value;
  const migrated = structuredClone(value);
  const sections = migrated.sections as UnknownRecord;
  if (!isRecord(sections.audio)) {
    sections.audio = {
      id: "audio",
      name: "Audio",
      rootId: "audio-root",
      nodesById: {
        "audio-root": {
          id: "audio-root",
          name: "Audio",
          parentId: null,
          sectionId: "audio",
          type: "folder",
          childIds: []
        }
      }
    };
  }
  for (const section of Object.values(sections)) {
    if (!isRecord(section) || !isRecord(section.nodesById)) continue;
    for (const node of Object.values(section.nodesById)) {
      if (isRecord(node) && node.type === "image" && isRecord(node.asset)) {
        node.asset = migrateImageRecord(node.asset);
      }
    }
  }
  return migrated;
}

export function migrateEncounterState(value: unknown): unknown {
  if (!isRecord(value)) return value;
  const migrated = structuredClone(value);
  if (migrated.schemaVersion === 9) {
    migrated.schemaVersion = 11;
    if (isRecord(migrated.audioCues) && isRecord(migrated.audioCues.byId)) {
      for (const cue of Object.values(migrated.audioCues.byId)) {
        if (isRecord(cue)) cue.triggersEnabled = cue.repeat === false && Array.isArray(cue.triggers) && cue.triggers.length > 0;
      }
    }
  }
  if (migrated.schemaVersion === LEGACY_IMAGE_ENCOUNTER_SCHEMA_VERSION) {
    migrated.schemaVersion = LEGACY_PANEL_LAYOUT_ENCOUNTER_SCHEMA_VERSION;
    if (isRecord(migrated.backgroundImage)) {
      migrated.backgroundImage = migrateImageRecord(migrated.backgroundImage);
    }
    if (isRecord(migrated.actors) && isRecord(migrated.actors.byId)) {
      for (const actor of Object.values(migrated.actors.byId)) {
        if (isRecord(actor) && typeof actor.image === "string") {
          actor.image = migrateLegacyImageSource(actor.image);
        }
      }
    }
  }
  if (migrated.schemaVersion === LEGACY_PANEL_LAYOUT_ENCOUNTER_SCHEMA_VERSION) {
    migrated.schemaVersion = LEGACY_AUDIO_ENCOUNTER_SCHEMA_VERSION;
    const panelLayout = structuredClone(DEFAULT_ENCOUNTER_PANEL_LAYOUT);
    panelLayout.left = panelLayout.left.filter(panel => panel.id !== "zoneless");
    panelLayout.right = panelLayout.right.filter(
      (panel) => !isRecord(panel) || panel.id !== "audio"
    );
    migrated.panelLayout = panelLayout;
  }
  if (migrated.schemaVersion === LEGACY_AUDIO_ENCOUNTER_SCHEMA_VERSION) {
    migrated.schemaVersion = 11;
    migrated.audioCues = { byId: {}, allIds: [] };
    migrated.audioCueGroups = { byId: {}, allIds: [] };
    migrated.musicGroupIds = [];
    if (isRecord(migrated.zones) && isRecord(migrated.zones.byId)) {
      for (const zone of Object.values(migrated.zones.byId)) if (isRecord(zone)) zone.audioGroupIds = [];
    }
    if (isRecord(migrated.actors) && isRecord(migrated.actors.byId)) {
      for (const actor of Object.values(migrated.actors.byId)) if (isRecord(actor)) actor.audioGroupIds = [];
    }
    if (isRecord(migrated.panelLayout) && Array.isArray(migrated.panelLayout.right)) {
      migrated.panelLayout.right.push({ id: "audio", collapsed: false });
    }
  }
  if (migrated.schemaVersion === 11) {
    migrated.schemaVersion = 12;
    if (isRecord(migrated.actors) && isRecord(migrated.actors.byId)) {
      for (const actor of Object.values(migrated.actors.byId)) {
        if (isRecord(actor) && actor.status === undefined) actor.status = 3;
      }
    }
  }
  if (migrated.schemaVersion === 12) {
    migrated.schemaVersion = 13;
    if (isRecord(migrated.actors) && isRecord(migrated.actors.byId)) {
      for (const actor of Object.values(migrated.actors.byId)) {
        if (isRecord(actor) && actor.counters === undefined) actor.counters = { allIds: [], byId: {} };
      }
    }
  }
  if (migrated.schemaVersion === 13) {
    migrated.schemaVersion = 14;
    if (isRecord(migrated.zones) && isRecord(migrated.zones.byId)) {
      for (const zone of Object.values(migrated.zones.byId)) {
        if (isRecord(zone)) {
          if (zone.counters === undefined) zone.counters = { allIds: [], byId: {} };
          if (zone.clocks === undefined) zone.clocks = { allIds: [], byId: {} };
        }
      }
    }
  }
  if (migrated.schemaVersion === 14) {
    migrated.schemaVersion = 15;
    if (isRecord(migrated.zones) && isRecord(migrated.zones.byId)) {
      for (const zone of Object.values(migrated.zones.byId)) {
        if (!isRecord(zone) || !isRecord(zone.clocks) || !isRecord(zone.clocks.byId)) continue;
        for (const clock of Object.values(zone.clocks.byId)) {
          if (isRecord(clock) && clock.style === undefined) clock.style = "traditional";
        }
      }
    }
  }
  if (migrated.schemaVersion === 15) {
    migrated.schemaVersion = 16;
    if (migrated.counters === undefined) migrated.counters = { allIds: [], byId: {} };
    if (migrated.clocks === undefined) migrated.clocks = { allIds: [], byId: {} };
  }

  if (migrated.schemaVersion === 16) {
    migrated.schemaVersion = 17;
    migrated.movementRules = { ...DEFAULT_MOVEMENT_RULES };
    migrated.grid = createDefaultGrid();
  }
  if (migrated.schemaVersion === 17) migrated.schemaVersion = 18;
  if (migrated.schemaVersion === 18) migrated.schemaVersion = 19;
  if (migrated.schemaVersion === 19) migrated.schemaVersion = 20;
  // Legacy modes become the independent rules introduced by schema 22.
  if (typeof migrated.schemaVersion === 'number' && migrated.schemaVersion >= 17 && migrated.schemaVersion <= 21 && migrated.movementRules === undefined) {
    const mode = migrated.movementStrategy;
    if (mode === 'zone' || mode === 'grid' || mode === 'free') {
      migrated.movementRules = { ...DEFAULT_MOVEMENT_RULES, zoneLocked: mode === 'zone', snapToGrid: mode === 'grid', allowOverlap: mode === 'grid' };
      delete migrated.movementStrategy;
    }
  }
  if (migrated.schemaVersion === 20) {
    // Validate old physical geometry before reinterpreting its cell-size value.
    assertEncounterState(migrated, 'encounter', 20);
    const normalized = migrateGridScale(migrated as unknown as EncounterState);
    for (const zone of Object.values(normalized.zones.byId)) zone.rotation = 0;
    const upgraded = migrateZonelessPanel(migrateResourceBars(migrateRulerArtifacts(migrateMeasurementSettings(normalized))));
    migrateInitiativeTracker(upgraded);
    assertEncounterState(upgraded);
    return upgraded;
  }

  if (migrated.schemaVersion === 21 || migrated.schemaVersion === 22 || migrated.schemaVersion === 23 || migrated.schemaVersion === 24 || migrated.schemaVersion === 25 || migrated.schemaVersion === 26) {
    assertEncounterState(migrated, 'encounter', migrated.schemaVersion);
    (migrated as UnknownRecord).schemaVersion = 27;
    if (isRecord(migrated.zones) && isRecord(migrated.zones.byId)) {
      for (const zone of Object.values(migrated.zones.byId)) if (isRecord(zone)) zone.rotation = 0;
    }
  }
  if (migrated.schemaVersion === 27) {
    assertEncounterState(migrated, 'encounter', 27);
    Object.assign(migrated, migrateMeasurementSettings(migrated as unknown as EncounterState));
  }
  if (migrated.schemaVersion === 28) {
    assertEncounterState(migrated, 'encounter', 28);
    Object.assign(migrated, migrateRulerArtifacts(migrated as unknown as EncounterState));
  }
  if (migrated.schemaVersion === 29) {
    assertEncounterState(migrated, "encounter", 29);
    Object.assign(migrated, migrateResourceBars(migrated as unknown as EncounterState));
  }
  if (migrated.schemaVersion === 30) {
    assertEncounterState(migrated, "encounter", 30);
    const upgraded = migrateZonelessPanel(migrated as unknown as EncounterState);
    migrateInitiativeTracker(upgraded);
    return upgraded;
  }
  if (migrated.schemaVersion === 31) {
    assertEncounterState(migrated, "encounter", 31);
    (migrated as UnknownRecord).schemaVersion = 32;
  }
  if (migrated.schemaVersion === 32) {
    assertEncounterState(migrated, "encounter", 32);
    migrated.chatMessages = { byId: {}, allIds: [] };
    (migrated as UnknownRecord).schemaVersion = 33;
  }
  if (migrated.schemaVersion === 33) {
    assertEncounterState(migrated, "encounter", 33);
    migrated.rollApplications = { byId: {}, allIds: [] };
    (migrated as UnknownRecord).schemaVersion = 34;
  }
  if (migrated.schemaVersion === 34) {
    assertEncounterState(migrated, "encounter", 34);
    migrateRollableEffects(migrated);
    (migrated as UnknownRecord).schemaVersion = 35;
  }
  if (migrated.schemaVersion === 35) {
    assertEncounterState(migrated, "encounter", 35);
    (migrated as UnknownRecord).schemaVersion = 36;
  }
  if (migrated.schemaVersion === 36) {
    assertEncounterState(migrated, "encounter", 36);
    migrateCheckRollModes(migrated);
    (migrated as UnknownRecord).schemaVersion = 37;
  }
  if (migrated.schemaVersion === 37) {
    assertEncounterState(migrated, "encounter", 37);
    (migrated as UnknownRecord).schemaVersion = 38;
  }
  if (migrated.schemaVersion === 38) {
    assertEncounterState(migrated, "encounter", 38);
    migrateInitiativeTracker(migrated);
    (migrated as UnknownRecord).schemaVersion = 39;
  }
  if (migrated.schemaVersion === 39) {
    assertEncounterState(migrated, "encounter", 39);
    // Absent effect modes retain their original shared behavior.
    (migrated as UnknownRecord).schemaVersion = 40;
  }
  if (migrated.schemaVersion === 40) {
    assertEncounterState(migrated, "encounter", 40);
    // Existing rolls may have no draw identities; individual rerolls reconstruct them when possible.
    (migrated as UnknownRecord).schemaVersion = 41;
  }
  if (migrated.schemaVersion === 41) {
    assertEncounterState(migrated, "encounter", 41);
    (migrated as UnknownRecord).schemaVersion = 42;
  }
  if (migrated.schemaVersion === 42) {
    assertEncounterState(migrated, "encounter", 42);
    // Existing face chains place the active face after the inactive faces.
    (migrated as UnknownRecord).schemaVersion = 43;
  }
  if (migrated.schemaVersion === 43) {
    assertEncounterState(migrated, "encounter", 43);
    // Zero-amount applications are valid receipts starting with schema 44.
    (migrated as UnknownRecord).schemaVersion = 44;
  }
  if (migrated.schemaVersion === 44) {
    assertEncounterState(migrated, "encounter", 44);
    // Superseded raw-roll assignments can now be retained as historical results.
    (migrated as UnknownRecord).schemaVersion = 45;
  }
  if (migrated.schemaVersion === 45) {
    assertEncounterState(migrated, "encounter", 45);
    // Existing Rollables omit the cue ID and retain group playback.
    (migrated as UnknownRecord).schemaVersion = 46;
  }
  return migrated;
}

function migrateWorkspace(value: unknown): unknown {
  if (!isRecord(value) || !isRecord(value.manifest)) return value;
  const migrated = structuredClone(value);
  const manifest = migrated.manifest as UnknownRecord;
  if (
    manifest.schemaVersion === LEGACY_WORKSPACE_SCHEMA_VERSION ||
    manifest.schemaVersion === LEGACY_MEDIA_WORKSPACE_SCHEMA_VERSION
  ) {
    manifest.schemaVersion = WORKSPACE_SCHEMA_VERSION;
  }
  if (Array.isArray(migrated.encounters)) {
    for (const record of migrated.encounters) {
      if (isRecord(record)) record.state = migrateEncounterState(record.state);
    }
  }
  if (isRecord(migrated.recoveryDraft)) {
    migrated.recoveryDraft.state = migrateEncounterState(migrated.recoveryDraft.state);
  }
  if (isRecord(migrated.library)) {
    migrated.library.state = migrateLibraryState(migrated.library.state);
  }
  return migrated;
}

/**
 * Migration is deliberately explicit: silently accepting a newer document can
 * discard fields. Older migrations can be added here without changing callers.
 */
export function migrateExportEnvelope(value: unknown): ExportEnvelope {
  if (!isRecord(value)) return validateExportEnvelope(value);
  const migrated = structuredClone(value);
  if (
    migrated.schemaVersion === LEGACY_EXPORT_SCHEMA_VERSION ||
    migrated.schemaVersion === LEGACY_MEDIA_EXPORT_SCHEMA_VERSION
  ) {
    migrated.schemaVersion = EXPORT_SCHEMA_VERSION;
  }
  if (migrated.kind === "workspace-export") {
    migrated.workspace = migrateWorkspace(migrated.workspace);
  } else if (migrated.kind === "encounter-export") {
    migrated.encounter = migrateEncounterState(migrated.encounter);
    migrated.library = migrateLibraryState(migrated.library);
  }
  return validateExportEnvelope(migrated);
}

/** Parses current envelopes and explicitly upgrades every supported legacy form. */
export const parseExportEnvelope = migrateExportEnvelope;
