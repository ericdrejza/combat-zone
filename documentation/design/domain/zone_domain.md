# Zone domain model

### 4.2 Zone

- Polygonal spatial container. Properties:

- id
- name
- polygon
- rotation (signed clockwise degrees; existing zones default to zero)
- shape (rectangle, circle, hexagon, or polygon)
- colorFill
- colorBorder
- colorEngagement
- matchEngagementColorToBorder
- opacity
- showBorder
- showName
- namePosition
- layoutStrategy
- layoutOrientation
- showSectionDividers
- autoResize
- tags
- notes (optional multiline text)
- counters (Zone-owned normalized named integer counters with optional bounds)
- clocks (Zone-owned normalized named progress clocks)

- Zone names trim surrounding whitespace and may be empty. Fill, Border, and Engagement color fields show a swatch and the current hex color. Their shared spectrum pickers start collapsed, open on a field click, and remain open after selection until the field is clicked again or Escape is pressed. They include saturation/brightness, hue, screen eyedropper, ordered presets, recent custom colors, and hex entry. A completed pointer/keyboard adjustment, swatch selection, screen pick, or committed hex value remains one validated, reversible color edit. During dragging, transient color previews update the Zone on the canvas in real time, including matching Engagement colors and readable labels. Preview changes do not enter encounter history or persistence. Release commits one validated edit. Cancelling the gesture, changing the selected Zone/tab, or closing the editor removes the preview; validation blocks also restore the saved color. The Border tab keeps Show border on one line beside its switch. The Engagements tab places Match border color below the color picker; matching keeps the Engagement field disabled while showing its color. Zone color fields use the screen eyedropper inside the shared color picker. There is no separate background color matcher above the picker. Disabled color fields also disable their picker and eyedropper.

- A pipette sits immediately left of the Zone color paintbrush. Copy colors from zone lets the user pick a different Zone as the source and applies the paintable appearance fields to every selected Zone in one undoable action. It preserves the target selection. Escape, a right click without dragging, or picking a source exits; right-drag panning does not exit. Canvas entities other than Zones are hidden while choosing this source. Zone opacity accepts continuous values without fixed slider increments and previews continuously while its slider is dragged and commits the final value on release as one reversible history action.

- Zone Properties orders its sections as Name, Layout, Color, then Shape. When Polygon is selected, the Shape section shows a top-right information tooltip explaining double-click edge insertion and vertex removal with the Zone tool. Zone Properties provides icon buttons to convert the first selected Zone to Rectangle (including square), Circle, Hexagon, or Polygon. Generated shapes use the current polygon's local bounding-box minimum and maximum corners as their resize controls. Any Polygon can convert without matching the target outline. Converting to Polygon retains the outline, subject to existing snapping reconciliation. Conversions follow validated reshaping, including actor-fit adjustments and hard placement constraints, and commit shape and geometry as one reversible action. Selecting the existing shape does nothing. Generated shapes must be converted manually in Properties before double-click vertex editing becomes available.

- All Zone shapes support rotation. With the Zone tool active, each selected Zone shows a thin stem from its local top-center to a RotateCcw handle above Zone bodies. The handle uses a grab cursor, changing to grabbing during input, with hover/focus feedback and desktop/touch-hold help. Handle size and stem length remain constant on screen at different zoom levels. Dragging rotates the outline freely around its local bounding-box center, frozen at gesture start. The adjacent label uses the Edge curvature text style and displays rounded signed clockwise degrees from −180° to 180°. Hide rounded zero while idle; show it during active rotation. Other tools and unselected Zones show no rotation control or label.

- Rotation preserves generated shape identity and editing orientation through resize and shape conversion. Polygon vertex edits retain that orientation. `polygon` remains the world outline; `rotation` records the editing/layout frame, normalized to [−180, 180). Preview is transient; release commits the angle, outline, and cascades as one validated, undoable action. Escape, cancelled/lost pointer capture, loss of window focus, and tool/encounter changes cancel an active gesture. Read-only tabs cannot rotate Zones. Released edits retain existing pending-reshape ordering and stale-result protection.

- With Zone vertex snapping enabled, preview rotation freely and reconcile on release. Generated shapes retain their shape: rectangles remain rectangular, and circles/hexagons retain their generated outline. All four oriented bounds-control corners must coincide with grid vertices. Search nearby grid rectangles, choosing the bounds closest to the freely rotated controls. Width and height may change independently, including aspect ratio, and the angle settles to the resulting bounds orientation. Store and display that snapped angle together with the outline; reject edits when no valid bounds can be found. Existing hard geometry and validation-mode constraints still apply. Locked Actor and Engagement centers, sections, and connectors rotate during preview; artwork remains upright and fixed in size. Unsnapped locked packing retains the editing frame after release and reload when upright footprints fit; otherwise use validated packing/fit fallback. Grid-snapped locked Actors repack to valid anchors on release. Unlocked Actors remain stationary and Zone membership is reevaluated. Rotation hides the Zoneless panel under the same rules as reshaping.

