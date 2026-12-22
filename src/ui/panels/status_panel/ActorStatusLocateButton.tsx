import type { Actor } from '@entities/actor/types';
import { ActorTokenPreview } from '@ui/canvas/actors/ActorTokenPreview';
import { useActorStatusNavigation } from './ActorStatusNavigationProvider';

/** Keeps actors without resolved artwork locatable from the status panel. */
export function ActorStatusLocateButton({ actor, displayName = actor.name, size, className }: { actor: Actor; displayName?: string; size?: number; className: string }) {
  const navigation = useActorStatusNavigation();
  const dimensions = size === undefined ? undefined : { width: size, height: size };
  const token = { ...actor, image: undefined };
  if (!navigation) return <span className={`${className} inline-flex`} style={dimensions}><ActorTokenPreview actor={token} displayName={displayName} className="h-full w-full" /></span>;
  const placed = navigation.points.has(actor.id);
  const label = placed ? `Center viewport on ${displayName}` : `${displayName} is not on the canvas`;
  return <button aria-label={label} title={label} data-touch-tooltip-label={label} type="button" disabled={!placed}
    onClick={() => navigation.navigate(actor.id)} style={dimensions}
    className={`${className} inline-flex items-center justify-center rounded-md enabled:hover:ring-2 enabled:hover:ring-canvas-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canvas-ink disabled:cursor-not-allowed disabled:opacity-40`}>
    <ActorTokenPreview actor={token} displayName={displayName} className="h-full w-full" />
  </button>;
}
