import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "@store/store";
import { ActiveRollDialog } from "./RollResolution";
import { registerResolutionHost } from "./resolutionRequests";
/** Status launches must resolve immediately even when the Log panel is hidden. */
export function RollResolutionHost() {
  const [launch, setLaunch] = useState<{ id: string; initialId: string } | null>(null);
  const id = launch?.id;
  const session = useSelector((s: RootState) => s.encounterLog.encounterSession);
  const message = useSelector((s: RootState) => id ? s.encounter.present.chatMessages.byId[id] : undefined);
  useEffect(() => registerResolutionHost(id => setLaunch({ id, initialId: id })), []);
  useEffect(() => { setLaunch(null); }, [session]);
  return message?.invocation ? <ActiveRollDialog key={launch?.initialId} message={message} onClose={() => setLaunch(null)} onNextCheck={id => setLaunch(previous => previous ? { ...previous, id } : null)} /> : null;
}
