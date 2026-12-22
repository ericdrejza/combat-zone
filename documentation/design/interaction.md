# Interaction model

## 5. Interaction Model

### 5.1 Toolbar System

Tools define interaction behavior:

- Background Tool
- Zone Tool
- Edge Tool
- Annotation Tool
- Actor Tool
- Select

On desktop, the non-toggle icon-only Engage and Disengage actions sit in the
right sidebar header. When expanded, the actions align left with space between
that group and the collapse button on the right. When collapsed, the actions
stack beneath the expand button, Engage first and then Disengage from top to
bottom. Engage groups the currently selected actors independently per zone: a zone
with fewer than two selected actors is a no-op; otherwise those actors are
removed from their old Engagements, unselected old members remain, and the
selected actors become one Engagement. Any resulting group with fewer than
two members dissolves. The complete operation is one history-tracked action.

On desktop, the non-toggle icon-only Disengage action appears beside Engage
and uses the Lucide `Unlink2` icon. It is enabled when any selected actor
belongs to an Engagement and removes only the selected engaged actors; any
undersized group auto-dissolves in the same history-tracked action.

On compact screens, Engage and Disengage use the canvas action row. When the
Actor or Select tool is active, the bottom-left canvas action row shows Engage
only when at least two selected actors share a Zone, and shows Disengage when
at least one selected actor belongs to an Engagement. If both are shown,
Disengage is to the right of Engage. Delete remains the leftmost action when
it shares that row.

Panning is handled by right-click drag rather than a dedicated toolbar tool.

Each tool defines:

- selectable entities
- drag behavior
- click behavior
- keyboard shortcuts
- tooltip description (mandatory UI element)

Interface settings offer a Tool Menu preference: Dropdown,
Dropdown (small screen only) (default), or Expanded. The small-screen option uses dropdown selection
below 1024px and the expanded toolbar otherwise. Dropdown selection shows the
current tool and retains its toolbar element with subtools in their normal
position relative to that element. Keep toolbar tool definitions as a compact
list without embedded separators; `ToolMenu` supplies a divider between
adjacent tools only in Expanded mode. Clicking a tool in Expanded mode scrolls
the row to reveal
the clicked tool and its subtools first, then the next tool and then the
previous tool as space allows. Compact subtools start
at the beginning of their own row. Dropdown mode omits tool dividers. Tool switching and keyboard shortcuts share
the same active tool state across presentations.

Every primary tool has an established icon. At viewport widths below 1024px,
the primary toolbar is an icon-only, horizontally scrollable row with a trailing inset and touch
targets of at least 44 CSS pixels. The scroll area includes a small trailing
inset so the final tool can be brought fully into view. Holding a tooltip-bearing
element with a
touch pointer for 500ms shows its tooltip without activating the control;
mouse input continues to use hover and keyboard focus exposes the same help.
The selected tool's
subtools render in a horizontally scrollable bar below the primary row. The
current zoom percentage remains persistent in the compact toolbar; the
Encounter name is available from the far-left rename button's touch-hold
tooltip. The rename button is the first icon in the same horizontally
scrollable compact toolbar row as the other tools.

On mobile, selecting one or more Zones, Edges, or Actors with its matching
entity tool shows an icon-only Delete control at the bottom-left of the canvas.
The control deletes the complete current same-type selection through the same
history-tracked workflow as the keyboard Delete command.

Zoom is a utility rather than an entity-editing mode. On compact screens it is
a primary toolbar icon whose controls occupy the subtool bar without changing
the active editing tool. In compact Dropdown mode the Zoom button sits immediately
before Settings. Below 768px, opening Zoom replaces the active tool's subtools.
From 768px through 1023px, both sets can share the subtool bar with Zoom aligned
to the end. On larger screens the zoom controls remain at the
right edge and can collapse to or expand from a single icon. Interface > Toolbar
provides an “Expand zoom controls on start” switch, off by default, that sets
the initial expanded state on desktop and compact screens. Changing the
preference affects the next session; manual expansion remains session-only.

### 5.2 Selection Rules

- Multi-select allowed per active tool type
- No cross-type selection (zones vs actors)
- Shift-click → toggle selection
- Ctrl-click → contextual action (e.g. disengage)
- Box select supported
- Ctrl+Shift → additive box select
- Number hotkeys focus actor layout groups:
  - `1` selects all hero actors in the current selection scope.
  - `2` selects all enemy actors in the current selection scope.
  - `3` selects all neutral actors in the current selection scope.
