import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '@tests/ui/renderApp';
import { INTERFACE_PREFERENCES_STORAGE_KEY } from '@ui/interface_preferences/InterfacePreferenceProvider';
import { readPreferences } from '@ui/interface_preferences/interfacePreferenceStorage';
import { store } from '@store/store';

function setMode(toolMenu: string) {
  localStorage.setItem(INTERFACE_PREFERENCES_STORAGE_KEY, JSON.stringify({ toolMenu }));
}

afterEach(() => localStorage.removeItem(INTERFACE_PREFERENCES_STORAGE_KEY));

it('defaults missing and invalid preferences to dropdown on small screens', () => {
  expect(readPreferences().toolMenu).toBe('dropdown_small_screen');
  setMode('unknown');
  expect(readPreferences().toolMenu).toBe('dropdown_small_screen');
  renderApp();
  expect(screen.queryByRole('combobox', { name: 'Choose tool' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Actor' })).toBeInTheDocument();
});

it('switches tools through the dropdown and keeps shortcuts, toggle-off, and subtools working', () => {
  setMode('dropdown');
  renderApp();
  const menu = screen.getByRole('combobox', { name: 'Choose tool' });
  fireEvent.change(menu, { target: { value: 'grid' } });
  expect(store.getState().interaction.activeToolId).toBe('grid');
  expect(screen.getByRole('button', { name: 'Grid' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByLabelText('Grid options')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Actor' })).not.toBeInTheDocument();
  fireEvent.keyDown(window, { key: 'a' });
  expect(menu).toHaveValue('actor');
  expect(screen.getByRole('button', { name: 'Small actor size' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Actor' }));
  expect(menu).toHaveValue('select');
});

it.each([
  { width: 600, tool: 'edge', label: 'Edge' },
  { width: 1200, tool: 'grid', label: 'Grid' }
])('reactivates $label after opening the encounter title at $width px', async ({ width, tool, label }) => {
  setMode('dropdown');
  const originalWidth = window.innerWidth;
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  try {
    const user = userEvent.setup();
    renderApp();
    const menu = screen.getByRole('combobox', { name: 'Choose tool' });
    await user.selectOptions(menu, tool);
    const toolButton = screen.getByRole('button', { name: label });
    expect(toolButton).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: /^(edit encounter name|rename encounter)/i }));
    expect(menu).toHaveValue(tool);
    expect(toolButton).toHaveAttribute('aria-pressed', 'false');

    if (width === 1200) {
      const title = screen.getByRole('textbox', { name: 'Encounter name' });
      await user.clear(title);
      await user.type(title, 'Renamed encounter');
    }

    await user.click(toolButton);
    expect(menu).toHaveValue(tool);
    expect(toolButton).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText(`${label} options`)).toBeInTheDocument();
    if (width === 1200) {
      expect(store.getState().encounter.present.name).toBe('Renamed encounter');
    }

    await user.click(toolButton);
    expect(menu).toHaveValue('select');
    expect(screen.getByRole('button', { name: 'Select' })).toHaveAttribute('aria-pressed', 'true');
  } finally {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: originalWidth });
  }
});

it('uses the dropdown only below the compact breakpoint and retains the active tool on resize', () => {
  setMode('dropdown_small_screen');
  const originalWidth = window.innerWidth;
  renderApp();
  try {
    act(() => {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 600 });
      window.dispatchEvent(new Event('resize'));
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Choose tool' }), { target: { value: 'actor' } });
    act(() => {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1200 });
      window.dispatchEvent(new Event('resize'));
    });
    expect(screen.queryByRole('combobox', { name: 'Choose tool' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Actor' })).toHaveAttribute('aria-pressed', 'true');
  } finally {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: originalWidth });
  }
});

it('places compact dropdown Zoom next to Settings and shares subtools at medium widths', () => {
  setMode('dropdown');
  const originalWidth = window.innerWidth;
  function resize(width: number) {
    act(() => {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
      window.dispatchEvent(new Event('resize'));
    });
  }

  try {
    resize(767);
    renderApp();
    fireEvent.change(screen.getByRole('combobox', { name: 'Choose tool' }), { target: { value: 'grid' } });
    const zoom = screen.getByRole('button', { name: 'Zoom controls' });
    const settings = screen.getByRole('button', { name: 'Open settings' });
    const headerButtons = [...screen.getByRole('banner', { name: 'Combat Zone toolbar' }).querySelectorAll<HTMLElement>('button')];
    expect(headerButtons.indexOf(settings)).toBe(headerButtons.indexOf(zoom) + 1);
    fireEvent.click(zoom);
    expect(screen.queryByLabelText('Grid options')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Canvas navigation options')).toBeInTheDocument();

    for (const width of [768, 1023]) {
      resize(width);
      expect(screen.getByLabelText('Grid options')).toBeInTheDocument();
      expect(screen.getByLabelText('Canvas navigation options')).toBeInTheDocument();
    }
    resize(1024);
    expect(screen.getByLabelText('Grid options')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Zoom controls' })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Choose tool' })).toHaveValue('grid');
  } finally {
    resize(originalWidth);
  }
});

function mockToolScroll(width: number) {
  const tools = screen.getByRole('navigation', { name: 'Tools' });
  Object.defineProperties(tools, {
    clientWidth: { configurable: true, value: width },
    scrollWidth: { configurable: true, value: 1600 }
  });
  vi.spyOn(tools, 'getBoundingClientRect').mockReturnValue({ left: 100, right: 100 + width } as DOMRect);
  return tools;
}

it.each([
  { width: 600, destination: 201 },
  { width: 500, destination: 301 },
  { width: 400, destination: 320 },
  { width: 300, destination: 350 }
])('reveals the active group before neighboring tools in a $width px toolbar', ({ width, destination }) => {
  setMode('expanded');
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-reduced-motion: reduce)', addEventListener: vi.fn(), removeEventListener: vi.fn()
  }));
  try {
    renderApp();
    const tools = mockToolScroll(width);
    vi.spyOn(screen.getByRole('button', { name: 'Grid' }), 'getBoundingClientRect')
      .mockReturnValue({ left: 450, right: 500 } as DOMRect);
    vi.spyOn(screen.getByRole('button', { name: 'Zone' }), 'getBoundingClientRect')
      .mockReturnValue({ left: 840, right: 900.25 } as DOMRect);
    vi.spyOn(screen.getByRole('button', { name: 'Background' }), 'getBoundingClientRect')
      .mockReturnValue({ left: 370, right: 430 } as DOMRect);
    const bounds = HTMLElement.prototype.getBoundingClientRect;
    const measure = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.parentElement?.getAttribute('aria-label') === 'Grid options') {
        return { left: 510, right: 820, width: 310 } as DOMRect;
      }
      return bounds.call(this);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Grid' }));
    expect(screen.getByLabelText('Grid options')).toBeInTheDocument();
    expect(tools.scrollLeft).toBe(destination);
    measure.mockRestore();
  } finally {
    vi.unstubAllGlobals();
  }
});

