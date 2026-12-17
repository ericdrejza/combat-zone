# Actor placement and grid

## 14. Actor Placement System

Zones & engagements share layout engines.

Layout strategies:

- FLEX
  - Tokens are spread evenly around the zone
- SEQUENTIAL
  - Tokens are placed in a predictable order around a zone based on the shape.
  - For non-circles, start with populating the zone just inside the corners (verticies)
  - For circles, start populating inside the circle at the top and work clockwise
- SPLIT (SPLIT is not a layout strategy, but rather a category of layout strategies)
  - With exactly one active faction section and no Engagements, use the
    corresponding non-split strategy, including its spacing defaults.
    Hero and Ally share one faction section. Retain the saved split strategy
    so additional factions automatically restore splitting. Engagements retain
    their dedicated sections even when all actors belong to one faction.
  - SPLIT_FLEX
    - Each faction is an isolated section whose tokens use section-scoped FLEX
      space-around distribution.
  - SPLIT_SEQUENTIAL
    - Tokens are centered in predictable, aligned, wrapping lines within their
      isolated section in a zone.
      - options: left -> right, top -> bottom
  - Engaged actors are excluded from faction sections. Each active Engagement
    dynamically receives one isolated section, ordered by `engagements.allIds`,
    between the hero and neutral sections. Its participants and 24px token fit
    within that section. Unengaged actors remain in their faction sections.

In Zone movement, Actor and engagement positions inside zones are not persisted
in EncounterState. Unlocked actor coordinates follow §17. Layout strategies derive render targets from the normalized
entity collections, collection `allIds` ordering (which records the latest
zone-entry order for actors), each entity's layout strategy, and each entity's
layout orientation. All strategies derive deterministic polygon-footprint
coordinates using rendered actor shapes for every Zone shape. Automatic packing prefers a
16 canvas-unit Zone-border gap, retrying at 12, 8, then 4 canvas units; 4 is
the hard minimum. Actor footprints prefer 16 canvas units of separation and
may reduce to a 4-unit hard minimum in dense layouts. Zone geometry itself
remains coordinate-based because Zones are canvas objects.

Engagement clusters keep participant tokens comfortably close to their
Engagement token without overlap. Participant spacing prefers a 10 canvas-unit
gap and uses 2 canvas units as the hard minimum in dense layouts unless two actors are joined by
an actor-to-actor connector. Anchored actors retain at least 10px of visible
edge-to-edge space so the 2px connector remains legible. Settled connectors
avoid actor footprints and other connector lines. Routing uses bounded
best-effort direct paths; when a direct path is unavailable, it falls back to
a same-style actor-to-connected-actor network/tree. Direct routes may share
their own Engagement-token endpoint. A fallback tree may instead meet at a
connected participant endpoint, but otherwise preserves those avoidance rules.
When both routes are valid, a token-to-actor spoke is preferred unless the
shortest actor-to-actor branch is at most half the spoke length. The ratio is
a configurable layout constant. An obstructed route is never selected solely
because of this length preference.
Every participant must have exactly one routed connector either from the
Engagement token or from an already connected actor. A derived layout with an
unreachable participant is invalid and is blocked in every validation mode.
Collision checks use complete rendered shapes rather than center-distance
proxies: circle/circle, axis-aligned rectangle/rectangle, and
circle/rectangle pairs must retain the minimum gap. Tokens are circular
footprints. Connectors avoid complete circle and rectangle areas, and
independent 2px connector strokes retain enough center-line separation that
their painted areas do not overlap; only the already-defined shared token or
participant endpoints are exempt.
Engagement membership has no numeric layout cap: FLEX first tries multiple
concentric participant rings. If radial candidates cannot fit all groups, the
complete Zone is repacked with token-anchored serpentine chain candidates,
from elongated to compact and from the Zone boundary inward. Capacity is
limited only by whether all actor and token footprints fit the Zone with valid
connectors.
Every settled Engagement actor and token retains at least 4 canvas units between its
outer footprint and the Zone boundary. Curved and sloped Zone edges use the
shortest center-to-polygon-edge distance for this check rather than sampling
only cardinal footprint points.
In a FLEX Zone with sufficient room, engagement participants prefer 10 canvas
units between footprints, with a 2 canvas-unit minimum in dense layouts. In split layouts, Engagement
participants first align in a line along the visible section-divider axis:
LEFT_RIGHT splits use a vertical line and TOP_BOTTOM splits use a horizontal
line. If that line cannot fit a larger group, participants wrap into parallel
lines within the same section. Obstructed token spokes use the same
actor-to-actor connector chaining described above.
When an ordinary FLEX Zone contains multiple Engagements, candidate centers
prefer separate Zone-local regions: each later group balances distance from
already accepted Engagement tokens with usable distance from the Zone edge.
This is a placement preference, not reserved space; compact and chain
fallbacks remain available when density requires them. Split layouts continue
to use their isolated sections instead.

