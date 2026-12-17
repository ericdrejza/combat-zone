# Core domain model

## 4. Core Domain Model

### 4.1 Encounter

Root runtime container.

- name
- zones[]
- edges[]
- actors[]
- engagements[]
- annotations[]
- rulers (normalized locked measurement artifacts; see §18)
- counters (normalized encounter-scoped collection)
- clocks (normalized encounter-scoped collection)
- initiativeTracker (optional movement totals keyed by actor ID; distance and diagonal count for the active accounting period)
- grid (geometry plus lineStyle, distancePerCell, and distanceUnit; see §18)
- validationState
- canvasSize
- backgroundImage (optional, including intrinsic image dimensions)

The encounter canvas defaults to 960×640 logical units. Background sizing
commands change the persisted canvas bounds and uniformly scale every Zone
polygon from the top-left origin. With Zone lock enabled, Actor, Engagement, and Edge geometry remains
derived from the scaled Zones. Grid geometry and unlocked actor positions
do not scale with the background; changing background size may break alignment.
Actor diameters/rectangle widths are 45, 60, 120, and 180 logical units for
Small, Medium, Large, and xLarge under every movement rule combination. Neither grid
configuration nor local warping changes these footprints.
The rendered lattice uses fixed 64-unit spacing (across opposite hex sides);
Isometric cells are diamonds 64 units wide and 64×tan(angle) units high;
the default angle atan(0.5), approximately 26.565°, preserves 2:1 (64×32).
Encounter `grid.cellSize` is a positive, user-facing map-scale value, initially
64, rather than physical spacing. Changing it from A to B uniformly resizes
unpadded coverage and Zone polygons by A/B. Background sizing updates this
value inversely by the actual accepted resize factor. Grid edits use the same
layout clamps, overflow preference, and history boundary as background sizing.
Enlarging the background therefore makes tokens smaller relative to the image,
and shrinking it makes them larger. Background images always preserve their
intrinsic aspect ratio. They fill an image-matched canvas without cropping.
When the canvas ratio differs, the entire image fits at the top-left of its
coverage and uncovered canvas space remains visible. The optional
`backgroundImage.frame` (`x`, `y`, `width`, `height`) records the unpadded
coverage used for resizing and grid edge completion. The visible image
rectangle is derived from that frame and the intrinsic dimensions.

Adding or replacing a background sizes the canvas so the full image is as
large as possible within the visible workspace. Deleting a background keeps
the current canvas bounds. The Background Tool also provides one-time fit,
fit-width, fit-height, Fill, 10% shrink, and 10% expand commands. Fill appears
immediately after Fit Height in the same group and applies the same resize as
Full in Background Settings. Sizing retains the existing clamp for valid Zone
and derived actor layouts.
The Canvas preference “When background resizing puts actors outside the
canvas” defaults to “Move actors to Zoneless”: after edge completion, clear
only saved spatial positions whose full token footprint exceeds canvas bounds,
Preserve resources and Engagement relationships; reevaluate unlocked Zone membership after unplacement. “Limit resizing to keep
actors on canvas” instead clamps to the nearest larger size retaining all saved
spatial placements. This global preference persists, synchronizes across tabs,
resets with local preferences, and falls back to Zoneless for unknown values.
These sizing controls remain available without an image, using the current
unpadded coverage aspect ratio. Percentage commands and active fit indicators
use the logical background frame or original coverage, excluding completed
cell margins. Preserve its top-left anchor when sizing or replacing an image;
a first image uses the current coverage origin. Fit commands target the logical
area visible at the
current viewport zoom. Every background or canvas-size mutation is one
reversible history action. Background Settings opens from the Background tool
on desktop and compact screens, with or without an image. The ratio choices
are Full, 16:9, 16:10, 4:3, 21:9, and Custom. Presets and custom width and height
proportions fit within the visible GM canvas area at the current zoom. Full
requests both visible dimensions at Apply time. With a background installed,
Match background image size uses the original pixel width and height in
canvas units, with the usual overhang for completed grid cells. For this
option, spatial actors that would overflow move to a fitting position near
their proportional location, using open anchors when snapping requires them.
Actors that cannot fit go to the Zoneless panel. The System log warns when
a background or canvas resize sends an actor there because they could not fit.
The image remains at its original size. The dialog shows the requested logical
dimensions before grid edge completion and any layout clamps for other resize
options. Apply uses
the existing validation, history, and writer boundaries.
Cancel, Close, and Escape discard the draft.

