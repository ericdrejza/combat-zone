import type { EncounterState } from '@core/encounter/types';
import { actorFootprintShape } from '@entities/actor/actorFootprintShape';
import { resolvedResourceBars } from '@entities/actor/resourceBars';
import {
  actorResourceBarTop,
  RESOURCE_BAR_HEIGHT,
  RESOURCE_BAR_STEP,
  RESOURCE_BAR_STROKE
} from '@entities/actor/resourceBarGeometry';
import { ENGAGEMENT_MINIMUM_CLEARANCE, ENGAGEMENT_TOKEN_RADIUS } from './engagementGeometryConstants';
import { footprintFitsPolygon } from './engagementPackingCandidates';
import { engagementAffiliationCost, flexEngagementLinkCost, FLEX_LINK_COST_WEIGHT, FLEX_AFFILIATION_COST_WEIGHT, type FlexZonePlacement } from './flexEngagementSpacingCost';
import { GEOMETRY_EPSILON, getPolygonBounds } from './polygonGeometry';
import type { LayoutPoint } from './types';

export type { FlexZonePlacement } from './flexEngagementSpacingCost';
type Bounds = ReturnType<typeof getPolygonBounds>;
type Item = { actors: readonly FlexZonePlacement[]; bounds: Bounds; offset: LayoutPoint };

function translate(point: LayoutPoint, offset: LayoutPoint): LayoutPoint {
  return { x: point.x + offset.x, y: point.y + offset.y };
}

function translatedBounds(bounds: Bounds, { x, y }: LayoutPoint): Bounds {
  return { minX: bounds.minX + x, maxX: bounds.maxX + x, minY: bounds.minY + y, maxY: bounds.maxY + y };
}

function clearance(a: Bounds, b: Bounds): number {
  return Math.hypot(
    Math.max(a.minX - b.maxX, b.minX - a.maxX, 0),
    Math.max(a.minY - b.maxY, b.minY - a.maxY, 0)
  );
}

function getItem(encounter: EncounterState, actors: readonly FlexZonePlacement[]): Item {
  const corners = actors.flatMap(({ actorId, point, radius }) => {
    const count = resolvedResourceBars(encounter.actors.byId[actorId]).length;
    const halfStroke = count ? RESOURCE_BAR_STROKE / 2 : 0;
    const bottom = count
      ? actorResourceBarTop(radius) + (count - 1) * RESOURCE_BAR_STEP + RESOURCE_BAR_HEIGHT + halfStroke
      : radius;
    return [
      { x: point.x - radius - halfStroke, y: point.y - radius },
      { x: point.x + radius + halfStroke, y: point.y + bottom }
    ];
  });
  const token = actors[0].engagementTokenPoint;
  if (token) {
    corners.push(
      { x: token.x - ENGAGEMENT_TOKEN_RADIUS, y: token.y - ENGAGEMENT_TOKEN_RADIUS },
      { x: token.x + ENGAGEMENT_TOKEN_RADIUS, y: token.y + ENGAGEMENT_TOKEN_RADIUS }
    );
  }
  return {
    actors: actors.map(actor => ({ ...actor, shape: encounter.actors.byId[actor.actorId].shape })),
    bounds: getPolygonBounds(corners),
    offset: { x: 0, y: 0 }
  };
}

function spaceCost(bounds: Bounds, zone: Bounds, neighborGaps: readonly number[]): number {
  // Space-around gives the walls half the space between neighboring items.
  const cost = (gap: number) => 1 / (16 + Math.max(0, gap));
  const wallCost = [
    bounds.minX - zone.minX, zone.maxX - bounds.maxX,
    bounds.minY - zone.minY, zone.maxY - bounds.maxY
  ].reduce((total, gap) => total + cost(2 * gap) / 2, 0);
  return neighborGaps.reduce((total, gap) => total + cost(gap), wallCost);
}

