import {
  footprintFitsPolygon,
  getPolygonCandidates
} from './engagementPackingCandidates';
import {
  ENGAGEMENT_MINIMUM_CLEARANCE,
  ENGAGEMENT_PREFERRED_CLEARANCE,
  ENGAGEMENT_TOKEN_RADIUS
} from './engagementGeometryConstants';
import type { LayoutPoint } from './types';
import type { ActorShape } from '@entities/actor/types';
import { engagementFootprintsAreSeparate } from './engagementFootprintGeometry';

type TokenParticipant = {
  point: LayoutPoint;
  radius: number;
  shape?: ActorShape;
};

type ScoredToken = { point: LayoutPoint; spokeCount: number };

/** Keeps the first complete layout when extra candidates offer no clearer spokes. */
export function chooseBestEngagementToken(
  candidates: Iterable<LayoutPoint>,
  participantCount: number,
  score: (point: LayoutPoint) => number | undefined,
  best?: ScoredToken
): ScoredToken | undefined {
  let alternatives = 12;
  for (const point of candidates) {
    if (best?.spokeCount === participantCount || (best && alternatives-- === 0)) break;
    const spokeCount = score(point);
    if (spokeCount !== undefined && (!best || spokeCount > best.spokeCount)) {
      best = { point, spokeCount };
    }
  }
  return best;
}

function centerOf(points: readonly LayoutPoint[]): LayoutPoint {
  return points.reduce(
    (result, point) => ({
      x: result.x + point.x / points.length,
      y: result.y + point.y / points.length
    }),
    { x: 0, y: 0 }
  );
}

/**
 * Finds the stable derived token point shared by rendering, hit-testing, and
 * packing. Whole-polygon search is reserved for wrapped split layouts.
 */
export function getEngagementTokenPoint(
  participants: readonly TokenParticipant[],
  polygon?: readonly LayoutPoint[],
  searchWholePolygon = true
): LayoutPoint {
  return getEngagementTokenCandidates(
    participants,
    polygon,
    searchWholePolygon,
    1
  )[0] ?? { x: 0, y: 0 };
}

/** Returns every stable token alternative so packing can validate its paths. */
export function getEngagementTokenCandidates(
  participants: readonly TokenParticipant[],
  polygon?: readonly LayoutPoint[],
  searchWholePolygon = true,
  maximumCandidates = Number.POSITIVE_INFINITY
): LayoutPoint[] {
  if (!participants.length) return [{ x: 0, y: 0 }];
  const centroid = centerOf(participants.map(({ point }) => point));
  const candidates: LayoutPoint[] = [];
  const candidateKeys = new Set<string>();
  const fits = (point: LayoutPoint, clearance: number) =>
    participants.every((participant) =>
      engagementFootprintsAreSeparate(
        { point, radius: ENGAGEMENT_TOKEN_RADIUS },
        participant,
        clearance
      )
    ) &&
    (!polygon ||
      footprintFitsPolygon(
        point,
        ENGAGEMENT_TOKEN_RADIUS,
        polygon,
        ENGAGEMENT_MINIMUM_CLEARANCE
      ));
  const addCandidate = (point: LayoutPoint, clearance: number) => {
    const key = `${point.x}:${point.y}`;
    if (!candidateKeys.has(key) && fits(point, clearance)) {
      candidateKeys.add(key);
      candidates.push(point);
    }
    return candidates.length >= maximumCandidates;
  };

  for (const clearance of [
    ENGAGEMENT_PREFERRED_CLEARANCE,
    ENGAGEMENT_MINIMUM_CLEARANCE
  ]) {
    if (addCandidate(centroid, clearance)) return candidates;
    const largestRadius = Math.max(...participants.map(({ radius }) => radius));
    for (let index = 0; index < 24; index += 1) {
      const angle = (index * Math.PI * 2) / 24;
      const ring =
        largestRadius +
        ENGAGEMENT_TOKEN_RADIUS +
        clearance +
        Math.floor(index / 8) * 12;
      const candidate = {
        x: centroid.x + Math.cos(angle) * ring,
        y: centroid.y + Math.sin(angle) * ring
      };
      if (addCandidate(candidate, clearance)) return candidates;
    }
  }
  if (polygon && searchWholePolygon) {
    for (const point of getPolygonCandidates(centroid, polygon, 8)) {
      if (addCandidate(point, ENGAGEMENT_MINIMUM_CLEARANCE)) return candidates;
    }
  }
  return candidates.length > 0 ? candidates : [centroid];
}

function triangleCenter(a: LayoutPoint, b: LayoutPoint, c: LayoutPoint): LayoutPoint | undefined {
  const bx = b.x - a.x, by = b.y - a.y;
  const cx = c.x - a.x, cy = c.y - a.y;
  const determinant = 2 * (bx * cy - by * cx);
  if (Math.abs(determinant) < 1e-5) return undefined;
  const bLength = bx ** 2 + by ** 2, cLength = cx ** 2 + cy ** 2;
  return {
    x: a.x + (cy * bLength - by * cLength) / determinant,
    y: a.y + (bx * cLength - cx * bLength) / determinant
  };
}

function nearbyTokenPoints(center: LayoutPoint, radii: readonly number[]): LayoutPoint[] {
  return radii.flatMap(radius => Array.from({ length: 8 }, (_, index) => {
    const angle = index * Math.PI / 4;
    return { x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle) };
  }));
}

/** Include mathematically balanced positions before sampling less symmetric alternatives. */
export function getFlexEngagementTokenCandidates(
  participants: readonly TokenParticipant[], polygon: readonly LayoutPoint[], original: LayoutPoint
): LayoutPoint[] {
  const defaults = getEngagementTokenCandidates(participants, polygon, false);
  if (participants.length === 3) {
    const [a, b, c] = participants;
    const center = triangleCenter(a.point, b.point, c.point);
    if (!center) return defaults;
    // The circumcenter gives exact balance. Sample nearby to retain most of
    // that balance when the center clips a footprint or a boundary.
    return [center, ...nearbyTokenPoints(center, [2, 6, 12, 18]), ...defaults];
  }
  if (participants.length > 3) return [...nearbyTokenPoints(original, [2, 6, 12]), ...defaults];
  if (participants.length !== 2) return defaults;
  const [a, b] = participants;
  const midpoint = centerOf([a.point, b.point]);
  const dx = b.point.x - a.point.x, dy = b.point.y - a.point.y;
  const separation = Math.hypot(dx, dy);
  if (!separation) return defaults;
  const normal = { x: -dy / separation, y: dx / separation };
  const projected = (original.x - midpoint.x) * normal.x + (original.y - midpoint.y) * normal.y;
  const height = (gap: number) => {
    const distance = Math.max(a.radius, b.radius) + ENGAGEMENT_TOKEN_RADIUS + gap;
    return Math.sqrt(Math.max(0, distance ** 2 - (separation / 2) ** 2));
  };
  const closest = height(ENGAGEMENT_MINIMUM_CLEARANCE);
  const preferred = height(ENGAGEMENT_PREFERRED_CLEARANCE);
  const heights = [...new Set([
    closest, closest + 1, preferred, preferred + 4, preferred + 8, preferred + 16, preferred + 24, preferred + 32
  ])];
  const offsets = [0, projected, ...heights.flatMap(value => [value, -value])];
  return [...offsets.map(offset => ({
    x: midpoint.x + offset * normal.x, y: midpoint.y + offset * normal.y
  })), ...defaults];
}