Canvas Settings offers “Clip background image to filled grid cells,” off by
default and saved per encounter. It restricts rendering and editing to the
canvas inside the filled grid boundary along the right and bottom of the
fitted media. The top and left stay anchored. The boundary follows the grid
cell outlines, including rotated and warped grids. Clipping applies to images,
videos, a hidden grid overlay, and both player outputs. Panning and Fit use
the cropped bounds. The original media placement is preserved.

Enabling clipping moves affected spatial actors and Zones into the remaining
area. An actor that cannot fit goes to the Zoneless panel with a System log
warning. A Zone may resize when its automatic resizing setting is enabled.
If a Zone still cannot fit, clipping is blocked and the Zone is named.
Undo and redo restore the clip and entity positions or sizes together.

The active Encounter name is visible before the toolbar tools on the desktop
layout. Clicking the name replaces it with an inline input in the same toolbar
position; the input is layered above the other toolbar elements while editing
and selects the complete current name. Below 1024px, the name position becomes
an icon-only pencil button; a touch hold shows the Encounter name in a tooltip,
and clicking the button opens the rename dialog. Renaming trims surrounding
whitespace, requires a non-empty result, and commits as one reversible history
action.

### 4.2 Zone

Polygonal spatial container.
Properties:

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

Zone names trim surrounding whitespace and may be empty.
Fill, Border, and Engagement color fields show a swatch and the current hex
color. Their shared spectrum pickers start collapsed, open on a field click,
and remain open after selection until the field is clicked again or Escape is
pressed. They include saturation/brightness, hue, screen eyedropper, ordered
presets, recent custom colors, and hex entry. A completed pointer/keyboard
adjustment, swatch selection, screen pick, or committed hex value remains one
validated, reversible color edit. During dragging, transient color previews update
the Zone on the canvas in real time, including matching Engagement colors and
readable labels. Preview changes do not enter encounter history or persistence.
Release commits one validated edit. Cancelling the gesture, changing the selected
Zone/tab, or closing the editor removes the preview; validation blocks also
restore the saved color.
The Border tab keeps Show border on one line beside its switch. The Engagements
tab places Match border color below the color picker; matching keeps the
Engagement field disabled while showing its color.
Zone color fields use the screen eyedropper inside the shared color picker.
There is no separate background color matcher above the picker. Disabled color
fields also disable their picker and eyedropper.

A pipette sits immediately left of the Zone color paintbrush. Copy
colors from zone lets the user pick a different Zone as the source and applies
the paintable appearance fields to every selected Zone in one undoable action.
It preserves the target selection. Escape, a right click without dragging, or
picking a source exits; right-drag panning does not exit.
Canvas entities other than Zones are hidden while choosing this source.
Zone opacity accepts continuous values without fixed slider increments and previews continuously while its slider is dragged and commits the
final value on release as one reversible history action.

Zone Properties orders its sections as Name, Layout, Color, then Shape. When
Polygon is selected, the Shape section shows a top-right information tooltip
explaining double-click edge insertion and vertex removal with the Zone tool.
Zone Properties provides icon buttons to convert the first selected Zone to
Rectangle (including square), Circle, Hexagon, or Polygon. Generated shapes use
the current polygon's local bounding-box minimum and maximum corners as their resize
controls. Any Polygon can convert without matching the target outline. Converting
to Polygon retains the outline, subject to existing snapping reconciliation.
Conversions follow validated reshaping, including actor-fit adjustments and hard
placement constraints, and commit shape and geometry as one reversible action.
Selecting the existing shape does nothing. Generated shapes must be converted
manually in Properties before double-click vertex editing becomes available.

