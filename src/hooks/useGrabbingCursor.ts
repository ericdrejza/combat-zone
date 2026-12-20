import { useLayoutEffect } from "react";

type CursorLease = { count: number; dispose: () => void };
const leases = new WeakMap<Document, CursorLease>();

function acquireCursor(owner: Document): CursorLease {
  const existing = leases.get(owner);
  if (existing) {
    existing.count++;
    return existing;
  }

  // Keep the override on every possible hit target for the entire gesture.
  // Hover and pointer-over updates can arrive after the cursor hit test.
  owner.documentElement.setAttribute("data-drag-grabbing", "");
  const lease = {
    count: 1,
    dispose() {
      owner.documentElement.removeAttribute("data-drag-grabbing");
      leases.delete(owner);
    }
  };
  leases.set(owner, lease);
  return lease;
}

/** Keep grab feedback across descendants and portals until the pointer is released. */
export function useGrabbingCursor(active: boolean, ownerDocument: Document = document): void {
  useLayoutEffect(() => {
    if (!active) return;
    const lease = acquireCursor(ownerDocument);
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      if (--lease.count === 0) lease.dispose();
      ownerDocument.removeEventListener("pointerup", releasePointer, true);
      ownerDocument.removeEventListener("pointercancel", release, true);
      ownerDocument.removeEventListener("mouseup", releasePointer, true);
      ownerDocument.removeEventListener("keydown", cancel, true);
      ownerDocument.defaultView?.removeEventListener("blur", release);
    };
    // A secondary click can edit movement pivots during a primary drag.
    const releasePointer = (event: MouseEvent) => { if (!(event.buttons & 1)) release(); };
    const cancel = (event: KeyboardEvent) => { if (event.key === "Escape") release(); };
    ownerDocument.addEventListener("pointerup", releasePointer, true);
    ownerDocument.addEventListener("pointercancel", release, true);
    ownerDocument.addEventListener("mouseup", releasePointer, true);
    ownerDocument.addEventListener("keydown", cancel, true);
    ownerDocument.defaultView?.addEventListener("blur", release);
    return release;
  }, [active, ownerDocument]);
}
