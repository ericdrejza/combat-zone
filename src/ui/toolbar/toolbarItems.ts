import {
  Grid3X3,
  Ruler,
  ArrowRightFromLine,
  AudioLines,
  Bookmark,
  CircleUserRound,
  Circle,
  Hexagon,
  Image,
  Pointer,
  VectorPolygon,
  Square,
  Shapes,
  type LucideIcon
} from 'lucide-react';

import type { ZoneShape } from '@entities/zone/types';
import {
  TOOL_DEFINITIONS_BY_ID,
  type ToolDefinition
} from '@interaction/tools/toolRegistry';
import type { ToolId } from '@interaction/tools/toolRegistry';

/** Primary tool iconography stays centralized so compact and desktop controls match. */
export const TOOL_ICONS: Record<ToolId, LucideIcon> = {
  audio: AudioLines,
  actor: CircleUserRound,
  annotation: Bookmark,
  background: Image,
  edge: ArrowRightFromLine,
  select: Pointer,
  grid: Grid3X3,
  ruler: Ruler,
  zone: Shapes
};

export type ZoneShapeOption = {
  icon: typeof Square;
  keybind: string;
  label: string;
  shape: ZoneShape;
};

export const TOOLBAR_ITEMS: ToolDefinition[] = [
  TOOL_DEFINITIONS_BY_ID.background,
  TOOL_DEFINITIONS_BY_ID.grid,
  TOOL_DEFINITIONS_BY_ID.zone,
  TOOL_DEFINITIONS_BY_ID.edge,
  TOOL_DEFINITIONS_BY_ID.annotation,
  TOOL_DEFINITIONS_BY_ID.actor,
  TOOL_DEFINITIONS_BY_ID.audio,
  TOOL_DEFINITIONS_BY_ID.ruler,
  TOOL_DEFINITIONS_BY_ID.select
];

export const ZONE_SHAPE_OPTIONS: ZoneShapeOption[] = [
  { icon: Square, keybind: '1', label: 'Rectangle', shape: 'rectangle' },
  { icon: Circle, keybind: '2', label: 'Circle', shape: 'circle' },
  { icon: Hexagon, keybind: '3', label: 'Hexagon', shape: 'hexagon' },
  { icon: VectorPolygon, keybind: '4', label: 'Polygon', shape: 'polygon' }
];