All Zone shapes support rotation. With the Zone tool active, each selected
Zone shows a thin stem from its local top-center to a RotateCcw handle above
Zone bodies. The handle uses a grab cursor, changing to grabbing during input,
with hover/focus feedback and desktop/touch-hold help. Handle size and stem
length remain constant on screen at different zoom levels. Dragging rotates the
outline freely around its local bounding-box center, frozen at gesture start.
The adjacent label uses the Edge curvature text style and displays rounded signed
clockwise degrees from −180° to 180°. Hide rounded zero while idle; show it during
active rotation. Other tools and unselected Zones show no rotation control or label.

Rotation preserves generated shape identity and editing orientation through
resize and shape conversion. Polygon vertex edits retain that orientation.
`polygon` remains the world outline; `rotation` records the editing/layout frame,
normalized to [−180, 180). Preview is transient; release commits the angle,
outline, and cascades as one validated, undoable action. Escape, cancelled/lost
pointer capture, loss of window focus, and tool/encounter changes cancel an active
gesture. Read-only tabs cannot rotate Zones. Released edits retain existing
pending-reshape ordering and stale-result protection.

With Zone vertex snapping enabled, preview rotation freely and reconcile on
release. Generated shapes retain their shape: rectangles remain rectangular, and
circles/hexagons retain their generated outline. All four oriented bounds-control
corners must coincide with grid vertices. Search nearby grid rectangles, choosing
the bounds closest to the freely rotated controls. Width and height may change
independently, including aspect ratio, and the angle settles to the resulting
bounds orientation. Store and display that snapped angle together with the outline;
reject edits when no valid bounds can be found. Existing hard geometry
and validation-mode constraints still apply. Locked Actor and Engagement centers,
sections, and connectors rotate during preview; artwork remains upright and fixed
in size. Unsnapped locked packing retains the editing frame after release and
reload when upright footprints fit; otherwise use validated packing/fit fallback.
Grid-snapped locked Actors repack to valid anchors on release. Unlocked Actors
remain stationary and Zone membership is reevaluated. Rotation hides the Zoneless
panel under the same rules as reshaping.

The rotation stem, icon, and label follow the same continuous drag geometry as
the Zone body and resize handles, including while vertex snapping is enabled.
On release or cancellation, the stem, icon, and hit target settle with the same
Motion spring as the Zone geometry; direct input and reduced motion remain immediate.

Selected Zone resize handles render above all Zone bodies so overlapping Zones
cannot intercept them. Top/bottom side handles use the vertical resize cursor,
left/right handles use horizontal, and corner handles use the matching diagonal;
the cursor remains visible throughout the drag.

Activating the Zone color paintbrush with multiple Zones selected immediately
copies the first selected Zone's fill, border, Engagement color, color-matching
setting, opacity, and border visibility to the other selected Zones. This is one
validated, reversible action; a blocked batch changes no Zone. The brush stays
active for subsequent canvas painting. While either Zone or Actor paint mode is
active in an editable tab, the canvas and its entity hit areas use a paintbrush
cursor. Leaving paint mode restores normal cursors. Deactivation does not copy properties,
and identical colors do not create history. Property fields still edit only the
first selected Zone; Status still requires one selected Zone. The existing
export-all visual/layout action remains available and excludes shape/geometry
and Zone status fields.

Zone contents are derived from actor `currentZoneId` values and engagement
`parentZoneId` values. Points of interest are Actors with the appropriate
actor type, not a separate stored Zone collection.

Layout strategies:

All actor layout strategies use deterministic polygon-footprint packing for
rectangle, circle, hexagon, and user-drawn zones. Actor footprints prefer 16
canvas units of separation and retain at least 4 canvas units across FLEX,
SEQUENTIAL, SPLIT_FLEX, and SPLIT_SEQUENTIAL; layouts use the preferred gap when
space permits.

- FLEX (default)
  - Actors are rendered evenly spread out as symmetrically as possible around the zone
  - Spare room is distributed around actors in two dimensions, keeping actors
    away from zone borders when the available space does not require compact
    packing
- SEQUENTIAL
  - Actors are rendered one after the other in specific order around the zone
  - Actor order is stable based on collection `allIds`; an actor entering a
    different zone is appended to that collection order
