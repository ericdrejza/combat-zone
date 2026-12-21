import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "@store/store";
import { isPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import { ignoreShortcut } from "@ui/keybinds/keyboardGuards";

const ChatReferenceShortcutContext = createContext<{ requested: boolean; consume: () => void } | null>(null);
export const useChatReferenceRequest = () => useContext(ChatReferenceShortcutContext);

/** Listen once in the workspace, including when its Log composer is unmounted. */
export function useChatReferenceKey(enabled: boolean, onShortcut: () => void) {
  const latest = useRef({ enabled, onShortcut });
  latest.current = { enabled, onShortcut };
  useEffect(() => {
    if (!enabled) return;
    const handle = (event: KeyboardEvent) => {
      if (event.key !== "@" || !event.shiftKey || event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.isComposing || ignoreShortcut(event)) return;
      if (!latest.current.enabled || !isPersistenceWritable()) return;
      if (document.activeElement?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="dialog"]')) return;
      event.preventDefault();
      latest.current.onShortcut();
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [enabled]);
}

export function ChatReferenceShortcutProvider({ enabled, onReveal, children }: { enabled: boolean; onReveal: () => void; children: ReactNode }) {
  const session = useSelector((state: RootState) => state.encounterLog.encounterSession);
  const [requestedSession, setRequestedSession] = useState<number | null>(null);
  useChatReferenceKey(enabled, () => { onReveal(); setRequestedSession(session); });
  return <ChatReferenceShortcutContext.Provider value={{ requested: enabled && requestedSession === session, consume: () => setRequestedSession(null) }}>
    {children}
  </ChatReferenceShortcutContext.Provider>;
}
