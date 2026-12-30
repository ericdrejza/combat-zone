import { getGridZonePackings, storeGridZonePackings } from '@core/movement/gridZonePackingCache';
import type { EncounterState } from '@core/encounter/types';
import type { LayoutComputationStrategy } from '@core/layout/types';
import type { PolygonNestingSettings } from '@core/layout/nesting_ts';
import type { Actor } from '@entities/actor/types';
import type { Zone } from '@entities/zone/types';
import { calculateActorPlacementGeometry } from './actorPlacementGeometryCalculator';
import {
  cacheActorPlacementGeometry,
  createActorPlacementCacheKey,
  getCachedActorPlacementGeometry,
  getLatestActorPlacementGeometry
} from './actorPlacementCache';
import {
  getPlanKey,
  getZonePlanKey,
  PROACTIVE_ACTOR_ID
} from './proactiveActorPlacementKeys';
import type { ActorPlacementGeometry } from './actorPlacementCache';
import {
  getComputationResource,
  setComputationResource
} from '@core/computationResource';
import { POLYGON_LAYOUT_SETTINGS } from '@core/layout/polygonFlexLayout';
import { FLEX_ZONE_EDGE_GAP } from './actorFlexLayout';
import type {
  ActorPlacementWorkerRequest,
  ActorPlacementWorkerResponse
} from './actorPlacementWorkerTypes';

const MAX_PROACTIVE_PLANS = 128;
const proactivePlans = new Map<string, ActorPlacementGeometry[]>();
const listeners = new Set<() => void>();
const pendingRequests = new Map<string, { requestId: number; isolateFallback: boolean; snapshots: Set<EncounterState> }>();
let workerUnavailable = false;
let worker: Worker | undefined;
let nextRequestId = 1;
let latestRequestId = 0;

function notifyListeners(): void {
  listeners.forEach((listener) => listener());
}

function setProactivePlan(
  key: string,
  geometry: ActorPlacementGeometry[]
): void {
  proactivePlans.delete(key);

  while (proactivePlans.size >= MAX_PROACTIVE_PLANS) {
    const oldestKey = proactivePlans.keys().next().value;

    if (!oldestKey) {
      break;
    }

    proactivePlans.delete(oldestKey);
  }

  proactivePlans.set(key, geometry);
}

function handleWorkerResponse(response: ActorPlacementWorkerResponse): void {
  const pending = pendingRequests.get(response.cacheKey);
  if (response.phase === 'geometry' && pending?.requestId !== response.requestId) return;
  const isolateFallback = pending?.isolateFallback;
  if (response.phase === 'geometry' && response.gridPackings) {
    for (const snapshot of pending?.snapshots ?? []) {
      // The snapshot may have acquired a prepared layout while the worker ran.
      const known = getGridZonePackings(snapshot);
      storeGridZonePackings(snapshot, Object.fromEntries(Object.entries(response.gridPackings).filter(([id]) => !known?.[id])));
    }
  }
  // Older snapshots remain usable by exact key, but cannot replace the latest
  // fallback geometry or publish proactive plans for an obsolete request.
  if (response.requestId < latestRequestId) {
    // Exact snapshot consumers may still be waiting for this geometry. Retain
    // it by key without replacing the canvas's latest fallback snapshot.
    if (response.phase === 'geometry') {
      pendingRequests.delete(response.cacheKey);
      cacheActorPlacementGeometry(response.cacheKey, response.geometry, false);
      notifyListeners();
    }
    return;
  }

  if (response.phase === 'geometry') {
    setComputationResource(response.computationResource ?? 'CPU');
    pendingRequests.delete(response.cacheKey);
    cacheActorPlacementGeometry(response.cacheKey, response.geometry, !isolateFallback);
    notifyListeners();
    return;
  }

  setComputationResource(response.computationResource ?? 'CPU');

  Object.entries(response.proactivePlans).forEach(([key, geometry]) => {
    setProactivePlan(key, geometry);
  });

  notifyListeners();
}

function getWorker(): Worker | undefined {
  if (worker || !hasActorPlacementWorker()) {
    return worker;
  }

  try {
    worker = new Worker(new URL('./actorPlacement.worker.ts', import.meta.url), { type: 'module' });
  } catch {
    workerUnavailable = true;
    return undefined;
  }
  worker.addEventListener('error', () => {
    worker?.terminate();
    worker = undefined;
    workerUnavailable = true;
    const snapshots = [...pendingRequests.values()].flatMap(request => [...request.snapshots]);
    pendingRequests.clear();
    for (const snapshot of snapshots) requestActorPlacementComputation(snapshot, POLYGON_LAYOUT_SETTINGS);
    notifyListeners();
  });
  worker.addEventListener(
    'message',
    (event: MessageEvent<ActorPlacementWorkerResponse>) => {
      if (event.data.type === 'calculated') {
        handleWorkerResponse(event.data);
      }
    }
  );

  return worker;
}

