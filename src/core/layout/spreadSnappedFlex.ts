import type { EncounterState } from '@core/encounter/types';
import type { GridContactCost } from '@core/movement/gridFlexContactCost';
import { engagementFootprintsAreSeparate } from './engagementFootprintGeometry';
import { ENGAGEMENT_MINIMUM_CLEARANCE, ENGAGEMENT_TOKEN_RADIUS } from './engagementGeometryConstants';
import { footprintFitsPolygon } from './engagementPackingCandidates';
import { flexFactionSwaps } from './flexFactionSwaps';
import { getFlexEngagementTokenCandidates } from './engagementTokenPlacement';
import { compareCenteredFormations, scoreFlexEngagementLinks, type FlexZonePlacement } from './flexEngagementSpacingCost';
import { compareGridFlexCandidates, compareGridFlexScores, compareSnappedFlexIconPlans, compareSnappedFlexPlans, createGridFlexScore, gridFlexIcons, preferredGridPairSpan, type GridFlexScore } from './flexGridCrowding';
import { distance, GEOMETRY_EPSILON, getPolygonBounds } from './polygonGeometry';
import type { LayoutPoint } from './types';
import type { ReservedCellCount } from './gridFlexClusterCenter';

type GridConstraints = {
  snap: (actor: FlexZonePlacement, point: LayoutPoint) => LayoutPoint;
  nearby: (actor: FlexZonePlacement, point: LayoutPoint) => LayoutPoint[];
  contactCost: GridContactCost;
  reservedCells?: ReservedCellCount;
  centeredFormations?: (
    members: readonly FlexZonePlacement[],
    fits: { actorFits: (actor: FlexZonePlacement) => boolean; iconFits: (point: LayoutPoint) => boolean }
  ) => FlexZonePlacement[][];
  accepts: (actors: readonly FlexZonePlacement[], others: readonly FlexZonePlacement[]) => boolean;
};
type Candidate = { placements: FlexZonePlacement[]; spacing: GridFlexScore };
const compareSpacing = (a: Candidate, b: Candidate) => compareGridFlexScores(a.spacing, b.spacing);
const compareCandidates = (a: Candidate, b: Candidate) => compareGridFlexCandidates(a.spacing, b.spacing);

