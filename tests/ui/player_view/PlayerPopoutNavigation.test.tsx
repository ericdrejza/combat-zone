import { act, fireEvent, screen, within } from '@testing-library/react';
import { renderApp, mockCanvasBounds } from '@tests/ui/renderApp';
import { CANVAS_PREFERENCES_KEY } from '@ui/canvas_preferences/canvasPreferenceStorage';
import { INTERFACE_PREFERENCES_STORAGE_KEY } from '@ui/interface_preferences/InterfacePreferenceProvider';
import { mockPopup, playerToggle } from './playerViewTestHelpers';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.removeItem(CANVAS_PREFERENCES_KEY);
  localStorage.removeItem(INTERFACE_PREFERENCES_STORAGE_KEY);
  document.querySelectorAll('iframe').forEach(frame => frame.remove());
});

function viewBox(root: HTMLElement) {
  return within(root).getByRole('img', { name: 'Player encounter view' }).getAttribute('viewBox');
}

it('uses saved Full framing on startup and keeps preview changes in the session', () => {
  localStorage.setItem(CANVAS_PREFERENCES_KEY, JSON.stringify({ playerAspectRatio: 'full' }));
  const { popup } = mockPopup();
  Object.defineProperties(popup, { innerWidth: { value: 600 }, innerHeight: { value: 800 } });
  renderApp();
  fireEvent.click(playerToggle('Toggle player window'));
  fireEvent.click(playerToggle('Toggle player preview'));
  const preview = screen.getByRole('region', { name: 'Player preview' });
  const output = popup.document.getElementById('player-root')!;
  const ratio = within(preview).getByRole('combobox', { name: 'Player aspect ratio' });
  expect(ratio).toHaveValue('full');
  expect(viewBox(preview)).toBe('0 0 810 1080');
  expect(viewBox(output)).toBe(viewBox(preview));
  fireEvent.change(ratio, { target: { value: 'custom' } });
  expect(viewBox(preview)).toBe('0 0 810 1080');
  fireEvent.change(ratio, { target: { value: '4:3' } });
  expect(viewBox(preview)).toBe('0 0 1440 1080');
  expect(viewBox(output)).toBe(viewBox(preview));
  expect(JSON.parse(localStorage.getItem(CANVAS_PREFERENCES_KEY)!).playerAspectRatio).toBe('full');
});

it('measures the projection below the header until Full can mirror the popout', () => {
  const { popup } = mockPopup();
  renderApp();
  fireEvent.click(playerToggle('Toggle player preview'));
  const preview = screen.getByRole('region', { name: 'Player preview' });
  mockCanvasBounds(within(preview).getByLabelText('Player preview viewport'), { width: 640, height: 480 });
  fireEvent.change(within(preview).getByRole('combobox', { name: 'Player aspect ratio' }), { target: { value: 'full' } });
  expect(viewBox(preview)).toBe('0 0 1440 1080');

  Object.defineProperties(popup, { innerWidth: { value: 600, configurable: true }, innerHeight: { value: 800, configurable: true } });
  fireEvent.click(playerToggle('Toggle player window'));
  const output = popup.document.getElementById('player-root')!;
  expect(viewBox(preview)).toBe('0 0 810 1080');
  expect(viewBox(output)).toBe(viewBox(preview));

  Object.defineProperty(popup, 'innerWidth', { value: 1200, configurable: true });
  act(() => popup.dispatchEvent(new Event('resize')));
  expect(viewBox(preview)).toBe('0 0 1620 1080');
  expect(viewBox(output)).toBe(viewBox(preview));
  fireEvent.click(playerToggle('Toggle player window'));
  expect(viewBox(preview)).toBe('0 0 1440 1080');
});

it('isolates popout controls and allows right-drag only while independent', () => {
  localStorage.setItem(INTERFACE_PREFERENCES_STORAGE_KEY, JSON.stringify({ panWithRightClickDrag: false }));
  const { popup } = mockPopup();
  renderApp();
  fireEvent.click(playerToggle('Toggle player window'));
  fireEvent.click(playerToggle('Toggle player preview'));
  const output = popup.document.getElementById('player-root')!;
  const viewport = within(output).getByLabelText('Player viewport');
  mockCanvasBounds(viewport, { width: 800, height: 450 });
  const projectedRegion = () => viewport.querySelector('svg svg')?.getAttribute('viewBox');
  const drag = () => {
    fireEvent.pointerDown(viewport, { pointerId: 1, pointerType: 'mouse', button: 2, clientX: 350, clientY: 200 });
    fireEvent.pointerMove(viewport, { pointerId: 1, pointerType: 'mouse', clientX: 300, clientY: 150 });
    fireEvent.pointerUp(viewport, { pointerId: 1 });
  };
  const followed = projectedRegion();
  drag();
  expect(projectedRegion()).toBe(followed);
  expect(within(output).queryByRole('button', { name: 'Expand canvas navigation' })).not.toBeInTheDocument();

  fireEvent.click(playerToggle('Follow GM view'));
  fireEvent.click(within(output).getByRole('button', { name: 'Expand canvas navigation' }));
  fireEvent.click(within(output).getByRole('button', { name: 'Zoom in' }));
  const independent = projectedRegion();
  drag();
  expect(projectedRegion()).not.toBe(independent);
  fireEvent.click(within(output).getByRole('button', { name: 'More zoom options' }));
  const menu = within(popup.document.body).getByRole('toolbar', { name: 'Extended zoom options' });
  expect(within(menu).getByRole('button', { name: 'Zoom to fit width' })).toBeEnabled();
  expect(within(menu).queryByRole('button', { name: /follow gm|toggle player/i })).not.toBeInTheDocument();

  fireEvent.pointerDown(viewport);
  expect(within(popup.document.body).queryByRole('toolbar', { name: 'Extended zoom options' })).not.toBeInTheDocument();
  expect(playerToggle('Follow GM view')).toHaveAttribute('aria-pressed', 'false');
});
