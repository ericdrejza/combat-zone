import type { EncounterState } from '@core/encounter/types';
import { actorFootprintShape } from '@entities/actor/actorFootprintShape';
import {
  actorResourceBarTop,
  RESOURCE_BAR_HEIGHT,
  RESOURCE_BAR_STEP,
  RESOURCE_BAR_STROKE
} from '@entities/actor/resourceBarGeometry';
import { resolvedResourceBars } from '@entities/actor/resourceBars';
import { engagementFootprintsAreSeparate, type EngagementFootprint } from './engagementFootprintGeometry';
import { ENGAGEMENT_MINIMUM_CLEARANCE, ENGAGEMENT_TOKEN_RADIUS } from './engagementGeometryConstants';
import { footprintFitsPolygon } from './engagementPackingCandidates';
import { engagementPackingHasCompleteConnectors } from './engagementPackingConnectors';
import type { EngagementPackedActor } from './engagementPackingTypes';
import type { LayoutPoint } from './types';

type Placement = EngagementPackedActor & { engagementTokenPoint?: LayoutPoint };
type ActorWithBars = EngagementPackedActor & { barCount: number };
type GridConstraints = {
  candidates: (actor: EngagementPackedActor) => readonly LayoutPoint[];
  accepts: (actor: EngagementPackedActor, others: readonly EngagementPackedActor[]) => boolean;
  acceptsLayout?: (before: Placement[], after: Placement[]) => boolean;
};

/** Counts actual bar bands covered by the circle or rectangle of another token. */
export function countCoveredResourceBars(
  { point, radius, barCount }: EngagementFootprint & { barCount: number },
  obstacle: EngagementFootprint
): number {
  if (!barCount) return 0;
  const halfStroke = RESOURCE_BAR_STROKE / 2;
  const dx = Math.max(0, Math.abs(obstacle.point.x - point.x) - radius - halfStroke);
  if (dx >= obstacle.radius) return 0;
  const round = actorFootprintShape(obstacle.shape ?? 'circle') === 'circle';
  const top = point.y + actorResourceBarTop(radius);
  let covered = 0;
  for (let index = 0; index < barCount; index++) {
    const barY = top + index * RESOURCE_BAR_STEP;
    const dy = Math.max(0, barY - obstacle.point.y - halfStroke,
      obstacle.point.y - barY - RESOURCE_BAR_HEIGHT - halfStroke);
    if ((round ? Math.hypot(dx, dy) : dy) < obstacle.radius) covered++;
  }
  return covered;
}

const steps = [-24, -16, -8, 0, 8, 16, 24];
const nearbyOffsets = [
  ...steps.flatMap(y => steps.filter(x => x || y).map(x => ({ x, y }))),
  ...[-4, -2, 2, 4].flatMap(step => [{ x: step, y: 0 }, { x: 0, y: step }])
].sort((a, b) => (a.x ** 2 + a.y ** 2) - (b.x ** 2 + b.y ** 2));

function nearbyPoints(point: LayoutPoint): LayoutPoint[] {
  return nearbyOffsets.map(({ x, y }) => ({ x: point.x + x, y: point.y + y }));
}

function tokenFootprint(point: LayoutPoint): EngagementFootprint {
  return { point, radius: ENGAGEMENT_TOKEN_RADIUS };
}

function countActorOcclusions(actor: ActorWithBars, others: readonly ActorWithBars[]): number {
  return others.reduce((count, other) =>
    count + countCoveredResourceBars(actor, other) + countCoveredResourceBars(other, actor), 0
  );
}

function countIconOcclusions(actor: ActorWithBars, tokens: readonly EngagementFootprint[]): number {
  return tokens.reduce((count, token) => count + countCoveredResourceBars(actor, token), 0);
}

/**
 * Refines a strategy's settled positions locally, using bar visibility as a soft
 * preference. Only moves that improve the result and keep legal geometry win.
 */
