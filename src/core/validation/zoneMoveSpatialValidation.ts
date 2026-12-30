import type { EncounterState } from '@core/encounter/types';

const validatedMoves = new WeakMap<EncounterState, EncounterState>();

/** Retain proof only for the exact snapshots checked by the built-in validation pipeline. */
export function recordValidatedZoneMove(before: EncounterState, after: EncounterState): void {
  validatedMoves.set(after, before);
}

export function zoneMoveHasSpatialValidation(before: EncounterState, after: EncounterState): boolean {
  return validatedMoves.get(after) === before;
}
