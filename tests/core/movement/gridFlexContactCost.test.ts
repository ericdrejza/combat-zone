import { createEncounterState } from '@core/encounter/createEncounterState';
import { createGridFlexContactCost } from '@core/movement/gridFlexContactCost';
import { gridToWorld } from '@core/movement/gridGeometry';
import { resolveGridGeometry } from '@core/movement/gridScale';
import { createActor } from '@entities/actor/actorMutations';

it.each(['square', 'isometric'] as const)('ranks contacts along the full cell reservation on a rotated, warped %s grid', type => {
  let encounter = createEncounterState({ id: 'contacts', name: 'Contacts' });
  encounter.grid = { ...encounter.grid, type, rotation: 37, origin: { x: 100, y: 200 },
    warp: { type: 'bilinear', x: [0, 1, 0, 0.03], y: [0, 0, 1, 0.01] } };
  encounter = createActor(encounter, { id: 'large', currentZoneId: 'zoneless', size: 'xLarge' });
  encounter = createActor(encounter, { id: 'neighbor', currentZoneId: 'zoneless', size: 'medium' });
  const grid = resolveGridGeometry(encounter.grid);
  const cost = createGridFlexContactCost(encounter, grid);
  const large = { actorId: 'large', radius: 90, point: gridToWorld(grid, { x: 96, y: 96 }) };
  const contactAt = (x: number, y: number) => cost(large, {
    actorId: 'neighbor', point: gridToWorld(grid, { x, y })
  });
  expect(contactAt(224, 224)).toBeGreaterThan(contactAt(224, 288));
  expect(contactAt(224, 224)).toBeLessThan(contactAt(224, 160));
});
