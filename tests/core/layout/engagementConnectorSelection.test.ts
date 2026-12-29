import { describe, expect, it } from 'vitest';

import { chooseEngagementConnector } from '@core/layout/engagementConnectorSelection';

const token = { x: 0, y: 0 };
const participant = { actorId: 'target', point: { x: 100, y: 0 } };
const parent = { actorId: 'parent', point: { x: 50, y: 20 } };
const direct = [{ distance: 100, participant, pendingIndex: 0 }];

function branchAtRatio(ratio: number) {
  return [
    {
      distance: direct[0].distance * ratio,
      parent,
      participant,
      pendingIndex: 0
    }
  ];
}

describe('engagement connector selection', () => {
  it('prefers a clear token spoke even when an actor branch is much shorter', () => {
    expect(chooseEngagementConnector(token, direct, branchAtRatio(0.1)))
      .toEqual({ ...direct[0], from: token });
  });

  it('uses whichever connector approach has a valid candidate', () => {
    expect(chooseEngagementConnector(token, direct, [])).toEqual({
      ...direct[0],
      from: token
    });
    expect(
      chooseEngagementConnector(
        token,
        [],
        branchAtRatio(0.5)
      )?.viaActorId
    ).toBe(parent.actorId);
  });
});