- `Tab` selects the next actor within the currently focused layout group.
  Repeated `Tab` cycles forward through that filtered group using collection
  `allIds` order.

### 5.3 Drag & Drop Behaviors

| Action                  | Result            |
| ----------------------- | ----------------- |
| Actor → Zone            | Move actor        |
| Actor → Actor           | Create engagement |
| Actor → Engagement      | Join after intent |
| Actor → empty zone      | Leave engagement  |
| Engagement → Engagement | Merge engagements |
| Actor → Zoneless        | Remove from zone  |

Dragging multiple selected actors moves all dragged actors. Cross-zone drops
are allowed and preserve the established actor/group move semantics.
While a proper subset of an Engagement is dragged, every connector branch
touching a dragged participant retracts with the same 30px behavior as a
single-actor drag, so no settled branch lingers behind. When every participant
of an Engagement is dragged, its token and complete connector network instead
translate by the same transient vector as the actors. This complete-group
preview applies before drop even when the destination is another Zone.
With the Zone tool active, movable Zones show an open hand on hover and a
closed hand while dragging. Dragging a Zone translates its derived actor
placements, Engagement tokens, and Engagement connectors by the same transient
vector as the Zone polygon.
The move does not repack Zone contents during the drag.

Hovering an unengaged target actor, an existing Engagement participant, or an
Engagement token for 500ms during an Actor drag shows an engagement-intent
symbol. Dropping after that delay creates or joins the intended Engagement;
dropping before it moves the dragged actors to the target zone without joining
or creating the target Engagement. When every member of an Engagement is
dragged to another zone before intent matures, that Engagement and its
membership are preserved and its `parentZoneId` and each participant's
`currentZoneId` change to the destination zone. A partial-group quick drop
retains the established behavior: moved actors leave their old Engagement and
unengaged actors remain unengaged.

Once an actor's 500ms engagement intent over an actor or Engagement target has
matured, or while an Engagement token is over another Engagement token, the
Engage action uses its active color. The matured actor intent marker is
a circular badge containing the crossed-swords Engagement icon. An Engagement
token targeted by a token merge drag is outlined with the same readable color
as its Zone name. When an engaged actor moves beyond its 30px tether without a
matured engagement target, the Disengage toolbar action uses its active color.
These previews are transient interaction state and do not create history
entries.

### 5.4 Engagement Interaction

- Engagement = group of participants
- Transitive by definition
- Supports merge/split via drag interactions
- Objects (Actors) can participate (not just combatants)
- An Engagement token is draggable in the Actor and Select tools.
- Clicking an Engagement token selects all of its participant actors.
- Token drag previews use MotionValues so pointer movement does not cause
  canvas-wide re-renders. If a token is not dropped onto another token to
  merge, it slides from its released point back to its derived settled position
  without a domain mutation; connector token endpoints follow the preview.
- Dragging an engaged actor keeps its connector visible until it has moved 30px
  from its settled position, then recoils it to the Engagement token center in
  approximately 150ms using Motion. If the actor returns within that same 30px
  tether distance before drop, the actor remains in its Engagement and returns
  to its settled position without a domain mutation. The settled layout, rather
  than this drag transition, owns connector-routing guarantees.

### 5.5 Edge Interaction Toggle

Validation modes:

- OFF (freeform)
- ADVISORY (warnings only)
- ASSISTED (soft blocking + prompt)
- STRICT (hard validation blocks invalid moves)

Geometric fit is a universal invariant across all validation modes: an actor
move or creation, or an engagement change, that would place overlapping actors
or would leave no valid in-zone footprint is rejected in OFF, ADVISORY,
ASSISTED, and STRICT modes. Other validation messages retain the mode behavior
above.

When a FLEX zone is resized below the minimum size needed for its actors, the
attempted polygon is uniformly enlarged to the smallest size that supports
every actor without overlap. Uniform scaling preserves the shape proportions
and the aspect ratio of the attempted resize. If an actor footprint resize
would require this automatic zone enlargement, STRICT rejects the actor
resize, ADVISORY and OFF apply it with a validation note, and ASSISTED asks
for confirmation before applying both changes.

### 5.6 Canvas Viewport Navigation

