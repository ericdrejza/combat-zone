import { useEffect, useState, type ReactNode } from "react";
import { useSelector, useStore } from "react-redux";
import type { RootState } from "@store/store";
import type { ChatReference } from "@core/chat/types";
import { referencePreviewActorIds } from "@core/dice/referencePreview";
import { previewDiceTarget } from "./MentionSuggestions";
import { StaleReference } from "./StaleReference";
import { useTheme } from "@ui/theme/ThemeProvider";
import { actorReferenceColor } from "./actorReferenceColor";
import { chatReferenceSpans, subreferenceParentStarts } from "@core/dice/chatReferenceSpans";
import { FactionReferenceText } from "./FactionReferenceText";
import { useSelectLogReference } from "./useSelectLogReference";
import { useLogReferenceGestures } from "./useLogReferenceGestures";
import { ReferenceHoverSpan } from "./ReferenceHoverSpan";

/** Saved identities survive renames; previews use only entities still on the canvas. */
function ReferenceText({ reference, text, message, references, session, allowFactionReferences }: { reference: ChatReference; text: ReactNode; message: string; references: ChatReference[]; session: number; allowFactionReferences: boolean }) {
  const store = useStore<RootState>();
  const select = useSelectLogReference();
  const gestures = useLogReferenceGestures(() => select(reference.kind, [reference.entityId]),
    () => select(reference.kind, [reference.entityId], { navigate: true }), session);
  const { theme } = useTheme();
  const color = reference.kind === "actor" ? actorReferenceColor(reference.color, theme) : reference.color;
  const exists = useSelector((state: RootState) => !!(reference.kind === "actor" ? state.encounter.present.actors : state.encounter.present.zones).byId[reference.entityId]);
  useEffect(() => () => previewDiceTarget(null), [exists]);
  function preview() {
    const state = store.getState().encounter.present;
    if (reference.kind === "actor") {
      previewDiceTarget(state.actors.byId[reference.entityId] ? reference.entityId : null);
      return;
    }
    previewDiceTarget(state.zones.byId[reference.entityId] ? (allowFactionReferences ? referencePreviewActorIds(state, message, references, reference) : state.actors.allIds.filter(id => state.actors.byId[id].currentZoneId === reference.entityId)) : []);
  }
  if (!exists) return <StaleReference text={text} color={color} />;
  return <button type="button" className="inline cursor-pointer rounded-sm text-left hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-canvas-ink" style={{ color: color ?? "rgb(var(--color-canvas-ink))" }}
    onMouseEnter={preview} onMouseLeave={() => previewDiceTarget(null)} onFocus={preview} onBlur={() => previewDiceTarget(null)}
    {...gestures}>{text}</button>;
}
/** Render only validated display spans; React escapes all submitted text. */
export function ChatMessageText({ message, references = [], allowFactionReferences = true, referenceIcon }: { message: string; references?: ChatReference[]; allowFactionReferences?: boolean; referenceIcon?: ReactNode }) {
  const state = useSelector((state: RootState) => state.encounter.present);
  const session = useSelector((state: RootState) => state.encounterLog.encounterSession);
  const [hovered, setHovered] = useState<number>();
  const parents = hovered === undefined || !allowFactionReferences ? [] : subreferenceParentStarts(message, hovered);
  const spans = allowFactionReferences
    ? chatReferenceSpans(state, message, references)
    : references.map(reference => ({ start: reference.start, end: reference.end, reference }));
  const content: ReactNode[] = [];
  let position = 0;
  for (const span of spans) {
    content.push(message.slice(position, span.start));
    content.push(<ReferenceHoverSpan key={span.start} start={span.start} underlined={parents.includes(span.start)} onHover={setHovered}>
      {"reference" in span
        ? <ReferenceText reference={span.reference} text={<>{message.slice(span.start, span.end)}{referenceIcon}</>} message={message} references={references} session={session} allowFactionReferences={allowFactionReferences} />
        : <FactionReferenceText {...span.faction} text={message.slice(span.start, span.end)} session={session} />}
    </ReferenceHoverSpan>);
    position = span.end;
  }
  content.push(message.slice(position));
  return <>{content}</>;
}
