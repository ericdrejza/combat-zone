import type { Engagement } from '@entities/engagement/types';
import type { EncounterState } from '@core/encounter/types';
import { engagementFootprintsAreSeparate, type EngagementFootprint } from '@core/layout/engagementFootprintGeometry';
import { ENGAGEMENT_MINIMUM_CLEARANCE, ENGAGEMENT_TOKEN_RADIUS } from '@core/layout/engagementGeometryConstants';
import { footprintFitsPolygon } from '@core/layout/engagementPackingCandidates';
import type { FlexZonePlacement } from '@core/layout/flexEngagementSpacingCost';
import { flexFactionSwaps } from '@core/layout/flexFactionSwaps';
import { distance } from '@core/layout/polygonGeometry';
import type { LayoutPoint } from '@core/layout/types';
import type { GridContactCost } from './gridFlexContactCost';
import { centeredGridFormations } from './gridFlexFormations';
import { footprintFits, snapToGrid } from './gridGeometry';
import type { GridGeometry } from './gridScale';

type Configuration = {
  encounter: EncounterState;
  grid: GridGeometry;
  contact: GridContactCost;
  polygon: LayoutPoint[];
  obstacles: EngagementFootprint[];
  occupied: ReadonlySet<string>;
  cells: (actor: FlexZonePlacement) => string[];
};

/** Propose whole-group changes within the edited Engagement's available space. */
export function gridFlexEngagementRepairs(config: Configuration, members: FlexZonePlacement[]) {
  const { encounter, grid, contact, polygon, obstacles, occupied, cells } = config;
  const sizeOf = (actor: FlexZonePlacement) => encounter.actors.byId[actor.actorId].size;
  const withShape = (actor: FlexZonePlacement) => ({ ...actor, shape: encounter.actors.byId[actor.actorId].shape });
  const gap = ENGAGEMENT_MINIMUM_CLEARANCE;
  const actorFits = (actor: FlexZonePlacement) => footprintFits(actor.point, actor.radius, encounter.canvasSize) &&
    footprintFitsPolygon(actor.point, actor.radius, polygon, 0, withShape(actor).shape) &&
    obstacles.every(other => engagementFootprintsAreSeparate(withShape(actor), other, gap)) &&
    !cells(actor).some(cell => occupied.has(cell));
  return {
    formations: () => centeredGridFormations(grid, members, {
      sizeOf, actorFits,
      iconFits: point => footprintFitsPolygon(point, ENGAGEMENT_TOKEN_RADIUS, polygon, gap) &&
        obstacles.every(other => engagementFootprintsAreSeparate({ point, radius: ENGAGEMENT_TOKEN_RADIUS }, other, gap))
    }).map(actors => actors.map(withShape)),
    factionSwaps: (placements: FlexZonePlacement[]) => flexFactionSwaps(encounter, placements, contact,
      (moved, stationary) => {
        const [first, second] = moved.map(withShape);
        const fixedCells = new Set(stationary.flatMap(cells));
        return engagementFootprintsAreSeparate(first, second, gap) && [first, second].every(actor =>
          actorFits(actor) && distance(actor.point, snapToGrid(grid, actor.point, sizeOf(actor))) <= 1e-5 &&
          stationary.every(other => engagementFootprintsAreSeparate(actor, withShape(other), gap))) &&
          [...cells(first), ...cells(second)].every(cell => {
            if (fixedCells.has(cell)) return false;
            fixedCells.add(cell);
            return true;
          });
      }).map(actors => actors.map(withShape))
  };
}

/** Group selection may allocate a new ID for an engagement with an existing formation. */
export function getPriorGridFlexEngagement(state: EncounterState, active: Engagement, zoneId: string): Engagement | undefined {
  const existing = state.engagements.byId[active.id];
  if (existing) return existing;
  let shared = 1;
  let prior: Engagement | undefined;
  for (const id of state.engagements.allIds) {
    const group = state.engagements.byId[id];
    if (group.parentZoneId !== zoneId) continue;
    const overlap = group.participantIds.filter(actorId => active.participantIds.includes(actorId)).length;
    if (overlap > shared) {
      shared = overlap;
      prior = group;
    }
  }
  return prior;
}
