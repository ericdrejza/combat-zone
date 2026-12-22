import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useEffect } from "react";
import { AudioPlaybackProvider, useAudioPlayback } from "@ui/audio/AudioPlaybackProvider";
import { AUDIO_TRIGGER_EVENT } from "@ui/audio/audioTriggerEvents";
import { Provider } from "react-redux";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { diceEncounter } from "@tests/core/dice/fixtures";
import type { EncounterState } from "@core/encounter/types";
import { evaluateDice } from "@core/dice/evaluate";
import { rollFormulas } from "@core/dice/workerClient";
import { store } from "@store/store";
import { loadEncounterState, undoEncounterChange, redoEncounterChange } from "@store/encounterSlice";
import { setPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import { LogPanel } from "@ui/panels/LogPanel";

vi.mock("@core/dice/workerClient", () => ({ rollFormulas: vi.fn(), rerollDie: vi.fn() }));
const mockRoll = vi.mocked(rollFormulas);
beforeEach(() => {
  setPersistenceWritable(true);
  mockRoll.mockReset();
  mockRoll.mockImplementation(async formulas => formulas.map((formula, index) => evaluateDice(formula, () => index ? .1 : .5)));
});
function setup(message: string, configure: (state: EncounterState) => void = () => {}, withAudio = false) {
  const state = diceEncounter();
  configure(state);
  store.dispatch(loadEncounterState(state));
  render(<Provider store={store}>{withAudio ? <AudioPlaybackProvider><RegisterDamageCue state={state} /><LogPanel /></AudioPlaybackProvider> : <LogPanel />}</Provider>);
  fireEvent.change(screen.getByRole("textbox", { name: "Chat message" }), { target: { value: message } });
  fireEvent.click(screen.getByRole("button", { name: "Send message" }));
}
const present = () => store.getState().encounter.present;
const receipts = () => present().rollApplications.allIds.map(id => present().rollApplications.byId[id]);
const last = () => present().chatMessages.byId[present().chatMessages.allIds.at(-1)!];

it("quickly applies only successful targets and shows the affected actor in the confirmation dialog", async () => {
  setup('@"Goblin Chief"/Slash -> [@Guard, @Scout]');
  const check = within(await screen.findByRole("dialog", { name: "Check result: 16" }));
  fireEvent.click(check.getAllByRole("button", { name: "Success" })[0]);
  fireEvent.click(check.getAllByRole("button", { name: "Failure" })[1]);
  fireEvent.click(check.getByRole("button", { name: "Resolve effect" }));
  const effect = await screen.findByRole("dialog", { name: "Effect result: 11" });
  const apply = within(effect).getByRole("button", { name: "Apply damage" });
  fireEvent.click(apply);
  fireEvent.click(apply);
  const confirmation = within(await screen.findByRole("dialog", { name: "Apply damage" }));
  const skip = confirmation.getByRole("button", { name: "Skip" });
  expect(skip).toHaveFocus();
  expect(confirmation.getAllByRole("checkbox").map(tile => tile.getAttribute("aria-label"))).toEqual(["Guard"]);
  expect(confirmation.queryByRole("button", { name: "Edit amount for Guard" })).not.toBeInTheDocument();
  expect(confirmation.getByRole("status")).toHaveTextContent("Damage applied");
  expect(confirmation.queryByRole("button", { name: "Defer" })).not.toBeInTheDocument();
  fireEvent.click(skip);
  const close = confirmation.getByRole("button", { name: "Close" });
  expect(close).toHaveFocus();
  expect(confirmation.getByRole("progressbar", { name: "Guard health" })).toHaveAttribute("aria-valuenow", "9");
  expect(present().actors.byId.b.hitPoints?.current).toBe(9);
  expect(present().actors.byId.c.hitPoints?.current).toBe(20);
  expect(receipts()).toEqual([expect.objectContaining({ actorId: "b", resultId: last().rolls!.at(-1)!.id, amount: 11, kind: "damage" })]);
  fireEvent.click(close);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  act(() => store.dispatch(undoEncounterChange()));
  expect(receipts()).toHaveLength(0);
  expect(present().actors.byId.b.hitPoints?.current).toBe(20);
  act(() => store.dispatch(redoEncounterChange()));
  expect(receipts()).toHaveLength(1);
  expect(present().actors.byId.b.hitPoints?.current).toBe(9);
});

it("quickly applies separate healing totals in one history step and respects HP limits", async () => {
  setup('@"Goblin Chief"/Slash -> [@Guard, @Scout]', state => {
    Object.assign(state.actors.byId.a.rollables!.byId.slash, { checkFormula: "", effectRollMode: "perTarget", effectKind: "healing" });
  });
  const effect = within(await screen.findByRole("dialog", { name: "Effect results" }));
  fireEvent.click(effect.getByRole("button", { name: "Apply healing" }));
  const confirmation = within(await screen.findByRole("dialog", { name: "Apply healing" }));
  fireEvent.click(confirmation.getByRole("button", { name: "Skip" }));
  expect(confirmation.getByRole("status")).toHaveTextContent("Healing applied");
  expect(present().actors.byId.b.hitPoints?.current).toBe(30);
  expect(present().actors.byId.c.hitPoints?.current).toBe(25);
  expect(receipts().map(({ actorId, amount, resultId }) => [actorId, amount, resultId])).toEqual([
    ["b", 11, last().rolls![0].id], ["c", 5, last().rolls![1].id]
  ]);
  expect(store.getState().encounter.past).toHaveLength(1);
});

it("quickly applies the remaining saved assignment without repeating earlier applications", async () => {
  setup('@"Goblin Chief"/Slash -> [@Guard, @Scout]', state => { state.actors.byId.a.rollables!.byId.slash.checkFormula = ""; });
  const initial = within(await screen.findByRole("dialog", { name: "Effect result: 11" }));
  fireEvent.click(initial.getByRole("button", { name: "Edit damage application" }));
  const editor = within(screen.getByRole("dialog", { name: "Apply damage" }));
  mockRoll.mockImplementationOnce(async formulas => formulas.map(formula => evaluateDice(formula, () => .1)));
  fireEvent.click(editor.getByRole("button", { name: "Reroll amount for Guard" }));
  await waitFor(() => expect(last().rolls).toHaveLength(2));
  const assignment = last().rolls![1];
  fireEvent.click(editor.getByRole("checkbox", { name: "Guard" }));
  fireEvent.click(editor.getByRole("button", { name: "Apply damage" }));
  fireEvent.click(await editor.findByRole("button", { name: "Close" }));
  expect(receipts().map(receipt => receipt.actorId)).toEqual(["c"]);
  fireEvent.click(within(screen.getByRole("group", { name: "Remaining effect application" })).getByRole("button", { name: "Resolve effect" }));
  const effect = within(screen.getByRole("dialog", { name: "Effect results" }));
  fireEvent.click(effect.getByRole("button", { name: "Apply damage" }));
  const confirmation = within(await screen.findByRole("dialog", { name: "Apply damage" }));
  expect(confirmation.getAllByRole("checkbox").map(tile => tile.getAttribute("aria-label"))).toEqual(["Guard"]);
  fireEvent.click(confirmation.getByRole("button", { name: "Skip" }));
  expect(receipts().map(({ actorId, resultId, amount }) => [actorId, resultId, amount])).toEqual([
    ["c", last().rolls![0].id, 11], ["b", assignment.id, 5]
  ]);
  expect(present().actors.byId.c.hitPoints?.current).toBe(9);
  expect(present().actors.byId.b.hitPoints?.current).toBe(15);
});

it("confirms a bounded application immediately when HP cannot change", async () => {
  setup('@"Goblin Chief"/Slash -> @Guard', state => {
    state.actors.byId.a.rollables!.byId.slash.checkFormula = "";
    state.actors.byId.b.hitPoints!.current = 0;
  });
  const effect = within(await screen.findByRole("dialog", { name: "Effect result: 11" }));
  fireEvent.click(effect.getByRole("button", { name: "Apply damage" }));
  const confirmation = within(await screen.findByRole("dialog", { name: "Apply damage" }));
  expect(confirmation.getByRole("button", { name: "Close" })).toHaveFocus();
  expect(confirmation.queryByRole("button", { name: "Skip" })).not.toBeInTheDocument();
  expect(confirmation.getByRole("progressbar", { name: "Guard health" })).toHaveAttribute("aria-valuenow", "0");
  expect(receipts()).toHaveLength(1);
});

it("opens the target editor when quick Apply has no explicit targets", async () => {
  setup('@"Goblin Chief"/Slash', state => { state.actors.byId.a.rollables!.byId.slash.checkFormula = ""; });
  const effect = within(await screen.findByRole("dialog", { name: "Effect result: 11" }));
  fireEvent.click(effect.getByRole("button", { name: "Apply damage" }));
  const editor = within(screen.getByRole("dialog", { name: "Apply damage" }));
  expect(editor.getByRole("checkbox", { name: "Guard" })).not.toBeChecked();
  expect(receipts()).toHaveLength(0);
});

it.each(["STRICT", "ADVISORY"] as const)("respects %s validation when quickly applying damage", async mode => {
  setup('@"Goblin Chief"/Slash -> @Guard', state => {
    state.validationState.mode = mode;
    state.actors.byId.c.hitPoints!.maximum = 0;
    state.actors.byId.a.rollables!.byId.slash.checkFormula = "";
  });
  const effect = within(await screen.findByRole("dialog", { name: "Effect result: 11" }));
  fireEvent.click(effect.getByRole("button", { name: "Apply damage" }));
  if (mode === "STRICT") {
    expect(await effect.findByRole("alert")).toBeInTheDocument();
    expect(receipts()).toHaveLength(0);
    expect(present().actors.byId.b.hitPoints?.current).toBe(20);
    expect(effect.getByRole("button", { name: "Apply damage" })).toBeEnabled();
  } else {
    const confirmation = within(await screen.findByRole("dialog", { name: "Apply damage" }));
    fireEvent.click(confirmation.getByRole("button", { name: "Skip" }));
    expect(receipts()).toHaveLength(1);
    expect(present().actors.byId.b.hitPoints?.current).toBe(9);
  }
});

class FakeAudio extends EventTarget {
  static instances: FakeAudio[] = [];
  currentTime = 0;
  duration = 4;
  loop = false;
  volume = 1;
  pause = vi.fn();
  play = vi.fn(async () => undefined);
  constructor(readonly src: string) { super(); FakeAudio.instances.push(this); }
}

function RegisterDamageCue({ state }: { state: EncounterState }) {
  const playback = useAudioPlayback();
  useEffect(() => {
    const unregister = playback.registerCueSource(state.audioCues.byId.hit, "damage.mp3");
    playback.setAudioGroupSections([{ id: "attack", section: "actor" }]);
    return unregister;
  }, [playback.registerCueSource, playback.setAudioGroupSections, state]);
  return null;
}
function configureAudio(state: EncounterState) {
  state.actors.byId.a.rollables!.byId.slash.checkFormula = "";
  state.audioCueGroups = { allIds: ["attack"], byId: { attack: { id: "attack", name: "Damage", section: "actor", repeat: false } } };
  state.audioCues = { allIds: ["hit"], byId: { hit: { id: "hit", libraryNodeId: "asset", placement: { type: "group", groupId: "attack" }, type: "effect", volume: .5, repeat: false, repeatDelay: { minimumDelaySeconds: 0, maximumDelaySeconds: 0 }, triggers: ["actor_takes_damage"], triggersEnabled: true } } };
  for (const actorId of ["b", "c"]) {
    state.actors.byId[actorId].layoutGroup = "enemy";
    state.actors.byId[actorId].audioGroupIds = ["attack"];
  }
}
afterEach(() => vi.unstubAllGlobals());

it.each([false, true])("animates actors in displayed order and waits for each actor’s audio (custom=%s)", async custom => {
  FakeAudio.instances = [];
  vi.stubGlobal("Audio", FakeAudio);
  const immediate = vi.fn();
  window.addEventListener(AUDIO_TRIGGER_EVENT, immediate);
  try {
    setup('@"Goblin Chief"/Slash -> [@Scout, @Guard]', configureAudio, true);
    const effect = within(await screen.findByRole("dialog", { name: "Effect result: 11" }));
    if (custom) {
      fireEvent.click(effect.getByRole("button", { name: "Edit damage application" }));
      const editor = within(screen.getByRole("dialog", { name: "Apply damage" }));
      fireEvent.click(editor.getByRole("button", { name: "Edit amount for Guard" }));
      fireEvent.change(editor.getByRole("spinbutton", { name: "Amount for Guard" }), { target: { value: "7" } });
      fireEvent.click(editor.getByRole("button", { name: "Apply damage" }));
    } else fireEvent.click(effect.getByRole("button", { name: "Apply damage" }));
    const confirmation = within(await screen.findByRole("dialog", { name: "Apply damage" }));
    const guard = confirmation.getByRole("checkbox", { name: "Guard" });
    const scout = confirmation.getByRole("checkbox", { name: "Scout" });
    const guardBar = confirmation.getByRole("progressbar", { name: "Guard health" });
    const scoutBar = confirmation.getByRole("progressbar", { name: "Scout health" });
    expect(immediate).not.toHaveBeenCalled();
    await waitFor(() => expect(FakeAudio.instances).toHaveLength(1));
    expect(confirmation.getByRole("button", { name: "Skip" })).toHaveFocus();
    expect(guard).toHaveAttribute("aria-current", "true");
    expect(scout).not.toHaveAttribute("aria-current");
    await waitFor(() => expect(guardBar).toHaveAttribute("aria-valuenow", custom ? "13" : "9"), { timeout: 2500 });
    expect(scoutBar).toHaveAttribute("aria-valuenow", "20");
    expect(FakeAudio.instances).toHaveLength(1);
    act(() => FakeAudio.instances[0].dispatchEvent(new Event("ended")));
    await waitFor(() => expect(FakeAudio.instances).toHaveLength(2));
    expect(scout).toHaveAttribute("aria-current", "true");
    act(() => FakeAudio.instances[1].dispatchEvent(new Event("ended")));
    await confirmation.findByRole("button", { name: "Close" }, { timeout: 2500 });
    expect(scoutBar).toHaveAttribute("aria-valuenow", "9");
    expect(scout).not.toHaveAttribute("aria-current");
    expect(receipts()).toHaveLength(2);
  } finally { window.removeEventListener(AUDIO_TRIGGER_EVENT, immediate); }
});

it("skips remaining animations and audio while the current sound finishes", async () => {
  FakeAudio.instances = [];
  vi.stubGlobal("Audio", FakeAudio);
  setup('@"Goblin Chief"/Slash -> [@Guard, @Scout]', configureAudio, true);
  fireEvent.click(within(await screen.findByRole("dialog", { name: "Effect result: 11" })).getByRole("button", { name: "Apply damage" }));
  const confirmation = within(await screen.findByRole("dialog", { name: "Apply damage" }));
  await waitFor(() => expect(FakeAudio.instances).toHaveLength(1));
  fireEvent.click(confirmation.getByRole("button", { name: "Skip" }));
  const close = confirmation.getByRole("button", { name: "Close" });
  expect(close).toHaveFocus();
  expect(confirmation.getByRole("progressbar", { name: "Guard health" })).toHaveAttribute("aria-valuenow", "9");
  expect(confirmation.getByRole("progressbar", { name: "Scout health" })).toHaveAttribute("aria-valuenow", "9");
  expect(FakeAudio.instances[0].pause).not.toHaveBeenCalled();
  await act(async () => FakeAudio.instances[0].dispatchEvent(new Event("ended")));
  expect(FakeAudio.instances).toHaveLength(1);
  fireEvent.click(close);
  expect(receipts()).toHaveLength(2);
});
