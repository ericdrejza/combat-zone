// @vitest-environment node

import { deleteApp, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { ApiError } from "../../functions/src/api/errors";
import { FirebaseApiService } from "../../functions/src/api/service";
import { FirebaseAssetStore } from "../../functions/src/api/assetStore";
import { CLOUD_RECORD_SCHEMA_VERSION, FIREBASE_API_VERSION } from "@combat-zone/firebase-api";
import { Timestamp } from "firebase-admin/firestore";
import { createEncounterState } from "@core/encounter/createEncounterState";

const projectId = "demo-combat-zone";
let environment: RulesTestEnvironment;
let service: FirebaseApiService;

function encounterCommand(mutationId = "mutation-1", expectedRevision: number | null = null) {
  const collection = { byId: {}, allIds: [] };
  const assetIds: string[] = [];
  return {
    apiVersion: FIREBASE_API_VERSION,
    mutationId,
    expectedRevision,
    payload: {
      schemaVersion: CLOUD_RECORD_SCHEMA_VERSION,
      encounterId: "encounter-1",
      folderId: null,
      assetIds,
      state: {
        schemaVersion: 7,
        id: "encounter-1",
        name: "Encounter",
        canvasSize: { width: 960, height: 640 },
        backgroundImage: null,
        zones: collection,
        edges: collection,
        actors: collection,
        engagements: collection,
        annotations: collection,
        initiativeTracker: { entries: [], currentActorId: null, currentRound: null },
        panelLayout: {
          left: [
            { id: "library", collapsed: false },
            { id: "properties", collapsed: false },
            { id: "log", collapsed: false }
          ],
          right: [
            { id: "initiative", collapsed: false },
            { id: "status", collapsed: false }
          ]
        },
        validationState: { mode: "ADVISORY", messages: [] }
      }
    }
  };
}

beforeAll(async () => {
  if (getApps().length === 0) initializeApp({ projectId });
  environment = await initializeTestEnvironment({ projectId });
  service = new FirebaseApiService();
});

beforeEach(async () => environment.clearFirestore());
afterAll(async () => {
  await environment.cleanup();
  await Promise.all(getApps().map(deleteApp));
});

describe("Firebase API service", () => {
  it("persists the active linked initiative row and rejects a dangling source without replacing it", async () => {
    const command = encounterCommand("initiative");
    const state = createEncounterState({ id: command.payload.encounterId, name: "Initiative" });
    state.initiativeTracker = {
      entries: [{ id: "event", name: "Reinforcements", value: 12 }, { id: "link", sourceEntryId: "event" }],
      currentEntryId: "link",
      currentRound: 2
    };
    await service.commitEncounter("alice", { ...command, payload: { ...command.payload, state } });
    const document = getFirestore().doc("users/alice/encounters/encounter-1");
    expect((await document.get()).get("state.initiativeTracker")).toEqual(state.initiativeTracker);
    const invalid = structuredClone(state);
    invalid.initiativeTracker.entries.shift();
    expect(() => service.commitEncounter("alice", {
      ...command, expectedRevision: 1, mutationId: "orphan", payload: { ...command.payload, state: invalid }
    })).toThrow(/initiative/i);
    expect((await document.get()).get("state.initiativeTracker")).toEqual(state.initiativeTracker);
  });

  it("persists schema 32 actor focus and Library defaults, rejecting invalid replacements", async () => {
    const focus = { x: 0.25, y: 0.25, width: 0.5, height: 0.5 };
    const image = { kind: "url", url: "https://example.com/token.png" };
    const command = encounterCommand("image-focus");
    Object.assign(command.payload.state, {
      schemaVersion: 32,
      movementRules: { zoneLocked: false, snapToGrid: false, snapZoneVertices: false, allowOverlap: true, trimTokens: false },
      grid: { type: "square", cellSize: 64, origin: { x: 0, y: 0 }, rotation: 0, visible: false,
        color: "#808080", opacity: 0.5, lineStyle: "solid", distancePerCell: 5, distanceUnit: "feet" },
      counters: { byId: {}, allIds: [] }, clocks: { byId: {}, allIds: [] },
      audioCues: { byId: {}, allIds: [] }, audioCueGroups: { byId: {}, allIds: [] },
      musicGroupIds: [], rulers: { byId: {}, allIds: [] },
      actors: { allIds: ["a"], byId: { a: { id: "a", name: "Actor", actorType: "creature", layoutGroup: "neutral", size: "medium", shape: "circle",
        currentZoneId: "zoneless", metadata: {}, statusEffects: [], counters: { byId: {}, allIds: [] }, image, imageFocus: focus } } }
    });
    command.payload.state.panelLayout.left.push({ id: "zoneless", collapsed: false });
    command.payload.state.panelLayout.right.push({ id: "audio", collapsed: false });
    await service.commitEncounter("alice", command);
    const ref = getFirestore().doc("users/alice/encounters/encounter-1");
    expect((await ref.get()).data()?.state).toEqual(command.payload.state);
    const invalid = structuredClone(command);
    invalid.mutationId = "invalid-focus"; invalid.expectedRevision = 1;
    Object.assign(invalid.payload.state.actors.byId, { a: { ...((command.payload.state.actors.byId as Record<string, object>).a), imageFocus: { ...focus, x: 2 } } });
    expect(() => service.commitEncounter("alice", invalid)).toThrow(/imageFocus/);
    expect((await ref.get()).data()?.state).toEqual(command.payload.state);

    const sections = Object.fromEntries(["encounters", "backgrounds", "tokens", "audio"].map(id => [id, { rootId: `${id}-root`, nodesById: {
      [`${id}-root`]: { id: `${id}-root`, sectionId: id, type: "folder", childIds: id === "tokens" ? ["token"] : [] },
      ...(id === "tokens" ? { token: { id: "token", sectionId: id, type: "image", asset: { name: "Token", mediaType: "image/png", source: image, imageFocus: focus } } } : {})
    } }]));
    const library = { apiVersion: FIREBASE_API_VERSION, mutationId: "library-focus", expectedRevision: null,
      payload: { schemaVersion: CLOUD_RECORD_SCHEMA_VERSION, assetIds: [], state: { sections } } };
    await service.commitLibrary("alice", library);
    const libraryRef = getFirestore().doc("users/alice/singletons/library");
    expect((await libraryRef.get()).data()?.state).toEqual(library.payload.state);
    const invalidLibrary = { ...structuredClone(library), mutationId: "invalid-library-focus", expectedRevision: 1 };
    Object.assign(invalidLibrary.payload.state.sections.tokens.nodesById.token!.asset!, { imageFocus: { ...focus, width: -1 } });
    expect(() => service.commitLibrary("alice", invalidLibrary)).toThrow(/imageFocus/);
    expect((await libraryRef.get()).data()?.state).toEqual(library.payload.state);
  });

  it("persists schema 31 Zoneless docking and preserves the last snapshot after invalid layouts", async () => {
    const command = encounterCommand("zoneless-layout");
    command.payload.state.schemaVersion = 31;
    command.payload.state.panelLayout.left.push({ id: "zoneless", collapsed: false });
    command.payload.state.panelLayout.right.push({ id: "audio", collapsed: false });
    Object.assign(command.payload.state, {
      movementRules: { zoneLocked: false, snapToGrid: false, snapZoneVertices: false, allowOverlap: true, trimTokens: false },
      grid: { type: "square", cellSize: 64, origin: { x: 0, y: 0 }, rotation: 0, visible: false,
        color: "#808080", opacity: 0.5, lineStyle: "solid", distancePerCell: 5, distanceUnit: "feet" },
      counters: { byId: {}, allIds: [] }, clocks: { byId: {}, allIds: [] },
      audioCues: { byId: {}, allIds: [] }, audioCueGroups: { byId: {}, allIds: [] },
      musicGroupIds: [], rulers: { byId: {}, allIds: [] }
    });
    await service.commitEncounter("alice", command);
    const ref = getFirestore().doc("users/alice/encounters/encounter-1");
    expect((await ref.get()).data()?.state).toEqual(command.payload.state);
    const reordered = structuredClone(command);
    reordered.expectedRevision = 1; reordered.mutationId = "move-zoneless";
    reordered.payload.state.panelLayout.left.pop();
    reordered.payload.state.panelLayout.right.splice(1, 0, { id: "zoneless", collapsed: true });
    await service.commitEncounter("alice", reordered);
    expect((await ref.get()).data()?.state).toEqual(reordered.payload.state);
    const invalid = structuredClone(reordered);
    invalid.expectedRevision = 2; invalid.mutationId = "missing-zoneless";
    invalid.payload.state.panelLayout.right = invalid.payload.state.panelLayout.right.filter(panel => panel.id !== "zoneless");
    expect(() => service.commitEncounter("alice", invalid)).toThrow(/every panel/);
    expect((await ref.get()).data()?.state).toEqual(reordered.payload.state);
  });

  it('round trips schema 28 measurement settings and accounting, rejecting malformed replacements', async () => {
    const command = encounterCommand('measurements');
    command.payload.state.schemaVersion = 28;
    command.payload.state.panelLayout.right.push({ id: 'audio', collapsed: false });
    Object.assign(command.payload.state, {
      movementRules: { zoneLocked: false, snapToGrid: false, snapZoneVertices: false, allowOverlap: true, trimTokens: false },
      grid: { type: 'square', cellSize: 64, origin: { x: 0, y: 0 }, rotation: 0, visible: true, color: '#808080', opacity: 0.5,
        lineStyle: 'crosshair', distancePerCell: 5, distanceUnit: 'feet' },
      counters: { byId: {}, allIds: [] }, clocks: { byId: {}, allIds: [] },
      audioCues: { byId: {}, allIds: [] }, audioCueGroups: { byId: {}, allIds: [] }, musicGroupIds: [],
      actors: { allIds: ['a'], byId: { a: { id: 'a', name: 'Actor', actorType: 'creature', layoutGroup: 'neutral', size: 'medium', shape: 'circle',
        currentZoneId: 'zoneless', metadata: {}, statusEffects: [], counters: { byId: {}, allIds: [] }, movementLimit: 30 } } },
      initiativeTracker: { entries: [{ actorId: 'a' }], currentActorId: 'a', currentRound: 1, movement: { a: { distance: 15, diagonals: 2 } } }
    });
    await service.commitEncounter('alice', command);
    const ref = getFirestore().doc('users/alice/encounters/encounter-1');
    expect((await ref.get()).data()?.state).toEqual(command.payload.state);
    for (const patch of [{ distancePerCell: 1.5 }, { distanceUnit: '' }, { lineStyle: 'invalid' }]) {
      const invalid = structuredClone(command); invalid.expectedRevision = 1; invalid.mutationId = 'invalid-measurements';
      const state = invalid.payload.state as unknown as { grid: object };
      state.grid = { ...state.grid, ...patch };
      expect(() => service.commitEncounter('alice', invalid)).toThrow(/spatial/);
      expect((await ref.get()).data()?.state).toEqual(command.payload.state);
    }
  });

  it('persists schema 29 rulers and preserves the last valid snapshot after malformed edits', async () => {
    const command = encounterCommand('saved-ruler');
    command.payload.state.schemaVersion = 29;
    command.payload.state.panelLayout.right.push({ id: 'audio', collapsed: false });
    const ruler = { id: 'r1', name: 'Blast', options: { shape: 'cone', angle: 60 },
      points: [{ x: 128, y: 128 }, { x: 256, y: 192 }], color: '#aabbcc', opacity: 0.7 };
    Object.assign(command.payload.state, {
      movementRules: { zoneLocked: false, snapToGrid: false, snapZoneVertices: false, allowOverlap: true, trimTokens: false },
      grid: { type: 'square', cellSize: 64, origin: { x: 0, y: 0 }, rotation: 0, visible: true, color: '#808080', opacity: 0.5,
        lineStyle: 'solid', distancePerCell: 5, distanceUnit: 'feet' },
      counters: { byId: {}, allIds: [] }, clocks: { byId: {}, allIds: [] },
      audioCues: { byId: {}, allIds: [] }, audioCueGroups: { byId: {}, allIds: [] }, musicGroupIds: [],
      rulers: { byId: { r1: ruler }, allIds: ['r1'] }
    });
    await service.commitEncounter('alice', command);
    const ref = getFirestore().doc('users/alice/encounters/encounter-1');
    expect((await ref.get()).data()?.state).toEqual(command.payload.state);
    for (const patch of [{ points: [{ x: 128, y: 128 }] }, { opacity: 2 }, { options: { shape: 'invalid' } }]) {
      const invalid = structuredClone(command); invalid.expectedRevision = 1; invalid.mutationId = 'invalid-ruler';
      Object.assign(invalid.payload.state, { rulers: { byId: { r1: { ...ruler, ...patch } }, allIds: ['r1'] } });
      expect(() => service.commitEncounter('alice', invalid)).toThrow(/ruler/i);
      expect((await ref.get()).data()?.state).toEqual(command.payload.state);
    }
    const deleted = structuredClone(command); deleted.expectedRevision = 1; deleted.mutationId = 'delete-ruler';
    Object.assign(deleted.payload.state, { rulers: { byId: {}, allIds: [] } });
    await service.commitEncounter('alice', deleted);
    expect((await ref.get()).data()?.state).toEqual(deleted.payload.state);
  });

  it.each([17, 18, 19, 20, 21, 22])('round trips schema %s grid and actor positions and preserves data after invalid writes', async version => {
    const command = encounterCommand();
    const grid = { type: 'square', cellSize: 64, origin: { x: 0, y: 0 }, rotation: 0, visible: true, color: '#808080', opacity: 0.5 };
    command.payload.state.schemaVersion = version;
    command.payload.state.panelLayout.right.push({ id: 'audio', collapsed: false });
    Object.assign(command.payload.state, { ...(version < 22 ? { movementStrategy: 'grid' } : {}), movementRules: { zoneLocked: false, snapToGrid: true, snapZoneVertices: false, allowOverlap: true, trimTokens: false }, grid,
      counters: { byId: {}, allIds: [] }, clocks: { byId: {}, allIds: [] },
      audioCues: { byId: {}, allIds: [] }, audioCueGroups: { byId: {}, allIds: [] }, musicGroupIds: [] });
    if (version >= 18) Object.assign(grid, { warp: { type: 'bilinear', x: [0, 1, 0, 0.006], y: [0, 0, 1, 0.004] } });
    command.payload.state.actors = { allIds: ['a'], byId: { a: { id: 'a', name: 'Actor', actorType: 'creature', layoutGroup: 'neutral', size: 'medium', shape: 'circle', currentZoneId: 'zoneless', metadata: {}, statusEffects: [], counters: { byId: {}, allIds: [] }, spatialPosition: { x: 160, y: 160 } } } } as never;
    if (version === 19) Object.assign(command.payload.state, { backgroundImage: { source: { kind: 'url', url: 'https://example.com/grid.png' }, name: 'Grid', mediaType: 'image/png', width: 940, height: 620, frame: { x: 10, y: 10, width: 940, height: 620 } } });
    if (version >= 20) Object.assign(command.payload.state, { gridCoverage: { x: 10, y: 10, width: 940, height: 620 } });
    await service.commitEncounter('alice', command);
    const ref = getFirestore().doc('users/alice/encounters/encounter-1');
    expect((await ref.get()).data()?.state).toEqual(command.payload.state);
    if (version >= 18) {
      const malformed = structuredClone(command); malformed.mutationId = 'invalid-warp'; malformed.expectedRevision = 1;
      Object.assign(malformed.payload.state, { grid: { ...grid, warp: { type: 'bilinear', x: [1, 2], y: [0, 0, 1, 0] } } });
      expect(() => service.commitEncounter('alice', malformed)).toThrow(/spatial/);
      expect((await ref.get()).data()?.state).toEqual(command.payload.state);
    }
    if (version === 19) {
      const malformed = structuredClone(command); malformed.mutationId = 'invalid-frame'; malformed.expectedRevision = 1;
      Object.assign(malformed.payload.state, { backgroundImage: { ...(command.payload.state as unknown as { backgroundImage: object }).backgroundImage, frame: { x: -1, y: 0, width: 940, height: 620 } } });
      expect(() => service.commitEncounter('alice', malformed)).toThrow(/spatial/);
      expect((await ref.get()).data()?.state).toEqual(command.payload.state);
    }
    if (version >= 20) {
      const malformed = structuredClone(command); malformed.mutationId = 'invalid-coverage'; malformed.expectedRevision = 1;
      Object.assign(malformed.payload.state, { gridCoverage: { x: -1, y: 0, width: 940, height: 620 } });
      expect(() => service.commitEncounter('alice', malformed)).toThrow(/spatial/);
      expect((await ref.get()).data()?.state).toEqual(command.payload.state);
    }
    const invalid = structuredClone(command); invalid.mutationId = 'invalid'; invalid.expectedRevision = 1;
    Object.assign(invalid.payload.state, { grid: { ...grid, cellSize: -1 } });
    expect(() => service.commitEncounter('alice', invalid)).toThrow(/spatial/);
    expect((await ref.get()).data()?.state).toEqual(command.payload.state);
  });
  it.each(["traditional", "box", "stack", "row"])("round trips schema 16 encounter counters and %s clocks through Firestore", async (style) => {
    const command = encounterCommand();
    command.payload.state.schemaVersion = 16;
    command.payload.state.panelLayout.right.push({ id: "audio", collapsed: false });
    const resources = {
      audioCues: { allIds: [], byId: {} }, audioCueGroups: { allIds: [], byId: {} },
      counters: { allIds: ["c"], byId: { c: { id: "c", name: "Supplies", value: 2, minimum: 0, maximum: 5 } } },
      clocks: { allIds: ["k"], byId: { k: { id: "k", name: "Alarm", value: 3, segments: 6, style } } }
    };
    Object.assign(command.payload.state, resources);
    await service.commitEncounter("alice", command);
    const record = await getFirestore().doc("users/alice/encounters/encounter-1").get();
    expect(record.data()?.state).toMatchObject(resources);
    const invalid = encounterCommand("invalid", 1);
    invalid.payload.state = structuredClone(command.payload.state);
    Object.assign(invalid.payload.state, { clocks: { ...resources.clocks, byId: { k: { ...resources.clocks.byId.k, segments: 13 } } } });
    expect(() => service.commitEncounter("alice", invalid)).toThrow(/clock/);
    expect((await getFirestore().doc("users/alice/encounters/encounter-1").get()).data()?.state).toMatchObject(resources);
  });

  it("round trips schema 13 actor resources through Firestore", async () => {
    const command = encounterCommand();
    const actor = { id: "actor", name: "Actor", actorType: "creature", layoutGroup: "hero", size: "medium", shape: "circle", currentZoneId: "zoneless", metadata: {}, status: 2,
      hitPoints: { current: -3, maximum: 20 }, counters: { allIds: ["charges"], byId: { charges: { id: "charges", name: "Charges", value: 2, minimum: 0, maximum: 3 } } },
      statusEffects: ["stunned", "custom-marker", "weapon:bow", "armor:medium"] };
    command.payload.state.schemaVersion = 13;
    command.payload.state.actors = { allIds: ["actor"], byId: { actor } } as never;
    command.payload.state.panelLayout.right.push({ id: "audio", collapsed: false });
    Object.assign(command.payload.state, { audioCues: { allIds: [], byId: {} }, audioCueGroups: { allIds: [], byId: {} }, musicGroupIds: [] });
    await service.commitEncounter("alice", command);
    const record = await getFirestore().doc("users/alice/encounters/encounter-1").get();
    expect(record.data()?.state.actors.byId.actor).toEqual(actor);
    expect(record.data()?.state.schemaVersion).toBe(13);
  });
  it("round trips schema 14 Zone counters, clocks, tags, and notes through Firestore", async () => {
    const command = encounterCommand();
    const zone = { id: "z", name: "Hall", tags: ["hazard"], notes: "  Secret\nexit ",
      counters: { allIds: ["c"], byId: { c: { id: "c", name: "Water", value: -2, minimum: -3, maximum: 4 } } },
      clocks: { allIds: ["k"], byId: { k: { id: "k", name: "Alarm", value: 3, segments: 5 } } } };
    command.payload.state.schemaVersion = 14;
    command.payload.state.zones = { allIds: ["z"], byId: { z: zone } } as never;
    command.payload.state.panelLayout.right.push({ id: "audio", collapsed: false });
    Object.assign(command.payload.state, { audioCues: { allIds: [], byId: {} }, audioCueGroups: { allIds: [], byId: {} }, musicGroupIds: [] });
    await service.commitEncounter("alice", command);
    const record = await getFirestore().doc("users/alice/encounters/encounter-1").get();
    expect(record.data()?.state.zones.byId.z).toEqual(zone);
    expect(record.data()?.state.schemaVersion).toBe(14);
  });
  it.each(["traditional", "box"])("round trips schema 15 %s clocks and audio through Firestore", async (style) => {
    const command = encounterCommand();
    const zone = { id: "z", tags: [], clocks: { allIds: ["k"], byId: { k: { id: "k", name: "Alarm", value: 2, segments: 5, style } } } };
    command.payload.state.schemaVersion = 15;
    command.payload.state.zones = { allIds: ["z"], byId: { z: zone } } as never;
    command.payload.state.panelLayout.right.push({ id: "audio", collapsed: false });
    Object.assign(command.payload.state, { audioCues: { allIds: [], byId: {} }, audioCueGroups: { allIds: [], byId: {} }, musicGroupIds: [] });
    const triggers = ["actor_changes_zone", "actor_takes_damage", "actor_health_dead", "actor_health_unconscious", "actor_health_injured", "actor_health_healthy"];
    const cue = { id: "sound", libraryNodeId: "asset", placement: { type: "group", groupId: "group" }, type: "effect", volume: 1, repeat: false, triggersEnabled: true, triggers, repeatDelay: { minimumDelaySeconds: 0, maximumDelaySeconds: 0 } };
    Object.assign(command.payload.state, {
      audioCues: { allIds: ["sound"], byId: { sound: cue } },
      audioCueGroups: { allIds: ["group"], byId: { group: { id: "group", name: "Actor sounds", section: "actor", repeat: false } } }
    });
    await service.commitEncounter("alice", command);
    const record = await getFirestore().doc("users/alice/encounters/encounter-1").get();
    expect(record.data()?.state.zones.byId.z).toEqual(zone);
    expect(record.data()?.state.schemaVersion).toBe(15);
    expect(record.data()?.state.audioCues.byId.sound).toEqual(cue);
  });
  it("commits records and reference sets atomically", async () => {
    const result = await service.commitEncounter("alice", encounterCommand());
    expect(result).toMatchObject({ status: "applied", revision: 1 });

    const database = getFirestore();
    const [record, references] = await Promise.all([
      database.doc("users/alice/encounters/encounter-1").get(),
      database.doc("users/alice/asset_reference_sets/encounter_encounter-1").get()
    ]);
    expect(record.data()).toMatchObject({ encounterId: "encounter-1", revision: 1, deleted: false });
    expect(references.data()).toMatchObject({ assetIds: [], revision: 1 });
  });

  it("returns an idempotent result for an identical replay", async () => {
    await service.commitEncounter("alice", encounterCommand());
    await expect(service.commitEncounter("alice", encounterCommand()))
      .resolves.toMatchObject({ status: "already_applied", revision: 1 });
  });

  it("rejects stale revisions and mismatched mutation reuse", async () => {
    await service.commitEncounter("alice", encounterCommand());
    await expect(service.commitEncounter("alice", encounterCommand("mutation-2", null)))
      .rejects.toMatchObject({ code: "REVISION_CONFLICT" } satisfies Partial<ApiError>);
    const changed = encounterCommand();
    changed.payload.state.name = "Different";
    await expect(service.commitEncounter("alice", changed))
      .rejects.toMatchObject({ code: "IDEMPOTENCY_MISMATCH" } satisfies Partial<ApiError>);
  });

  it("rejects references until assets are ready and updates reference counts atomically", async () => {
    const assetId = "a".repeat(64);
    const command = encounterCommand();
    command.payload.assetIds = [assetId];
    (command.payload.state as Record<string, unknown>).backgroundImage = {
      source: { kind: "cloud_storage", assetId, generation: "1" },
      height: 10, mediaType: "image/png", name: "Map", width: 10
    };
    await expect(service.commitEncounter("alice", command)).rejects.toMatchObject({ code: "ASSET_NOT_READY" });

    const database = getFirestore();
    await database.doc(`users/alice/assets/${assetId}`).set({
      assetId, generation: "1", mediaType: "image/png", ownerId: "alice", refCount: 0,
      size: 100, status: "ready", updatedAt: Timestamp.now()
    });
    await service.commitEncounter("alice", command);
    expect((await database.doc(`users/alice/assets/${assetId}`).get()).data()?.refCount).toBe(1);

    await service.deleteEncounter("alice", {
      apiVersion: FIREBASE_API_VERSION,
      expectedRevision: 1,
      mutationId: "delete-1",
      payload: { encounterId: "encounter-1", schemaVersion: CLOUD_RECORD_SCHEMA_VERSION }
    });
    const [asset, tombstone] = await Promise.all([
      database.doc(`users/alice/assets/${assetId}`).get(),
      database.doc("users/alice/encounters/encounter-1").get()
    ]);
    expect(asset.data()).toMatchObject({ refCount: 0, status: "pending_delete" });
    expect(tombstone.data()?.deletedAt).toBeInstanceOf(Timestamp);
  });

  it("enforces total quota and expires a superseded reservation without double counting", async () => {
    const database = getFirestore();
    const assets = new FirebaseAssetStore();
    await database.doc("users/alice/usage/storage").set({
      limitBytes: 250_000_000, reservedBytes: 0, storedBytes: 225_000_000, updatedAt: Timestamp.now()
    });
    await expect(assets.reserve("alice", {
      assetId: "b".repeat(64), assetType: "background", expectedBytes: 25_000_000, mediaType: "image/png"
    })).resolves.toMatchObject({ status: "reserved" });
    await expect(assets.reserve("alice", {
      assetId: "c".repeat(64), assetType: "token", expectedBytes: 1, mediaType: "image/png"
    })).rejects.toMatchObject({ code: "QUOTA_EXCEEDED" });

    await environment.clearFirestore();
    const expiredId = "old-reservation";
    const assetId = "d".repeat(64);
    await database.doc(`users/alice/upload_reservations/${expiredId}`).set({
      assetId, expectedBytes: 100, status: "reserved", uid: "alice"
    });
    await database.doc(`users/alice/assets/${assetId}`).set({
      assetId, reservationId: expiredId, size: 100, status: "reserved",
      expiresAt: Timestamp.fromMillis(1)
    });
    await database.doc("users/alice/usage/storage").set({
      limitBytes: 250_000_000, reservedBytes: 100, storedBytes: 0, updatedAt: Timestamp.now()
    });
    await assets.reserve("alice", { assetId, assetType: "token", expectedBytes: 100, mediaType: "image/png" });
    expect((await database.doc(`users/alice/upload_reservations/${expiredId}`).get()).data()?.status).toBe("expired");
    expect((await database.doc("users/alice/usage/storage").get()).data()?.reservedBytes).toBe(100);
  });
});