Rule:

- Actors dropped within zone outside engagement return to original position if invalid drop
- Engagement changes and actor/zone layout changes are rejected when any
  Engagement participant cannot receive a token-to-actor or actor-to-actor
  connector; this applies in every validation mode.
- After packing, a separate hard validator audits every actor/actor,
  actor/token, and token/token pair. Any intersecting rendered area blocks the
  state change in every validation mode, independently of the candidate
  packer's internal checks.
- Actor movement or creation is rejected when FLEX cannot fit the
  resulting actor footprints without overlap; this rejection applies in every
  validation mode.
- FLEX zone resizing enlarges an undersized target to the smallest uniformly
  scaled polygon that fits its actors.
- Actor footprint resizing follows the validation-mode policy in §5.5 when
  enlarging its zone is required.

## 17. Encounter Placement Rules and Grid Layer

An Encounter owns one independent `grid` configuration and `movementRules`:
`zoneLocked`, `snapToGrid`, `snapZoneVertices`, `allowOverlap`, and `trimTokens`.
These are independent rules shared by all actor-editing tools, not mutually
exclusive movement modes. New encounters default to Zone lock on and all other
rules off. Canvas settings can change defaults for future encounters.

Zone and Grid are separate toolbar tools, with Grid immediately to the left of
Zone and a vertical separator between them. Selecting either does not change the
rules. Zone begins with a separate Lock/Unlock group, followed by its shape
subtools with VectorPolygon for Polygon and Waypoints Cell Tracer last in that
group. Grid contains Eye, Magnet (Snap Actors and Rulers to Grid), and VectorSquare
(Snap Zone Vertices to Grid) together; Blend (Overlap); LayoutGrid alignment
followed by Grid Settings together; and Scissors (Trim). Background has no grid subtools. Zone, Edge, and Engagement
features remain available regardless of Zone lock. The old cycling button and
Free tool are removed.

With Zone lock on, actor placements remain derived from automatic Zone packing.
With actor snapping too, packing reserves disjoint actor anchor-cell sets inside Zones,
retaining layout strategies, split sections, orientations, and permitted
Zone auto-resizing. Each reservation includes all four square/three hex cells
for Large and all nine square/seven hex cells for xLarge. Full actor footprints
must fit inside the Zone and canvas. Artwork may extend beyond its reserved
cells. Locked arrows retain existing
Zone/edge destinations, followed by packing. Actors placed outside all Zones go
to the Zone list. Zone lock forces Overlap off and disables its control;
unlocking does not restore Overlap automatically.

Moving a Zone preserves every edge vector by applying one translation to all
vertices. With vertex snapping enabled, regular square/hex grids snap that
translation to the lattice, including rotation. On warped grids, snap the
starting drawing control and translate rigidly; reject and log any move whose
remaining controls cannot stay snapped. Never resnap vertices independently
as part of a move. Reshaping and grid geometry edits retain vertex reconciliation.
After a Zone drop, its geometry and drag offset settle from the drop position to
the final position with the same Motion spring as Actors. Direct dragging remains
immediate, and reduced-motion preferences disable the settling animation. Keep
the requested snapped position as a transient preview while asynchronous
validation runs. The actual encounter changes only after acceptance; rejection
animates back to the original position. Connected Edge routes update against
the transient geometry during movement and validation, then the accepted position.
For locked Zones with Actor snapping off, rigid moves preserve Actor packing.
Their acceptance checks run before release returns, with render-only Edge
diagnostics left to the route worker. A valid drop becomes the next gesture's
baseline immediately, independently of settling. A subsequent drag freezes the
Zone at its visible position and supersedes earlier pending gesture work. An
invalid drop returns to the last accepted placement, not the start of earlier
movements. Each accepted drop remains a separate undoable movement.
A released resize waiting for validation remains a separate undoable edit when
another gesture starts. The next gesture starts from its displayed resized shape
and keeps Actors following that shape. Its final move is validated against the
accepted resize, or the prior valid size if the resize is rejected. Earlier
completion callbacks cannot clear the newer gesture or restore stale geometry.

With Zone lock enabled, resizing previews Actor centers proportionally within
the Zone's displayed bounds, using the original-to-preview bounds transform.
Actor artwork and token sizes remain fixed; Engagement tokens and participant
connectors follow the same transform. This is transient visual feedback and
does not pack Actors or change encounter history during the gesture. Release
retains the normal validated Actor-fit and final placement workflow. Final Actor
placement animates from the visible resize preview, retaining that preview while
packing is pending.

