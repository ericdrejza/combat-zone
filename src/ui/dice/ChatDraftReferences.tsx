import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "@store/store";
import type { EncounterState } from "@core/encounter/types";
import type { ChatReference } from "@core/chat/types";
import { snapshotDraftReferences } from "@core/dice/referenceSnapshots";
import { referenceDisplaySpans, subreferenceParentStarts, type ChatReferenceSpan } from "@core/dice/chatReferenceSpans";
import { referencePreviewActorIds } from "@core/dice/referencePreview";
import { useTheme } from "@ui/theme/ThemeProvider";
import { actorReferenceColor } from "./actorReferenceColor";
import { previewDiceTarget } from "./MentionSuggestions";
import { useSelectLogReference } from "./useSelectLogReference";
import { useLogReferenceGestures } from "./useLogReferenceGestures";
import { ReferenceHoverSpan } from "./ReferenceHoverSpan";

/** Mirror the native textarea's layout with live references and inline completion. */
export function ChatDraftReferences({ draft, bindings, completion, disabled }: {
  draft: string; bindings: Record<string, string>; completion: string; disabled: boolean;
}) {
  const encounter = useSelector((state: RootState) => state.encounter.present);
  const session = useSelector((state: RootState) => state.encounterLog.encounterSession);
  const { references, spans, tokens } = useMemo(() => {
    const { references, factions, tokens } = snapshotDraftReferences(encounter, draft, bindings);
    return { references, spans: referenceDisplaySpans(references, factions), tokens };
  }, [encounter, draft, bindings]);
  const [hovered, setHovered] = useState<number>();
  const parents = hovered === undefined ? [] : subreferenceParentStarts(draft, hovered, tokens);
  const content: ReactNode[] = [];
  let position = 0;
  for (const span of spans) {
    content.push(<span key={`text-${position}`} aria-hidden="true">{draft.slice(position, span.start)}</span>);
    const identity = "reference" in span ? span.reference.entityId : span.faction.actorIds.join("\0");
    content.push(<ReferenceHoverSpan key={`${span.start}:${identity}`} start={span.start} underlined={parents.includes(span.start)} onHover={setHovered}>
      <DraftReference span={span} draft={draft} encounter={encounter} references={references} session={session} disabled={disabled} />
    </ReferenceHoverSpan>);
    position = span.end;
  }
  return <div data-chat-draft-preview className={`pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words rounded-xl border border-transparent p-3 pr-12 text-sm text-canvas-ink ${disabled ? "opacity-40" : ""}`}>
    {content}<span aria-hidden="true">{draft.slice(position)}{completion ? <span className="text-canvas-muted">{completion}</span> : null}</span>
  </div>;
}

/** Inline spans maintain textarea line wrapping while sharing the Log's selection gestures. */
function DraftReference({ span, draft, encounter, references, session, disabled }: {
  span: ChatReferenceSpan; draft: string; encounter: EncounterState; references: ChatReference[]; session: number; disabled: boolean;
}) {
  const { theme } = useTheme();
  const select = useSelectLogReference();
  const reference = "reference" in span ? span.reference : undefined;
  const faction = "faction" in span ? span.faction : undefined;
  const color = reference ? reference.color : faction?.color ?? null;
  const displayColor = reference?.kind === "actor" || faction ? actorReferenceColor(color, theme) : color;
  const kind = reference?.kind ?? "actor";
  const ids = reference ? [reference.entityId] : faction?.actorIds ?? [];
  const unavailable = disabled || !ids.length;
  const previewing = useRef(false);
  const gestures = useLogReferenceGestures(
    () => { if (!unavailable) select(kind, ids, { group: !!faction }); },
    () => { if (!unavailable) select(kind, ids, { group: !!faction, navigate: true }); }, session);
  function preview() {
    if (unavailable) return;
    previewing.current = true;
    previewDiceTarget(reference?.kind === "zone" ? referencePreviewActorIds(encounter, draft, references, reference) : ids);
  }
  function clearPreview() {
    if (!previewing.current) return;
    previewing.current = false;
    previewDiceTarget(null);
  }
  useEffect(() => clearPreview, [ids.join("\0"), draft]);
  return <span role="button" tabIndex={unavailable ? -1 : 0} aria-disabled={unavailable || undefined}
    data-draft-reference={span.start}
    className={`pointer-events-auto rounded-sm ${unavailable ? "cursor-not-allowed text-canvas-muted opacity-50" : "cursor-pointer hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-canvas-ink"}`}
    style={unavailable && !faction ? undefined : { color: displayColor ?? "rgb(var(--color-canvas-ink))" }}
    onMouseEnter={preview} onMouseLeave={clearPreview} onFocus={preview} onBlur={clearPreview}
    onMouseDown={event => event.preventDefault()}
    onClick={event => { if (!unavailable) gestures.onClick(event); }}
    onDoubleClick={() => { if (!unavailable) gestures.onDoubleClick(); }}
    onKeyDown={event => {
      if (!unavailable && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault(); gestures.onClick({ detail: 0 });
      }
    }}>{draft.slice(span.start, span.end)}</span>;
}