Viewport navigation is session-only perception state and does not change
encounter coordinates or create history. Zoom ranges from 20% to 400%; zoom-in
and zoom-out use 10-point steps and preserve the viewed canvas center. Zoom to
fit shows the complete canvas within the available viewport. The toolbar shows
the current percentage and provides an explicit reset to 100%. At 100%, equal
logical actor sizes have equal perceived sizes regardless of canvas bounds.
Loading a different encounter initially zooms it to fit.

The toolbar zoom-in and zoom-out buttons support the shared hold-to-repeat
behavior: one immediate step, followed by repeated steps after 400ms at 80ms
intervals, stopping at the zoom bounds. Fit and reset buttons remain single
actions. Ctrl + wheel up/down provides additional 10-point zoom steps around
the pointer, independently of the customizable zoom shortcuts. Its switch is
on the Fixed shortcuts row in Keybind settings and defaults on. While enabled,
Ctrl + wheel cannot trigger browser page zoom, including outside the canvas.
Canvas scale and its compensating scroll update together before paint. Player
preview and projection consume that committed camera snapshot, so a new zoom
never appears with the previous scroll position. Rapid navigation input composes
without dropping zoom steps or changing the pointer anchor.

A canvas-size mutation preserves zoom and keeps the same proportional canvas
point centered by mapping it through the top-left resize transform. When the
rendered canvas no longer overflows an axis, it centers on that axis.

The canvas viewport scrolls on both axes with scrollbar chrome hidden. The mouse wheel scrolls vertically,
Shift + mouse wheel scrolls horizontally. Keyboard panning uses configurable,
initially unbound directional shortcuts. Right-button drag panning is enabled
by default and configured in Canvas Settings. A right-click without a pan gesture retains the
active tool's existing context action. While the Ruler tool is active, right-drag
pans without changing placed points; a stationary right-click removes the last
placed draft/edit point. On browsers that emit a context menu on button press,
the context action waits until release so a pan cannot remove a point.

Touch input uses one pointer for the active tool's normal editing gesture and
two pointers for midpoint-preserving pan and pinch zoom. Touch holds anywhere
in the application do not invoke browser or application right-click context
actions; context actions remain available through normal mouse right-click
when testing a compact layout. Touch multi-selection is exposed as a subtool
toggle because modifier keys are not available.
Perception-only touch navigation does not create history.

### 5.7 Keyboard Actor and Viewport Commands

Actor and Select tools support arrow-key zone movement and Shift+- / Shift++
size changes for selected actors. Size steps follow small, medium, large,
xLarge and leave actors at a bound unchanged. Movement preserves complete
Engagements travelling together, disengages partial groups, and commits the
final batch atomically through validation and history. Actor positions remain
derived. Zoneless actors and actors without a directional destination remain
stationary. Paste prefers the copied actor's valid zone, otherwise the selected
Actor target zone, otherwise zoneless.

Directional movement compares zone centers in the requested half-plane. Origins
with any Edges use only connected destinations respecting unilateral direction;
origins without Edges use the nearest directional center. Parallel traversable
Edges combine restrictions: any blocked rule excludes that destination, any
skillCheck requires individual adjudication, and difficult remains informational.
For multiple connected candidates, horizontal movement orders top-to-bottom and
vertical movement left-to-right. Perpendicular arrows cycle with wrapping;
Enter or the original movement key confirms; Escape or the configured movement
key opposite the proposed direction cancels the whole batch without moving Actors. Candidates
pulse their borders and perpendicular chevrons using the animation preference.
The movement-choice border uses the candidate Zone name’s readable text color,
including its sampled background luminance when applicable. Choice chevrons
use readable contrast calculated from the candidate Zone’s fill color luminance.
The top-left HUD shows actor names, origin -> destination, and comma-separated,
deduplicated movement rules and interaction tags in square brackets.

A single “Skill check required” dialog lists affected actors alphabetically,
with centered tokens and names beneath, amber pending/question, red remain/X,
and green move/check indicators. Clicking a token selects it. “Remain in current
zone” and “Move to zone” adjudicate and advance to the next pending actor; the
last pending decision appends “and proceed”. “Move all unadjudicated actors and
proceed” resolves pending actors while retaining existing decisions. No move
occurs until all choices complete. Escape, backdrop, or close cancels the batch.
After adjudication, differing final destinations (including stationary actors)
require “Actor destinations differ” Cancel/Continue confirmation. “Don't show
this warning again” persists only on Continue, resets with Interface preferences,
and can be restored in Combat settings.