export function refineZoneResourceBarPlacement(
  encounter: EncounterState,
  zoneId: string,
  placements: Placement[],
  grid?: GridConstraints
): Placement[] {
  const zone = encounter.zones.byId[zoneId];
  if (!zone || placements.length < 2) return placements;
  const actors = placements.map(placement => {
    const actor = encounter.actors.byId[placement.actorId];
    return { ...placement, shape: actor.shape, barCount: resolvedResourceBars(actor).length };
  });
  if (!actors.some(actor => actor.barCount)) return placements;

  const byId = new Map(placements.map(placement => [placement.actorId, placement]));
  const groupByActor = new Map<string, string>();
  const tokenPoints: Record<string, LayoutPoint> = {};
  const tokenSections = new Map<string, LayoutPoint[]>();
  for (const id of encounter.engagements.allIds) {
    const engagement = encounter.engagements.byId[id];
    if (engagement.parentZoneId !== zoneId) continue;
    const first = byId.get(engagement.participantIds[0]);
    if (!first?.engagementTokenPoint) continue;
    tokenPoints[id] = first.engagementTokenPoint;
    tokenSections.set(id, first.sectionPolygon ?? zone.polygon);
    engagement.participantIds.forEach(actorId => groupByActor.set(actorId, id));
  }
  const groupIds = Object.keys(tokenPoints);
  const tokens = Object.values(tokenPoints).map(tokenFootprint);
  const routesFit = () => !groupIds.length ||
    engagementPackingHasCompleteConnectors(encounter, groupIds, actors, tokenPoints);
  const snapshot = (): Placement[] => actors.map(actor => {
    const token = tokenPoints[groupByActor.get(actor.actorId) ?? ''];
    return { ...actor, ...(token ? { engagementTokenPoint: token } : {}) };
  });
  const gap = ENGAGEMENT_MINIMUM_CLEARANCE;
  let changed = false;

  // Exhaust actor-overlap improvements before considering moves that only clear icons.
  for (const clearIcons of [false, true]) {
    for (const [index, actor] of actors.entries()) {
      const others = actors.filter(other => other !== actor);
      let bestActorCovers = countActorOcclusions(actor, others);
      let bestIconCovers = countIconOcclusions(actor, tokens);
      if (!bestActorCovers && (!clearIcons || !bestIconCovers)) continue;
      const originalPoint = placements[index].point;

      const startingActorCovers = bestActorCovers;
      for (const point of grid?.candidates({ ...actor, point: originalPoint }) ?? nearbyPoints(originalPoint)) {
        const candidate = { ...actor, point };
        const actorCovers = countActorOcclusions(candidate, others);
        if (actorCovers > bestActorCovers || (!clearIcons && actorCovers >= startingActorCovers)) continue;
        const iconCovers = countIconOcclusions(candidate, tokens);
        if (actorCovers === bestActorCovers && iconCovers >= bestIconCovers) continue;
        if (!footprintFitsPolygon(point, actor.radius, actor.sectionPolygon ?? zone.polygon, gap, actor.shape) ||
          !others.every(other => engagementFootprintsAreSeparate(candidate, other, gap)) ||
          !tokens.every(token => engagementFootprintsAreSeparate(candidate, token, gap)) ||
          (grid && !grid.accepts(candidate, others))) continue;

        const before = grid?.acceptsLayout ? snapshot() : undefined;
        const previous = actors[index];
        actors[index] = candidate;
        if ((before && !grid?.acceptsLayout?.(before, snapshot())) || !routesFit()) {
          actors[index] = previous;
          continue;
        }
        changed = true;
        bestActorCovers = actorCovers;
        bestIconCovers = iconCovers;
        if (!actorCovers && !iconCovers) break;
      }
    }
  }

  for (const id of groupIds) {
    const original = tokenPoints[id];
    const coveredBars = (token: EngagementFootprint) => actors.reduce(
      (count, actor) => count + countCoveredResourceBars(actor, token), 0
    );
    let bestCovers = coveredBars(tokenFootprint(original));
    if (!bestCovers) continue;
    const otherTokens = groupIds.filter(otherId => otherId !== id).map(otherId => tokenFootprint(tokenPoints[otherId]));
    for (const point of nearbyPoints(original)) {
      const footprint = tokenFootprint(point);
      const covers = coveredBars(footprint);
      if (covers >= bestCovers ||
        !footprintFitsPolygon(point, footprint.radius, tokenSections.get(id) ?? zone.polygon, gap) ||
        ![...actors, ...otherTokens].every(other => engagementFootprintsAreSeparate(footprint, other, gap))) continue;

      const before = grid?.acceptsLayout ? snapshot() : undefined;
      const previous = tokenPoints[id];
      tokenPoints[id] = point;
      if ((before && !grid?.acceptsLayout?.(before, snapshot())) || !routesFit()) {
        tokenPoints[id] = previous;
        continue;
      }
      changed = true;
      bestCovers = covers;
      if (!covers) break;
    }
  }

  if (!changed) return placements;
  return placements.map((placement, index) => {
    const token = tokenPoints[groupByActor.get(placement.actorId) ?? ''];
    return { ...placement, point: actors[index].point, ...(token ? { engagementTokenPoint: token } : {}) };
  });
}
