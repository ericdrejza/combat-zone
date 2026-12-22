import type { HitPoints } from "@entities/actor/actorResources";
import type { AudioTriggerRequest } from "@ui/audio/audioTriggerEvents";

/** A session-only record of an already committed application, for its confirmation animation. */
export type RollApplicationPresentation = Array<{
  actorId: string;
  before: HitPoints;
  after: HitPoints;
  audio: AudioTriggerRequest[];
}>;

/** The fill can move independently of the HP label when health exceeds its normal bounds. */
export type PresentedHealth = HitPoints & { fillFraction?: number };