function nearestActorEdge(vertex: LayoutPoint, actors: readonly FlexZonePlacement[], offset: LayoutPoint): number {
  return actors.reduce((nearest, actor) => {
    const point = translate(actor.point, offset);
    const dx = Math.abs(vertex.x - point.x);
    const dy = Math.abs(vertex.y - point.y);
    const gap = actor.shape && actorFootprintShape(actor.shape) === 'rectangle'
      ? Math.hypot(Math.max(0, dx - actor.radius), Math.max(0, dy - actor.radius))
      : Math.max(0, Math.hypot(dx, dy) - actor.radius);
    return Math.min(nearest, gap);
  }, Number.POSITIVE_INFINITY);
}

/** A corner has two axes of half-gaps in a space-around layout. */
function vertexBalanceCost(
  vertices: readonly LayoutPoint[],
  fixedDistances: readonly number[],
  actors: readonly FlexZonePlacement[],
  offset: LayoutPoint,
  neighborGap: number
): number {
  return vertices.reduce((total, vertex, index) => {
    const cornerGap = Math.SQRT2 * Math.min(fixedDistances[index], nearestActorEdge(vertex, actors, offset));
    return total + ((cornerGap - neighborGap) / (cornerGap + neighborGap + 16)) ** 2;
  }, 0) / vertices.length;
}

function axisCandidates(min: number, max: number, current: number): number[] {
  const span = max - min;
  return [current, current - span / 32, current + span / 32,
    ...Array.from({ length: 11 }, (_, i) => min + span * i / 10)];
}

function moveActors(item: Item, offset = item.offset): FlexZonePlacement[] {
  return item.actors.map(actor => ({
    ...actor,
    point: translate(actor.point, offset),
    ...(actor.engagementTokenPoint ? { engagementTokenPoint: translate(actor.engagementTokenPoint, offset) } : {})
  }));
}

