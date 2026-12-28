import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { beforeEach, expect, it, vi } from "vitest";
import { store } from "@store/store";
import { appendEncounterLogEntry, resetEncounterLog, toggleSystemLogs } from "@store/encounterLogSlice";
import { createEncounterActionRecord } from "@core/history/createEncounterActionRecord";
import { createCommittedEncounterLogEntry } from "@core/logging/formatEncounterLogEntry";
import { loadEncounterState, sendChatMessage } from "@store/encounterSlice";
import { setPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import { setActiveTool } from "@interaction/interactionState";
import { scopedReferenceEncounter } from "@tests/core/dice/fixtures";
import { snapshotReferences } from "@core/dice/referenceSnapshots";
import { LogPanel } from "@ui/panels/LogPanel";
import { TARGET_PREVIEW_EVENT } from "@ui/dice/MentionSuggestions";
import { CanvasViewportContext, type CanvasViewportValue } from "@ui/canvas/CanvasViewportContext";

beforeEach(() => setPersistenceWritable(true));
function setup({ published = false, duplicate = false } = {}) {
  const state = scopedReferenceEncounter();
  state.zones.byId.z1.polygon = [{ x: 100, y: 100 }, { x: 300, y: 100 }, { x: 300, y: 300 }, { x: 100, y: 300 }];
  if (duplicate) state.actors.byId.c.name = 'Guard';
  store.dispatch(loadEncounterState(state)); store.dispatch(setActiveTool('select'));
  if (published) {
    const message = '@Guard @Zone1';
    store.dispatch(sendChatMessage({ id: 'published', timestamp: 1, sender: { id: 'gm', name: 'GM', color: null }, message,
      references: snapshotReferences(state, message, { source: 'c' }) }));
  }
  const viewport: CanvasViewportValue = {
    zoom: 2, viewportSize: { width: 800, height: 600 }, getViewportSize: () => ({ width: 800, height: 600 }),
    panEnabled: true, stopPanAnimation: vi.fn(), pan: vi.fn(), panToPoint: vi.fn(), registerViewport: vi.fn(),
    zoomIn: vi.fn(), zoomOut: vi.fn(), resetZoom: vi.fn(), beginTemporaryMaxZoom: () => () => {},
    setZoomAtPoint: vi.fn(), zoomByWheelAtPoint: vi.fn(), zoomToFit: vi.fn(), zoomToFitHeight: vi.fn(), zoomToFitWidth: vi.fn()
  };
  render(<Provider store={store}><CanvasViewportContext.Provider value={viewport}><LogPanel /></CanvasViewportContext.Provider></Provider>);
  return { input: screen.getByRole('textbox', { name: 'Chat message' }) as HTMLTextAreaElement, viewport };
}
function enter(input: HTMLTextAreaElement, text: string, caret = text.length) {
  fireEvent.change(input, { target: { value: text } });
  input.focus(); input.setSelectionRange(caret, caret); fireEvent.select(input);
}

it('renders resolved actor, zone and faction references with the same hover and navigation behavior as sent cards', () => {
  const { input, viewport } = setup();
  enter(input, '@Guard @Zone1 @heroes @Missing', 0);
  const actor = screen.getByRole('button', { name: '@Guard' });
  const zone = screen.getByRole('button', { name: '@Zone1' });
  const faction = screen.getByRole('button', { name: '@heroes' });
  expect(screen.queryByRole('button', { name: '@Missing' })).not.toBeInTheDocument();
  const listener = vi.fn(); window.addEventListener(TARGET_PREVIEW_EVENT, listener);
  try {
    fireEvent.mouseEnter(actor); expect(listener.mock.calls.at(-1)![0].detail).toEqual(['b']);
    fireEvent.mouseLeave(actor); expect(listener.mock.calls.at(-1)![0].detail).toEqual([]);
    fireEvent.mouseEnter(faction); expect(listener.mock.calls.at(-1)![0].detail).toEqual(['a', 'c', 'd']);
    fireEvent.click(zone); expect(store.getState().interaction.selection.selectedIds).toEqual(['z1']);
    expect(viewport.panToPoint).not.toHaveBeenCalled();
    fireEvent.doubleClick(zone); expect(viewport.panToPoint).toHaveBeenCalledWith({ x: 200, y: 200 }, { animate: true });
    expect(input).toHaveValue('@Guard @Zone1 @heroes @Missing');
  } finally { window.removeEventListener(TARGET_PREVIEW_EVENT, listener); }
});

it('leaves ambiguous draft references plain while rendering other valid references', () => {
  const { input } = setup({ duplicate: true });
  enter(input, '@Guard @"Goblin Chief" @Missing');
  expect(screen.queryByRole('button', { name: '@Guard' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: '@"Goblin Chief"' })).toBeInTheDocument();
});

it('styles valid scoped list items before the closing bracket or the next valid name', () => {
  const { input } = setup();
  enter(input, '@Zone1.[heroes, enemies].["Hero Two", Missing, Guard, "Unfinished', 0);
  expect(screen.getByRole('button', { name: '"Hero Two"' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Guard' }));
  expect(store.getState().interaction.selection.selectedIds).toEqual(['b']);
  expect(screen.queryByRole('button', { name: /Missing|Unfinished/ })).not.toBeInTheDocument();
  expect(input).toHaveValue('@Zone1.[heroes, enemies].["Hero Two", Missing, Guard, "Unfinished');
});

it('styles an explicitly chosen ambiguous list item while the list is still open', () => {
  const { input } = setup({ duplicate: true });
  enter(input, '@[Guard');
  expect(screen.queryByRole('button', { name: 'Guard' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('option', { name: /Guard.*Zone2/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Guard' }));
  expect(store.getState().interaction.selection.selectedIds).toEqual(['c']);
  expect(input).toHaveValue('@[Guard');
});

it('fills a partial reference at the draft caret using a sent actor identity, even with duplicate names', async () => {
  const user = userEvent.setup(); const { input } = setup({ published: true, duplicate: true });
  enter(input, 'Hello @Nope, welcome', 11);
  const actor = within(screen.getByRole('list', { name: 'Encounter log' })).getByRole('button', { name: '@Guard' });
  await user.click(actor);
  await waitFor(() => expect(input).toHaveValue('Hello @Guard, welcome'));
  await waitFor(() => expect(input).toHaveFocus());
  expect(input.selectionStart).toBe('Hello @Guard'.length);
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
  const messages = store.getState().encounter.present.chatMessages;
  expect(messages.byId[messages.allIds.at(-1)!].references?.[0].entityId).toBe('c');
});

it('fills a pending reference using another reference in the same draft', async () => {
  const user = userEvent.setup(); const { input } = setup(); enter(input, '@Guard and @Sc');
  await user.click(screen.getByRole('button', { name: '@Guard' }));
  await waitFor(() => expect(input).toHaveValue('@Guard and @Guard'));
  await waitFor(() => expect(input).toHaveFocus());
  expect(store.getState().interaction.selection.selectedIds).toEqual(['b']);
});

it('fills a bare reference with a sent Zone but does not replace a complete reference', () => {
  const { input } = setup({ published: true });
  enter(input, '@');
  const log = within(screen.getByRole('list', { name: 'Encounter log' }));
  fireEvent.click(log.getByRole('button', { name: '@Zone1' }));
  expect(input).toHaveValue('@Zone1');
  fireEvent.click(log.getByRole('button', { name: '@Guard' }));
  expect(input).toHaveValue('@Zone1');
  expect(store.getState().interaction.selection.selectedIds).toEqual(['b']);
});

it('selects a faction without filling an unfinished named reference', () => {
  const { input } = setup(); enter(input, '@heroes and @Gu');
  fireEvent.click(screen.getByRole('button', { name: '@heroes' }));
  expect(input).toHaveValue('@heroes and @Gu');
  expect(store.getState().interaction.selection.selectedIds).toEqual(['a', 'c', 'd']);
});

it('uses a system log reference to fill a draft and select its exact entity', async () => {
  const user = userEvent.setup();
  const { input } = setup({ duplicate: true });
  act(() => {
    store.dispatch(resetEncounterLog());
    if (!store.getState().encounterLog.showSystemLogs) store.dispatch(toggleSystemLogs());
    const state = store.getState().encounter.present;
    store.dispatch(appendEncounterLogEntry(createCommittedEncounterLogEntry(createEncounterActionRecord('actor.editRollables', { actorId: 'c' }), { before: state, after: state })));
  });
  enter(input, 'Hello @Gu');
  await user.click(within(screen.getByRole('list', { name: 'Encounter log' })).getByRole('button', { name: '@Guard' }));
  await waitFor(() => expect(input).toHaveValue('Hello @Guard'));
  expect(store.getState().interaction.selection.selectedIds).toEqual(['c']);
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
  const messages = store.getState().encounter.present.chatMessages;
  expect(messages.byId[messages.allIds.at(-1)!].references?.[0].entityId).toBe('c');
});
