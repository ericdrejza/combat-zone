import { useLayoutEffect, type RefObject } from "react";

/** Size the dialog from intrinsic expression widths before allowing a target row to wrap. */
export function useFitDiceRows(ref: RefObject<HTMLDivElement>) {
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    function fit() {
      if (!dialog || !dialog.clientWidth) return;
      const rows = [...dialog.querySelectorAll<HTMLElement>("[data-dice-fit]")];
      const style = getComputedStyle(dialog);
      const horizontalPadding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
      const borderAndScrollbar = dialog.offsetWidth - dialog.clientWidth;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const requirements = rows.map(row => {
        const expression = row.querySelector<HTMLElement>("[data-dice-expression]");
        // Measure the unwrapped expression even after a row has fallen back.
        if (expression) expression.style.maxWidth = "none";
        let contentWidth = expression?.scrollWidth ?? 0;
        if (row.hasAttribute("data-dice-fit-balanced")) {
          const name = row.querySelector<HTMLElement>(".dice-fit-name");
          if (name) name.style.width = "max-content";
          contentWidth = 2 * Math.max(4 * rem, contentWidth, name?.scrollWidth ?? 0);
          if (name) name.style.width = "";
        }
        const width = contentWidth + Number(row.dataset.diceFit) * rem;
        if (expression) expression.style.maxWidth = "";
        return { row, width };
      });
      const overlay = dialog.parentElement!;
      const overlayStyle = getComputedStyle(overlay);
      const viewportWidth = overlay.clientWidth - parseFloat(overlayStyle.paddingLeft) - parseFloat(overlayStyle.paddingRight);
      const initialWidth = 24 * rem;
      const maxWidth = Math.min(initialWidth * 2, viewportWidth);
      const width = Math.min(maxWidth, Math.max(initialWidth, ...requirements.map(item => item.width + horizontalPadding + borderAndScrollbar)));
      dialog.style.width = `${width}px`;
      const available = dialog.clientWidth - horizontalPadding;
      for (const item of requirements) {
        item.row.toggleAttribute("data-dice-stacked", item.width > available);
      }
    }
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    observer?.observe(dialog);
    if (dialog.parentElement) observer?.observe(dialog.parentElement);
    dialog.querySelectorAll<HTMLElement>("[data-dice-expression]").forEach(element => observer?.observe(element));
    window.addEventListener("resize", fit);
    fit();
    return () => { observer?.disconnect(); window.removeEventListener("resize", fit); };
  });
}
