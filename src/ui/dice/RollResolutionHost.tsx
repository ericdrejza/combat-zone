import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "@store/store";
import { ActiveRollDialog } from "./RollResolution";
import { ApplyRollDialog } from "./RollApplicationControls";
import { registerResolutionHost, type RollApplicationRequest } from "./resolutionRequests";
/** Status launches must resolve immediately even when the Log panel is hidden. */
export function RollResolutionHost() {
  const [launch, setLaunch] = useState<{ id: string; initialId: string; application?: RollApplicationRequest } | null>(null);
  const id = launch?.id;
  const session = useSelector((s: RootState) => s.encounterLog.encounterSession);
  const message = useSelector((s: RootState) => id ? s.encounter.present.chatMessages.byId[id] : undefined);
  useEffect(() => registerResolutionHost((id, application) => setLaunch({ id, initialId: id, application })), []);
  useEffect(() => { setLaunch(null); }, [session]);
  if (message && launch?.application) {
    const { kind, result } = launch.application;
    return <ApplyRollDialog key={`${message.id}:${result.id}:${kind}`} kind={kind} message={message} result={result} onClose={() => setLaunch(null)} />;
  }
  return message?.invocation ? <ActiveRollDialog key={launch?.initialId} message={message} onClose={() => setLaunch(null)} onNextCheck={id => setLaunch(previous => previous ? { ...previous, id } : null)} /> : null;
}
