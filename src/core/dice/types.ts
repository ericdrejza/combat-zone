export type CheckRollMode = "shared" | "perTarget";
export type CheckRollSetting = CheckRollMode | "ask";
/** Stable application format: no parser instances or renderer state enter saved documents. */
export type DiceNode = {
  type: string; value: number; valid: boolean; label?: string; face?: number;
  sides?: number; dropped?: boolean; exploded?: boolean; rerolled?: boolean;
  /** Identifies a physical draw within its formula, independently of sorting and modifiers. */
  drawKey?: string;
  /** Inactive faces of this physical draw, kept in their original order. */
  priorFaces?: Array<{ face: number; sides: number }>;
  /** Position of the active face among its history, defaulting to the newest position. */
  activeFaceIndex?: number;
  critical?: "success" | "failure"; matched?: boolean; capped?: boolean;
  parameters?: { count?: DiceNode; sides?: DiceNode };
  children?: DiceNode[]; operators?: string[];
};
export type DiceResult = {
  id: string; formula: string; role?: "check" | "effect"; outcome: "sum" | "successes" | "matches";
  /** Current manual-reroll revision of the same logical result. Applications retain its stable id. */
  revisionId?: string;
  /** A superseded result kept for earlier applications. */
  historical?: true;
  /** Independent checks and effects reference the invocation snapshot, even after an Actor is deleted. */
  targetId?: string;
  /** Assignment rerolls keep their source roll and other targets intact. */
  assignmentFor?: string;
  assignmentTargetName?: string;
  node: DiceNode; auxiliary?: DiceNode[]; capped: boolean; presentationNote?: string;
};
export type Rollable = {
  id: string; name: string; checkFormula: string; effectFormula: string; checkRollMode: CheckRollSetting;
  effectRollMode?: CheckRollSetting;
  effectKind: "damage" | "healing" | "none"; audioGroupId: string | null;
  /** Absent or null uses the linked group’s existing playback selection. */
  audioCueId?: string | null;
};
export type RollInvocation = {
  actorId: string; actorName: string; rollable: Rollable;
  /** The actual choice is durable when the saved Rollable setting is Ask me. */
  checkRollMode: CheckRollMode;
  /** Absent on older invocations, which always shared their effect. */
  effectRollMode?: CheckRollMode;
  targets: Array<{ id: string; name: string }>;
  decisions: Record<string, "hit" | "miss">;
  /** Saved formula edits while a check is awaiting resolution. Rolled effects retain their own formulas. */
  effectFormulas?: Record<string, string>;
  phase: "pending" | "resolved";
};
export type RollApplication = {
  id: string; resultId: string; actorId: string; kind: "damage" | "healing"; amount: number;
};