While a Zone shape or polygon/Cell Tracer draft is being drawn, or a Zone is
being moved or resized, fade out the canvas Zoneless panel. Fade it back in when
the interaction completes or is cancelled, preserving its expansion and sizing
preferences. Use a 200ms Motion ease-in-out fade and make it immediate when
animations are disabled. Keep the panel mounted; disable pointer, keyboard, and
accessibility interaction as soon as hiding begins so it cannot obstruct editing.

With the Zone tool active, double-click within 12 screen pixels of an existing
polygon Zone edge to insert a vertex at the clicked point. Double-click within
12 screen pixels of a vertex to remove it; vertex hits take priority over edges.
Retain at least three vertices. New vertices must be at least 24 screen pixels
from every existing vertex, measured after grid snapping when enabled. Screen
distances remain consistent at every zoom. This editing applies only to polygon
Zones, without converting generated shapes, and uses the validated, undoable
reshape workflow. Reject edits that self-intersect, leave the canvas, overlap
another Zone, or violate snapping. Existing multi-point drawing drafts retain
their double-click completion behavior.

With Zone lock off, optional Actor `spatialPosition` coordinates are authoritative.
Unlocking initializes coordinates from settled placements. Actors without a
position remain in the Zone list. Manual movement updates Zone membership,
ignores edges, and preserves Engagement membership; engagement/disengagement
must use buttons or hotkeys, without drag-over activation or automatic
disengagement. Unlocked Zone moves/resizes leave actors stationary and reevaluate
membership; deletion clears membership but retains positions. Unlocked
Engagements may span Zones, keeping `parentZoneId` as their home Zone and deriving
visuals around manual positions. Locking attempts to fit members into that home
Zone. If the group cannot fit, dissolve it and resolve each actor individually;
group failure alone does not unplace actors.

With actor snapping on and Overlap off, identical anchors are occupied. Move to
the nearest fitting open anchor, breaking distance ties top-to-bottom then
left-to-right, and log the adjustment. Reject an ordinary move atomically if no
anchor fits.

For unsnapped movement, Overlap controls whether Actor footprints may overlap.
When it is off, move an Actor away from the center of an Actor it overlaps until
it no longer overlaps any other Actor. This also applies to multi-Actor
transfers from the Zoneless panel. Those transfers are packed near the release
point in stable panel order, using their existing footprints with a 10px gap,
avoiding placed Actors and keeping every footprint inside the canvas.
Use deterministic nearest-first candidate search, breaking distance ties
top-to-bottom then left-to-right; reject the entire transfer if any Actor
cannot be placed. With Overlap enabled, unsnapped movement preserves requested
positions.

Rule changes attempt valid placement and existing permitted auto-resizing before sending actors that
still cannot fit to the list. Every change and cascade is one history action.

Zone vertex snapping is independent of actor snapping and Zone lock. Enabling it
snaps existing Zones and repacks actors atomically, rejecting invalid results.
Polygon Zones snap every stored vertex to the nearest cell vertex, including
collinear vertices. Merge consecutive vertices that snap to the same point,
including the closing first/last pair; reject fewer than three distinct vertices,
self-intersection, or other invalid geometry. Rectangles, hexagons, and circles
snap all four corners of their oriented bounds controls. These corners are solved
jointly so the generated shape is preserved; width and height may adjust
independently to achieve a valid fit. Rotation release also permits a nearby valid
angle, updating the stored angle and label. Resizing retains the current rotation
and keeps the opposite control fixed. Circle
and hexagon outline samples, intermediate generated edge samples, and side-handle
midpoints need not coincide with grid vertices. Reject edits when no valid bounds
can be found rather than accepting off-grid controls or shearing the shape.
Maintain these constraints
through Zone movement, grid changes, map resizing, and automatic enlargement,
including rotated and warped grids; reject operations that cannot remain valid.

Canvas settings offers actor-center, anchor-cell-center, and geometric token/Zone
overlap membership tests. Cell-based membership has an unsnapped fallback of
actor center (initially) or geometric overlap. Small/Medium use their center cell;
Large uses all cells sharing its snapped intersection/vertex; xLarge uses its
center cell plus eight touching square neighbors or six hex neighbors.
Draggable, keyboard-reorderable deciders default to Most shared cells, Nearest
Zone Center (polygon centroid), Keep current Zone, Ask Me. Each narrows candidates
and passes ties onward; skip shared-cell counting without actor snapping.
Ask Me offers fallback when another decider follows. Exhausted unresolved choices
open a final dialog without fallback; Cancel cancels the complete action.
Preferences apply to future membership actions and synchronize across tabs.

