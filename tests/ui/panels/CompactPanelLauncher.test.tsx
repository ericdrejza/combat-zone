import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";

import { CompactPanelLauncher } from "@ui/panels/CompactPanelLauncher";
import { TouchTooltipProvider } from "@ui/toolbar/TouchTooltip";

describe("CompactPanelLauncher", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("opens and closes the selected panel on a short tap", () => {
    const onDrawerChange = vi.fn();
    render(
      <CompactPanelLauncher
        onDrawerChange={onDrawerChange}
        renderPanelContent={(panel) => <p>{panel.title} content</p>}
      />
    );

    const launcher = screen.getByRole("button", { name: "Library panel" });
    fireEvent.click(launcher);

    expect(screen.getByRole("dialog", { name: "Library panel" })).toBeInTheDocument();
    expect(screen.getByText("Library content")).toBeInTheDocument();
    expect(onDrawerChange).toHaveBeenCalledWith(true);

    fireEvent.click(launcher);
    expect(screen.queryByRole("dialog", { name: "Library panel" })).not.toBeInTheDocument();
    expect(onDrawerChange).toHaveBeenLastCalledWith(false);
  });

  it("closes the panel when a pointer starts outside the drawer", () => {
    const onDrawerChange = vi.fn();
    render(
      <CompactPanelLauncher
        onDrawerChange={onDrawerChange}
        renderPanelContent={(panel) => <p>{panel.title} content</p>}
      />
    );
    const launcher = screen.getByRole("button", { name: "Library panel" });
    fireEvent.click(launcher);

    expect(screen.getByRole("dialog", { name: "Library panel" })).toBeInTheDocument();
    fireEvent.pointerDown(screen.getByRole("button", {
      name: "Close panel drawer"
    }), { pointerId: 8, button: 0 });

    expect(screen.queryByRole("dialog", { name: "Library panel" })).not.toBeInTheDocument();
    expect(onDrawerChange).toHaveBeenLastCalledWith(false);
  });

  it("keeps the vertical panel menu open after a hold and selects a tapped item", () => {
    vi.useFakeTimers();
    const onPanelChange = vi.fn();
    render(<CompactPanelLauncher onPanelChange={onPanelChange} />);
    const launcher = screen.getByRole("button", { name: "Library panel" });

    fireEvent.pointerDown(launcher, { pointerId: 3, button: 0 });
    act(() => vi.advanceTimersByTime(500));
    expect(screen.getByRole("menu", { name: "Choose panel" })).toBeInTheDocument();

    fireEvent.pointerUp(window, {
      pointerId: 3,
      clientX: 10,
      clientY: 120
    });

    expect(screen.getByRole("menu", { name: "Choose panel" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("menuitem", { name: "Properties" }));

    expect(onPanelChange).toHaveBeenCalledWith("properties");
    expect(screen.queryByRole("menu", { name: "Choose panel" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Properties panel" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("dismisses the panel chooser when tapping outside it", () => {
    vi.useFakeTimers();
    render(<CompactPanelLauncher />);
    const launcher = screen.getByRole("button", { name: "Library panel" });

    fireEvent.pointerDown(launcher, { pointerId: 9, button: 0 });
    act(() => vi.advanceTimersByTime(500));
    fireEvent.pointerUp(window, { pointerId: 9 });
    expect(screen.getByRole("menu", { name: "Choose panel" })).toBeInTheDocument();

    fireEvent.pointerDown(screen.getByRole("button", {
      name: "Dismiss panel chooser"
    }), { pointerId: 10, button: 0 });

    expect(screen.queryByRole("menu", { name: "Choose panel" })).not.toBeInTheDocument();
  });

  it("keeps an open panel mounted while choosing a new panel", () => {
    vi.useFakeTimers();
    render(
      <CompactPanelLauncher
        renderPanelContent={(panel) => <p>{panel.title} content</p>}
      />
    );
    const launcher = screen.getByRole("button", { name: "Library panel" });
    fireEvent.click(launcher);
    const openPanel = screen.getByRole("dialog", { name: "Library panel" });

    fireEvent.pointerDown(launcher, { pointerId: 12, button: 0 });
    act(() => vi.advanceTimersByTime(500));
    fireEvent.pointerUp(window, { pointerId: 12 });

    expect(screen.getByRole("menu", { name: "Choose panel" })).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Library panel" })).toBe(openPanel);
    fireEvent.click(screen.getByRole("menuitem", { name: "Properties" }));

    expect(screen.queryByRole("menu", { name: "Choose panel" })).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Properties panel" })).toBe(openPanel);
    expect(screen.getByText("Properties content")).toBeInTheDocument();
  });

  it("shows the chevrons when their actions are available and collapses the menu independently", () => {
    render(<CompactPanelLauncher />);
    const launcher = screen.getByRole("button", { name: "Library panel" });
    expect(screen.queryByRole("button", { name: "Expand panel menu" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Collapse panel menu" })).not.toBeInTheDocument();

    fireEvent.click(launcher);
    fireEvent.click(screen.getByRole("button", { name: "Expand panel menu" }));
    expect(screen.queryByRole("button", { name: "Expand panel menu" })).not.toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Library" })).toHaveFocus();

    fireEvent.click(screen.getByRole("button", { name: "Collapse panel menu" }));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Library panel" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Expand panel menu" })).toBeInTheDocument();

    fireEvent.click(launcher);
    expect(screen.queryByRole("button", { name: "Expand panel menu" })).not.toBeInTheDocument();
  });

  it.each([true, false])("tracks touch selection with drawer initially open = %s", (open) => {
    vi.useFakeTimers();
    const onPanelChange = vi.fn();
    render(
      <TouchTooltipProvider>
        <CompactPanelLauncher onPanelChange={onPanelChange} />
      </TouchTooltipProvider>
    );

    const launcher = screen.getByRole("button", { name: "Library panel" });
    if (open) fireEvent.click(launcher);
    const launchTouch = { pointerId: 1, pointerType: "touch", button: 0 };
    fireEvent.pointerDown(launcher, launchTouch);
    act(() => vi.advanceTimersByTime(500));
    fireEvent.pointerUp(launcher, launchTouch);
    // A mobile browser can omit the compatibility click after a long press.
    expect(onPanelChange).not.toHaveBeenCalled();
    expect(Boolean(screen.queryByRole("dialog"))).toBe(open);

    const menu = screen.getByRole("menu", { name: "Choose panel" });
    const library = within(menu).getByRole("menuitem", { name: "Library" });
    const initiative = within(menu).getByRole("menuitem", { name: "Initiative" });
    const properties = within(menu).getByRole("menuitem", { name: "Properties" });
    expect(within(menu).getByText("Library")).toBeInTheDocument();
    fireEvent.pointerEnter(properties);
    expect(within(menu).queryByText("Properties")).not.toBeInTheDocument();

    // Touch capture keeps events on Properties while hit-testing sees other icons.
    const hit = vi.fn();
    const documentWithHitTest = menu.ownerDocument;
    const previousHitTest = Object.getOwnPropertyDescriptor(documentWithHitTest, "elementFromPoint");
    Object.defineProperty(documentWithHitTest, "elementFromPoint", { configurable: true, value: hit });
    try {
      const swipeTouch = { pointerId: 2, pointerType: "touch", button: 0 };
      fireEvent.pointerDown(properties, swipeTouch);
      expect(onPanelChange).toHaveBeenLastCalledWith("properties");
      expect(within(menu).getByText("Properties")).toBeInTheDocument();
      expect(within(menu).queryByText("Library")).not.toBeInTheDocument();
      if (open) expect(screen.getByRole("dialog", { name: "Properties panel" })).toBeInTheDocument();

      hit.mockReturnValue(initiative.querySelector("svg"));
      fireEvent.pointerMove(properties, { ...swipeTouch, clientY: 180 });
      expect(onPanelChange).toHaveBeenLastCalledWith("initiative");
      expect(within(menu).getByText("Initiative")).toBeInTheDocument();
      expect(within(menu).queryByText("Properties")).not.toBeInTheDocument();
      if (open) expect(screen.getByRole("dialog", { name: "Initiative panel" })).toBeInTheDocument();

      hit.mockReturnValue(library);
      fireEvent.pointerMove(properties, { ...swipeTouch, clientY: 60 });
      expect(onPanelChange).toHaveBeenLastCalledWith("library");
      expect(within(menu).getByText("Library")).toBeInTheDocument();
      expect(within(menu).queryByText("Initiative")).not.toBeInTheDocument();
      if (open) expect(screen.getByRole("dialog", { name: "Library panel" })).toBeInTheDocument();

      hit.mockReturnValue(null);
      fireEvent.pointerMove(properties, swipeTouch);
      fireEvent.pointerUp(properties, swipeTouch);
      fireEvent.click(properties, { detail: 1 });
      expect(onPanelChange.mock.calls).toEqual([["properties"], ["initiative"], ["library"]]);
      expect(screen.getByRole("menu", { name: "Choose panel" })).toBe(menu);
      expect(Boolean(screen.queryByRole("dialog"))).toBe(open);

      const tapTouch = { pointerId: 3, pointerType: "touch", button: 0 };
      fireEvent.pointerDown(initiative, tapTouch);
      fireEvent.pointerUp(initiative, tapTouch);
      fireEvent.click(initiative, { detail: 1 });
      expect(onPanelChange).toHaveBeenLastCalledWith("initiative");
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Initiative panel" })).toBeInTheDocument();
    } finally {
      if (previousHitTest) {
        Object.defineProperty(documentWithHitTest, "elementFromPoint", previousHitTest);
      } else {
        Reflect.deleteProperty(documentWithHitTest, "elementFromPoint");
      }
    }
  });

  it("supports wrapped keyboard navigation and escape", async () => {
    const user = userEvent.setup();
    render(<CompactPanelLauncher />);
    const launcher = screen.getByRole("button", { name: "Library panel" });
    fireEvent.keyDown(launcher, { key: "ArrowUp" });

    const menu = screen.getByRole("menu", { name: "Choose panel" });
    expect(menu).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Library" })).toHaveFocus();

    fireEvent.keyDown(menu, { key: "ArrowUp" });
    const log = screen.getByRole("menuitem", { name: "Log" });
    expect(log).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "Log panel" })).toHaveFocus();
    fireEvent.keyDown(launcher, { key: "ArrowUp" });
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(screen.queryByRole("menu", { name: "Choose panel" })).not.toBeInTheDocument();
  });
});
