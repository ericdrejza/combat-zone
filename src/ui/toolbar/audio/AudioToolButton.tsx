import { AudioLines, BookHeadphones, FileHeadphone, Music, Pause, Play, Square, Timer } from "lucide-react";
import { createPortal } from "react-dom";
import { useEffect, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";

import { getAudioScope } from "@interaction/audioToolTypes";
import { resetAudioCueType, setAudioCueType } from "@interaction/interactionState";
import type { ToolDefinition, ToolId } from "@interaction/tools/toolRegistry";
import type { RootState } from "@store/store";
import { useAudioPlayback } from "@ui/audio/AudioPlaybackProvider";
import { useSoundboard } from "@ui/audio/SoundboardProvider";
import { ToolButton } from "../ToolButton";
import { ToolbarOptionButton, ToolbarOptionGroup, ToolbarOptionRow, ToolbarSubtoolBar } from "../ToolbarOption";

type Props = { activeToolId: ToolId | null; compactLayout: boolean; compactSubtoolHost: HTMLDivElement | null; encounterId: string; tool: ToolDefinition };

const TYPES = [
  { value: "asset" as const, label: "Use asset cue type", Icon: FileHeadphone },
  { value: "duration" as const, label: "Use duration threshold", Icon: Timer },
  { value: "track" as const, label: "Track cue", Icon: Music },
  { value: "effect" as const, label: "Effect cue", Icon: AudioLines }
];

export function AudioToolButton({ activeToolId, compactLayout, compactSubtoolHost, encounterId, tool }: Props) {
  const dispatch = useDispatch();
  const encounterCueType = useSelector((state: RootState) => state.interaction.audioTool.encounterCueType);
  const scope = useSelector((state: RootState) => getAudioScope(state.interaction.selection));
  const cueType = scope === "encounter" ? encounterCueType : "effect";
  const playback = useAudioPlayback();
  const { openSoundboard, soundboardOpen } = useSoundboard();
  const initializedEncounter = useRef<string | null>(null);

  useEffect(() => {
    if (initializedEncounter.current === encounterId) return;
    initializedEncounter.current = encounterId;
    dispatch(resetAudioCueType());
  }, [dispatch, encounterId]);

  const optionBar = activeToolId === "audio" ? <ToolbarSubtoolBar aria-label="Audio options">
    <ToolbarOptionGroup aria-label="Audio utilities" role="group">
      <ToolbarOptionButton active={soundboardOpen} aria-label="Open Soundboard" aria-pressed={soundboardOpen} onClick={() => openSoundboard()} title={soundboardOpen ? "Soundboard open" : "Soundboard"} type="button"><BookHeadphones aria-hidden="true" className="h-4 w-4" /></ToolbarOptionButton>
      <ToolbarOptionButton aria-label="Stop all audio" disabled={!playback.hasPlayback} onClick={playback.stopAll} title="Stop all audio" type="button"><Square aria-hidden="true" className="h-4 w-4 fill-current" /></ToolbarOptionButton>
      <ToolbarOptionButton aria-label={playback.hasPausedPlayback ? "Resume paused audio" : "Pause all audio"} disabled={!playback.hasPlayback} onClick={playback.hasPausedPlayback ? playback.resumeAll : playback.pauseAll} title={playback.hasPausedPlayback ? "Resume paused audio" : "Pause all audio"} type="button">{playback.hasPausedPlayback ? <Play aria-hidden="true" className="h-4 w-4" /> : <Pause aria-hidden="true" className="h-4 w-4" />}</ToolbarOptionButton>
    </ToolbarOptionGroup>
    <ToolbarOptionGroup aria-label="Audio cue type" role="radiogroup">{TYPES.map(({ Icon, label, value }) => {
      const disabled = scope !== "encounter" && value !== "effect";
      return <ToolbarOptionButton active={cueType === value} aria-checked={cueType === value} aria-label={label} disabled={disabled} key={value} onClick={() => dispatch(setAudioCueType(value))} role="radio" title={disabled ? "Zone and Actor groups use Effects." : label} type="button"><Icon aria-hidden="true" className="h-4 w-4" /></ToolbarOptionButton>;
    })}</ToolbarOptionGroup>
  </ToolbarSubtoolBar> : null;
  return <><ToolbarOptionRow className="max-lg:contents"><ToolButton activeToolId={activeToolId} tool={tool} />{!compactLayout ? optionBar : null}</ToolbarOptionRow>{compactLayout && compactSubtoolHost && optionBar ? createPortal(optionBar, compactSubtoolHost) : null}</>;
}
