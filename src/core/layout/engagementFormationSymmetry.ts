import type { LayoutPoint } from './types';

/** Measures how closely the actor positions match after reflection or rotation about the icon. */
export function engagementSymmetryCost(token: LayoutPoint, members: readonly { point: LayoutPoint }[]): number {
  const vectors = members.map(({ point }) => {
    const x = point.x - token.x, y = point.y - token.y;
    return { x, y, angle: Math.atan2(y, x), radiusSquared: x * x + y * y };
  }).sort((a, b) => a.angle - b.angle || a.radiusSquared - b.radiusSquared);
  const energy = vectors.reduce((sum, vector) => sum + vector.radiusSquared, 0);
  if (!energy) return 0;

  let best = 0;
  for (let offset = 0; offset < vectors.length; offset++) {
    let mirrorX = 0, mirrorY = 0, rotationX = 0, rotationY = 0;
    for (const [index, vector] of vectors.entries()) {
      // Reflection reverses the circular order. Rotation preserves it.
      const reflected = vectors[(offset - index + vectors.length) % vectors.length];
      mirrorX += vector.x * reflected.x - vector.y * reflected.y;
      mirrorY += vector.x * reflected.y + vector.y * reflected.x;
      const rotated = vectors[(offset + index) % vectors.length];
      rotationX += vector.x * rotated.x + vector.y * rotated.y;
      rotationY += vector.x * rotated.y - vector.y * rotated.x;
    }
    // The magnitude is the best alignment over all axes or rotation angles.
    // Offset zero for rotation matches every actor to itself, so exclude it.
    best = Math.max(best, Math.hypot(mirrorX, mirrorY), offset === 0 ? 0 : Math.hypot(rotationX, rotationY));
  }
  return Math.max(0, 1 - best / energy);
}