Cell Tracer previews its closing route when hovering the starting vertex.
Cell Tracer is available only with Zone vertex snapping on and an unwarped grid;
actor snapping is independent. Snap selected points to vertices and route along
square/hex cell edges, including rotation. Prefer fewest edges, then fewest turns,
then stable top-to-bottom/left-to-right order. Insert vertices at intermediate
turns. Right-click removes the last selected point and its entire incoming path.
Preview the route and trace the closing segment using normal Polygon completion
gestures. Canvas settings defaults to rejecting invalid routes; an alternative
finds the shortest valid detour within bounds, avoiding Zone overlap and
self-intersection. Reject selections if no route exists. Switching drawing mode,
disabling vertex snapping, or introducing warp clears the draft. Save the result
as an ordinary polygon without a tracer marker or persisted control points.

Trim is available only with actor snapping, and disabling snapping turns it off.
Clip Large/xLarge hex artwork to its anchor-cell union. Square, isometric, and Small/Medium
tokens do not require clipping. Trim changes neither hit testing nor footprint
validation.

Grid supports square, pointy-top hex, flat-top hex, and configurable isometric geometry. Configuration
includes `type`, positive `cellSize`, `origin`, `rotation` in degrees, `visible`,
hexadecimal line `color`, and `opacity` in [0,1]. An optional bilinear `warp`
stores two four-coefficient maps of normalized lattice coordinates; absence
means standard alignment. Cell size is the map-scale value described above.
Origin is a square/isometric vertex or a hex center. Isometric grids project
square lattice coordinates using x=(u-v)/2, y=(u+v)×tan(angle)/2 before origin and rotation;
they retain square adjacency and full-cell reservations. Defaults are 64-unit squares at (0,0), zero rotation, hidden lines,
#808080 color, and 0.5 opacity. Grid visibility is independent of snapping; hiding lines does not disable snapping. A separate SVG Grid Layer renders above Background
and below Zones, clipped to the canvas. It works without a background image.

Grid Properties appears when the Grid tool is selected and contains type,
line style, line color, and line opacity. Type changes commit immediately without Apply.
Color and opacity preview in transient interaction state and commit once when
focus leaves their control. Line style commits immediately. Line color retains its native color input; clicking
it again blurs the field, closes its picker, and commits its draft.
Grid Settings retains all existing fields in an Apply/Cancel form with transient
preview. Typed cell-size, rotation, and origin X/Y edits stay local to their
field until it loses focus; Enter blurs the field before submitting. Blank
rotation and origin fields become zero on blur; blank cell size restores its
previous valid positive value, preserving fractional sizes. Increment/decrement buttons,
held repeats, and arrow-key stepping update the preview immediately.
Numeric fields select their current text on focus and click for quick replacement.
Isometric also offers a projection-angle field from 1–45°. Detection
estimates this angle automatically; manual alignment uses the configured angle. Alignment temporarily owns previews and disables Properties editing.
Configured zoom-in/out, fit, fit-width, fit-height, and reset shortcuts remain
active while Grid Settings is open, including focused fields; other shortcuts
retain modal protection.
Opacity uses the Zone-style percentage slider;
visibility uses a switch. Increment/decrement first reaches the next integer
in that direction, then steps by one, except rotation. All Grid Settings
increment/decrement buttons support holding: repeat after 400ms, every 80ms,
stopping on release, leaving the control, cancellation, or a disabled bound.
Rotation clicks step by
0.1 degrees; holding for 400ms repeats every 80ms, continuing by 0.1 degrees
until reaching the next whole degree without overshoot, then stepping by 1
degree until release.
Rotation values round to the nearest hundredth. All grid types accept a full
turn, wrapping 360 degrees to 0 and decrementing below 0 to the end of the turn.
Calibration
snaps angles within five degrees of a multiple of 45 degrees to that angle.

