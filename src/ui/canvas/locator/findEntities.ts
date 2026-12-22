import type { EncounterState } from "@core/encounter/types";
import type { EntityFindState, FindEntityReference, InteractionState } from "@interaction/interactionState";

export type FindEntity = FindEntityReference & { name: string };

export function createEntityFind(query = "", selected: FindEntityReference | null = null): EntityFindState {
  return { query, selected, activeIndex: 0, hovered: null, focused: null };
}

export function findHighlight(find: EntityFindState | null, matches: FindEntity[], entity: FindEntityReference): "outline" | "glow" | null {
  function sameEntity(reference: FindEntityReference | null | undefined) {
    return reference?.kind === entity.kind && reference.id === entity.id;
  }
  if (!find || !matches.some(sameEntity)) return null;
  if (sameEntity(find.selected) || sameEntity(find.hovered) || sameEntity(find.focused)) return "glow";
  return sameEntity(matches[find.activeIndex % matches.length]) ? "outline" : null;
}

export function findEntities(encounter: EncounterState, find: InteractionState["entityFind"]): FindEntity[] {
  if (!find) return [];
  const query = find.query.trim().toLocaleLowerCase();
  if (!query) return [];
  const entities: FindEntity[] = [
    ...Object.values(encounter.actors.byId).map(({ id, name }) => ({ kind: "actor" as const, id, name })),
    ...Object.values(encounter.zones.byId).map(({ id, name }) => ({ kind: "zone" as const, id, name })),
    ...Object.values(encounter.rulers.byId).map(({ id, name }) => ({ kind: "ruler" as const, id, name }))
  ];
  return entities.filter(entity => find.selected
    ? entity.id === find.selected.id && entity.kind === find.selected.kind
    : entity.name.trim() && entity.name.toLocaleLowerCase().includes(query))
    .sort((a, b) => a.name.localeCompare(b.name) || a.kind.localeCompare(b.kind));
}
