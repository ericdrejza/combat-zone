import type { ActorLayoutGroup } from './types';

/** Heroes and allies share a faction in automatic layouts. */
export function actorLayoutFaction(group: ActorLayoutGroup): Exclude<ActorLayoutGroup, 'ally'> {
  return group === 'ally' ? 'hero' : group;
}