H toggles a compact heal/damage dialog in Actor and Select tools with actor
selection. Alphabetically ordered actor names wrap with centered spacing on their
own row below the close button. Minus,
centered positive-integer amount, plus appear above Apply Heal (left) and Apply
Damage (right). Existing HP bounds, skipped-actor confirmation, writer boundary,
and history rules apply. H, Escape, backdrop, and close dismiss without applying.
Successful application closes by default; Combat settings can keep it open.
The Status panel also places the amount decrement control before its value. The amount
field fits its content with a comfortable two-digit minimum; the dialog uses a
compact width to keep its controls close. Enter in the amount field retains the
draft and focuses enabled Apply Damage without applying it. Subsequent Tab and
Shift+Tab use the normal dialog focus order.

L opens the same Library section as the toolbar for the active tool. P pauses
or resumes all active audio and is a no-op without playback. Minus/plus zoom
out/in; Ctrl+Left/Right fit width/height, Ctrl+Up fits the canvas, and Ctrl+Down
resets zoom. Pan directions are initially unbound, replacing implicit focused
arrow scrolling. Keybind settings arrange four pan assignments on one row and
offer atomic WASD/Arrow Keys presets. Conflicts require confirmation before
unbinding displaced editable actions; read-only bindings cannot be displaced.
All navigation is session-only. Text editing and unrelated modal workflows
suppress application shortcuts. Stored existing assignments take precedence
over conflicting newly introduced defaults.


### 5.8 Player View and Projected Viewport

V toggles a GM player preview that replaces the workspace, including its panels
and editing toolbar. The Player Preview header has a responsive GM-only navigation strip with
exit, zoom/fit/reset, player aspect ratio, and dropdown controls. Player
controls start with Follow GM View, Player Preview, and Player Window in the
extended zoom dropdown in the GM toolbar, compact zoom controls, and preview
navigation strip. Follow GM View always uses the unbroken link icon; its active
state indicates whether following is enabled. All three controls keep the
dropdown open. Switching preview transfers that open menu to the active header.
The preview header is labeled “Player Preview” and keeps exit and aspect-ratio
controls on the left and always-expanded zoom navigation on the right, wrapping
as needed on compact screens. It shows Toggle Player Window while no player
window exists; once one exists, it shows that window's fullscreen control.
Right-click drag panning follows the existing Canvas Settings preference.
Ctrl+Shift+V opens or closes a browser-owned, canvas-only player window. Both
shortcuts are customizable and respect editing/modal/repeat guards. Select now
defaults to S; inherited Select V preferences migrate without discarding real
customizations. Exiting preview restores the GM's tool and selection.

Preview and popout share the same live scene and visible region. They include
entity movement, geometry/appearance/name previews, resource bars, conditions,
locked rulers, and active ruler measurements. They omit selection and targeting
cues, editing handles, tool cursors, panels, and editor dialogs. Skill Check edge
badges are GM-only; their edges, other badges, and movement rules are unchanged.
There is no separate trap property or trap behavior.

Follow GM is enabled initially. Both outputs expand the GM-visible region
around its center to the selected aspect ratio without stretching the scene
or changing zoom. A fixed-ratio frame may letterbox inside the browser window.
Navigation in the following preview adjusts the GM camera. Turning follow off
preserves the displayed center and zoom and enables independent navigation.
Turning follow on resumes GM framing. The player popout accepts navigation
only while independent. Right-button drag pans independently of the GM's
preference. The popout shows zoom controls only while independent; those
controls can collapse. Its More Zoom Options menu state is local to that window,
and the player-facing menu omits Player Window, Player Preview, and Follow GM
View toggles. The GM toolbar and preview retain those shared toggles.

The popout always has its upper-right fullscreen control. The GM preview
header shows a player window opener next to the aspect-ratio selector until
the popout exists, then shows that window's fullscreen control. Both fullscreen
controls target the popout and track the same browser state. The GM control is
disabled when fullscreen is unavailable. A browser-granted automatic-fullscreen permission, or a valid recent
interaction in the player window, permits immediate entry from the GM header.
Otherwise the GM control automatically focuses the player window and arms Enter or Spacebar
to request fullscreen. Both outputs display the keyboard instruction; no click
on the player-window button is required. Only Enter or Spacebar in the armed player window
confirms, ignoring repeats, composition, modified chords, text fields and modal
workflows. Escape, player-window blur/backgrounding/closure, or a fullscreen
change clears the pending handoff. The application never simulates user input.
Exiting remains immediately available without automatic-fullscreen permission,
and the direct player-window button still supports ordinary fullscreen clicks.
Both controls share pending/fullscreen state and track browser-initiated exits.
Browser rejection preserves the view and permits retry through the controls.
Fullscreen changes only presentation, preserving camera and history.