The LayoutGrid alignment subtool offers simple or four-quadrant alignment.
Grid Settings is a toggle: its subtool is active while open, and clicking it
again closes the dialog and cancels its unapplied preview. The LayoutGrid
subtool also shows its active state; clicking it again cancels alignment,
clearing sampled points and its unapplied preview.
The user selects Square, Hex flat, Hex pointy, or Isometric (last) before choosing Simple,
Four-quadrant, or Detect Grid. Selected compact toggles have a checkmark and
distinct fill. Square/isometric alignment uses all four consecutive vertices around one
cell; hex alignment uses three consecutive vertices. Four-quadrant alignment
repeats this in top-left, top-right, bottom-right, and bottom-left cells, for
sixteen square/isometric clicks or twelve hex clicks. A jump button initially
navigates to the far top-left corner, then advances to top-right, bottom-right,
and bottom-left after each completed cell. It remains available while sampling
the current quadrant, preserves zoom and temporary zoom restoration, and hides
after all samples are placed. Right-click removes the last point and updates
the required jump destination. Reset returns the jump destination to top-left.
The instruction panel can be moved by its handle or keyboard arrows to uncover
vertices. A temporary maximum-zoom button sits to the right of the vertex
instructions and sets viewport zoom to 400%. Closing alignment (including Apply,
Cancel, Escape, or the LayoutGrid toggle) restores the previous zoom unless a
subsequent manual zoom command takes over. Changing alignment strategy does not
close the panel or restore zoom. This changes only the session viewport.
Detect Grid sits beside the two manual strategies; Apply is separated
from Cancel/Reset on the right. All samples fit a standard grid
and optionally a smooth bilinear warped grid. If residual distortion exceeds
3% of cell size (or one canvas unit, whichever is larger) and the warp is safe,
the user must explicitly choose standard or warped alignment before applying.
Both choices preview the result. Folded, singular, or non-invertible warps
cannot be applied; the regular fit remains available. Warping is an alignment
strategy within Grid, independent of actor and Zone rules.

Warped grids transform cell boundaries, snapping anchors, and adjacent-cell
keyboard movement together. Tokens retain the same footprint and regular
shape in every warped region. Manual origin/rotation edits transform the
warped grid as a whole; cell-size edits resize map coverage inversely; settings can
return to standard alignment. Background/canvas resizing leaves grid size,
rotation, normalized warp
coefficients, and saved actor positions fixed. Edge completion may translate
all coordinates together without changing relative placement.

Grid detection analyzes background pixels locally and offers a detected
regular grid of the selected square/isometric/hex type as an uncommitted preview.
It checks a thumbnail and, for larger images, a higher-resolution pass up to
1,152 pixels without enlarging the original. Higher-resolution matches take
precedence to reduce downsampling artifacts and spacing aliases. Faint line
edges remain candidates rather than filtering down to only intersections.
Square detection can fall back to local dark-line ridges with capped contrast
and terrain-trend removal. Projection support is normalized to prevent diagonal
pixel sampling from creating a false repeating pattern.
Analysis runs in a cancellable worker; closing alignment aborts it and cannot
publish a stale preview or change the Encounter.
It requires reliable repeated line families; highly distorted, unreadable,
or undetected images use vertex alignment.
Numbered markers, live preview, reset, Apply, and Cancel/Escape support
calibration. Degenerate points cannot be applied. Configuration previews,
detection drafts, and calibration clicks are session-only.

Actor snapping places Small, Medium, and xLarge actors to cell centers. Large
actors snap to square intersections or hex vertices shared by three cells.
Token diameters/rectangle widths remain: 45, 60, 120, and 180
logical units for Small, Medium, Large, and xLarge. Disabling actor snapping permits any position when Zone lock is off. Warping affects snapping and cell geometry,
never actor size. Actor anchor occupancy follows the Overlap rule when snapping is enabled. Every token's full footprint
must stay inside the canvas in all validation modes. Invalid operations are
rejected atomically. Fully contained outer cells remain available; partial
edge cells cannot accept a token whose footprint would extend beyond the
canvas, even when its center is inside. Applied grids automatically complete
all cells with positive-area overlap with the background, or with the original
canvas area when no background exists. There is no percentage threshold or
manual side control. Canvas bounds extend by at most one perimeter cell's
projected extent on each side, without scaling the background or grid.
For hex, rotated, and warped grids, only those completed cells render;
fragments outside their potentially irregular outline are hidden. The
background's saved frame defines coverage. Without a background, an optional
Encounter `gridCoverage` frame retains the original unpadded canvas area;
it is absent when background placement already supplies that fact.
Completion recalculates against this coverage, avoiding cumulative expansion.
Left/top changes translate the grid origin, actor positions, Zone polygons,
and background/coverage together. Settings, alignment, enabling actor snapping, and
background/canvas resizing complete cells within their existing history action.
Grid changes can reduce prior margins; existing fit/snapping validation applies.
Background resizing changes coverage dimensions, retaining its top-left anchor
before any shared coordinate rebase. Deleting a
background retains its coverage; adding/replacing one establishes new coverage.
Grid geometry edits re-snap actors to nearby fitting anchors. Snapped Actor size
changes keep the top-left occupied cell in grid coordinates as their resize
pivot, including square, hex, projected, and warped grids. Growing and shrinking
reuse that cell instead of repeatedly rounding the current center; existing
occupancy and canvas-bound validation still apply. Only resized Actors are
repositioned; appearance edits do not change positions. A group
drag translates every selected actor by the same offset, then individually
snaps each actor when actor snapping is enabled. Each complete operation is one history action.

