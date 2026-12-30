import type { ZoneLayoutChoice } from "@interaction/zoneLayoutBlocks";
import type { Zone } from "@entities/zone/types";
import { Eye, EyeOff, Zap, ZapOff, type LucideIcon } from "lucide-react";
import { TouchTooltip } from "@ui/toolbar/TouchTooltip";
import {
  isSplitLayoutStrategy,
  zoneLayoutOrientations,
  zoneLayoutStrategies
} from "./options";
import type { CommitZoneProperties } from "./types";

type ZoneLayoutSectionProps = {
  blockedLayoutChoices?: readonly ZoneLayoutChoice[];
  onCommitZoneProperties: CommitZoneProperties;
  zone: Zone;
};

const BLOCKED_LAYOUT_REASON = 'This layout is not currently supported with the current contents of this zone.';

function LayoutOption({ icon: Icon, label, selected, blocked, onClick }: {
  icon: LucideIcon;
  label: string;
  selected: boolean;
  blocked: boolean;
  onClick: () => void;
}) {
  const tooltip = blocked ? BLOCKED_LAYOUT_REASON : label;
  return (
    <TouchTooltip label={tooltip} title={blocked ? tooltip : undefined} tone="panel">
      <button
        aria-checked={selected}
        aria-description={blocked ? tooltip : undefined}
        aria-label={label}
        className={`flex min-h-10 w-full items-center justify-center p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-canvas-ink disabled:pointer-events-none disabled:opacity-40 ${
          selected ? 'bg-canvas-ink text-canvas-on-ink enabled:hover:bg-canvas-ink/80 focus-visible:ring-canvas-on-ink'
            : 'text-canvas-muted enabled:hover:bg-canvas-subtle'
        }`}
        disabled={blocked}
        onClick={onClick}
        role="radio"
        title={tooltip}
        type="button"
      >
        <Icon aria-hidden="true" className="h-5 w-5" />
      </button>
    </TouchTooltip>
  );
}

export function ZoneLayoutSection({
  blockedLayoutChoices = [],
  onCommitZoneProperties,
  zone
}: ZoneLayoutSectionProps) {
  return (
    <section className="space-y-4 rounded-2xl border border-canvas-line bg-canvas-surface p-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-canvas-ink">Layout</h3>
        <button
          aria-label={
            zone.autoResize
              ? "Disable automatic zone resizing"
              : "Enable automatic zone resizing"
          }
          aria-pressed={zone.autoResize ?? false}
          className={`inline-flex h-8 w-8 items-center justify-center rounded-full border border-canvas-line text-canvas-ink hover:bg-canvas-subtle ${
            zone.autoResize
              ? "bg-canvas-ink text-canvas-on-ink"
              : "text-canvas-muted hover:bg-canvas-subtle"
          }`}
          onClick={() =>
            onCommitZoneProperties({ autoResize: !zone.autoResize })
          }
          title={
            zone.autoResize
              ? "Disable automatic zone resizing"
              : "Enable automatic zone resizing"
          }
          type="button"
        >
          {zone.autoResize ? (
            <Zap aria-hidden="true" className="h-4 w-4" />
          ) : (
            <ZapOff aria-hidden="true" className="h-4 w-4" />
          )}
        </button>
      </div>
      <div className="space-y-2">
        <div
          aria-label="Layout strategy"
          className="grid grid-cols-4 divide-x divide-canvas-line overflow-hidden rounded-xl border border-canvas-line"
          role="radiogroup"
        >
          {zoneLayoutStrategies.map(({ icon, id, label }) => (
            <LayoutOption key={id} icon={icon} label={label} selected={zone.layoutStrategy === id}
              blocked={blockedLayoutChoices.includes(id)} onClick={() => onCommitZoneProperties({ layoutStrategy: id })} />
          ))}
        </div>
      </div>
      {isSplitLayoutStrategy(zone.layoutStrategy) ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-canvas-ink">Orientation</span>
            <button
              aria-label={
                zone.showSectionDividers
                  ? "Hide section dividers"
                  : "Show section dividers"
              }
              aria-pressed={zone.showSectionDividers ?? false}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full border border-canvas-line hover:bg-canvas-subtle ${
                zone.showSectionDividers
                  ? "bg-canvas-ink text-canvas-on-ink"
                  : "text-canvas-muted"
              }`}
              onClick={() =>
                onCommitZoneProperties({
                  showSectionDividers: !zone.showSectionDividers
                })
              }
              title={
                zone.showSectionDividers
                  ? "Hide section dividers"
                  : "Show section dividers"
              }
              type="button"
            >
              {zone.showSectionDividers ? (
                <Eye aria-hidden="true" className="h-4 w-4" />
              ) : (
                <EyeOff aria-hidden="true" className="h-4 w-4" />
              )}
            </button>
          </div>
          <div
            aria-label="Layout orientation"
            className="grid grid-cols-2 divide-x divide-canvas-line overflow-hidden rounded-xl border border-canvas-line"
            role="radiogroup"
          >
            {zoneLayoutOrientations.map(({ icon, id, label }) => (
              <LayoutOption key={id} icon={icon} label={label} selected={zone.layoutOrientation === id}
                blocked={blockedLayoutChoices.includes(id)} onClick={() => onCommitZoneProperties({ layoutOrientation: id })} />
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
