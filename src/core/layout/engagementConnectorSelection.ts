import type { LayoutPoint } from './types';

// Only used to rescue a network when taking all clear spokes first isolates an actor.
const FALLBACK_BRANCH_LENGTH_RATIO = 0.7;

type ConnectorParticipant = {
  actorId: string;
  point: LayoutPoint;
};

export type DirectConnectorCandidate<
  TParticipant extends ConnectorParticipant
> = {
  distance: number;
  participant: TParticipant;
  pendingIndex: number;
};

export type BranchConnectorCandidate<
  TParticipant extends ConnectorParticipant
> = DirectConnectorCandidate<TParticipant> & {
  parent: TParticipant;
};

export type EngagementConnectorChoice<
  TParticipant extends ConnectorParticipant
> = DirectConnectorCandidate<TParticipant> & {
  from: LayoutPoint;
  viaActorId?: string;
};

/** Selects a clear token spoke before considering an actor branch. */
export function chooseEngagementConnector<
  TParticipant extends ConnectorParticipant
>(
  token: LayoutPoint,
  directCandidates: readonly DirectConnectorCandidate<TParticipant>[],
  branchCandidates: readonly BranchConnectorCandidate<TParticipant>[],
  allowShorterBranches = false
): EngagementConnectorChoice<TParticipant> | undefined {
  if (!allowShorterBranches && directCandidates.length > 0) {
    const direct = [...directCandidates].sort((left, right) =>
      left.distance - right.distance || left.participant.actorId.localeCompare(right.participant.actorId)
    )[0];
    return { ...direct, from: token };
  }
  const directByActorId = new Map(
    directCandidates.map((candidate) => [
      candidate.participant.actorId,
      candidate
    ])
  );
  const branchByActorId = new Map<
    string,
    BranchConnectorCandidate<TParticipant>
  >();

  branchCandidates.forEach((candidate) => {
    const current = branchByActorId.get(candidate.participant.actorId);
    if (
      !current ||
      candidate.distance < current.distance ||
      (candidate.distance === current.distance &&
        candidate.parent.actorId.localeCompare(current.parent.actorId) < 0)
    ) {
      branchByActorId.set(candidate.participant.actorId, candidate);
    }
  });

  return Array.from(
    new Set([...directByActorId.keys(), ...branchByActorId.keys()])
  )
    .flatMap((actorId) => {
      const direct = directByActorId.get(actorId);
      const branch = branchByActorId.get(actorId);
      const useBranch = Boolean(
        branch &&
        (!direct ||
          branch.distance <=
            direct.distance * FALLBACK_BRANCH_LENGTH_RATIO)
      );
      const selected = useBranch ? branch : direct;

      return selected
        ? [
            {
              ...selected,
              from: useBranch ? branch!.parent.point : token,
              ...(useBranch ? { viaActorId: branch!.parent.actorId } : {})
            }
          ]
        : [];
    })
    .sort(
      (left, right) =>
        left.distance - right.distance ||
        left.participant.actorId.localeCompare(right.participant.actorId) ||
        (left.viaActorId ?? '').localeCompare(right.viaActorId ?? '')
    )[0];
}
