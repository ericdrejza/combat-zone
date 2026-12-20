import { isDragActive } from 'motion/react';
import { useDeferredValue } from 'react';
import type { RootState } from '@store/store';

type SelectionType = RootState['interaction']['selection']['selectedEntityType'];

/** Clicks switch panels immediately. During a Motion drag, let pointer frames
 * interrupt mounting the actor controls without waiting for release. */
export function usePanelSelectionType(type: SelectionType) {
  const deferred = useDeferredValue(type);
  return type === 'actor' && isDragActive() ? deferred : type;
}
