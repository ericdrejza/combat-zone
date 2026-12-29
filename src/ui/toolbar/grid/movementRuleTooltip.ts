export function movementRuleTooltip(label: string, options: {
  readOnly: boolean; busy: boolean; aligning?: boolean; zoneLocked?: boolean; needsActorSnapping?: boolean;
}) {
  const reasons = [
    options.readOnly && 'The workspace is read-only.',
    options.busy && 'Wait for the current grid change to finish.',
    options.aligning && 'Finish or cancel grid alignment first.',
    options.zoneLocked && 'Zone lock is on. Turn off Zone lock to enable Actor Overlap.',
    options.needsActorSnapping && 'Actor/ruler snapping is off. Turn on actor/ruler snapping to enable Actor Trim.'
  ].filter(Boolean);
  return reasons.length ? `${label} - ${reasons.join(' ')}` : label;
}