Square arrows move one neighboring anchor; hex arrows choose the adjacent
anchor closest to the requested screen direction. Ties use top-to-bottom then
left-to-right order. With Zone lock and actor snapping off, arrows nudge by 10 logical units (10/64 of fixed rendered grid spacing),
independent of the user-facing cell-size value. Background resizing does not change this distance.
Existing viewport
navigation remains available. Holding a movement key repeats unlocked actor steps
using native keyboard repeat, throttled to a global Combat preference of
200 ms by default (configurable from 50 to 2000 ms). The first keypress is
immediate; the OS supplies initial hold delay. The interval saves on blur or
Enter, survives reload/cross-tab changes, and resets with local preferences.
Each accepted step is independently validated
and undoable; repeat events received during pending validation are ignored
rather than queued after key release. Movement measurement and optional advisory budgets follow §18; terrain and actor pathfinding are not introduced. Cell Tracer pathfinding applies only to Zone drawing.

Background sizing, fitting, adding, and replacing change image coverage and
scale Zone polygons while retaining grid geometry and saved spatial coordinates.
Automatic completion recalculates against the new coverage; overflow follows
the Interface preference above. Resizing and any spatial unplacements commit
as one history action. Deleting Background retains grid and coordinates.
Cell-size settings preview the proposed map resize without changing EncounterState;
Cancel discards the draft. Alignment and detection preview measured grid geometry
against the current map. Apply resizes coverage by 64/measured-spacing and
transforms the fitted origin with the image, preserving rotation and normalized
warp coefficients. If the exact fit violates Zone layout limits or the chosen
actor overflow policy, reject Apply and keep the current encounter; do not
clamp alignment into an approximate fit. Saved actor coordinates remain fixed except for shared edge
rebasing and enabled actor snapping. The resulting map-scale value updates inversely.
Only Grid exposes visibility, settings, and alignment buttons in
its subtool groups on compact and desktop layouts.
Rule changes, geometry
edits, calibration, movement, and canvas changes are reversible history
mutations. Applicable semantic validation keeps existing OFF/ADVISORY/ASSISTED/
STRICT behavior; edge movement and automatic Zone layout validators require Zone lock.
Geometric fit and snapping invariants apply in every mode. Imports validate
these facts, supported old documents migrate to default Zone configuration,
and unsupported newer schemas are rejected without replacing valid data.

### Isometric presentation

Isometric grids use Square reservations: Large occupies four cells about a
vertex and xLarge nine about a center. Zone snapping, Cell Tracer, completed
boundary cells, and independent actor/Zone rules use the projected lattice.
Arrow movement chooses among four edge-sharing neighbors by screen-direction
alignment, breaking ties clockwise so all four neighbors remain reachable.

The final section of Settings > Canvas offers “Project tokens on isometric grids”, off by default.
This browser-local preference projects canvas artwork, backgrounds, and outlines
with nominal grid rotation, without local warp distortion. Names stay upright
and sit 16 canvas units below the projected token extent, accounting for size,
angle, and rotation;
logical footprints, hit areas, reservations, and EncounterState stay unchanged.
Library, Zoneless, and external transfer previews stay upright. Motion honors
reduced-motion preferences. Isometric Trim uses Square behavior.

## 18. Ruler, movement measurement, and grid styles

Locked ruler artifacts have an ID, optional display name (empty when unnamed), shape options (shape, optional cone angle, and optional `showDistance`/`highlightActors` flags), map-space control points, and nullable color/opacity overrides. `EncounterState.rulers` owns these artifacts as a normalized collection. Drafts and pending geometry edits remain session-only. Shared appearance preferences are local; nullable artifact overrides inherit those preferences.