Canvas Settings and Player Preview both offer Full, 16:9 (default), 16:10,
4:3, 21:9, and Custom. Full uses the available popout area
while it is open and the preview's drawable area otherwise, tracking those
dimensions as the player window resizes. Both outputs share the selected frame.
Custom
ratios accept positive whole-number width and height proportions, including
portrait ratios. Invalid drafts leave the valid frame intact. Ratios define
framing and letterboxing; SVG output automatically scales to each window/display
without selecting a pixel resolution. Fit, Fit Width, and Fit Height use the selected player frame in both follow
modes. Independent fit uses a stable logical frame and following fit adjusts
the GM camera for the expanded region. Legacy saved pixel dimensions migrate to
their equivalent ratio, preserving framing.
Canvas Settings persists the default ratio, and Canvas reset restores 16:9.
Preview ratio changes override the default for the session, surviving
popout reopening and encounter changes. Reload uses the saved default. Loading
another encounter resumes following GM. All camera, follow, preview, and popup
state is session-only; projection controls never change encounter history or logs
and remain available in read-only tabs and every validation mode.

### 5.9 Focus Light

Focus is a temporary canvas laser pointer for directing players' attention. Its
customizable shortcut defaults to F. Canvas Settings → Focus offers Hold shortcut
(default) or Press to toggle. Holding ends on key release; toggle ends on the next
press. Auto-repeat never toggles repeatedly. Escape, window blur, backgrounding,
encounter changes, and activation-setting/shortcut changes clear active Focus.
Typing and modal workflows suppress activation. Existing customized shortcuts
take priority over the new F default.

The glowing red circle follows the GM pointer precisely, with a smooth flowing
trail behind it. It appears above the scene and rulers in the GM canvas, player
preview, and player window at matching canvas coordinates. Preview input accounts
for both projection letterboxes; the light hides outside the canvas/visible scene
and resumes on re-entry while activated. Player output does not control Focus.
An existing pointer gesture must finish before Focus activates. While Focus is
active, canvas editing and editing shortcuts are suppressed, preserving the
current tool and selection. Ending Focus restores normal canvas interaction.

Canvas Settings → Focus includes the shared color picker (red by default), tail
length (50% by default; zero removes the trail), and glow intensity (65% by
default; zero removes the glow). The tail range is capped so 50% corresponds to
the original 15% length and 100% corresponds to the original 30% length.
Preferences persist locally, synchronize through
the Canvas preference mechanism, and reset with Canvas Settings. Reduced-motion
mode retains the pointer but removes the flowing trail. Motion drives one shared
pointer/trail animation for every output. Focus activation, coordinates, and
trails are session-only: they never modify encounter state, undo/redo history, or
logs, and remain available in read-only tabs and all validation modes.

## 9. Selection System

- Tool-dependent selection scope
- No cross-type selection
- Multi-select supported
- Familiar modifier keys (Shift, Ctrl, Box select)

### Find and locate entities

Ctrl+F opens Find on the GM canvas with a search field and a close control.
The canvas dims and case-insensitive substring matches for named Actors,
Zones and locked Ruler artifacts remain uncovered, including Actor resource
bars, conditions, token labels and ruler measurement captions. The preselected suggestion has a steady outline;
hovering or focusing a suggestion gives its entity a glowing outline. Choosing
a suggestion completes the field, highlights only that entity, and pans to its
location while preserving zoom. Returning focus to the search field restores
matching suggestions and their previews without another pan. Repeating Ctrl+F
focuses the field and selects its current text. Unplaced
Actors are revealed in the Zoneless Actors panel. Enter selects the located
entity, switching to Select if the current tool cannot select an Actor or Zone.
For Ruler artifacts, Enter or clicking the located artifact opens its saved
Properties target. A different unfinished ruler measurement remains active and
the located artifact stays highlighted until that measurement is finished.
Selecting any entity,
pressing Escape, or using the close control ends Find. The active tool and ordinary canvas interactions remain available
throughout Find, which is session-only and does not change encounter history.