- The rotation stem, icon, and label follow the same continuous drag geometry as the Zone body and resize handles, including while vertex snapping is enabled. On release or cancellation, the stem, icon, and hit target settle with the same Motion spring as the Zone geometry; direct input and reduced motion remain immediate.

- Selected Zone resize handles render above all Zone bodies so overlapping Zones cannot intercept them. Top/bottom side handles use the vertical resize cursor, left/right handles use horizontal, and corner handles use the matching diagonal; the cursor remains visible throughout the drag.

- Activating the Zone color paintbrush with multiple Zones selected immediately copies the first selected Zone's fill, border, Engagement color, color-matching setting, opacity, and border visibility to the other selected Zones. This is one validated, reversible action; a blocked batch changes no Zone. The brush stays active for subsequent canvas painting. While either Zone or Actor paint mode is active in an editable tab, the canvas and its entity hit areas use a paintbrush cursor. Leaving paint mode restores normal cursors. Deactivation does not copy properties, and identical colors do not create history. Property fields still edit only the first selected Zone; Status still requires one selected Zone. The existing export-all visual/layout action remains available and excludes shape/geometry and Zone status fields.

- Zone contents are derived from actor `currentZoneId` values and engagement `parentZoneId` values. Points of interest are Actors with the appropriate actor type, not a separate stored Zone collection.

- Layout strategies:

- All actor layout strategies use deterministic polygon-footprint packing for rectangle, circle, hexagon, and user-drawn zones. Actor footprints prefer 16 canvas units of separation and retain at least 4 canvas units across FLEX, SEQUENTIAL, SPLIT_FLEX, and SPLIT_SEQUENTIAL; layouts use the preferred gap when space permits.

- If placement validation rejects a Zone Properties layout strategy or split orientation because the contents cannot fit, disable that choice for the Zone and explain why on hover or touch hold. Re-enable it when the Zone's packing or resizing inputs change, including actor footprints or membership, Engagements, the Zone outline, and automatic resizing. Cosmetic edits and selection changes keep the denial in place. Denials are session state outside encounter history.

- FLEX (default)
- - Actors are rendered evenly spread out as symmetrically as possible around the zone - Spare room is distributed around actors in two dimensions, keeping actors away from zone borders when the available space does not require compact packing
- SEQUENTIAL
- - Actors are rendered one after the other in specific order around the zone - Actor order is stable based on collection `allIds`; an actor entering a different zone is appended to that collection order
- SPLIT_FLEX
- - Zone is split into isolated mini-zone sections for heroes (including allies), neutral actors, and enemies - `LEFT_RIGHT` orientation renders heroes left and enemies right - `TOP_BOTTOM` orientation renders heroes top and enemies bottom - Neutral actors render along the axis splitting heroes and enemies - Each section is sized from only its own actors, first reserving the space required to fit them and then receiving a share of remaining space proportional to their rendered footprint area - Section boundaries are malleable during zone resizing and layout. Actual actor fit takes priority: boundaries borrow unused room from adjacent sections before remaining room is distributed by actor footprint area - Actors use an independent FLEX layout scoped to their section, with space-around distribution that does not use actors in other sections when deriving its shape or spacing
- SPLIT_SEQUENTIAL
- - Uses the same isolated, area-weighted mini-zone sections as SPLIT_FLEX - `LEFT_RIGHT` orientation renders heroes left and enemies right - `TOP_BOTTOM` orientation renders heroes top and enemies bottom - Neutral actors render along the axis splitting heroes and enemies - Actors are centered in aligned lines within their section; a new line is created when the current line is full - Actor order within each area is stable based on collection `allIds`; an actor entering a different zone is appended to that collection order
- `showSectionDividers` is exposed beside the Orientation property only for
- split layouts. When enabled, each active section boundary renders inside the zone as a dashed line in the zone border color at 70% opacity.

- **Deletion rule:** deleting a Zone does not delete or block deletion of its contents. Actors inside it become **zoneless**. Edges connected to it are **auto-deleted**. This cascade must occur as a single reversible operation (one undo restores the zone, its actors' prior zone assignment, and the deleted edges together).