- SPLIT_FLEX
  - Zone is split into isolated mini-zone sections for heroes (including
    allies), neutral actors, and enemies
  - `LEFT_RIGHT` orientation renders heroes left and enemies right
  - `TOP_BOTTOM` orientation renders heroes top and enemies bottom
  - Neutral actors render along the axis splitting heroes and enemies
  - Each section is sized from only its own actors, first reserving the space
    required to fit them and then receiving a share of remaining space
    proportional to their rendered footprint area
  - Section boundaries are malleable during zone resizing and layout. Actual
    actor fit takes priority: boundaries borrow unused room from adjacent
    sections before remaining room is distributed by actor footprint area
  - Actors use an independent FLEX layout scoped to their section, with
    space-around distribution that does not use actors in other sections when
    deriving its shape or spacing
- SPLIT_SEQUENTIAL
  - Uses the same isolated, area-weighted mini-zone sections as SPLIT_FLEX
  - `LEFT_RIGHT` orientation renders heroes left and enemies right
  - `TOP_BOTTOM` orientation renders heroes top and enemies bottom
  - Neutral actors render along the axis splitting heroes and enemies
  - Actors are centered in aligned lines within their section; a new line is
    created when the current line is full
  - Actor order within each area is stable based on collection `allIds`; an
    actor entering a different zone is appended to that collection order
- `showSectionDividers` is exposed beside the Orientation property only for
  split layouts. When enabled, each active section boundary renders inside the
  zone as a dashed line in the zone border color at 70% opacity.

**Deletion rule:** deleting a Zone does not delete or block deletion of its
contents. Actors inside it become **zoneless**. Edges connected to it are
**auto-deleted**. This cascade must occur as a single reversible operation
(one undo restores the zone, its actors' prior zone assignment, and the
deleted edges together).

### 4.3 Actor

Unified entity for:

- creatures
- objects
- objectives
- points of interest

Properties:

- id
- name
- actorType
- layoutGroup (hero / ally / enemy / neutral; allies share the hero section
  in split layouts)
- image
- size
- shape (circle / rectangle / transparent)
- imageFocus (optional normalized source-image crop snapshot: x, y, width, height)
- imageFlippedHorizontal (optional boolean, defaults to false)
- movementLimit (optional nonnegative distance in encounter measurement units; advisory)
- stats (optional system-specific blob)
- currentZoneId | zoneless
- statusEffects[] (stable condition IDs and namespaced weapon/armor markers)
- hitPoints (optional integer current and positive integer maximum)
- resourceBars (optional actor-owned mappings: first = health, counter ID, or none;
  second = counter ID or none; optional healthDisabled remembers a manual
  health-switch opt-out; absent defaults to health in first, none in second)
- counters (actor-owned normalized collection of named integer counters with
  optional minimum/maximum bounds)
- status (ordinal overall health: 0 dead, 1 unconscious / severely injured,
  2 injured, 3 healthy; defaults to healthy)
- metadata

Actor Properties adds a SquareCenterlineDashedHorizontal header toggle with
“Flip actor image” tooltip. It mirrors the selected Actor artwork across its
vertical axis, leaving names, outlines, and placement unchanged. It is disabled
without an image. This Actor property persists through saves, exports, and sync
and supports undo/redo; absent flags in older encounters mean unflipped.

Actor Properties places a ScanSquare “Adjust actor image focus” button immediately
right of the web-link image-source button. It opens the shared focus editor for
this Actor only, and is disabled without artwork or in read-only workspaces.
Save creates one validated, undoable Actor change; cancelling or saving unchanged
framing creates none. The dialog's “Reset to token match” action copies the
currently linked token's default into its draft, or centered 100% framing when
that token has no custom default. This action is hidden when the Library token
cannot be resolved. Saving the match takes a snapshot: subsequent Library edits
do not change this Actor. Reset and token match change only the draft until Save.
Changing the Actor or its source while editing dismisses the draft.

The floating Actor drag visual reads the same live Motion position as the canvas
Actor. The handoff from rest must not replay an older drag-state position or
introduce a backward jump; validation and history continue using their existing
encounter snapshots.