- Grid Settings owns a positive whole-number distance per cell (default 5 feet), feet/meters/custom units (only feet and meters are concrete choices; standard distance names use abbreviations from mm through km and in/ft/yd/mi), independent of map sizing.
- Grid styles: Solid (default), Dashed, Dotted, Crosshair. Crosshair retains the outer quarter of each edge at both vertices, leaving its middle half empty. Preserve settings through alignment, detection, grid changes and resizing.
- Ruler immediately left of Select: Line, Circle, Rectangle, Cone, Path. Unfinished measurements are session-only and available read-only; locking and modifying saved artifacts require writer access. Ruler snapping always follows the Actors and Rulers grid snapping setting. Highlighting is derived from actor/ruler snapping, with no separate toggle. Canvas Settings chooses cell coverage: corners or center (default), center only, strictly more than half the cell area, corners plus the first forward cone cell, or corners plus all forward cells touching the cone origin. Corner thresholds are three on square/isometric grids and four on hex grids. Corner-or-center tests corners first. The cone-origin variants use the corner threshold without the center fallback; their extra cells exclude the source cell and must have actual cone overlap. The first-cell variant follows the centerline, resolving boundary ties with normal grid snapping. Other area shapes use the corner threshold in these two variants. Snapped Line rulers already form whole-cell routes, so their cell coverage is unchanged. Coverage and overlap fractions are evaluated in unprojected map geometry, independently of display warping and the rendered arc samples. Exactly half coverage is excluded from the majority mode. The local setting updates draft and saved-artifact highlights and optional cell-based area values without editing artifacts or adding encounter history.
- Shape subtools use icon buttons: Path (Waypoints), Circle (Radius), Cone, Rectangle, and Line (RectangleEllipsis rotated 90°), together in one button group. Remove the toolbar range field. The cone angle field uses an Angle icon, selects its text on click, and commits/blurs on Enter. Path is the default ruler subtool. Click to set shape endpoints or Path waypoints; only editable control points use dragging. Once at least two points are placed, clicking near any placed Path point locks the measurement; clicking after placing a non-Path shape locks that artifact. Clicking a placed control point locks, while dragging adjusts it. Space remains an alternative locking trigger, including for edited artifacts, using only placed points; it never adds the cursor preview as a waypoint. The live cursor point is white and placed points are solid. A contextual Lock icon supports touch. Ruler hides the touch multi-select control. Touch-capable screens also show an UndoDot control: tap to pick up the last placed point, hold to clear all draft points so the next tap places a new first point. Clearing an existing edit restores its saved artifact without history. Multiple locked artifacts remain through tool switches until deleted or cleared. Locked artifacts hide all visible point markers; editable point and angle handles appear only during creation/editing. Invisible context targets remain available. With the Ruler tool active, right-click a locked artifact for an Edit/Delete/Name/Color wheel with RulerDimensionLine and Lightbulb toggles around its compact ring; Lightbulb sits immediately clockwise of RulerDimensionLine (touch-hold on touch screens); editing Paths supports appending waypoints, and other shapes expose adjustable points. Left-clicks and short touch taps through saved artifacts place points for the active ruler, including snapped cell centers; saved artifacts do not block the live preview. While creating/editing, right-click anywhere on the ruler canvas—including editable points or another saved artifact—to pick up the last placed point, retaining earlier waypoints and the live cursor preview. Repeat to backtrack one point at a time. Removing the final draft point ends creation or restores the last saved version when editing. Escape cancels/restores the entire draft. Artifact context menus open only while the Ruler tool is active and no ruler draft/edit is active. Other tools do not hit-test saved rulers for context actions. Switching tools closes the radial menu and cancels any pending touch hold. Support explicit dimensions and angles. Locked artifacts persist in the encounter, including names and individual color/opacity overrides. Creating, deleting, clearing, renaming and changing appearance use encounter undo/redo. The artifact color dialog uses the same reusable spectrum/hex picker as Settings and Zone Properties, including screen eyedropper, ordered presets, and recent custom colors. It previews valid color and opacity edits on that ruler without changing EncounterState. Save commits one appearance action; Cancel, outside click, or Escape discards the preview. Its backdrop is transparent. Right-click dragging over the open dialog or its backdrop still pans the canvas when right-drag panning is enabled, without closing the dialog or discarding its preview. Only a left-click outside cancels. A drag handle centered in the header moves the dialog within the viewport, with arrow-key movement available on the handle. Selecting a palette color keeps the ruler palette expanded for further adjustments. Its palette toggle expands/collapses without closing the dialog, and Escape closes an open palette before cancelling the dialog. Cancel is at the lower left and Save at the lower right. Geometry edits remain temporary until a click or Space locks them again as one history step; Escape restores the last locked version. Initial unfinished shapes never enter history. Dragging a Circle center translates both control points together, preserving its radius and grab offset. Its body, handles, cells, and Actor highlights stay synchronized during translation, including in Flexible mode; dragging its radius point resizes it. All editable ruler point drags preserve their grab offset, coalesce pointer updates per frame, and render directly during manipulation, including in Flexible mode. Releasing or locking flushes the latest point position; cancelling discards pending updates.
- Measurements use unprojected grid space, rendered through rotation/projection/warp. Square circles start at vertices; snapped cones choose a source cell on the first click, then switch between its nearest side midpoint or corner according to the target trajectory. Side cones face outward from the source cell. There are no manual corner/side origin controls. Square cones default to 90°, hex cones to 60°. Unsnapped cones use the clicked origin. Placed/editable Cones also expose a derived drag handle at the left arc/straight-edge junction, relative to the facing direction. Dragging it toward or away from the arc midpoint symmetrically narrows or widens the angle in whole degrees within 1–180°, preserving origin, direction, range, and the existing two stored control points. It uses unprojected geometry and follows the same draft, re-lock, Escape, and undo/redo rules as other ruler edits. Shift+wheel in cone mode adjusts the angle; other wheel behavior is retained.
- Line is one cell wide. Choose the consistent repeating grid-step pattern that best reaches the target automatically; do not expose concrete orthogonal/diagonal pattern choices.
- Saved ruler context hit targets sit beneath Actors, while ruler graphics remain
  in the overlay. Actors under an AoE retain hover and dragging, including where
  ruler outlines, points, or captions overlap them. Context actions remain available
  on unobstructed ruler areas. Ruler captions cannot be text-selected.
