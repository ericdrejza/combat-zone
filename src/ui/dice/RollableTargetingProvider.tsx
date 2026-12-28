import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useSelector, useStore } from "react-redux";
import { invocationText, type MentionBindings } from "@core/dice/resolveInvocation";
import { formatReferenceName } from "@core/dice/referenceSyntax";
import { getActorsInZone, getEngagementParticipants } from "@core/encounter/inspectors";
import { isPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import type { RootState } from "@store/store";
import { usePersistence } from "@ui/persistence/PersistenceProvider";
import { useSendDiceMessage } from "./useSendDiceMessage";
import "./rollableTargetingCursor.css";

export const ROLLABLE_TARGETING_FOCUS_EVENT = "combat-zone:rollable-targeting-focus";

type TargetingDraft = {
  sourceId: string;
  rollableId: string;
  session: number;
  batch: boolean;
  targetIds: string[];
};

type RollableTargeting = {
  draft: TargetingDraft | null;
  busy: boolean;
  start: (sourceId: string, rollableId: string, origin: HTMLButtonElement) => void;
  pick: (id: string, mode: RollablePickMode, kind?: RollableTargetKind) => void;
  add: (ids: string[]) => void;
  confirm: () => void;
  cancel: () => void;
};

export type RollableTargetKind = "actor" | "engagement" | "zone";
export type RollablePickMode = "immediate" | "add" | "toggle";

const TargetingContext = createContext<RollableTargeting | null>(null);

export function useRollableTargeting() {
  return useContext(TargetingContext);
}

function targetableRollable(state: RootState, sourceId: string, rollableId: string) {
  const rollable = state.encounter.present.actors.byId[sourceId]?.rollables?.byId[rollableId];
  return rollable?.effectKind === "damage" || rollable?.effectKind === "healing" ? rollable : undefined;
}

/** Owns the draft and dice launch above both the compact drawer and Status popout. */
export function RollableTargetingProvider({ children }: { children: ReactNode }) {
  const store = useStore<RootState>();
  const { readOnly } = usePersistence();
  const { send, busy, checkModeDialog } = useSendDiceMessage();
  const session = useSelector((state: RootState) => state.encounterLog.encounterSession);
  const [draft, setDraft] = useState<TargetingDraft | null>(null);
  const [error, setError] = useState("");
  const current = useRef<TargetingDraft | null>(null);
  const originDocument = useRef<Document | null>(null);
  const validSource = useSelector((state: RootState) =>
    !draft || Boolean(targetableRollable(state, draft.sourceId, draft.rollableId)));
  const actors = useSelector((state: RootState) => draft ? state.encounter.present.actors : null);

  function update(next: TargetingDraft | null) {
    current.current = next;
    setDraft(next);
  }

  function cancel() {
    update(null);
  }

  useEffect(() => {
    if (draft && (readOnly || draft.session !== session || !validSource)) cancel();
    else if (draft && actors && draft.targetIds.some(id => !actors.byId[id])) {
      update({ ...draft, targetIds: draft.targetIds.filter(id => actors.byId[id]) });
    }
  }, [actors, draft, readOnly, session, validSource]);

  function start(sourceId: string, rollableId: string, origin: HTMLButtonElement) {
    if (readOnly || busy || !isPersistenceWritable() || !targetableRollable(store.getState(), sourceId, rollableId)) return;
    originDocument.current = origin.ownerDocument;
    setError("");
    update({ sourceId, rollableId, session, batch: false, targetIds: [] });
    window.dispatchEvent(new Event(ROLLABLE_TARGETING_FOCUS_EVENT));
    if (origin.ownerDocument !== document) window.focus();
    document.querySelector<HTMLElement>('[aria-label="Canvas viewport"]')?.focus({ preventScroll: true });
  }

  async function launch(targetIds: string[]) {
    const active = current.current;
    if (!active || !targetIds.length) return;
    const state = store.getState();
    const rollable = targetableRollable(state, active.sourceId, active.rollableId);
    if (readOnly || !isPersistenceWritable() || active.session !== state.encounterLog.encounterSession || !rollable) {
      cancel();
      return;
    }
    const { byId } = state.encounter.present.actors;
    const targets = targetIds.map(id => byId[id]).filter(Boolean);
    if (!targets.length) return;
    cancel();
    window.dispatchEvent(new Event(ROLLABLE_TARGETING_FOCUS_EVENT));
    const bindings: MentionBindings = { source: active.sourceId, rollable: active.rollableId };
    const references = targets.map((target, index) => {
      bindings[`target:${index}`] = target.id;
      return `@${formatReferenceName(target.name)}`;
    });
    const targetText = references.length === 1 ? references[0] : `[${references.join(", ")}]`;
    try {
      await send(`${invocationText(byId[active.sourceId].name, rollable.name)} -> ${targetText}`, bindings);
    } catch (cause) {
      if (store.getState().encounterLog.encounterSession === active.session) {
        setError(cause instanceof Error ? cause.message : "Roll failed.");
      }
    }
  }

  function pick(id: string, mode: RollablePickMode, kind: RollableTargetKind = "actor") {
    const active = current.current;
    if (!active) return;
    const encounter = store.getState().encounter.present;
    const ids = kind === "zone" ? getActorsInZone(encounter, id).map(actor => actor.id)
      : kind === "engagement" ? getEngagementParticipants(encounter, id).map(actor => actor.id)
      : encounter.actors.byId[id] ? [id] : [];
    if (!ids.length) return;
    if (mode === "immediate") {
      void launch(ids);
      return;
    }
    if (mode === "add") {
      add(ids);
      return;
    }
    const toggled = new Set(ids);
    const targetIds = [
      ...active.targetIds.filter(target => !toggled.has(target)),
      ...[...toggled].filter(target => !active.targetIds.includes(target))
    ];
    update({ ...active, batch: true, targetIds });
  }

  function add(ids: string[]) {
    const active = current.current;
    if (active) update({ ...active, batch: true, targetIds: [...new Set([...active.targetIds, ...ids])] });
  }

  function confirm() {
    const active = current.current;
    if (active?.batch) void launch(active.targetIds);
  }

  useEffect(() => {
    if (!draft) return;
    const owners = new Set([document, originDocument.current ?? document]);
    function keydown(event: KeyboardEvent) {
      if (!current.current || event.defaultPrevented) return;
      const element = event.target as Element | null;
      const owner = element?.ownerDocument ?? document;
      const modal = owner.querySelector('[aria-modal="true"]:not([data-rollable-targeting-drawer])');
      if (modal) return;
      const cancelKey = event.key === "Escape";
      const confirmKey = event.key === "Enter" || event.key === " ";
      if (!cancelKey && (!confirmKey || event.isComposing || event.ctrlKey || event.metaKey || event.altKey ||
        element?.closest?.('input,textarea,select,[contenteditable="true"],[data-rollable-targeting-control]'))) return;
      if (!cancelKey && !current.current.batch) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat) return;
      if (cancelKey) cancel();
      else confirm();
    }
    function contextmenu(event: MouseEvent) {
      const element = event.target as Element | null;
      if (!current.current || !element?.closest?.('[data-drop-target="zoneless-actors"]')) return;
      event.preventDefault();
      event.stopPropagation();
      cancel();
    }
    owners.forEach(owner => {
      owner.addEventListener("keydown", keydown, true);
      owner.addEventListener("contextmenu", contextmenu, true);
    });
    return () => owners.forEach(owner => {
      owner.removeEventListener("keydown", keydown, true);
      owner.removeEventListener("contextmenu", contextmenu, true);
    });
  });

  useEffect(() => { setError(""); }, [session]);

  return <TargetingContext.Provider value={{ draft, busy, start, pick, add, confirm, cancel }}>
    {children}
    {checkModeDialog}
    {error ? <div role="alert" className="fixed bottom-16 left-4 z-50 max-w-[calc(100%-2rem)] rounded-lg border border-canvas-line bg-canvas-panel p-3 text-sm text-red-600 dark:text-red-400">{error}</div> : null}
  </TargetingContext.Provider>;
}
