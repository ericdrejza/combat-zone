import { useOptionalPlayerView } from '@ui/player_view/PlayerViewProvider';
import { RulerToolButton } from './ruler/RulerToolButton';
import { GridToolButton } from './grid/GridToolButton';
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import { getEncounterLoadTool } from "@core/encounter";
import { useCompactLayout, useMediumLayout } from "@hooks/useCompactLayout";
import { setActiveTool } from "@interaction/interactionState";
import type { RootState } from "@store/store";
import type { ActorImageInput } from "@entities/actor/actorMutations";
import { EncounterTitle } from "@ui/encounter/EncounterTitle";
import { SettingsButton } from "@ui/settings/SettingsButton";
import { ActorToolButton } from "./actor/ActorToolButton";
import { BackgroundToolButton } from "./background/BackgroundToolButton";
import { LibraryToolbarButton } from "./LibraryToolbarButton";
import { ToolMenu } from "./ToolMenu";
import { ToolButton } from "./ToolButton";
import { TOOLBAR_ITEMS } from "./toolbarItems";
import { ZoneToolButton } from "./zone/ZoneToolButton";
import { MotionPreferenceWarning } from "./MotionPreferenceWarning";
import { EdgeToolButton } from './edge/EdgeToolButton';
import { CanvasZoomControls } from "./CanvasZoomControls";
import {
  CompactEncounterOptions,
  EncounterTitleControls,
  type SaveStatus
} from "./EncounterTitleControls";
import { CloudStatusIndicator } from "@ui/cloud_sync";
import { useInterfacePreferences } from "@ui/interface_preferences/InterfacePreferenceProvider";
import { AudioToolButton } from "./audio/AudioToolButton";

type ToolbarProps = {
  actorCreationImage?: ActorImageInput | null;
  encounterName: string;
  encounterToolSelectionRequest?: number;
  hasSavedEncounter?: boolean;
  libraryOpen?: boolean;
  onActorCreationImageHandled?: () => void;
  onActorToolSelected: () => void;
  onOpenLibrary: () => void;
  onOpenSettings: () => void;
  onRenameEncounter: () => void;
  onSaveEncounter?: () => void;
  persistenceReadOnly?: boolean;
  saveStatus?: SaveStatus;
};

