import type { EncounterState } from '@core/encounter/types';
import type { GridContactCost } from '@core/movement/gridFlexContactCost';
import { actorLayoutFaction } from '@entities/actor/actorLayoutFaction';
import type { FlexZonePlacement } from './flexEngagementSpacingCost';

/** Reassign the same anchors when doing so reduces mixed-faction contact. */
export function flexFactionSwaps(
  encounter: EncounterState, members: FlexZonePlacement[], contact: GridContactCost,
  accepts: (moved: FlexZonePlacement[], stationary: FlexZonePlacement[]) => boolean
): FlexZonePlacement[][] {
  const factions = new Map(members.map(actor =>
    [actor.actorId, actorLayoutFaction(encounter.actors.byId[actor.actorId].layoutGroup)]));
  if (new Set(factions.values()).size <= 1) return [];
  const penalty = (a: FlexZonePlacement, b: FlexZonePlacement) => {
    if (factions.get(a.actorId) === factions.get(b.actorId)) return 0;
    const kind = contact(a, b);
    // A side contact outweighs all corner contacts affected by a single swap.
    return kind === 2 ? 2 * members.length : kind;
  };
  const score = ([a, b]: [FlexZonePlacement, FlexZonePlacement], stationary: FlexZonePlacement[]) =>
    stationary.reduce((sum, other) => sum + penalty(a, other) + penalty(b, other), penalty(a, b));

  const candidates: FlexZonePlacement[][] = [];
  for (const [index, first] of members.entries()) {
    for (const second of members.slice(index + 1)) {
      if (factions.get(first.actorId) === factions.get(second.actorId)) continue;
      const stationary = members.filter(actor => actor !== first && actor !== second);
      const before = score([first, second], stationary);
      if (!before) continue;
      const moved: [FlexZonePlacement, FlexZonePlacement] = [
        { ...first, point: second.point }, { ...second, point: first.point }
      ];
      if (score(moved, stationary) >= before || !accepts(moved, stationary)) continue;
      candidates.push([...stationary, ...moved]);
    }
  }
  return candidates;
}