- Line/Path distance follows ruler snapping. Calculated area is disabled by default and can be enabled in Canvas Settings (geometric when unsnapped, summed highlighted-cell area when snapped). Circle labels show radius, cone labels show length and degrees, rectangles show width × height, and line/path labels show distance. Keep the complete artifact label within canvas bounds, fitting long names as needed.
- Each saved ruler’s radial menu owns distance-text visibility (on by default) and overlapping-Actor glow (off by default for Path, on for all AoE shapes). These flags persist per artifact with undo/redo; omitted legacy flags resolve to those defaults. Hiding distance text retains an artifact’s name. Glow matches the ruler fill color and follows live ruler previews and Actor movement. Snapped overlap compares shared occupied/highlighted grid cells; continuous overlap tests the Actor footprint against the AoE. Path highlights only Actors touched by its route line, with no continuous corridor width; snapped Paths compare cells traversed by that line. Canvas Settings includes “Actor highlight intensity for ruler AoE overlap,” a local 0–100% slider defaulting to 50%; 0% hides glow. The setting synchronizes between tabs, resets with Canvas preferences, and adds no encounter history.
- Canvas Settings provides a ruler color picker, manual #RRGGBB/#RRGGBBAA entry and opacity. Default appearance follows the theme; preferences persist locally and synchronize between tabs. “Ruler feel” offers “Rigid and Snappy” (default) and “Flowy and Flexible”; the latter adds spring flow and bounce to draft manipulation using Motion, respecting reduced-motion preferences. Locked shapes have identical geometry and appearance in both modes.
- Separate Ruler and Select with a vertical divider. R activates Ruler; N opens a rename dialog for selected actors, zones, or the targeted ruler artifact (including its active editing draft). T activates Annotation and B activates Background. In Ruler, 1–5 select Path/Circle/Cone/Rectangle/Line, 9 toggles actor movement distance, and 0 clears rulers. Canvas hints follow the current state: click to begin or continue a measurement, click a placed ruler point or press Spacebar to lock only when a draft can be locked, and right-click saved artifacts for options while idle. Only touch-capable screens show touch-hold and other touch gesture hints.
- Combat diagonal policy: 1 (default), alternating 1–2, 2, or disabled. Hex retains six neighbors.
- Actor movement limits are optional and advisory in every validation mode. Unlocked movement previews routes; pressing Shift (or Space) during a drag fixes a pivot, preserving earlier segments and optimizing subsequent movement from the new pivot. Actor movement with pivots is called pivoted movement. Right-click during unlocked actor dragging removes the last pivot point, preserving earlier pivots and the live actor position so dragging continues. Repeated right-clicks remove one pivot at a time; with no pivots remaining, movement continues directly from its original start. These draft edits do not create history entries or start canvas panning; the completed movement retains its normal single undo/redo step. No Add waypoint button is shown during a drag. The movement caption shows only distance and abbreviated units at the actor’s bottom right. A footwear icon in ruler subtools toggles that caption. Movement distance/range overlays end on pointer release, before a new actor position commits, so no new range boundary flashes on drop. The token itself retains its last pointer position during validation and settles from there to the accepted position, without replaying movement from its original position. Movement limits use a glow anchored at the latest pivot, or the drag origin before any pivots, with the remaining distance after prior tracked movement and all fixed segments. The live segment does not reduce this envelope until fixed as a pivot. Adding or removing pivots recalculates the origin, remaining distance, and alternating-diagonal parity: whole reachable grid cells when snapped, a true radius when unsnapped. This is an advisory distance envelope, not obstacle pathfinding. Zone-locked movement has ruler only.
- Turn accounting defaults off and applies only to the active initiative actor. Reset per turn (default) or per round; the reset selector is enabled only while tracking is enabled. Count accepted drags/keyboard moves; exclude placement, removal, automatic packing and map changes. Carry alternating parity within accounting periods; otherwise restart per gesture.
- Movement and accounting commit atomically. Initiative changes, deletion and accounting changes preserve exact undo/redo. Changes to tracking/reset policy/costs/measurement units clear totals; limit edits retain totals.