Actor drags, Library transfers, and focus-image drags retain the grabbing cursor
across canvas, panels, and dialog controls until release or cancellation. Cursor
feedback clears on pointer cancellation, Escape, window blur, and unmount.

Circle and rectangle artwork uses the saved focus consistently on the canvas,
in Properties, Status, Zoneless, and drag/creation previews, with horizontal
mirroring applied after framing. Transparent artwork ignores the crop while
retaining it for subsequent circle/rectangle rendering. Source replacement or
applying an uncropped token clears the prior framing. Schema 32 preserves older
encounters' existing centered artwork without adding a crop.

Transparent uses the SquareDashed icon in Actor toolbar and Properties, with
“Transparent” tooltips. Its artwork preserves aspect ratio within the existing
square token-size box, without fill, border, or clipping. Placement and hit
testing use that square box; selection adds only a temporary outline. Actors
without an image retain their centered name fallback. Names wrap within the
token interior when they exceed one line, including breaking long single words.
Fallback names shrink from 10px only when needed to fit, with a 7px minimum.
Preview artwork follows the same
presentation. Schema 25 adds this shape while preserving older geometry.

Engagement membership is owned by Engagement `participants[]`; Actors do not
store a duplicate engagement reference.

The Initiative Tracker owns an ordered list of entries and records the current
entry ID and round. An Actor entry uses its Actor ID as its entry ID. A named
entry owns an ID and name. A linked entry owns an ID and references one Actor
or named entry in the tracker. A link derives its name and Actor details from
its source. Its source is fixed, and links cannot reference other links.
Each entry owns its optional initiative score. New rows enter at the end of
the unscored entries. Bulk Actor adds create only missing Actor entries.

Removing a source removes its linked rows in the same history action. Removing
a link leaves the source in place. Removing any row discards its score. If the
active row is among those removed, the turn passes to the next remaining row
and increments the round if it wraps. Clearing the tracker leaves any active
round in progress. Schema 39 stores the active entry ID and preserves the
round, scores, and movement totals from existing Actor-only trackers.

The initiative row's status control opens a row-width choice strip ordered:
remove from initiative, dead, unconscious / severely injured, injured, healthy.
Each icon has a descriptive tooltip. Interface settings > Status offers
“Reverse health status icon order”, off by default. It reverses the four health
choices in both Status and Initiative quick select, including their popouts;
Initiative removal stays first. Status keyboard navigation follows the displayed
order. This durable interface preference does not enter encounter history.
Removing an entry preserves Actor status.
Dead Actor participants, including links to them, have muted row text and are
skipped when starting combat or stepping forward/backward. Named entries and
their links take turns normally. An Actor-linked turn uses its source Actor
for auto-selection, audio triggers, dice references, and movement tracking.
Dead Actor names also have a strikethrough by default;
the standard switch in Interface settings > Initiative toggles this
decoration. This durable interface preference applies in the docked list and
popout and does not change Actor status or encounter history.
Marking the current Actor dead retains its turn
until the user steps. When every participant is dead, Start and step controls
are disabled with a tooltip explaining that an Actor's status must change to
continue; these commands do nothing. Round wrapping counts skipped participants
and backward navigation never precedes round 1.

When `autoResize` is enabled, adding an actor to a FLEX zone automatically
enlarges the zone to the smallest size that fits all of its actors. Expansion
moves every available vertex away from the zone origin. If a vertex would
overlap another zone, it stops at the nearest non-overlapping position while
other vertices continue expanding. The original aspect ratio is preserved when
all vertices can expand; rectangles remain rectangles when only some sides can
expand. When it is disabled, the normal geometric fit validation rejects an
actor addition that cannot fit.

Zone polygons may not overlap. This is a hard geometric validation invariant
for zone creation, reshaping, and automatic resizing.

Actors may be:

- combatants
- interactable objects
- narrative objectives

### 4.4 Engagement

Melee interaction group.

Properties:

- id
- participants[]
- parentZoneId
- layoutStrategy
- layoutOrientation
  - see Zone layout strategies

Rules:

