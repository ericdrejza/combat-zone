import { usePlayerAudience, useSceneId } from '@ui/player_view/PlayerSceneSource';
import { useMemo } from 'react';
import { createPortal } from "react-dom";
import { RulerPreviewPolyline } from './RulerPreviewPolyline';
import { rulerGraphicId } from './rulerGraphicId';
import { RulerLabel } from './RulerLabel';
import { coneGeometry } from '@core/measurement/coneGeometry';
import { nearestGridVertex } from '@core/movement/gridTopology';
import { useCanvasPreferences } from '@ui/canvas_preferences/useCanvasPreferences';
import type { ReactNode } from 'react';
import type { EncounterState } from '@core/encounter/types';
import type { LayoutPoint } from '@core/layout/types';
import type { RulerOptions, DiagonalCost } from '@core/measurement/types';
import { measureArea, rulerSnapEnabled, snapRulerOrigin, type AreaMeasurement } from '@core/measurement/areaGeometry';
import { measureRoute, projectPolyline } from '@core/measurement/distance';
import { formatDistance, abbreviateDistanceUnit } from '@core/measurement/distanceUnits';
import { worldToGrid, snapToGrid } from '@core/movement/gridGeometry';
import { resolveGridGeometry } from '@core/movement/gridScale';

const pointList = (points: LayoutPoint[]) => points.map(p => `${p.x},${p.y}`).join(' ');
export function RulerGraphic({ encounter, points, options, policy, name, artifactId, children, onContextMenu, onLocateSelect, locateLabelOnly = false, flexible = false, hitTarget, renderUnderlay }: {
  encounter: EncounterState; points: LayoutPoint[]; options: RulerOptions; policy: DiagonalCost; name?: string; artifactId?: string; onLocateSelect?: () => void; locateLabelOnly?: boolean;
  hitTarget?: SVGGElement | null; renderUnderlay?: (area: AreaMeasurement | null) => ReactNode;
  flexible?: boolean; children?: ReactNode; onContextMenu?: (event: React.MouseEvent<SVGElement>) => void;
}) {
  const player = usePlayerAudience();
  const graphicId = useSceneId(artifactId ? rulerGraphicId(artifactId) : '');
  if (player) { hitTarget = undefined; onContextMenu = undefined; onLocateSelect = undefined; }
  const { preferences } = useCanvasPreferences();
  const grid = resolveGridGeometry(encounter.grid), unit = encounter.grid.distanceUnit ?? 'feet';
  const route = useMemo(() => options.shape === 'path' ? measureRoute(encounter.grid, points, rulerSnapEnabled(encounter, options), policy) : null, [encounter, points, options, policy]);
  const area = useMemo(() => options.shape !== 'path' && points.length > 1 ? measureArea(encounter, points[0], points[points.length - 1], options, policy, preferences.showRulerArea, preferences.rulerCellCoverage) : null, [encounter, points, options, policy, preferences.showRulerArea, preferences.rulerCellCoverage]);
  const labelPoint = route?.points[route.points.length - 1] ?? points[points.length - 1];
  let detail = area ? formatDistance(area.distance, unit) : '';
  if (area && options.shape === 'cone') detail += ` · ${options.angle ?? (encounter.grid.type === 'square' || encounter.grid.type === 'isometric' ? 90 : 60)}°`;
  if (area && options.shape === 'circle') detail = `r ${detail}`;
  if (area && options.shape === 'rectangle') {
    const a = worldToGrid(grid, area.origin!), rawEnd = points[points.length - 1];
    const b = worldToGrid(grid, rulerSnapEnabled(encounter, options) ? nearestGridVertex(encounter, rawEnd) : rawEnd), factor = (encounter.grid.distancePerCell ?? 5) / grid.cellSize;
    detail = `${formatDistance(Math.abs(b.x - a.x) * factor, unit)} × ${formatDistance(Math.abs(b.y - a.y) * factor, unit)}`;
  }
  const label = route ? formatDistance(route.distance, unit) : detail + (area && preferences.showRulerArea ? ` · ${Number(area.area.toFixed(2))} ${abbreviateDistanceUnit(unit)}²` : '');
  const outlines = area?.outlines ?? (route ? [projectPolyline(encounter.grid, route.points.map(p => worldToGrid(grid, p)))] : []);
  // Context targets sit below actors; visual geometry remains in the overlay above them.
  const selectGeometry = locateLabelOnly ? undefined : onLocateSelect;
  const targets = onContextMenu || selectGeometry ? <g onPointerDown={selectGeometry ? event => event.stopPropagation() : undefined}
    onClick={selectGeometry ? event => { event.stopPropagation(); selectGeometry(); } : undefined} stroke="transparent" strokeWidth={16} fill={area ? 'transparent' : 'none'} pointerEvents={area ? 'all' : 'stroke'}>
    {outlines.map((outline, i) => <polyline key={i} points={pointList(outline)} />)}
    {!children ? points.map((raw, i) => {
      const point = rulerMarker(encounter, raw, i, options, points.at(-1));
      return <circle key={i} cx={point.x} cy={point.y} r={4} fill="transparent" stroke="none" pointerEvents="all" />;
    }) : null}
  </g> : null;
  return <g stroke="currentColor" strokeWidth={2} fill="none" onContextMenu={onContextMenu}>
    {renderUnderlay?.(area)}
    <g id={artifactId ? graphicId : undefined} stroke="currentColor" strokeWidth={2} fill="none" pointerEvents="none">
      {outlines.map((outline, i) => <RulerPreviewPolyline key={i} points={pointList(outline)} area={!!area} flexible={flexible} />)}
      {area?.cells.map((cell, i) => <polygon key={i} points={pointList(projectPolyline(encounter.grid, cell.map(p => worldToGrid(grid, p)), true))} fill="currentColor" fillOpacity={0.25} />)}
      {labelPoint && (options.showDistance !== false || name) ? <RulerLabel text={options.showDistance === false ? name! : name ? `${name} · ${label}` : label} point={labelPoint} bounds={encounter.canvasSize} interactive={!!onContextMenu || !!onLocateSelect} onLocateSelect={onLocateSelect} hitTarget={hitTarget} /> : null}
    </g>
    {targets && hitTarget ? createPortal(targets, hitTarget) : targets}
    {children}
  </g>;
}

export function rulerMarker(encounter: EncounterState, point: LayoutPoint, index: number, options: RulerOptions, target?: LayoutPoint) {
  if (index === 0 && options.shape === 'cone' && target) return coneGeometry(encounter, point, target).origin;
  if (index === 0) return snapRulerOrigin(encounter, point, options);
  return rulerSnapEnabled(encounter, options) && options.shape === 'path' ? snapToGrid(resolveGridGeometry(encounter.grid), point, 'medium') : point;
}
