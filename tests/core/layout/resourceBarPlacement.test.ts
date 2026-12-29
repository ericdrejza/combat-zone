import { createEncounterState } from '@core/encounter/createEncounterState';
import { engagementPackingHasCompleteConnectors } from '@core/layout/engagementPackingConnectors';
import { countCoveredResourceBars, refineZoneResourceBarPlacement } from '@core/layout/resourceBarPlacement';
import type { LayoutPoint } from '@core/layout/types';
import { createActor } from '@entities/actor/actorMutations';
import { updateSelectedActors } from '@entities/actor/statusMutations';
import { createEngagement } from '@entities/engagement/engagementMutations';
import { createZone } from '@entities/zone/zoneMutations';

const zoneId = 'zone';
const hitPoints = { current: 8, maximum: 10 };

function setup(width: number, height: number) {
  const polygon = [{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }];
  const base = createZone(createEncounterState({ id: 'bars', name: 'Resource bars' }), { id: zoneId, polygon });
  const a = createActor(base, { id: 'a', currentZoneId: zoneId, shape: 'rectangle' });
  const b = createActor(a, { id: 'b', currentZoneId: zoneId, shape: 'rectangle' });
  return updateSelectedActors(b, ['a', 'b'], actor => ({ ...actor, hitPoints }));
}

function placements(a: LayoutPoint, b: LayoutPoint) {
  return [
    { actorId: 'a', point: a, radius: 30, shape: 'rectangle' as const },
    { actorId: 'b', point: b, radius: 30, shape: 'rectangle' as const }
  ];
}

describe('resource bar placement', () => {
  it('prefers a position that clears an actor even if it initially covers a bar with an engagement icon', () => {
    const encounter = createEngagement(
      createActor(setup(240, 260), { id: 'c', currentZoneId: zoneId }),
      { id: 'engagement', parentZoneId: zoneId, participantIds: ['b', 'c'] }
    );
    const token = { x: 100, y: 208 };
    const original = [
      ...placements({ x: 100, y: 80 }, { x: 100, y: 150 }),
      { actorId: 'c', point: { x: 170, y: 208 }, radius: 30, shape: 'rectangle' as const }
    ].map(placement => placement.actorId === 'a' ? placement : { ...placement, engagementTokenPoint: token });
    const [a, b, c] = refineZoneResourceBarPlacement(encounter, zoneId, original, {
      candidates: actor => actor.actorId === 'b' ? [{ x: 100, y: 158 }] : [],
      accepts: () => true
    });

    expect(countCoveredResourceBars({ ...original[0], barCount: 1 }, original[1])).toBe(1);
    expect(countCoveredResourceBars({ ...b, barCount: 1 }, { point: token, radius: 12 })).toBe(1);
    expect(countCoveredResourceBars({ ...a, barCount: 1 }, b)).toBe(0);
    expect(countCoveredResourceBars({ ...b, barCount: 1 }, { point: b.engagementTokenPoint!, radius: 12 })).toBe(0);
    expect(b.engagementTokenPoint).toEqual(c.engagementTokenPoint);
    expect(engagementPackingHasCompleteConnectors(
      encounter, ['engagement'], [a, b, c], { engagement: b.engagementTokenPoint! }
    )).toBe(true);
  });

  it('keeps a valid compact layout when there is nowhere to clear the bar', () => {
    const encounter = setup(76, 140);
    const original = placements({ x: 38, y: 34 }, { x: 38, y: 103 });
    expect(countCoveredResourceBars({ ...original[0], barCount: 1 }, original[1])).toBe(1);
    expect(refineZoneResourceBarPlacement(encounter, zoneId, original)).toBe(original);
  });
});
