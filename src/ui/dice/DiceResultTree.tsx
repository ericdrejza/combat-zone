import { DiceFaceImage } from "./DiceFaceImage";
import type { DiceNode } from "@core/dice/types";
import { RefreshCw, Undo2 } from "lucide-react";
import { TouchTooltip } from "@ui/toolbar/TouchTooltip";
import { canRestoreDieFace } from "@core/dice/individualReroll";

export type DieRerollHandler = { canReroll: (node: DiceNode) => boolean; reroll: (node: DiceNode, restoreIndex?: number) => void };

function FaceValue({ face, sides, fate, image }: { face: number; sides: number; fate: boolean; image: boolean }) {
  return image ? <DiceFaceImage face={face} sides={sides} /> : <>{fate && face > 0 ? `+${face}` : face}</>;
}

/** Historical manual rerolls remain adjacent to the active face, outside the calculation tree. */
function PreviousFaces({ node, image, onReroll, afterActive = false }: { node: DiceNode; image: boolean; onReroll?: DieRerollHandler; afterActive?: boolean }) {
  const activeIndex = node.activeFaceIndex ?? node.priorFaces?.length ?? 0;
  return <>{node.priorFaces?.map(({ face, sides }, index) => {
    if (afterActive ? index < activeIndex : index >= activeIndex) return null;
    const title = `${node.type === "fateroll" ? "Fate" : `d${sides}`}: ${face}, rerolled`;
    const classes = `relative inline-flex items-center justify-center rounded border border-canvas-line px-1.5 py-0.5 text-canvas-muted ${image ? "min-h-9 min-w-9 bg-canvas-surface" : ""}`;
    const content = <>
      <FaceValue face={face} sides={sides} fate={node.type === "fateroll"} image={image} />
      <span className="sr-only"> rerolled</span>
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top_right,transparent_48%,currentColor_49%,currentColor_51%,transparent_52%)]" />
    </>;
    return onReroll && canRestoreDieFace(node, index) ? <TouchTooltip key={index} label={`${title} · click to restore`}>
      <button type="button" title={`${title} · click to restore`} aria-label={`${title} · click to restore`} className={`${classes} group cursor-pointer opacity-60 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canvas-ink`} onClick={() => onReroll.reroll(node, index)}>
        {content}
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-[inherit] bg-canvas-panel text-canvas-ink opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"><Undo2 className="h-4 w-4" /></span>
      </button>
    </TouchTooltip> : <span key={index} title={title} className={`${classes} opacity-60`}>{content}</span>;
  })}</>;
}

/** Render the normalized tree, preserving group drops and arithmetic instead of flattening away meaning. */
export function DiceResultTree({ node, image = false, root = true, onReroll }: { node: DiceNode; image?: boolean; root?: boolean; onReroll?: DieRerollHandler }) {
  const face = node.face;
  const controls = onReroll?.canReroll(node) ? onReroll : undefined;
  const isFunction = node.type === "mathfunction";
  const showParentheses = isFunction || !root;
  const state = node.dropped ? "dropped" : node.rerolled && !node.valid ? "rerolled" : "kept";
  const extreme = node.critical ?? (face !== undefined ? node.type === "fateroll" ? face === -1 ? "failure" : face === 1 ? "success" : null : face === 1 ? "failure" : face === node.sides ? "success" : null : null);
  const style = extreme === "success" ? "border-green-600 text-green-700 dark:text-green-400" : extreme === "failure" ? "border-red-600 text-red-700 dark:text-red-400" : "border-canvas-line";
  const title = `${node.type === "fateroll" ? "Fate" : `d${node.sides}`}: ${face}, ${state}${extreme ? `, ${extreme}` : ""}`;
  const faceClass = `inline-flex items-center gap-1 rounded border px-1.5 py-0.5 ${style} ${image ? "min-h-9 min-w-9 justify-center bg-canvas-surface" : ""} ${!node.valid ? "line-through" : ""}`;
  const faceContent = <>{face !== undefined ? <FaceValue face={face} sides={node.sides ?? 6} fate={node.type === "fateroll"} image={image} /> : null}<span className="sr-only"> {state}{extreme ? `, ${extreme}` : ""}</span>{node.exploded ? <span aria-label="Exploded">!</span> : null}{node.matched ? <span>match</span> : null}{node.capped ? <span>cap</span> : null}</>;
  return <span className={`inline-flex max-w-full flex-wrap items-center gap-1 ${!node.valid ? "opacity-50" : ""}`}>
    {node.parameters?.count ? <span>count=<DiceResultTree node={node.parameters.count} image={image} onReroll={onReroll} /></span> : null}
    {node.parameters?.sides ? <span>sides=<DiceResultTree node={node.parameters.sides} image={image} onReroll={onReroll} /></span> : null}
    {node.label ? <span className="break-words">{node.label}:</span> : null}
    {face !== undefined && !node.children ? <><PreviousFaces node={node} image={image} onReroll={controls} />{controls ? <TouchTooltip label={`${title} · click to reroll`}>
      <button type="button" title={`${title} · click to reroll`} aria-label={`${title} · click to reroll`} className={`${faceClass} group relative cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canvas-ink`} onClick={() => controls.reroll(node)}>
        {faceContent}
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-[inherit] bg-canvas-panel text-canvas-ink opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"><RefreshCw className="h-4 w-4" /></span>
      </button>
    </TouchTooltip> : <span title={title} className={faceClass}>{faceContent}</span>}<PreviousFaces node={node} image={image} onReroll={controls} afterActive /></> : node.children ? <span className={`inline-flex max-w-full flex-wrap items-center gap-1 ${node.dropped ? "line-through" : ""}`}>
      {showParentheses ? <span>{isFunction ? `${node.operators?.[0]}(` : "("}</span> : null}
      {node.children.map((child, i) => <span key={i} className="inline-flex max-w-full flex-wrap items-center gap-1">{i > 0 ? <span>{node.operators?.[i - 1] ?? (node.type === "grouproll" ? "," : "+")}</span> : null}<DiceResultTree node={child} image={image} root={root && !isFunction && node.children!.length === 1} onReroll={onReroll} /></span>)}{showParentheses ? <span>)</span> : null}{node.dropped ? <span>dropped</span> : null}
    </span> : <span>{node.value}</span>}
  </span>;
}
