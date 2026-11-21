import { fireEvent, screen, within } from '@testing-library/react';

export function playerToggle(name: 'Toggle player window' | 'Toggle player preview' | 'Follow GM view') {
  const expand = screen.queryByRole('button', { name: 'Expand canvas navigation' });
  if (expand) fireEvent.click(expand);
  if (!screen.queryByRole('toolbar', { name: 'Extended zoom options' })) {
    fireEvent.click(screen.getByRole('button', { name: 'More zoom options' }));
  }
  return within(screen.getByRole('toolbar', { name: 'Extended zoom options' })).getByRole('button', { name });
}

export function mockPopup() {
  const frame = document.createElement('iframe'); document.body.append(frame);
  const popup = frame.contentWindow!;
  Object.defineProperty(popup, 'PointerEvent', { value: window.PointerEvent });
  const close = vi.spyOn(popup, 'close').mockImplementation(() => {});
  const open = vi.spyOn(window, 'open').mockReturnValue(popup);
  return { popup, close, open };
}