/** Uses spare FLEX space to spread complete engagements and loose actors as units. */
export function spreadFlexZoneItems(
  encounter: EncounterState,
  zoneId: string,
  placements: FlexZonePlacement[]
): FlexZonePlacement[] {
  const zone = encounter.zones.byId[zoneId];
  if (zone?.layoutStrategy !== 'FLEX' || placements.some(actor => actor.sectionPolygon)) return placements;
  const actorById = new Map(placements.map(actor => [actor.actorId, actor]));
  const groupedIds = new Set<string>();
  const items: Item[] = [];
  for (const id of encounter.engagements.allIds) {
    const engagement = encounter.engagements.byId[id];
    if (engagement.parentZoneId !== zoneId) continue;
    const actors = engagement.participantIds.flatMap(id => actorById.get(id) ?? []);
    if (actors.length !== engagement.participantIds.length || actors.length < 2 ||
        actors.some(actor => !actor.engagementTokenPoint || groupedIds.has(actor.actorId))) return placements;
    actors.forEach(actor => groupedIds.add(actor.actorId));
    items.push(getItem(encounter, actors));
  }
  if (!items.length) return placements;
  placements.forEach(actor => {
    if (!groupedIds.has(actor.actorId)) items.push(getItem(encounter, [actor]));
  });
  if (items.length < 2) return placements;
  const zoneBounds = getPolygonBounds(zone.polygon);
  const vertexWeight = 2 / Math.max(32, Math.min(zoneBounds.maxX - zoneBounds.minX, zoneBounds.maxY - zoneBounds.minY));
  const minimum = ENGAGEMENT_MINIMUM_CLEARANCE;
  const linkWeight = FLEX_LINK_COST_WEIGHT;
  let linkCost = flexEngagementLinkCost(encounter, placements);
  let changed = false;
  // Revisit earlier moves once their neighbors have found a place.
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const item of items) {
      const others = items.filter(other => other !== item);
      const neighbors = others.map(other => translatedBounds(other.bounds, other.offset));
      const neighborActors = others.map(other => moveActors(other));
      const occupied = neighborActors.flat();
      const affiliationCost = (offset: LayoutPoint) => {
        const groups = [moveActors(item, offset), ...neighborActors];
        return groups.reduce((cost, actors) => {
          const token = actors[0].engagementTokenPoint;
          return token ? cost + engagementAffiliationCost(token, actors, groups.filter(group => group !== actors).flat()) : cost;
        }, 0);
      };
      const vertexDistances = zone.polygon.map(vertex => others.reduce((closest, other) =>
        Math.min(closest, nearestActorEdge(vertex, other.actors, other.offset)), Number.POSITIVE_INFINITY
      ));
      const currentBounds = translatedBounds(item.bounds, item.offset);
      const currentGaps = neighbors.map(other => clearance(other, currentBounds));
      const currentAffiliation = affiliationCost(item.offset);
      const score = (bounds: Bounds, offset: LayoutPoint, neighborGaps: number[], affiliation: number) => {
        return FLEX_AFFILIATION_COST_WEIGHT * affiliation + spaceCost(bounds, zoneBounds, neighborGaps) + vertexWeight * vertexBalanceCost(
          zone.polygon, vertexDistances, item.actors, offset, Math.min(...neighborGaps)
        );
      };
      const { minX, minY, maxX, maxY } = item.bounds;
      const xs = axisCandidates(zoneBounds.minX - minX, zoneBounds.maxX - maxX, item.offset.x);
      const ys = axisCandidates(zoneBounds.minY - minY, zoneBounds.maxY - maxY, item.offset.y);
      const originalCost = score(currentBounds, item.offset, currentGaps, currentAffiliation);
      const candidates = xs.flatMap(x => ys.flatMap(y => {
        const offset = { x, y };
        if (Math.hypot(x - item.offset.x, y - item.offset.y) <= GEOMETRY_EPSILON) return [];
        const bounds = translatedBounds(item.bounds, offset);
        if (bounds.minX < zoneBounds.minX || bounds.maxX > zoneBounds.maxX ||
            bounds.minY < zoneBounds.minY || bounds.maxY > zoneBounds.maxY) return [];
        const gaps = neighbors.map(other => clearance(other, bounds));
        if (gaps.some(gap => gap < minimum)) return [];
        const cost = score(bounds, offset, gaps, affiliationCost(offset));
        return cost + GEOMETRY_EPSILON < originalCost + linkWeight * linkCost ? [{ offset, cost }] : [];
      })).sort((a, b) => a.cost - b.cost);

      let accepted: LayoutPoint | undefined;
      let bestCost = originalCost + linkWeight * linkCost;
      let bestLinkCost = linkCost;
      let routesChecked = 0;
      for (const { offset, cost } of candidates) {
        if (cost + GEOMETRY_EPSILON >= bestCost) break;
        const actors = moveActors(item, offset);
        const token = actors[0].engagementTokenPoint;
        if (!actors.every(actor => footprintFitsPolygon(
          actor.point, actor.radius, zone.polygon, minimum, encounter.actors.byId[actor.actorId].shape
        )) || (token && !footprintFitsPolygon(token, ENGAGEMENT_TOKEN_RADIUS, zone.polygon, minimum))) continue;
        const nextLinks = flexEngagementLinkCost(encounter, [...actors, ...occupied]);
        const total = cost + linkWeight * nextLinks;
        if (total + GEOMETRY_EPSILON < bestCost) {
          accepted = offset;
          bestCost = total;
          bestLinkCost = nextLinks;
        }
        // Find the first valid route even when earlier candidates cannot route.
        if (++routesChecked >= 8 && accepted) break;
      }
      if (!accepted) continue;
      item.offset = accepted;
      linkCost = bestLinkCost;
      moved = true;
    }
    if (!moved) break;
    changed = true;
  }

  if (!changed) return placements;
  const moved = new Map(items.flatMap(item => moveActors(item)).map(actor => [actor.actorId, actor]));
  return placements.map(actor => {
    const next = moved.get(actor.actorId);
    return next ? { ...actor, point: next.point,
      ...(next.engagementTokenPoint ? { engagementTokenPoint: next.engagementTokenPoint } : {}) } : actor;
  });
}
