import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { COMPACT_LAYOUT_QUERY } from "@hooks/useCompactLayout";
import { createZone } from "@entities/zone/zoneMutations";
import { selectEntity, setActiveTool } from "@interaction/interactionState";
import { loadEncounterState } from "@store/encounterSlice";
import { setPersistenceWritable } from "@store/persistenceWriteGuardMiddleware";
import { store } from "@store/store";
import { diceEncounter } from "@tests/core/dice/fixtures";
import { renderApp } from "@tests/ui/renderApp";
import { INTERFACE_PREFERENCES_STORAGE_KEY } from "@ui/interface_preferences/InterfacePreferenceProvider";

beforeEach(() => setPersistenceWritable(true));
afterEach(() => { localStorage.removeItem(INTERFACE_PREFERENCES_STORAGE_KEY); vi.unstubAllGlobals(); setPersistenceWritable(true); });
function shortcut() { fireEvent.keyDown(window, { key: '@', shiftKey: true }); }
function input() { return screen.getByRole('textbox', { name: 'Chat message' }); }

it('opens a collapsed Log and starts a bare mention without adding history', async () => {
  renderApp();
  fireEvent.click(screen.getByRole('button', { name: 'Collapse Log panel' }));
  const before = store.getState().encounter;
  expect(screen.queryByRole('textbox', { name: 'Chat message' })).not.toBeInTheDocument();
  shortcut();
  expect(input()).toHaveValue('@');
  await waitFor(() => expect(input()).toHaveFocus());
  expect(store.getState().encounter).toBe(before);
});

it('opens the inactive Log tab in a collapsed sidebar and references the selected actor', async () => {
  localStorage.setItem(INTERFACE_PREFERENCES_STORAGE_KEY, JSON.stringify({ panelTabMode: true }));
  renderApp();
  act(() => { store.dispatch(loadEncounterState(diceEncounter())); store.dispatch(setActiveTool('select')); store.dispatch(selectEntity({ entityType: 'actor', ids: ['a'] })); });
  fireEvent.click(screen.getByRole('button', { name: 'Collapse left sidebar' }));
  shortcut();
  expect(screen.getByRole('tab', { name: 'Log panel' })).toHaveAttribute('aria-selected', 'true');
  expect(input()).toHaveValue('@"Goblin Chief"');
  await waitFor(() => expect(input()).toHaveFocus());
});

it('preserves a draft while switching back to the Log tab', async () => {
  localStorage.setItem(INTERFACE_PREFERENCES_STORAGE_KEY, JSON.stringify({ panelTabMode: true }));
  renderApp();
  fireEvent.click(screen.getByRole('tab', { name: 'Log panel' }));
  fireEvent.change(input(), { target: { value: 'Hello' } });
  fireEvent.click(screen.getByRole('tab', { name: 'Properties panel' }));
  shortcut();
  expect(input()).toHaveValue('Hello @');
  await waitFor(() => expect(input()).toHaveFocus());
});

it('opens the compact Log drawer', async () => {
  vi.stubGlobal('matchMedia', vi.fn((query: string) => ({ matches: query === COMPACT_LAYOUT_QUERY, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
  renderApp();
  act(() => store.dispatch(loadEncounterState(diceEncounter())));
  shortcut();
  const dialog = screen.getByRole('dialog', { name: 'Log panel' });
  expect(within(dialog).getByRole('textbox', { name: 'Chat message' })).toHaveValue('@');
  fireEvent.click(within(dialog).getByRole('option', { name: 'Guard (Actor)' }));
  expect(input()).toHaveValue('@Guard');
  await waitFor(() => expect(input()).toHaveFocus());
});

it('does not reveal a Log disabled in Settings', () => {
  localStorage.setItem(INTERFACE_PREFERENCES_STORAGE_KEY, JSON.stringify({ panelVisibility: { log: false } }));
  renderApp(); shortcut();
  expect(screen.queryByRole('textbox', { name: 'Chat message' })).not.toBeInTheDocument();
});

it('does not intercept typing in a field or when a dialog is open', () => {
  renderApp();
  input().focus(); shortcut(); expect(input()).toHaveValue('');
  input().blur();
  fireEvent.click(screen.getByRole('button', { name: 'Open settings' }));
  shortcut(); expect(input()).toHaveValue('');
});

it.each([['zone', 'z', '@"Great Hall"'], ['engagement', 'e', '[@Guard, @Scout]']] as const)('references the selected %s', async (kind, id, reference) => {
  renderApp();
  const state = createZone(diceEncounter(), { id: 'z', name: 'Great Hall', polygon: [] });
  state.engagements = { allIds: ['e'], byId: { e: { id: 'e', participantIds: ['b', 'c'], parentZoneId: 'z', layoutOrientation: 'LEFT_RIGHT', layoutStrategy: 'FLEX' } } };
  act(() => { store.dispatch(loadEncounterState(state)); store.dispatch(setActiveTool('select')); store.dispatch(selectEntity({ entityType: kind, ids: [id] })); });
  shortcut();
  expect(input()).toHaveValue(reference);
  await waitFor(() => expect(input()).toHaveFocus());
});

it('preserves the selected actor identity among duplicate names when sending', () => {
  renderApp();
  const state = diceEncounter(); state.actors.byId.c.name = 'Guard';
  act(() => { store.dispatch(loadEncounterState(state)); store.dispatch(setActiveTool('select')); store.dispatch(selectEntity({ entityType: 'actor', ids: ['c'] })); });
  shortcut(); expect(input()).toHaveValue('@Guard');
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
  const messages = store.getState().encounter.present.chatMessages;
  expect(messages.byId[messages.allIds[0]].references?.[0].entityId).toBe('c');
});