export function spreadSnappedFlex(
  encounter: EncounterState, zoneId: string, placements: FlexZonePlacement[], grid: GridConstraints, retryFormation = true
): FlexZonePlacement[] {
  const zone = encounter.zones.byId[zoneId];
  if (zone.layoutStrategy !== 'FLEX' || placements.some(actor => actor.sectionPolygon)) return placements;
  const score = createGridFlexScore(encounter, zoneId, grid.contactCost, grid.reservedCells);
  const engagements = encounter.engagements.allIds.map(id => encounter.engagements.byId[id])
    .filter(group => group.parentZoneId === zoneId);
  const groupIds = engagements.map(group => new Set(group.participantIds));
  const groups = [...groupIds, ...placements.filter(actor => !groupIds.some(ids => ids.has(actor.actorId)))
    .map(actor => new Set([actor.actorId]))];
  const bounds = getPolygonBounds(zone.polygon);
  const minimum = ENGAGEMENT_MINIMUM_CLEARANCE;
  const fitsInside = (actor: FlexZonePlacement) =>
    footprintFitsPolygon(actor.point, actor.radius, zone.polygon, 0, actor.shape);
  let current: Candidate = { placements, spacing: score(placements) };
  const linkScores = new WeakMap<FlexZonePlacement[], ReturnType<typeof scoreFlexEngagementLinks>>();
  const linksFor = (candidate: FlexZonePlacement[]) => {
    let links = linkScores.get(candidate);
    if (!links) {
      links = scoreFlexEngagementLinks(encounter, candidate);
      linkScores.set(candidate, links);
    }
    return links;
  };
  let currentLinks = linksFor(placements);
  let compactRetry: Candidate | undefined;
  let centeredRetry: Candidate | undefined;

  function consider(candidates: FlexZonePlacement[][], routeLimit: number) {
    considerRanked(rank(candidates), routeLimit);
  }

  function rank(candidates: FlexZonePlacement[][], compare = compareCandidates) {
    return candidates.map(placements => ({ placements, spacing: score(placements) }))
      .sort(compare);
  }

  function considerRanked(
    ranked: Candidate[], routeLimit: number,
    { compare = compareSpacing, searchForDirect = false, participantGap, iconOnly = false }: {
      compare?: typeof compareSpacing; searchForDirect?: boolean; participantGap?: (candidate: Candidate) => number; iconOnly?: boolean
    } = {}
  ) {
    const initialBranches = currentLinks.formationBranches;
    let routesChecked = 0;
    for (const candidate of ranked) {
      const spacing = compare(candidate, current);
      const primary = compareGridFlexScores(candidate.spacing, current.spacing, 1);
      if (primary > 0 && !currentLinks.formationBranches) break;
      const links = linksFor(candidate.placements);
      const nearer = participantGap ? participantGap(candidate) - participantGap(current) : 0;
      const order = iconOnly ? compareSnappedFlexIconPlans(candidate.spacing, current.spacing, links, currentLinks)
        : compareSnappedFlexPlans(candidate.spacing, current.spacing, links, currentLinks, spacing,
          Math.abs(nearer) > GEOMETRY_EPSILON ? nearer : 0);
      if (Number.isFinite(links.branches) && order < -GEOMETRY_EPSILON) {
        current = candidate;
        currentLinks = links;
      }
      // Keep searching past unroutable candidates until a valid one is found.
      if (groupIds.length && ++routesChecked >= routeLimit && Number.isFinite(links.branches) &&
          (!searchForDirect || !initialBranches || !currentLinks.formationBranches)) break;
    }
  }

  const shape = (actor: FlexZonePlacement) => ({ ...actor, shape: encounter.actors.byId[actor.actorId].shape });
  const gapFits = (actor: FlexZonePlacement, other: Parameters<typeof engagementFootprintsAreSeparate>[1]) =>
    engagementFootprintsAreSeparate(actor, other, minimum);
  for (let pass = 0; pass < 3; pass++) {
    const before = current;
    compactRetry = undefined;
    centeredRetry = undefined;
    for (const [groupIndex, ids] of groups.entries()) {
      const members = current.placements.filter(actor => ids.has(actor.actorId)).map(shape);
      if (!members.length) continue;
      const others = current.placements.filter(actor => !ids.has(actor.actorId)).map(shape);
      const otherIcons = gridFlexIcons(others);
      const original = members[0].engagementTokenPoint;
      const anchor = members[0];
      if (!others.length && !original) continue;
      if (others.length) {
        const actorBounds = getPolygonBounds(members.flatMap(({ point, radius }) => [
          { x: point.x - radius, y: point.y - radius }, { x: point.x + radius, y: point.y + radius }
        ]));
        const offsets = (lo: number, hi: number) => Array.from({ length: 9 }, (_, index) => lo + (hi - lo) * index / 8);
        const xOffsets = offsets(bounds.minX - actorBounds.minX, bounds.maxX - actorBounds.maxX);
        const yOffsets = offsets(bounds.minY - actorBounds.minY, bounds.maxY - actorBounds.maxY);
        const targets = [...grid.nearby(anchor, anchor.point), ...xOffsets.flatMap(x => yOffsets.map(y =>
          grid.snap(anchor, { x: anchor.point.x + x, y: anchor.point.y + y })
        ))];
        const tested = new Set<string>();
        const candidates = targets.flatMap(point => {
          const key = `${point.x}:${point.y}`;
          if (tested.has(key) || distance(point, anchor.point) <= GEOMETRY_EPSILON) return [];
          tested.add(key);
          const shift = (from: LayoutPoint) => ({ x: from.x + point.x - anchor.point.x, y: from.y + point.y - anchor.point.y });
          const icon = original ? { point: shift(original), radius: ENGAGEMENT_TOKEN_RADIUS } : undefined;
          const moved = members.map(actor => ({ ...actor, point: shift(actor.point), ...(icon ? { engagementTokenPoint: icon.point } : {}) }));
          if (!moved.every(actor =>
            fitsInside(actor) &&
            [...others, ...otherIcons].every(other => gapFits(actor, other))) ||
            (icon && (!footprintFitsPolygon(icon.point, icon.radius, zone.polygon, minimum) ||
              [...others, ...otherIcons].some(other => !engagementFootprintsAreSeparate(icon, other, minimum)))) ||
            !grid.accepts(moved, others)) return [];
          return [[...moved, ...others]];
        });
        consider(candidates, 8);
      }
      if (!original) continue;
      const stretchedPair = members.length === 2 &&
        members.reduce((sum, actor) => sum + distance(actor.point, original), 0) > preferredGridPairSpan(members[0], members[1]);
      const tryFormation = stretchedPair ||
        (members.length >= 3 && (pass === 0 || currentLinks.formationBranches || currentLinks.outsideFormations));
      if (grid.centeredFormations && engagements[groupIndex]?.layoutStrategy === 'FLEX' && tryFormation) {
        const obstacles = [...others, ...otherIcons];
        const formations = grid.centeredFormations(current.placements.filter(actor => ids.has(actor.actorId)).map(shape), {
          actorFits: actor => fitsInside(actor) && obstacles.every(other => gapFits(actor, other)),
          iconFits: point => footprintFitsPolygon(point, ENGAGEMENT_TOKEN_RADIUS, zone.polygon, minimum) &&
            obstacles.every(other => engagementFootprintsAreSeparate({ point, radius: ENGAGEMENT_TOKEN_RADIUS }, other, minimum))
        }).filter(candidate => grid.accepts(candidate, others));
        const ranked = rank(formations.map(formation => [...formation, ...others]));
        // When a formation is chained, look past spacing-ranked candidates
        // until the available direct alternatives have been compared.
        considerRanked(ranked, 16, { searchForDirect: true });
        if (retryFormation && (currentLinks.formationBranches || currentLinks.outsideFormations)) {
          for (const candidate of ranked) {
            if (centeredRetry && compareCandidates(candidate, centeredRetry) >= 0) break;
            const links = linksFor(candidate.placements);
            if (Number.isFinite(links.branches) && compareCenteredFormations(links, currentLinks) < 0) {
              centeredRetry = candidate;
              break;
            }
          }
        }
      }
      // Refine the icon independently while the actors stay on their anchors.
      let settled = current.placements.filter(actor => ids.has(actor.actorId)).map(shape);
      if (engagements[groupIndex]?.layoutStrategy === 'FLEX' && settled.length >= 3) {
        const icon = { point: settled[0].engagementTokenPoint!, radius: ENGAGEMENT_TOKEN_RADIUS };
        const swaps = flexFactionSwaps(encounter, settled, grid.contactCost, (moved, stationary) => {
          const obstacles = [...stationary, ...others, ...otherIcons, icon];
          return gapFits(moved[0], moved[1]) &&
            moved.every(actor => fitsInside(actor) &&
              obstacles.every(other => gapFits(actor, other))) && grid.accepts(moved, [...stationary, ...others]);
        });
        if (swaps.length) {
          consider(swaps.map(actors => [...actors, ...others]), 8);
          settled = current.placements.filter(actor => ids.has(actor.actorId)).map(shape);
        }
      }
      const token = settled[0].engagementTokenPoint!;
      const iconCandidates = (participants: typeof settled, points: LayoutPoint[]) =>
        points.flatMap(point => {
          const icon = { point, radius: ENGAGEMENT_TOKEN_RADIUS };
          if (!footprintFitsPolygon(point, icon.radius, zone.polygon, minimum) ||
              [...participants, ...others, ...otherIcons].some(other => !engagementFootprintsAreSeparate(icon, other, minimum))) return [];
          return [[...participants.map(actor => ({ ...actor, engagementTokenPoint: point })), ...others]];
        });
      const alternatives = getFlexEngagementTokenCandidates(settled, zone.polygon, token)
        .filter(point => distance(point, token) > GEOMETRY_EPSILON);
      const candidates = iconCandidates(settled, alternatives);
      considerRanked(rank(candidates), candidates.length, { iconOnly: true });

      // A participant can use a free adjacent anchor even when its whole group cannot shift.
      if (engagements[groupIndex]?.layoutStrategy !== 'FLEX') continue;
      for (const actorId of ids) {
        const participants = current.placements.filter(actor => ids.has(actor.actorId)).map(shape);
        const actor = participants.find(actor => actor.actorId === actorId);
        if (!actor?.engagementTokenPoint) continue;
        const teammates = participants.filter(other => other !== actor);
        const isolated = teammates.length >= 2 && !teammates.some(other => grid.contactCost(actor, other));
        const spreadPair = teammates.length === 1 &&
          distance(actor.point, teammates[0].point) > preferredGridPairSpan(actor, teammates[0]);
        const outsiders = [...others, ...otherIcons];
        const contactCost = (member: FlexZonePlacement) => outsiders.reduce((sum, other) => {
          const contact = grid.contactCost(member, other);
          return sum + (contact === 2 ? outsiders.length + 1 : contact);
        }, 0);
        const originalContact = contactCost(actor);
        if (!isolated && !spreadPair && !originalContact) continue;
        const closest = (point: LayoutPoint) => Math.min(...teammates.map(other => distance(point, other.point)));
        const originalGap = closest(actor.point);
        const nearby = grid.nearby(actor, actor.point);
        const targets = spreadPair ? [...nearby, ...grid.nearby(actor, teammates[0].point)] : nearby;
        const moves = targets.flatMap(point => {
          const moved = { ...actor, point };
          const closesGap = (isolated || spreadPair) && closest(point) + GEOMETRY_EPSILON < originalGap;
          if (!closesGap && (!originalContact || contactCost(moved) >= originalContact)) return [];
          if (!fitsInside(moved) ||
              [...teammates, ...outsiders].some(other => !gapFits(moved, other)) ||
              !grid.accepts([moved], [...teammates, ...others])) return [];
          const next = participants.map(other => other === actor ? moved : other);
          const icon = actor.engagementTokenPoint!;
          return iconCandidates(next, [icon, ...getFlexEngagementTokenCandidates(next, zone.polygon, icon)]);
        });
        const candidateGap = (candidate: Candidate) => closest(candidate.placements.find(other => other.actorId === actorId)!.point);
        const compareMoves = (a: Candidate, b: Candidate) => {
          // Compare contact, icon affiliation and isolation before choosing the closest anchor.
          const primary = compareGridFlexScores(a.spacing, b.spacing, 4);
          const distanceChange = candidateGap(a) - candidateGap(b);
          return primary || (Math.abs(distanceChange) > GEOMETRY_EPSILON ? distanceChange : compareSpacing(a, b));
        };
        const ranked = rank(moves, originalContact || spreadPair ? compareCandidates : compareMoves);
        considerRanked(ranked, 12, originalContact || spreadPair ? {} : {
          compare: compareMoves, participantGap: candidateGap
        });
        // In a crowded Zone the other groups can block compaction until they
        // have a chance to spread around the more compact formation.
        if (retryFormation && isolated && current.placements.some(other => other.actorId === actorId && other.point === actor.point)) {
          const [, , , isolatedGap] = current.spacing;
          for (const candidate of ranked) {
            const [, , , candidateGap] = candidate.spacing;
            if (candidateGap >= isolatedGap) continue;
            if (compactRetry && compareSpacing(candidate, compactRetry) >= 0) continue;
            if (Number.isFinite(linksFor(candidate.placements).branches)) {
              compactRetry = candidate;
              break;
            }
          }
        }
      }
    }
    if (current === before) break;
  }
  // Let surrounding items settle around an alternate formation before
  // rejecting it because of their original positions.
  for (const retry of [centeredRetry, compactRetry]) {
    if (!retry) continue;
    const alternate = spreadSnappedFlex(encounter, zoneId, retry.placements, grid, false);
    const spacing = score(alternate);
    const alternateLinks = linksFor(alternate);
    const order = compareSnappedFlexPlans(spacing, current.spacing, alternateLinks, currentLinks);
    if (order < -GEOMETRY_EPSILON) {
      current = { placements: alternate, spacing };
      currentLinks = alternateLinks;
    }
  }
  if (current.placements === placements) return placements;
  const byId = new Map(current.placements.map(actor => [actor.actorId, actor]));
  return placements.map(actor => {
    const { point, engagementTokenPoint } = byId.get(actor.actorId)!;
    return { ...actor, point, ...(engagementTokenPoint ? { engagementTokenPoint } : {}) };
  });
}