export function hasActorPlacementWorker(): boolean {
  return typeof Worker !== 'undefined' && !workerUnavailable;
}

/** Subscribes the canvas so it can render when an off-thread result arrives. */
export function subscribeToActorPlacementWorker(
  listener: () => void
): () => void {
  listeners.add(listener);

  return () => listeners.delete(listener);
}

export function requestActorPlacementComputation(
  encounter: EncounterState,
  nestingSettings: PolygonNestingSettings,
  options: {
    authoritativeZoneIds?: readonly string[];
    computationStrategy?: LayoutComputationStrategy;
    forceProactive?: boolean;
    knownGeometry?: ActorPlacementGeometry[]
    isolateFallback?: boolean;
  } = {}
): void {
  const computationStrategy = options.computationStrategy ?? 'LAZY';
  const authoritativeZoneIds = [
    ...(options.authoritativeZoneIds ?? encounter.zones.allIds)
  ];
  const cacheKey = createActorPlacementCacheKey(
    encounter,
    nestingSettings,
    FLEX_ZONE_EDGE_GAP
  );

  const pending = pendingRequests.get(cacheKey);
  if (pending) {
    pending.snapshots.add(encounter);
    return;
  }

  const snapped = encounter.movementRules.zoneLocked && encounter.movementRules.snapToGrid;
  if (!snapped && getCachedActorPlacementGeometry(cacheKey) && !options.forceProactive) {
    return;
  }

  const placementWorker = getWorker();

  if (!placementWorker) {
    // Vitest's jsdom environment has no Worker implementation. Production
    // builds always take the worker branch; this keeps pure layout tests useful.
    const fallbackGeometry = [
      ...(options.knownGeometry ?? []),
      ...calculateActorPlacementGeometry(encounter, authoritativeZoneIds)
    ];
    cacheActorPlacementGeometry(cacheKey, fallbackGeometry, !options.isolateFallback);
    notifyListeners();
    return;
  }

  const request: ActorPlacementWorkerRequest = {
    encounter,
    authoritativeZoneIds: [...authoritativeZoneIds],
    computationStrategy,
    knownGeometry: options.knownGeometry ?? [],
    nestingSettings,
    requestId: nextRequestId,
    type: 'calculate'
  };
  nextRequestId += 1;
  latestRequestId = request.requestId;
  pendingRequests.set(cacheKey, {
    requestId: request.requestId,
    isolateFallback: options.isolateFallback ?? false,
    snapshots: new Set([encounter])
  });
  placementWorker.postMessage(request);
}

export function getLastActorPlacementGeometry(
  _encounter: EncounterState
): ActorPlacementGeometry[] | undefined {
  return getLatestActorPlacementGeometry();
}

export function getWorkerProactiveActorPlacementGeometry(
  zone: Zone,
  actors: Actor[],
  nestingSettings: PolygonNestingSettings
): ActorPlacementGeometry[] | undefined {
  if (zone.layoutStrategy !== 'FLEX' && zone.layoutStrategy !== 'SEQUENTIAL') {
    return undefined;
  }

  const geometry = proactivePlans.get(
    getZonePlanKey(zone, actors, nestingSettings, true)
  );

  if (!geometry) {
    return undefined;
  }

  proactivePlans.delete(getZonePlanKey(zone, actors, nestingSettings, true));
  proactivePlans.set(
    getZonePlanKey(zone, actors, nestingSettings, true),
    geometry
  );
  const incomingActor = actors[actors.length - 1];

  return geometry.map((placement) =>
    placement.actorId === PROACTIVE_ACTOR_ID
      ? { ...placement, actorId: incomingActor.id }
      : placement
  );
}

export function clearActorPlacementWorkerCache(): void {
  proactivePlans.clear();
  pendingRequests.clear();
  setComputationResource('CPU');
  nextRequestId += 1;
  latestRequestId = nextRequestId;
  notifyListeners();
}

export function getActorPlacementWorkerPlanCount(): number {
  return proactivePlans.size;
}

/** Reports which worker-side candidate ranking path is active for diagnostics. */
export function getProactivePlacementAcceleration(): 'WEBGPU' | 'CPU' {
  return getComputationResource();
}

export { getPlanKey };