- Transitive membership
- Participants are not pair-linked; they belong to a group
- Actors can move between engagements via drag/drop
- Engagement layout strategies are `FLEX` and `SEQUENTIAL`; their orientation
  is `LEFT_RIGHT` or `TOP_BOTTOM`.
- **Auto-dissolution:** an Engagement automatically dissolves (is deleted)
  the moment its participant count drops below 2. An Engagement with 0 or 1
  participants must never persist as a visible entity — this happens
  automatically as part of whatever action caused the drop (participant
  leaving, actor deleted, split, etc.), not as a separate manual step.
- An Engagement renders as a 24px-diameter circular token using the Lucide
  crossed-swords icon. Its fill, border, and connectors use its parent Zone's
  Engagement color. That color matches the Zone border by default; a Zone can
  disable matching and retain an independent Engagement color. The swords use
  the existing luminance-derived readable black-or-white text color for that
  fill.
- Participant, token, connector, and cluster positions are derived render
  targets, not persisted EncounterState facts.

### 4.5 Edge

Directional relationship between zones.

Properties:

- fromZoneId
- toZoneId
- directionality (bilateral / unilateral)
- movementRules[] (empty means unrestricted):
  - blocked
  - skillCheck
  - difficult
- visibilityRule:
  - visible
  - obscured
  - hidden
- shape:
  - straight
  - rightAngled
  - curved
  - sigmoid
- interactionTags[] (free-form)
- notes
- color (optional hex color; absent or null uses automatic canvas-luminance color)
- routePreferences (optional flipped orientation and nonnegative curvature factor;
  defaults to unflipped and factor 1)

Movement rules and interaction tags apply in both directions for a bilateral
Edge. For a unilateral Edge, they apply only from `fromZoneId` to `toZoneId`.
The `visible`, `obscured`, and `hidden` values describe the visual relationship
between the Zones and inform narrative judgments about targeting across them.
They do not automatically grant or deny targeting; the GM adjudicates those
effects.

Edges are graph-first and geometry-independent. Geometry, boundary anchors,
lane offsets, and paths are derived render state and are never persisted on an
Edge. User-selected route orientation and curvature are persisted preferences,
not absolute route coordinates. A zone pair supports at most one bilateral Edge and one unilateral Edge
in each direction. When all three exist, the bilateral route renders between
the two unilateral routes.

The Edge Tool creates relationships by dragging from the source Zone to the
target Zone. Its sticky preset defaults to bilateral, unrestricted movement,
visible, and straight. A reset control restores those four preset values.
Dragging into an occupied pair slot replaces that Edge with a new Edge ID and
discards the previous Edge's tags and notes; dragging an identical preset into
the slot selects the existing Edge without a history entry. Endpoints and
directionality are immutable after creation. Clear All Edges deletes every
Edge in one undoable change after confirmation.
Shape is an icon radio group in both the toolbar and Edge Properties: Lucide
MoveRight for straight, CornerDownRight for right-angled, Spline for curved,
and Activity for sigmoid.
For selected Edges, the Status panel contains Movement, Visibility, Tags, and
Notes. Movement and Visibility support multiple selected Edges; Tags and Notes
require one selected Edge. Edge Properties retains Connection, Shape, Color, and Delete.

