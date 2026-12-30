import { createEncounterState } from '@core/encounter/createEncounterState';
import { getActorRadius } from '@core/layout/actorFootprints';
import { centerGridEngagementIcons } from '@core/layout/centerGridEngagementIcons';
import { getSettledEngagementRouting } from '@core/layout/engagementPackingConnectors';
import { createGridFlexScore } from '@core/layout/flexGridCrowding';
import { distance } from '@core/layout/polygonGeometry';
import { createGridFlexContactCost } from '@core/movement/gridFlexContactCost';
import { gridToWorld, nearbyAnchors, worldToGrid } from '@core/movement/gridGeometry';
import { resolveGridGeometry } from '@core/movement/gridScale';
import { createActor } from '@entities/actor/actorMutations';
import { createEngagement } from '@entities/engagement/engagementMutations';
import { createZone } from '@entities/zone/zoneMutations';

it.each([
  { type: 'square', formation: 'ring' },
  { type: 'hex-flat', formation: 'ring' },
  { type: 'square', formation: 'T' },
  { type: 'square', formation: 'partial ring' },
  { type: 'isometric', formation: 'partial ring' },
  { type: 'hex-flat', formation: 'partial ring' },
  { type: 'square', formation: 'one-sided' },
  { type: 'square', formation: 'blocked T' }
] as const)('derives the icon position for a rotated $type $formation without moving Actors', ({ type, formation }) => {
  let encounter = createZone(createEncounterState({ id: 'offset-ring', name: 'Offset ring' }), {
    id: 'zone', polygon: [{ x: 0, y: 0 }, { x: 640, y: 0 }, { x: 640, y: 640 }, { x: 0, y: 640 }]
  });
  encounter.grid = { ...encounter.grid, type, origin: { x: 256, y: 256 }, rotation: 17, isometricAngle: 50 };
  const grid = resolveGridGeometry(encounter.grid);
  const localCenter = type === 'hex-flat' ? { x: 0, y: 0 } : { x: 32, y: 32 };
  const center = gridToWorld(grid, localCenter);
  const memberPoints = nearbyAnchors(grid, center, 'medium', 1).filter(point => {
    const local = worldToGrid(grid, point);
    const { x, y } = { x: Math.round(local.x - localCenter.x), y: Math.round(local.y - localCenter.y) };
    const gap = distance(localCenter, local);
    if (gap <= 1e-5 || (type === 'hex-flat' && gap > grid.cellSize + 1e-5)) return false;
    if (formation === 'partial ring') return !(x > 0 && y >= 0);
    if (formation === 'one-sided') return x < 0;
    if (formation === 'T' || formation === 'blocked T') return x <= 0 && (x === 0 || y === 0);
    return true;
  });
  const participantIds = memberPoints.map((_, index) => `member-${index}`);
  for (const id of participantIds) encounter = createActor(encounter, { id, currentZoneId: 'zone', size: 'small' });
  encounter = createEngagement(encounter, { id: 'group', parentZoneId: 'zone', participantIds });
  const blocked = formation === 'blocked T';
  encounter = createActor(encounter, { id: 'loose', currentZoneId: 'zone', size: blocked ? 'small' : 'xLarge' });
  const original = blocked ? gridToWorld(grid, { x: localCenter.x + grid.cellSize, y: localCenter.y })
    : { x: center.x + 7, y: center.y - 6 };
  const placements = [
    ...memberPoints.map((point, index) => ({
      actorId: participantIds[index], point, radius: getActorRadius(encounter.actors.byId[participantIds[index]]),
      engagementTokenPoint: original
    })),
    { actorId: 'loose', point: blocked ? center : { x: 510, y: 490 }, radius: getActorRadius(encounter.actors.byId.loose) }
  ];
  const score = createGridFlexScore(encounter, 'zone', createGridFlexContactCost(encounter, grid));
  const settled = centerGridEngagementIcons(encounter, 'zone', placements, grid, score);
  expect(settled.map(actor => actor.point)).toEqual(placements.map(actor => actor.point));
  if (blocked || formation === 'one-sided') {
    expect(settled).toBe(placements);
    return;
  }
  expect(settled.filter(actor => actor.engagementTokenPoint).every(actor => distance(actor.engagementTokenPoint!, center) < 1e-5)).toBe(true);
  const routes = getSettledEngagementRouting(encounter, settled);
  expect(routes.complete).toBe(true);
  expect(routes.connectorsByEngagementId.group.filter(link => !link.viaActorId)).toHaveLength(participantIds.length);
});
