import type { Counters } from "@core/entity_resources/counters";
import type { Clocks } from "@core/entity_resources/statusResources";
import type { ValidationMode, ValidationMessage } from "../validation/types";
import type { EntityCollection, EntityId } from "../state/entityCollection";
import type { Actor } from "@entities/actor/types";
import type { Annotation } from "@entities/annotation/types";
import type { Edge } from "@entities/edge/types";
import type { Engagement } from "@entities/engagement/types";
import type { Zone } from "@entities/zone/types";
import type { CanvasSize } from "@core/layout/polygonCanvasBounds";
import type { ImageAssetSource } from "@core/assets/imageAssetSource";
import type { EncounterPanelLayout } from "./panelLayout";
import type { AudioCue, AudioCueGroup } from "@entities/audio/types";

export const ENCOUNTER_SCHEMA_VERSION = 46;
export const ZONELESS_ACTOR_ZONE_ID = "zoneless";

export type EncounterSchemaVersion = typeof ENCOUNTER_SCHEMA_VERSION;
export type ZonelessActorZoneId = typeof ZONELESS_ACTOR_ZONE_ID;
export type ActorZoneAssignment = EntityId | ZonelessActorZoneId;

export type InitiativeActorEntry = { actorId: EntityId; value?: number };
export type InitiativeNamedEntry = { id: EntityId; name: string; value?: number };
export type InitiativeLinkedEntry = { id: EntityId; sourceEntryId: EntityId; value?: number };

export type InitiativeEntry = InitiativeActorEntry | InitiativeNamedEntry | InitiativeLinkedEntry;

export type InitiativeTrackerState = {
  movement?: import("@core/measurement/types").MovementAccounting;
  entries: InitiativeEntry[];
  currentEntryId: EntityId | null;
  currentRound: number | null;
};

export type EncounterValidationState = {
  mode: ValidationMode;
  messages: ValidationMessage[];
};

export type EncounterBackgroundImage = {
  frame?: import('./backgroundFrame').BackgroundFrame;
  source: ImageAssetSource;
  height: number;
  libraryNodeId?: string;
  mediaType: string;
  name: string;
  width: number;
};

export type EncounterState = {
  rollApplications: EntityCollection<import("@core/dice/types").RollApplication>;
  chatMessages: EntityCollection<import("@core/chat/types").ChatMessage>;
  rulers: EntityCollection<import('@core/measurement/types').LockedRuler>;
  gridCoverage?: import('./backgroundFrame').BackgroundFrame;
  movementRules: import('@core/movement/types').MovementRules;
  grid: import('@core/movement/types').GridConfiguration;
  schemaVersion: EncounterSchemaVersion;
  id: EntityId;
  name: string;
  counters: Counters;
  clocks: Clocks;
  backgroundImage: EncounterBackgroundImage | null;
  clipBackgroundToFilledGridCells?: true;
  canvasSize: CanvasSize;
  zones: EntityCollection<Zone>;
  edges: EntityCollection<Edge>;
  actors: EntityCollection<Actor>;
  engagements: EntityCollection<Engagement>;
  annotations: EntityCollection<Annotation>;
  audioCues: EntityCollection<AudioCue>;
  audioCueGroups: EntityCollection<AudioCueGroup>;
  musicGroupIds: EntityId[];
  initiativeTracker: InitiativeTrackerState;
  panelLayout: EncounterPanelLayout;
  validationState: EncounterValidationState;
};
