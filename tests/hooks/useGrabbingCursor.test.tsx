import { fireEvent, renderHook } from "@testing-library/react";
import { useGrabbingCursor } from "@hooks/useGrabbingCursor";

const hasDragLease = () => document.documentElement.hasAttribute("data-drag-grabbing");

it("keeps the document drag lease until the final consumer stops dragging", () => {
  const first = renderHook(({ active }) => useGrabbingCursor(active), { initialProps: { active: true } });
  const second = renderHook(() => useGrabbingCursor(true));
  expect(hasDragLease()).toBe(true);

  first.rerender({ active: false });
  expect(hasDragLease()).toBe(true);

  second.unmount();
  expect(hasDragLease()).toBe(false);
});

it.each(["pointerUp", "pointerCancel", "mouseUp"] as const)("releases the drag lease on %s", (event) => {
  const view = renderHook(({ active }) => useGrabbingCursor(active), { initialProps: { active: true } });
  expect(hasDragLease()).toBe(true);

  fireEvent[event](document.body);
  expect(hasDragLease()).toBe(false);

  view.rerender({ active: false });
  view.rerender({ active: true });
  expect(hasDragLease()).toBe(true);
  view.unmount();
  expect(hasDragLease()).toBe(false);
});

it("keeps the drag lease when a secondary button is released during a primary drag", () => {
  renderHook(() => useGrabbingCursor(true));
  fireEvent.mouseUp(document.body, { button: 2, buttons: 1 });
  expect(hasDragLease()).toBe(true);

  fireEvent.mouseUp(document.body, { button: 0, buttons: 0 });
  expect(hasDragLease()).toBe(false);
});

it("releases the drag lease when the gesture is cancelled with Escape or the window loses focus", () => {
  const view = renderHook(({ active }) => useGrabbingCursor(active), { initialProps: { active: true } });
  fireEvent.keyDown(document, { key: "Escape" });
  expect(hasDragLease()).toBe(false);

  view.rerender({ active: false });
  view.rerender({ active: true });
  fireEvent.blur(window);
  expect(hasDragLease()).toBe(false);
});