Rendered routes attach to the closest available derived boundary anchors and
prefer the shortest collision-free path. Multiple Edges in a Zone pair use
distinct boundary anchors as well as distinct lanes. They keep 12 canvas units
from non-participating Zones and same-pair lanes keep 12 canvas units between
centerlines.
Target-snapped creation previews participate in this lane layout, temporarily
spacing established pair Edges so the preview remains distinguishable. A
preview replacing an occupied pair slot retains that slot's lane.
Clearance may reduce to zero in tight passages, but routes never intentionally
cross a Zone. Rule badges sit around the traveled-path midpoint, away from Zone
boundaries. Each rendered rule icon has a tooltip of at most two words. Visible
is the assumed visibility and has no path icon; obscured uses the Lucide
dashed-eye icon, hidden uses eye-off, and difficult movement uses
chevrons-down. Interaction tags are entered individually with Enter and render
as removable pills in the Edge Status panel. Edges with tags show a tag icon, while
Edges with notes show an info icon last in the badge. Hovering these icons
shows the tag pills or note contents; canvas tag pills use the sampled canvas
contrast color and are not removable from the canvas. Canvas Settings offers
“Edge routing during Zone drag”: Route estimates (default) or Live optimization.
This applies to movement, resizing, and vertex reshaping. Estimates deform and
validate existing routes in a worker without a full search; where repair is not
possible, temporary segments connect the previous route to the displayed anchors.
Moving an anchor forward along its outgoing Edge shortens that endpoint span
instead of adding a segment back through the moving Zone. Fully consumed leading
spans are removed; curved endpoint controls adjust with the shortened span.
The same behavior applies at either end of an Edge.
Live optimization searches for routes throughout the gesture. Both modes optimize
affected routes after release and animate route changes using Motion.
Translation follows the drag vector; resizing and reshaping preserve the anchor’s
relative position on its border side. Pending geometry updates coalesce to the
latest position rather than queuing every pointer movement.
An interior side anchor stays at its existing coordinates when resizing leaves
that point on the same border side. Whole-Zone translations and moved corners
still update their anchors; no temporary segment is added at an unchanged anchor.
After release, a worker recalculates affected routes against the committed Zone
geometry, including Edges affected by moved obstacles. Unaffected routes are reused.
Connected Edges are prioritized, and completed routes appear individually.
Temporary segments remain until the latest routes arrive. During a gesture, intermediate completed routes can be
shown with endpoint corrections; after release, only the latest geometry is accepted.
If no completed route exists yet, a lightweight provisional connection is shown
while the worker calculates it.
These temporary paths may cross Zones while editing or awaiting a result; final
routes retain normal collision and grid-routing rules. Temporary geometry stays
outside encounter history, and the Zone edit remains one undoable action.
The free drag preview
tracks the pointer without path interpolation; snapping to a target Zone keeps
the established transition. While the pointer remains inside or on the source
Zone, the free preview is hidden and no route search runs. Routing rejects an
endpoint fully enclosed by another Zone without searching for an impossible
path; this is a renderability diagnostic, not a graph-validity restriction.
Snapping to a hovered Zone lasts only while the pointer remains over it; moving
away resumes the free preview without requiring release. Free-pointer route
searches run off the UI thread, coalescing queued pointer positions. A result
for an older position cannot replace the current preview. Snapping, release,
and cancellation discard pending free-preview work.
Right-angled endpoint arrows follow their local
path segment, quantized to its dominant axis: a segment moving farther right
than vertically points right, with equivalent behavior in the other three
cardinal directions. When facing Zone sides have horizontal or vertical
overlap, the route uses that shortest orthogonal span. A right-angled route
stays straight on a clear orthogonal span, but introduces 90-degree turns when
another Zone blocks it. Right-angle routing minimizes its number of turns
before comparing route length; without obstacles it has at most one turn.
When Zone vertex snapping is enabled on a square grid, right-angled Edges
follow actual cell edges, including their boundary attachment points. Routing
minimizes turns, then distance, and prefers separate same-pair routes even if
they are longer; if separation is impossible, routes may share grid segments.
Lane offsets must not move these routes off grid lines. Hex and isometric
grids retain ordinary right-angle routing. Free pointer previews remain free
until they snap to a target Zone.
Direct curved routes scale their bend by distance and choose concavity from
the target's relative position so their initial tangent progresses toward the
target; routed obstacle waypoints guide curves around intervening Zones.
Badges use traveled distance along the rendered SVG curve, including during
geometry changes. With the Edge tool, selected right-angled, curved, and sigmoid
Edges can be dragged toward the opposite equally optimized orientation.
Selected curved and sigmoid Edges show diamond handles at the peaks of their
curve lobes. Dragging a diamond changes the curvature of the whole Edge while
keeping the handle on the curve. Axially aligned sigmoid Edges retain opposing
lobes where the attachment bounds permit them. Curvature is capped so the
entire curve stays inside the horizontal and vertical bounds between its two
attachment corners. Each diamond displays curvature as a percentage of the
available range, from straight (0%) to the corner-bound maximum (100%).
When the attachment sides are parallel, the bounds include those sides' full
spans, so aligned attachment points still allow a visible bend. The percentage
uses that expanded maximum; Zone collision and canvas limits still apply.
During a curvature-handle drag, attachment points and the routed baseline stay
fixed. Control-point displacement supplies the preview without searching routes.
Pointer updates are coalesced to display frames, collision checks preserve the
last valid curve, and release commits one undoable preference change. Body drags
may still search for the opposite route orientation.
If obstacles force the baseline route outside those bounds, automatic obstacle
routing is preserved and curvature handles are unavailable. Existing saved
curvature preferences are retained but do not override that automatic route.
Automatic curved routing checks the rendered Bézier path after smoothing and
lane placement. When a moved Zone blocks that curve, routing uses a collision-free,
tangent-continuous detour. Automatic avoidance may exceed attachment-corner
bounds when needed; manual curvature edits remain bounded. Automatic detours
leave saved preferences intact. During Zone gestures and after release, Motion
animates the displayed path coordinates toward each newly calculated route,
retargeting from the current visible geometry when another update arrives.
Live transitions take 120ms and settled transitions take 200ms. Paths retain
full opacity. Arrowheads follow the animated endpoints, and badges and hit areas
follow the animated path. Line and quadratic segments are represented as exact
cubic equivalents; subdivision reconciles differing segment counts without
changing either endpoint shape. Direct curvature editing remains immediate,
and reduced-motion preferences disable route movement animation. The routing worker validates
completed curves against the committed Zone polygons; an unsafe final path is
hidden. Temporary endpoint connectors are exempt from collision checks until
that completed result arrives. Renderability diagnostics use the final
rendered-curve checks.
Curved and sigmoid routing searches attachment points around both Zone
perimeters, including corners and positions along sides, rather than requiring
the nearest boundary pair. It compares usable direct curves by rendered arc
length, then searches obstacle routes across the available attachment points
when a direct curve cannot be formed. Source and destination Zone interiors
are obstacles too: outgoing and incoming paths may touch their attachment
boundaries but cannot cross their owning Zones. Candidate curves are checked
after lane placement; unsuitable anchors are replaced by anchors on another
side. All attachment points and route choices remain derived render state.
Automatic attachment search prioritizes normal or reduced curvature across the
available border positions before allowing an increased bend at any anchor.
Within that preferred group it compares rendered route lengths. Larger bends
remain a last resort when gentler attachment choices cannot form a route;
saved manual curvature preferences are preserved.
Adjustments stop at the last valid
position when they would enter a Zone or leave the canvas. Escape or pointer
cancellation discards the drag; release commits one validated undoable edit.
Finishing a route or curvature drag preserves the existing Edge selection.
Edge Properties provides Reset curvature to restore the newly created default
curvature and orientation for each selected Edge's current shape. It commits
one validated undoable edit, preserves selection, and is disabled when all
selected Edges already use defaults or the tab is read-only.
These controls appear only for selected Edges in the Edge tool and are disabled
in read-only tabs. Curve badges move along the curve while editing to leave the
midpoint handle accessible.
Edge Properties includes the same color palette control as Zones. Edges default
to Automatic, using canvas luminance; choosing a palette color overrides it for
the path and arrowheads. Use automatic color clears the override. Color changes
apply to selected Edges through validated history. Invalid-route diagnostics
remain red.
When an Edge is selected, the canvas status badge summarizes its source,
target, movement and visibility selections, tags, and notes, without shape.
Unrelated Edges may cross, while coincident
segments are discouraged. Existing unroutable Edges retain their last valid
route with a warning; a newly unroutable Edge shows endpoint warnings without
a path. These warnings are non-blocking rendering diagnostics, not graph
validity. Record unroutable warnings in the encounter Log as well as on canvas.
Valid Edge paths, arrowheads, and transient creation previews use
the canvas background luminance to choose readable dark ink or white. Red
route diagnostics remain red regardless of the canvas luminance.

### 4.6 Annotation

Non-game objects:

- arrows
- text
- markers
- measurements
- GM notes