export function Toolbar({
  actorCreationImage = null,
  encounterName,
  encounterToolSelectionRequest = 0,
  hasSavedEncounter = false,
  libraryOpen = false,
  onActorCreationImageHandled,
  onActorToolSelected,
  onOpenLibrary,
  onOpenSettings,
  onRenameEncounter,
  onSaveEncounter = () => undefined,
  persistenceReadOnly = false,
  saveStatus = "idle"
}: ToolbarProps) {
  const compactLayout = useCompactLayout();
  const player = useOptionalPlayerView();
  const { encounterCreationTool, toolMenu, expandZoomControlsOnStart } = useInterfacePreferences();
  const dropdownToolMenu = toolMenu === "dropdown" || (toolMenu === "dropdown_small_screen" && compactLayout);
  const dispatch = useDispatch();
  const mediumLayout = useMediumLayout();
  const [toolOptionsHost, setToolOptionsHost] =
    useState<HTMLDivElement | null>(null);
  const [zoomOptionsHost, setZoomOptionsHost] = useState<HTMLDivElement | null>(null);
  const [compactEncounterOpen, setCompactEncounterOpen] = useState(false);
  const [editingEncounterTitle, setEditingEncounterTitle] = useState(false);
  const [compactZoomOpen, setCompactZoomOpen] = useState(expandZoomControlsOnStart);
  useEffect(() => {
    if (compactLayout) setEditingEncounterTitle(false);
  }, [compactLayout]);
  useLayoutEffect(() => {
    if (compactLayout && player && !player.preview && player.zoomOptionsOpen) {
      setCompactEncounterOpen(false); setCompactZoomOpen(true);
    }
  }, [compactLayout, player?.preview, player?.zoomOptionsOpen]);
  const lastToolSelectionRequest = useRef<number | null>(null);
  const encounter = useSelector((state: RootState) => state.encounter.present);
  const activeToolId = useSelector(
    (state: RootState) => state.interaction.activeToolId
  );
  const zoneShapeMode = useSelector(
    (state: RootState) => state.interaction.zoneShapeMode
  );
  const edgeTool = useSelector((state: RootState) => state.interaction.edgeTool);
  const inlineTitleActive = dropdownToolMenu && !compactLayout && editingEncounterTitle;
  const visibleActiveToolId = compactEncounterOpen || inlineTitleActive ? null : activeToolId;

  useEffect(() => {
    if (lastToolSelectionRequest.current === encounterToolSelectionRequest) {
      return;
    }

    lastToolSelectionRequest.current = encounterToolSelectionRequest;
    if (
      encounterToolSelectionRequest === 0 &&
      !hasSavedEncounter &&
      activeToolId !== "zone"
    ) {
      return;
    }

    const nextTool = hasSavedEncounter
      ? getEncounterLoadTool(encounter)
      : encounterCreationTool;
    dispatch(setActiveTool(nextTool));
  }, [
    dispatch,
    encounter,
    encounterCreationTool,
    encounterToolSelectionRequest,
    hasSavedEncounter,
    activeToolId
  ]);

  const previousActiveToolId = useRef(activeToolId);
  useEffect(() => {
    // Preserve the startup preference until the user switches editing tools.
    if (previousActiveToolId.current === activeToolId) return;
    previousActiveToolId.current = activeToolId;
    setCompactZoomOpen(false);
    setCompactEncounterOpen(false);
  }, [activeToolId]);

  const activeToolSubtoolHost = compactEncounterOpen || (compactZoomOpen && !(dropdownToolMenu && mediumLayout))
    ? null : toolOptionsHost;
  const compactZoom = compactLayout ? (
    <CanvasZoomControls
      compactOpen={compactZoomOpen}
      compactSubtoolHost={compactEncounterOpen ? null : zoomOptionsHost}
      onCompactToggle={() => {
        setCompactEncounterOpen(false);
        setCompactZoomOpen(open => !open);
      }}
    />
  ) : null;

  function renderTool(tool: (typeof TOOLBAR_ITEMS)[number]) {

    if (tool.id === "background") {
      return (
        <BackgroundToolButton
          key={tool.id}
          activeToolId={visibleActiveToolId}
          encounter={encounter}
          compactLayout={compactLayout}
          compactSubtoolHost={activeToolSubtoolHost}
          tool={tool}
          onOpenLibrary={onOpenLibrary}
        />
      );
    }

    if (tool.id === "zone") {
      return (
        <ZoneToolButton
          key={tool.id}
          activeToolId={visibleActiveToolId}
          compactLayout={compactLayout}
          compactSubtoolHost={activeToolSubtoolHost}
          tool={tool}
          zoneShapeMode={zoneShapeMode}
        />
      );
    }

    if (tool.id === 'ruler') return <RulerToolButton key={tool.id} activeToolId={visibleActiveToolId} compactLayout={compactLayout} compactSubtoolHost={activeToolSubtoolHost} />;

    if (tool.id === 'grid') return <GridToolButton key={tool.id} activeToolId={visibleActiveToolId} compactLayout={compactLayout} compactSubtoolHost={activeToolSubtoolHost} />;

    if (tool.id === "actor") {
      return (
        <ActorToolButton
          key={tool.id}
          activeToolId={visibleActiveToolId}
          compactLayout={compactLayout}
          compactSubtoolHost={activeToolSubtoolHost}
          onOpenLibrary={onOpenLibrary}
          onSelected={onActorToolSelected}
          actorCreationImage={actorCreationImage}
          onActorCreationImageHandled={onActorCreationImageHandled}
          tool={tool}
        />
      );
    }

    if (tool.id === "edge") {
      return <EdgeToolButton key={tool.id} activeToolId={visibleActiveToolId} compactLayout={compactLayout} compactSubtoolHost={activeToolSubtoolHost} edgeTool={edgeTool} encounter={encounter} tool={tool} />;
    }

    if (tool.id === "audio") return <AudioToolButton key={tool.id} activeToolId={visibleActiveToolId} compactLayout={compactLayout} compactSubtoolHost={activeToolSubtoolHost} encounterId={encounter.id} tool={tool} />;

    return (
      <ToolButton
        key={tool.id}
        activeToolId={visibleActiveToolId}
        tool={tool}
      />
    );
  }

  return (
    <header
      aria-label="Combat Zone toolbar"
      className="min-h-16 overflow-hidden border-b border-canvas-line bg-canvas-panel px-2 py-2 shadow-sm lg:h-16 lg:px-4 lg:py-3"
    >
      <div className="flex min-w-0 flex-col gap-2 lg:h-full lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {!compactLayout ? (
            <h1 className="relative z-50 min-w-0 max-w-[min(28rem,35vw)] shrink-0 font-display font-semibold tracking-tight">
              <EncounterTitle
                name={encounterName}
                onEditingChange={setEditingEncounterTitle}
                onRename={onRenameEncounter}
                readOnly={persistenceReadOnly}
              />
            </h1>
          ) : null}
          {!compactLayout ? (
            <EncounterTitleControls
              hasSavedEncounter={hasSavedEncounter}
              onSave={onSaveEncounter}
              readOnly={persistenceReadOnly}
              saveStatus={saveStatus}
              showTitle={false}
            />
          ) : null}
          <CloudStatusIndicator />
          <nav
            aria-label="Tools"
            className="scrollbar-hidden flex min-w-0 flex-1 flex-nowrap items-center gap-2 overflow-x-auto pr-1"
            onClick={(event) => {
              const target = event.target as Element;
              if (!event.currentTarget.contains(target) || target.closest("[data-toolbar-subtools]")) {
                return;
              }
              const button = target.closest("button");
              if (
                !button?.hasAttribute("data-compact-zoom-toggle") &&
                !button?.hasAttribute("data-compact-encounter-toggle")
              ) {
                setCompactZoomOpen(false);
                setCompactEncounterOpen(false);
              }
            }}
          >
            {compactLayout ? (
              <EncounterTitle
                compact
                compactOpen={compactEncounterOpen}
                name={encounterName}
                onCompactToggle={() => {
                  setCompactZoomOpen(false);
                  setCompactEncounterOpen((open) => !open);
                }}
                onRename={onRenameEncounter}
                readOnly={persistenceReadOnly}
              />
            ) : null}
            <LibraryToolbarButton active={libraryOpen} onOpenLibrary={onOpenLibrary} />
            {!dropdownToolMenu ? <span
              aria-orientation="vertical"
              className="mx-1 hidden h-8 w-px shrink-0 self-center bg-canvas-line lg:block"
              role="separator"
            /> : null}
            <ToolMenu dropdown={dropdownToolMenu} compactScroller={toolOptionsHost?.parentElement}
              keepFocusUntilToolClick={inlineTitleActive}
              activeToolId={activeToolId} renderTool={renderTool} onSelect={tool => {
                dispatch(setActiveTool(tool));
                if (tool === "actor") onActorToolSelected();
                setCompactZoomOpen(false);
                setCompactEncounterOpen(false);
              }} />
            {!dropdownToolMenu ? compactZoom : null}
          </nav>
          <MotionPreferenceWarning />
          {compactLayout && dropdownToolMenu ? <div className="ml-auto shrink-0">{compactZoom}</div> : null}
          {compactLayout ? <SettingsButton onClick={onOpenSettings} /> : null}
        </div>
        {!compactLayout ? (
          <div className="ml-auto shrink-0">
            <CanvasZoomControls />
          </div>
        ) : null}
        {compactLayout ? <div
          aria-label="Active tool options"
          className="scrollbar-hidden flex min-h-0 w-full items-center gap-2 overflow-x-auto lg:hidden [&:not(:has([data-toolbar-subtools]))]:hidden"
        >
          {compactEncounterOpen ? <CompactEncounterOptions
            encounterName={encounterName}
            onRename={onRenameEncounter}
            hasSavedEncounter={hasSavedEncounter}
            onSave={onSaveEncounter}
            readOnly={persistenceReadOnly}
            saveStatus={saveStatus}
          /> : null}
          <div ref={setToolOptionsHost} className="contents" />
          <div ref={setZoomOptionsHost} className={dropdownToolMenu ? "contents md:flex md:ml-auto" : "contents"} />
        </div> : null}
      </div>
    </header>
  );
}