it('reveals the next primary button and resets the separate compact subtool row in Expanded mode', () => {
  setMode('expanded');
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-reduced-motion: reduce)' || query === '(width < 1024px)',
    addEventListener: vi.fn(), removeEventListener: vi.fn()
  }));
  try {
    renderApp();
    const tools = mockToolScroll(300);
    const subtools = screen.getByLabelText('Active tool options');
    subtools.scrollLeft = 120;
    vi.spyOn(screen.getByRole('button', { name: 'Grid' }), 'getBoundingClientRect')
      .mockReturnValue({ left: 320, right: 360 } as DOMRect);
    vi.spyOn(screen.getByRole('button', { name: 'Zone' }), 'getBoundingClientRect')
      .mockReturnValue({ left: 390, right: 435 } as DOMRect);
    vi.spyOn(screen.getByRole('button', { name: 'Background' }), 'getBoundingClientRect')
      .mockReturnValue({ left: 250, right: 300 } as DOMRect);

    fireEvent.click(screen.getByRole('button', { name: 'Grid' }));
    expect(screen.getByLabelText('Grid options')).toBeInTheDocument();
    expect(tools.scrollLeft).toBe(35);
    expect(subtools.scrollLeft).toBe(0);
  } finally {
    vi.unstubAllGlobals();
  }
});


it('reveals the previous tool when the active group and next tool already fit', () => {
  setMode('expanded');
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-reduced-motion: reduce)', addEventListener: vi.fn(), removeEventListener: vi.fn()
  }));
  try {
    renderApp();
    const tools = mockToolScroll(500);
    tools.scrollLeft = 300;
    for (const [tool, left, right] of [['Edge', 60, 125], ['Annotation', 145, 230], ['Actor', 250, 330]] as const) {
      vi.spyOn(screen.getByRole('button', { name: tool }), 'getBoundingClientRect')
        .mockReturnValue({ left, right } as DOMRect);
    }
    fireEvent.click(screen.getByRole('button', { name: 'Annotation' }));
    expect(tools.scrollLeft).toBe(260);
  } finally {
    vi.unstubAllGlobals();
  }
});
