import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from "react";

import type { LayoutPoint } from "@core/layout/types";

type MotionCoordinates = {
  x: number | (number | null)[];
  y: number | (number | null)[];
};

type ActorMotionTrackProps = {
  children: (
    coordinates: MotionCoordinates,
    completeTrack: () => "direct-return" | "track" | null
  ) => ReactNode;
  direct: boolean;
  incomingPoint?: LayoutPoint;
  target: LayoutPoint;
};

type TrackState = {
  pathStart?: LayoutPoint;
  retargetFromLivePoint?: boolean;
  revision: number;
  target: LayoutPoint;
};

function pointsMatch(
  left: LayoutPoint | undefined,
  right: LayoutPoint | undefined
): boolean {
  return left?.x === right?.x && left?.y === right?.y;
}

/**
 * Commits an actor's last visible point before starting its next Motion track.
 * This prevents worker/proactive layout updates from replacing the drop frame.
 */
export function ActorMotionTrack({
  children,
  direct,
  incomingPoint,
  target
}: ActorMotionTrackProps) {
  const processedIncomingPoint = useRef<LayoutPoint>();
  const directRef = useRef(direct);
  const inputs = useRef({ direct, incomingPoint, target, revision: 0 });
  if (inputs.current.direct !== direct || !pointsMatch(inputs.current.target, target) || !pointsMatch(inputs.current.incomingPoint, incomingPoint)) {
    inputs.current = { direct, incomingPoint, target, revision: inputs.current.revision + 1 };
  }
  const inputRevision = inputs.current.revision;
  const pendingDirectReturnRef = useRef(false);
  const [track, setTrack] = useState<TrackState>(() => ({
    revision: 0,
    target: incomingPoint ?? target
  }));
  const hasNewIncomingPoint =
    Boolean(incomingPoint) &&
    !pointsMatch(incomingPoint, processedIncomingPoint.current);

  const leavingDirectManipulation = directRef.current && !direct;
  if (leavingDirectManipulation) {
    pendingDirectReturnRef.current = true;
  }
  // Strict Mode can render twice before the release is committed.
  useLayoutEffect(() => { directRef.current = direct; }, [direct]);

  useEffect(() => {
    if (direct) {
      processedIncomingPoint.current = incomingPoint;
      // Motion owns every pointer sample. Only retire an interrupted packing
      // path here. The release branch records the next animation target.
      if (track.pathStart) {
        setTrack({ revision: track.revision + 1, target });
      }
      return;
    }

    if (hasNewIncomingPoint && incomingPoint) {
      processedIncomingPoint.current = incomingPoint;
      setTrack((current) => ({
        pathStart: incomingPoint,
        revision: current.revision + 1,
        target
      }));
      return;
    }

    // Motion is already at the drag endpoint. Do not create a keyframe replay
    // when handing control back, even if its completion callback runs first.
    if (leavingDirectManipulation) {
      setTrack(current => pointsMatch(current.target, target) && !current.pathStart
        ? current : { revision: current.revision + 1, target });
      return;
    }

    setTrack((current) =>
      pointsMatch(current.target, target)
        ? current
        : {
            pathStart: current.target,
            retargetFromLivePoint: Boolean(current.pathStart),
            revision: current.revision + 1,
            target
          }
    );
  }, [
    direct,
    hasNewIncomingPoint,
    incomingPoint,
    leavingDirectManipulation,
    target
  ]);

  // A null first keyframe starts at the current MotionValue, even when the
  // target equals the pre-drag animation target (for example, a snap-back).
  const coordinates = direct
    ? target
    : hasNewIncomingPoint && incomingPoint
      ? incomingPoint
      : pendingDirectReturnRef.current
        ? { x: [null, target.x], y: [null, target.y] }
      : track.pathStart
        ? {
            x: [track.retargetFromLivePoint ? null : track.pathStart.x, track.target.x],
            y: [track.retargetFromLivePoint ? null : track.pathStart.y, track.target.y]
          }
        : track.target;

  function completeTrack(): "direct-return" | "track" | null {
    // A zero-duration drag update can finish before the effect replaces the
    // previous packing track. It must not consume that track's incoming point.
    if (direct || inputs.current.revision !== inputRevision) return null;
    const completedRevision = track.revision;
    const completedMotion = track.pathStart
      ? "track"
      : pendingDirectReturnRef.current
        ? "direct-return"
        : null;

    pendingDirectReturnRef.current = false;

    setTrack((current) =>
      current.pathStart && current.revision === completedRevision
        ? { revision: current.revision, target: current.target }
        : current
    );

    return completedMotion;
  }

  return children(coordinates, completeTrack);
}
