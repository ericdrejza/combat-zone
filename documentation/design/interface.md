# User interface

## 7. UI Architecture

Throughout the interface, destructive warnings and warnings that block an
operation use the standard warning red (red-600 in light mode and red-400 in
dark mode).

### 7.1 Canvas Layout

[Toolbar]
[Left Panel] [Canvas] [Right Panel]
[Bottom Status / Initiative / Log]

Panels:

- dock left/right at viewport widths of 1024px and above
- collapsible
- stackable vertically
- multiple tabs for panel groups
- each Encounter persists every panel's dock side, order within that dock, and
  individual expanded/collapsed state; whole-sidebar collapse remains
  session-only
- sidebar widths fit their contents: expanded docks use the panels' width,
  while collapsed docks fit only their header and footer icon controls
- panel insertion previews track the current valid drop destination; hovering
  over the canvas or another non-drop surface previews the panel's original
  position, matching its unchanged placement if released there
- dragging a panel near the top or bottom of a scrollable dock continuously
  scrolls in that direction while more content is available, refreshing the
  insertion preview beneath the pointer; leaving the edge or ending the drag
  stops scrolling without changing encounter history
- the insertion target before the first docked panel previews in the gap
  below the sidebar header without reserving blank space above the panel
- an empty dock is treated as collapsed, including its header action layout,
  and retains a narrow drop target so panels can be moved back to it, while its
  sidebar expand/collapse control remains hidden

Below 1024px, the canvas owns the workspace and docked panels are replaced by
a bottom-right launcher and one right-side overlay drawer. The upward launcher
rail orders targets from closest to furthest from the launcher as Log,
Initiative, Status, Audio, Zoneless, Properties, and Library. Library is the
initial target. A short tap toggles the targeted panel drawer. When the drawer
is open and the target menu is collapsed, an upward chevron expands the menu.
Holding the launcher for 500ms also expands the menu and leaves the drawer in
its current state. A downward chevron above the expanded menu collapses it.
Tapping outside the menu closes it. Tapping a menu item selects that target
and closes the menu. Touching an icon selects it immediately. Sliding a held
finger across the icons selects each newly touched target as the finger moves
and leaves the menu open on release. Only the selected target displays its
label under its icon, including when the drawer is closed. A stationary long
press on a menu item shows its tooltip. An open panel replaces its content
in place, while a closed panel remains closed until the next launcher tap.
Panels fade in and out without horizontal travel. The panel leaves the launcher
rail visible and closes from the launcher, its header, backdrop, or Escape. Keyboard users can
open and select menu targets using equivalent focus and activation controls.
Focus remains within the open drawer until it closes, then returns to the
launcher.

The compact panel launcher is only available below 1024px, while the docked
side panels are hidden.

### 7.2 Panels

- Library
- Initiative
- Properties
- Log displays saved encounter chat messages. A wrench toggle (off initially)
  additionally shows session-only committed actions and blocked validation attempts.
  The header trash button clears all saved chat and system entries, including
  hidden system entries. Only user messages offer individual deletion, using a
  theme-aware red trash icon without button chrome, revealed on message hover or
  keyboard focus (also reachable by focusing the card on touch). System entries
  cannot be individually deleted. Chat sending, deletion, and clearing are independent of encounter undo/redo;
  removed system entries remain session-only. Deletion requires the writer boundary.
  The composer stays at the bottom with a Send icon at its lower right. Its textbox
  starts at one row, grows and shrinks with its content (including wrapped lines),
  hides its scrollbar, and cannot be resized manually. Desktop
  Enter sends, Shift+Enter inserts a newline, and mobile Enter inserts a newline;
  mobile users send with the icon. Blank messages are not sent.
  Each saved message includes an ID, timestamp, text, and a sender User snapshot
  (ID, name, optional name color). Until user identities exist, the sender is
  Game Master. Messages use repository persistence independently of encounter history; sending
  requires the writer boundary. Chat does not affect encounter spatial validation.
  Interface settings store a browser-wide chat name color (theme text by default)
  and a switch (off by default) to render message text in its sender's name color.
  The name color is captured when sending; the text matching switch applies to
  displayed messages. Future shared encounter participation will share messages.
- Status
- Audio
- Zoneless (when located in a sidebar)

Interface Settings includes Panel Tabs, off by default and synchronized between
browser tabs. At desktop widths, enabling it shows one active panel per sidebar.
Each footer contains icon tabs using the compact launcher's panel icons. In the
left footer, Settings sits left, tabs occupy their own centered container, and
the canvas Zoneless visibility button sits right, with space between these
groups while expanded. When collapsed, the left tabs stack above a bottom
control group, separated by a horizontal rule. That group places the canvas
Zoneless visibility button, when present, above Settings.
The right footer also centers its tabs. Zoneless
uses plain Users Round. Tabs remain available while a sidebar is collapsed.
Clicking one opens that sidebar and shows its panel. The active tab is highlighted
only while its panel is visible; clicking the active visible tab collapses its
sidebar. Clicking any tab in a collapsed sidebar opens it. Arrow keys,
Home, and End switch available tabs. Library cannot be activated with an
unsupported tool, but its tab can still be dragged.

Tab selection is session-only and resets for a different encounter. Each sidebar
starts with its first available expanded panel, falling back to its first available
panel. Reordering within a sidebar preserves its active tab. Moving a tab to
the other sidebar preserves that sidebar's active tab; when its active tab leaves,
the source activates the next tab in its prior sequence, or the previous tab if
there is no next tab. The first tab arriving in an empty sidebar becomes active.
Tab activation and sidebar expansion do not alter saved per-panel collapse flags
or enter encounter history. Inactive panel content stays mounted to retain local
drafts. Disabling Panel Tabs restores the existing stacked-panel layout.

Footer tabs can be dragged to reorder within a footer or move to the other footer,
including collapsed sidebars and an empty dock. Overflowing expanded tab rows
scroll horizontally; collapsed tab columns scroll vertically, including edge
scrolling during a drag. Their order and side are the same
Encounter panel layout used by stacked panels, with one undoable move per accepted
reorder. Invalid, cancelled, and unchanged drops do not mutate the encounter.
Hover previews are separators following insertion positions in the tab
orientation, including the beginning and end of the list; leaving the
footer returns the preview to the original slot. Compact screens keep their
existing launcher and drawer.

Zoneless is a dockable panel, initially placed last in the left dock. Interface
Settings separately chooses On canvas (default) or In sidebar, independently of
Panel Tabs. On canvas retains the visibility button and omits the Zoneless tab;
In sidebar shows its tab when Panel Tabs is on and omits the visibility button.
The sidebar presentation retains actor selection, faction grouping, and transfers.
Both presentations use a Users Round icon toggle with a pressed state and tooltip
for Group by faction.

Panels update based on selection context. The Library panel can expand only
with the Actor, Background, or Audio tool active. Its expand button is disabled
for other tools; an already expanded panel can still be collapsed.

The Library panel header has an icon-only BookOpen Library launcher immediately
left of the view cycle control on desktop and compact layouts. It opens the same
Library section as the toolbar for the active tool, with desktop hover and
touch-hold help. Opening the Library does not change encounter history.
The Asset Library shows Encounters first, separated by a vertical rule from
alphabetized asset tabs: Audio, Backgrounds, Characters, and Tokens. Characters
currently shows an empty scaffold using the shared asset explorer and card views,
with adding disabled. The future Characters feature will store separate character
records that link to existing token assets and retain state across encounters;
character behavior and its data contract will be specified with that feature.
Token asset context menus offer “Adjust image focus”, including on links. A
single default crop belongs to the original Library asset; links share it. The
shared editor shows fixed, simultaneous square and inscribed-circle outlines.
Only the source artwork moves or scales beneath them. A zoom slider spans
100–400%, where 100% is the smallest scale covering the square. Pointer dragging
(mouse, touch, or pen) and arrow keys reposition the image, clamped so the square
stays covered; Shift+arrow moves farther. Neither outline changes shape or size
while editing. Reset restores centered 100% framing. Cancel, Escape, and backdrop
dismissal discard the draft. Save is unavailable until artwork dimensions load,
on load failure, or in a read-only workspace. Image focus never changes the
stored source bytes. A separate upload-time compression preference may change
the bytes before storage.

Background and Token Library cards can show the uploaded asset's byte size;
Encounters have no size-display control. Size labels apply to uploaded local
assets. Grid cards show size below the name; list rows place it after the name
and before the source-type icon. The Background and Token tabs provide a Play
control for animated card and preview media; playback starts off each time the
modal opens. Interface > Accessibility > Enable animation defaults on. When it
is off, animated media pauses and resets to its first frame across canvas
backgrounds, Actor tokens, Library cards, previews, and the Library panel.
Animated WebP Tokens show their first frame on the canvas. The Play control is
disabled with an explanation while global animation is disabled.

A saved token default updates its Library card and panel thumbnails using the
square crop, without recropping to card proportions. The full Library preview
retains its existing source-image presentation. Creating an Actor or applying a
Library token copies the current default into that Actor; existing Actors remain
unchanged when the default is edited. Replacing the token's source clears its
default and the framing of Actors updated by the existing source-replacement
workflow. Crops persist as normalized source coordinates (x, y, width, height),
with zoom and offsets derived from that rectangle rather than stored separately.
Library default edits remain outside encounter history.

Interface Settings includes Library preferences: closing the modal by clicking
outside it (initially off), separate modal and panel default views (initially
Grid and Two columns respectively), and a modal card size slider with four
discrete steps: Small, Medium (default), Large, and Extra large. These use minimum
card widths of 80, 128, 192, and 256 pixels so the number of cards adapts to the
available screen width. Older pixel preferences map to the nearest step.
An Independent Library card sizes switch, initially off, shows separate
Audio, Background, Character and Token, and Encounter sliders when enabled, and the shared
slider when disabled. Each individual size starts at Medium. Shared and
individual values are retained when switching modes. Characters and Tokens use
the same card size preference. Card size preferences apply
only to the Library modal. The Library panel cycles through List, One column,
and Two columns; List retains compact rows, and column views show cards filling
one or two equal-width columns regardless of modal card size.
Card grids fit the available width without overflowing compact
screens. Manual modal tab views and panel view choices remain session-only and
take precedence over defaults; new tabs/sessions use the configured default.
Visual assets in the Library preview fit its width and scroll vertically when
taller than the preview area, with the scrollbar hidden. Selecting another asset
resets preview scrolling to the top.
Preferences persist locally, synchronize across tabs, reset with application
preferences, and do not enter encounter history. Clicking inside the Library or
on a nested dialog backdrop does not dismiss the Library. Outside-click dismissal
is suppressed while dragging; the explicit Close button remains available.

Initiative can open in its own browser window through a ContactRound launcher
in the panel header immediately left of its drag control,
or the customizable I shortcut, which toggles the window from either window.
Clicking the launcher while the window is open focuses that existing window.
The window can be closed using its own close control or the I shortcut.

BellPlus beside Add all actors opens a dialog to name a new entry or link to
the selected Actor or named entry. The link option shows the source name and
is available when exactly one eligible source is selected. The source must
already have a row in the tracker. Linked rows display a Link icon before
their names and use their source's row appearance and status controls.
Each linked row bolds its name whenever its source row is bolded.
Clicking an Actor-linked row selects its source Actor.

A named row's Wrench opens the quick-select strip with Remove, Edit text,
Place first, and Place last. Edit text opens a dialog prefilled with the
current name and offers Cancel and Save. First and last use the same score
adjustment as dragging to that position. Links to a named row offer Remove
and both placement actions. Every row has its own score editor and drag handle.

Initiative rows show all active catalog condition icons immediately after the
Actor name, independent of visibility preferences; equipment is excluded. Each
icon shows its condition name and icon in the same compact pill popup used
by the Activity summary, on hover or keyboard focus. If the complete name/icon strip does
not fit, replace the icons with Activity. Hovering or focusing Activity displays
compact, content-sized pills containing every active condition icon and name,
wrapping within the popup and positioned outside the scrolling
list in the owning window. Re-evaluate fit when the row/window size, Actor name,
selection styling, or conditions change.

Clicking a condition icon (including in the Activity summary) asks whether to
remove that condition from that Actor. Confirm removes only that condition through
validation and undo/redo; Cancel, Escape or clicking the backdrop preserves it.
Condition controls do not select or drag Actors. Read-only windows may inspect
conditions but cannot remove them.

While open, its docked panel retains the full Initiative list and controls;
the user can collapse it independently. Both views share the current encounter,
history and selection, and the popout
is session-only, following the Soundboard's portal, stylesheet and theme pattern.
The popout supports horizontal scrolling below its content's minimum width,
keeping controls accessible when the browser window becomes narrow.

The Zoneless actors presentation remains the collapsible, resizable
bottom-center overlay on larger screens and becomes a panel in the compact
drawer. When its desktop location is On canvas, its show/hide button sits beside Settings in the left sidebar footer,
with space between the two controls while expanded. When the left sidebar is
collapsed or has no visible panels, the Zoneless visibility button stacks above
Settings, with Panel Tabs enabled or disabled. It uses Users Round, with a top-left to
bottom-right slash while the panel is visible to indicate the hide action.
Horizontal resize edges follow the cursor
one-to-one while the panel stays centered. It starts visible and collapsed each
session. Hiding preserves its mounted expansion, grouping, and size; hovering does not reveal it.
Hovering a visible panel makes its background fully opaque, using the current
theme's readable text and border colors. Keyboard-visible focus does the same;
mouse-click focus alone does not keep it opaque. Entering and leaving fade the
background smoothly with Motion, respecting reduced-motion preferences. Leaving
restores its normal appearance. The canvas panel’s clickable title uses a pointer
cursor and the panel background fade for hover feedback, without a separate light
header highlight.
Interface Settings includes a locally persisted, cross-tab synchronized
header-click expansion preference, enabled by default and restored on preference
reset. The chevron always toggles expansion; nested controls act independently.
Compact screens retain their existing drawer launcher.

Both Zoneless presentations provide Select All, replacing the current selection
with every listed Actor. With faction grouping enabled, activating a faction
header selects all listed Actors in that faction, replacing selection and
excluding Actors already on the canvas. Repeated activation keeps the faction
selected. These controls support keyboard and touch input and are disabled for
tools that do not support Actor selection. Selection and panel visibility do not
enter encounter history.

A Zoneless transfer includes only selected Actors currently listed in the panel.
Releasing over the panel keeps those Actors unplaced, including after leaving
and reentering it. Dragged Actor visuals render above the panel. Cancelled,
invalid, unchanged, and failed drops create no history. Accepted group transfers
commit atomically with undo/redo.

Starting a touch drag from a Library actor token or Zoneless closes
the drawer after the movement threshold while the same drag continues over
the revealed canvas. Library and Zoneless actor transfers use the same
pointer-based gesture for mouse, touch, and pen input on every layout. Library
backgrounds apply on tap and are not dragged.
Tapping a Library actor creates it with the active Actor Tool settings when a
target Zone was previously selected. The Actor creation dialog's preview uses
the same pointer-based transfer for mouse, touch, and pen input, closing the
dialog after movement begins and creating the configured Actor where the
pointer is released.

### 7.3 Properties Panel

Context-sensitive editor:

- Actor properties
- Zone properties
- Edge properties
- Engagement properties
- Ruler properties

Delete actor appears at the bottom of Actor Properties and deletes the actor
shown in the panel using the shared, undoable actor deletion action.

Properties-panel Name fields commit on blur or Enter. Escape discards only the
uncommitted typing in that field and restores its last committed value; later
blur must not create an undo step. Field values follow undo/redo and selection.
Typing a Ruler, Zone, or Actor name in Properties or its rename dialog previews the name on canvas labels, selected Zone/Actor names in Status, and Actor names in Initiative, including their popout windows. Other lists retain committed names. Multi-selection rename previews all targeted canvas labels. Previews are session-only, leave EncounterState and history untouched, and are cleared on commit, cancellation, editor unmount, target/tool changes, and encounter load. Committing follows the existing history boundary; a ruler name committed while editing joins that geometry draft, while cancelling its input restores the draft’s last committed name.

Ruler Properties targets the artifact opened by right-click/touch-hold and stays
available after the radial menu closes. An active ruler edit always takes
priority and shows its current draft properties, even if the context target was
cleared. The panel orders sections as Name, Display, Color (including opacity), then Shape. Display places “Highlight actors” above distance text. Shape icons share one row with equal-width compact buttons that fit the panel without horizontal scrolling. Delete ruler and Lock follow the sections as equal-height buttons on one row with space between them; Delete ruler stays on one line, with Lock narrowing when needed; Lock sits on the right and uses the same lock action as Space. Lock is disabled for already-locked rulers, edits with fewer than two points, and read-only editors. The panel has no Edit button.
The Color section has no Save or Cancel buttons. Valid hex/palette choices and completed color/opacity gestures commit directly, with live previews during dragging and one history step per completed gesture. Cancelled gestures discard previews. The radial color dialog retains explicit Save/Cancel. Panel changes during geometry editing join that same draft, commit
once on re-lock, and restore with Escape outside an input. Shape conversion
preserves endpoints, name, and appearance. A Path can become an AoE only when
at most two points are placed; longer Paths must remove points first. Enforce
this at the command boundary and disable unavailable shape controls. The panel
target and appearance previews are session-only, and durable actions require
the writer boundary and shared undo/redo.

### 7.4 Status Panel and Combat Settings

Status can open in its own browser window through a SquareActivity launcher in
its panel header before the drag control. Like Initiative, reopening focuses
the existing window; its close control or browser close ends the popout. The
docked Status panel remains available. Both views share encounter selection,
validated mutations, the writer boundary, and undo/redo. The window is session-only,
copies application styles, follows the current theme, closes with the parent
application, and scrolls horizontally below its content's minimum width.

The Status popout uses a responsive dashboard layout capped at 48rem. Health
status and hit points share a wrapping row; Weapons, Armor, and Movement share another.
Buffs and Debuffs sit side by side with wrapping icons. Individual sections
have maximum widths, and counter rows size to their contents and wrap into
additional rows as the window narrows. Zone and Encounter counters and clocks
use the same compact wrapping resource layout. Resizing changes presentation only.

The Status header includes an Eye toggle immediately left of its popout launcher.
It shows/hides all Actor canvas status indicators: resource bars and Buff/Debuff
badges, including their hover labels/tooltips. Status controls and saved Actor
values remain available. The icon changes to EyeOff while hidden. This global
Canvas presentation preference defaults to shown, persists locally, synchronizes
between tabs, and resets with Canvas preferences outside encounter history.

Status edits short-term actor details, in this order: read-only names, health,
hit points, counters, Conditions, Weapons, Armor, and movement limit. A single selected
Actor exposes all sections. Multiple selected Actors expose names, bulk HP,
and markers; movement limit, health editing and custom counters are hidden. Other selections
show an Actor-or-Zone selection prompt when entities are selected. With no entity
selected, Status shows the Encounter name styled like Actor and Zone status titles, followed by
encounter-scoped Counters and Clocks. These use the same creation, editing, naming, bounds, style,
reset, validation, writer-boundary, history, and responsive layout rules as Zone
resources. Encounter resources remain independent of Zone resources and persist
with the encounter through saves, recovery, duplication, import/export, and cloud
synchronization.

Clicking an Actor image in the Status sidebar or popout pans the main canvas
toward that Actor at the current zoom with a short Motion easing animation.
Reduced-motion preferences make this pan immediate. A new navigation starts from
the current scroll position; manual pan, wheel/touch input, zoom, or canvas-size
changes interrupt the animation. It centers the Actor when possible and
clamps to the nearest available scroll position at canvas edges. The image is a
keyboard-accessible button with action help; an Actor without a canvas placement
has a disabled navigation action. Navigation does not mutate encounter history.

Each selected Actor's name shows its token preview to the right in Status.
When artwork is unavailable, the preview uses the Actor's canvas token shape,
faction colors and name. Both previews offer the same viewport navigation. For a single Actor in docked Status, a 64px image occupies
the right-hand space beside the name and Health status label without adding
height or moving Health status down. It sits vertically centered between the
panel header's bottom border and the Health status icons. In the popout, the
name and health items form one container with the image centered in its own
container filling the remaining space to the right. The image grows into available width up to the name-and-health container's
height, so it never adds height or leaves space beneath the health controls.
It shrinks to a 96px minimum, then hides when it cannot fit beside the container.
When hit points wraps below Health status, the image can reappear in the space
to the right of just the name and Health status. It is centered and height-capped
against that upper group, leaving hit points below without changing its position.
Sizing and visibility follow the actual container dimensions and window
resizing. Multiple selected Actors use inline 20px thumbnails.
All sizes are independent of Actor size and follow the Actor's image shape
and horizontal mirroring.

The Actor, Zone, and Encounter counter section is labeled “Counters”.

Actor Conditions starts expanded and can be collapsed from its header. When
collapsed, Buffs and Debuffs show only conditions active on at least one selected
Actor; groups without active conditions hide their label and controls. The
Conditions header remains available to expand the section. Active conditions
retain their existing toggle and mixed-selection behavior.
Collapsed Buffs and Debuffs share a wrapping flex row. Each group takes at least
half the parent width. Collapsed groups arrange condition icons in three columns,
with compact gaps and a thin left divider on Debuffs.

Movement limit increment/decrement controls step to the next higher/lower
multiple of the grid's distance per cell, bounded at zero. Manually entered
limits may still use any nonnegative distance.
Clicking the Movement input selects its value for replacement. Separate
increment/decrement buttons commit without leaving a typing cursor in the input.
These buttons use the shared hold-to-repeat behavior, preserving grid-distance
steps and stopping on release, cancellation, or leaving the control.

A single selected Zone exposes its read-only name, counters, clocks, tags,
and notes in that order. Multiple selected Zones show a single-Zone selection
prompt. Zone counters follow the Actor counter controls, bounds, naming, shared
draft editing, and reset rules below. Zone status fields remain independent when
exporting visual/layout properties to selected Zones.

Zone tags use the same trimmed Enter-created removable pills as Edge tags,
rejecting exact duplicates and ignoring blank entries. Existing tags survive
migration unchanged. Notes use a multiline text field, preserve whitespace, and
save on blur. Both controls follow undo/redo and selection changes.

Clocks have stable IDs, names, integer progress, and an integer segment count
from 1 through 12. New clocks start at zero with four segments; blank names use
the first available Clock N name. Progress stays between zero and segment count,
and shrinking a clock clamps progress. Each clock stores a style: Traditional
(default), a segmented radial progress clock filling clockwise from the top, or
Box, a series of SVG boxes filling in order, or Stack, a vertical stack of
short, wide rectangles filling from bottom to top, or Row, the equivalent
horizontal bars filling from left to right. Stack and Row fit every supported
segment count into the available space: Stack fills the 48px visual row vertically,
while Row stretches across the available visual width. Both distribute their
segments across that full axis. All four styles share a 48px visual row and
equal-height cards, so style changes do not alter card dimensions.
Style dropdowns sort alphabetically: Box, Row, Stack, Traditional; Traditional
remains the default. Traditional clocks use contrasting
dividers between adjacent completed segments, including the closing divider
when full. Box segments use a four-column grid with left-aligned segments,
including partially filled rows. Box segments are vertically centered with the
maximum within the shared visual row.
Arrange clocks as mini cards in a two-column grid with equal-height rows. Each card shows the clock
name, a centered visualization, then the current value and stepping controls
below, with compact padding and gaps between the three rows. All cards use
a vertical flex layout with space-between alignment. Clock cards expose a top-right
red trash button and top-left pen button on hover or keyboard focus, and always on
touch screens. These sit outside normal layout with consistent title space, so
visibility does not shift the name. The pen opens Edit clocks with that clock
selected; edits remain drafts until Save. Deletion removes only that clock through validated history and
the writer boundary. Place /maximum to the right without shifting the visualization horizontally;
include its height when sizing their shared container. Box visuals sit slightly
left of center with more room for boxes on the left, keeping two-digit maxima
inset from the card edge; the maximum retains its confirmed-fill action. All styles use the same
zero-to-segment-count bounds, progress mechanics, and exact current/total value.
The clock editor exposes the style choice. Interface settings > Status stores
a Default clock style preference, initially Traditional, used only for newly
created clocks (including creation from the shared editor). Existing clocks keep
their own style when that default changes. The preference persists, synchronizes
across tabs, resets with Interface preferences, and stays outside encounter history. Minus/plus
controls support hold-to-repeat; the current value supports inline editing.
Clicking the maximum confirms filling a clock below maximum. When the clock is
already full, clicking that maximum instead offers to reset its progress to zero.
Cancel, Escape, or backdrop dismissal leaves progress unchanged. Completion has no automatic effect.
Clock Add/Edit follows counter draft editing: a shared dropdown, creation and
removal inside the editor, change indicators, atomic Save, and dirty-close
the shared discard confirmation rules. All Zone status changes pass validation,
writer enforcement, and snapshot undo/redo; no-op operations create no history.

Health uses the same four ordinal statuses as Initiative, without its removal
action. HP starts unset. Setup defaults current to the first maximum entered;
current and maximum can be edited. Maximum must be a positive integer. Damage
and healing use HeartMinus/HeartPlus and a positive integer amount per configured
Actor. A partially configured selection requires Cancel/Continue confirmation
listing skipped Actors; a wholly unconfigured selection disables HP actions
with an explanation. Clicking a displayed HP or custom-counter maximum confirms
resetting current to maximum; editing maximum uses a separate control.

For a single Actor, the hit points current / maximum value appears in the header
between its label and edit icon. Bulk selection retains per-Actor value rows.
Clicking a single Actor’s current HP or counter value opens an inline input with
the entire value selected. Input accepts digits only; Enter or blur commits
through validation/history and existing bounds. Escape or an empty draft cancels.
Read-only encounters disable inline editing. HP and counter reset-to-maximum
confirmation dialogs initially focus Confirm, allowing Enter to confirm.
Clicking a confirmation backdrop invokes its cancel behavior. For an unsaved
counter draft confirmation, this returns to editing and preserves the draft.
The damage/healing amount input uses minus and plus buttons beside the value
instead of native spinner arrows. Amount stepping stops at 1 and remains disabled
in read-only encounters. All HP and custom counter decrement/increment controls,
including editor fields, support holding to repeat: one immediate step, followed
by repeated steps after a short delay. Enabled tooltips say “hold to repeat”.
Repetition stops on release, cancellation, leaving the button, or reaching an
enabled bound. Apply damage and Apply healing remain single-click actions. In the HP editor,
a RotateCcw control before the current-value minus button resets the draft to
its entered maximum. It requires a valid positive integer maximum and commits
only when Save is selected.

New custom counters may be saved without entering a name: the placeholder
“Counter N” uses the first available integer starting at 1, reusing numbering
gaps without conflicting with an existing name on that Actor. Explicitly
entered names take precedence.

Actor tokens show up to two thin progress bars directly below the token, before
its external name. Resource 1 defaults to current HP / maximum HP; without
configured HP it is hidden. The hit point editor includes a “Health → Resource 1”
switch. Turning health off explicitly records an opt-out that persists while a
counter occupies Resource 1. Switching a counter off Resource 1, including moving
it to Resource 2, restores health unless that opt-out is set. Counter assignments
do not change the remembered health preference. Assigning a counter to Resource 1 replaces health; enabling health replaces
that counter. Resource 2 has no default mapping. Each Actor counter editor has
Resource 1 and Resource 2 switches. A counter can occupy only one bar: selecting
one switch deselects the other, replacing any prior resource in the chosen slot.
Each mapping switch names the resource it would replace in a “Replaces <name>”
hint, using draft counter names and the configured health name. No replacement
hint is shown for an empty slot or the counter already occupying that slot.
The switches are disabled without a positive maximum. Bars display current /
maximum, visually clamped to 0–100% without altering the resource value.
Unmapped bars are hidden. Hovering a bar on a selected Actor shows that resource’s
name immediately to its left, using the configured health name for HP. The label
hides on pointer leave or deselection and does not capture pointer events. Deleting a mapped counter or removing its positive
maximum clears its mapping without restoring health. Mappings belong to each
Actor, persist in schema 30, and commit with editor Save through validated,
writer-guarded history. Counter drafts retain mappings while switching counters;
Cancel discards them. Clones retain mappings to their own copied counters.
Combat settings > Token resource bars sets global custom six-digit hex fill
colors for each bar, defaulting to red (#ef4444) and blue (#3b82f6). Picker edits
save immediately; hex edits save on blur/Enter. Colors synchronize across tabs,
reset with Combat preferences, and stay
outside encounter history. Token footprints and hit testing remain unchanged.
Each resource bar can independently enable amount-based gradient colors instead
of its static fill. Low (0%) and high (100%) endpoints use the same Settings
color picker, hex entry, recent custom colors, and individual default reset.
The visible fill is always one solid color: interpolate the sRGB channels
between the endpoints using the same clamped current/maximum fraction as the
bar length. Values below zero use the low endpoint; values above maximum use
the high endpoint. No spatial gradient is drawn inside the bar.
Static and gradient settings are retained when switching modes. Gradients are
disabled by default, and both endpoints initially use their bar's established
red/blue default until customized. A five-sample preview shows colors from empty
to full. Gradient preferences persist locally, synchronize across tabs, reset
with Combat settings, and remain outside encounter history.


Custom counters have stable IDs, names, integer current values and optional
integer bounds. Create, edit, remove and ±1 controls are available for one Actor.
The header always shows an “Edit counters” pencil immediately before Add counter,
including when no counters exist; rows have no edit or remove icons. The shared editor uses
a counter dropdown with a “Create new counter” button that adds and selects
an empty draft counter (current value zero, no bounds, generated name placeholder).
The modal title is “Edit counters”. It keeps all edits and removals in one local draft while
switching counters. Changed counters show a pen indicator only beside their names inside the dropdown.
Save commits the entire draft as one undoable change; invalid drafts cannot be saved.
Escape with unsaved changes asks whether to discard them. Cancel asks only when
multiple configurable items have unsaved changes; otherwise it closes directly.
The confirmation offers Continue editing at bottom left and Discard changes at
bottom right, with initial focus on Discard changes. Returning to editing retains
the draft and restores focus.
Removal is available inside the editor and takes effect on save. On touch devices,
swiping a status-panel counter row right reveals a red fill with a black trash icon
and deletes the counter on release; swiping left reveals a theme-neutral fill with
a contrasting pen icon and opens the editor with that counter selected. The gesture
commits after 30% of the row width (capped at 72px), or a same-direction flick
of at least 20px at 500px/s. Shorter gestures return to rest. Vertical scrolling
and value controls remain available; read-only rows cannot perform swipe actions.
Minimum must not exceed maximum; all changes clamp to configured bounds. Clones
retain values and subsequent changes remain independent. In the counter editor,
stepping an empty current or minimum field in either direction first sets it
to zero. An empty maximum starts at 1 when incremented and 0 when decremented;
subsequent steps change it by one. Optional minimum and maximum fields each
have an X control to clear that bound, committed only when the editor is saved.
Current value has ArrowDownToLine and ArrowUpToLine shortcuts after its plus
control: set to minimum (zero when unset) and set to maximum. Their tooltips are
“Set to minimum” and “Set to maximum”. Without a minimum, the former adds
“(0 by default)”. Without a maximum, the latter is disabled and retains the
“Set to maximum” tooltip. Current-value decrement/increment buttons and keyboard
steps stop at the configured minimum/maximum; clearing a bound re-enables stepping
in that direction.
Shared Systems templates
are future work.

The 40 approved Conditions are independent markers,
grouped into Buffs and Debuffs in the Actor Status panel, each sorted alphabetically
by display label with a muted subsection heading. Buffs are Aiming, Assisted /
Helped, Blessed, Bolstered, Cover, Disguised, Enchanted, Energized, Flying,
Guarded / Shielded, Hasted / Quickened, Hidden / Concealed, Inspired, Invisible,
and Resistant. Canvas tokens show active Buff icons at the upper left and active
Debuff icons at the upper right, using the same catalog and alphabetical order.
Small and Medium tokens use two columns per condition group, extending outward
as needed to keep Buffs and Debuffs separate. Compact badges wrap upward above
their respective corners and stay upright in
isometric views. On selected Actors, hovering a condition badge immediately
shows its name using the Status panel tooltip presentation; leaving the badge
or deselecting the Actor dismisses it. Touch hold retains condition-name help.
These indicators do not change the token footprint or placement.
All remaining approved conditions are Debuffs, including
Concentrating and Stunned (Galaxy). Empty subsections are hidden. Actor Status
heal/damage buttons use wider horizontal padding with the standard height and
icon size.
Weapons are independent Fist, Single-handed melee weapon (Sword), Dual wielding
melee weapons (Swords), Two-handed melee weapon (Axe), Ranged projectile weapon
(BowArrow), and Magic Focus markers. Existing weapon marker IDs remain stable.
Magic Focus uses the Wand icon and the `weapon:magic-focus` marker. Armor tiers
are No armor, Light armor, Medium armor and Heavy armor, with at most one known
tier per Actor. Bulk toggles clear a marker if all selected Actors have it;
otherwise they apply it to all. Selecting armor replaces other known tiers;
clearing armor does not select No armor. An independent Shield toggle follows
the armor tiers, using ShieldEllipsis with a “Shield” tooltip and the
`armor:shield` marker. Toggling Shield preserves armor tiers, and changing armor
preserves Shield. Unknown marker strings are preserved.
Markers have active/inactive/mixed accessible states and descriptive tooltips.
Condition, weapon, and armor icon tooltips appear immediately on pointer hover
or keyboard focus, remain within the viewport, and retain touch-hold help.

Combat settings > Health persists a global Health counter name, defaulting
to “Hit points”. Trimmed empty input restores that default; the label is not
stored separately on Actors.

Combat settings persist global HP limits: clamp at zero and maximum (default),
allow negative but cap at maximum, or allow negative and above maximum. These
limits apply to every HP change, including direct edits and maximum changes.
Damage is disabled at or below zero when the minimum is capped; healing is
disabled at or above maximum when the maximum is capped. For bulk selection,
disable a direction only when every configured Actor is at that limit. Uncapped
directions remain enabled, and disabled controls explain the reached limit.
Automatic health starts off with no preset thresholds. Each Dead,
Unconscious/severely injured, or Injured cutoff is optional: a blank cutoff never
triggers that status, so assigning it requires manual selection.
The “Automatically update health status” switch is the first setting in its
subsection and gates the threshold units, cutoffs, and related help. Enabling it
reveals these controls, even when no cutoffs are configured. Disabling it hides
them and preserves saved thresholds. Clearing every cutoff leaves the switch
enabled but performs no automatic status changes. Configured cutoffs must be
ordered by severity, skipping blanks, using one
shared fixed-HP or percentage-of-maximum unit. Fixed values are integers;
percentages are integers from 0–100. Nonempty percentage cutoff inputs display
a % suffix directly after the number; empty inputs and fixed-HP cutoffs do not.
The number (or number and % together) is centered in the field, with repeatable
minus and plus controls on its left and right. These steps save immediately and
percentage steps stop at 0 and 100. An X button before minus clears that cutoff
and saves immediately; it is disabled when empty. Enter blurs the input, saving
valid cutoffs through the same validation as leaving the field. Ties choose the
most severe configured
status; values above all configured cutoffs are Healthy. Manual status selection
applies immediately without disabling future automatic triggers, including
when the manually selected status has no configured cutoff.

Combat settings save toggles/selects immediately and cutoff inputs on blur.
Invalid cutoffs remain editable but do not replace the last valid preferences.
There are no Save combat settings or Apply to current encounter buttons.
Enabling automation or changing its valid cutoffs/units automatically recalculates
all configured Actors’ statuses in the current encounter without changing HP,
through validation, writer guards and one undoable history command. No-op
recalculations create no history. HP-limit changes apply to subsequent HP edits.
With automation enabled, effective current/maximum HP changes also recalculate
health. Manual overrides persist until an effective HP change or cutoff recalculation; no-op HP commands preserve them.

Interface settings > Status autosaves global Status panel visibility. All conditions
and equipment sections are shown by
default. Conditions are individual icon toggles in an alphabetically sorted,
wrapped row; the Status panel sorts within its Buffs and Debuffs subsections. Eye/EyeOff section controls match
Interface panel visibility controls: Conditions is a master override preserving
individual condition choices; Weapons and Armor each show/hide their complete
section. Hidden conditions still appear if active on any selected Actor,
including mixed selections; they disappear again when no selected Actor has
that condition. The Conditions section is hidden when it has no visible conditions. Hiding equipment removes its section even when equipment is
active. Visibility never alters Actor markers or creates history. These global
preferences reload, synchronize across tabs, and reset to showing everything.
Preferences themselves do not enter encounter history and reset with local data.

Encounter schema 13 adds optional HP and normalized counters. Version 12 migration
leaves HP unset and initializes empty counters. Persisted HP may be negative or
above maximum regardless of local preferences. All domain mutations pass through
validation, Redux history and the writer boundary; bulk changes and HP plus
health changes are atomic. Resources and unknown markers survive local and cloud
round trips. Encounter schema 14 adds Zone counters, clocks, and notes. Migration from schema
13 initializes empty counter/clock collections while preserving tags and all
other encounter fields. Encounter schema 16 adds normalized encounter counters and clocks; migration
from schema 15 initializes empty collections without changing Zone resources.
Encounter schema 15 adds clock style; migration from schema 14 sets missing
styles to Traditional without changing progress or segment counts. Missing
legacy styles render as Traditional. The Firebase API accepts schemas 16, 15,
14, 13, and legacy 7, and validates encounter resources in schema 16 and clock
styles when present.

### 7.5 Soundboard trigger updates

The Soundboard header offers independent Crosshair highlight and Filter toggles,
initially off for the current Soundboard view. Highlight outlines matching groups
with a white glow. Filter shows only matching groups and hides sections without
matches. Matching uses the union of all selected Actors' assigned groups or all
selected Zones' assigned groups plus their occupants' Actor groups. Shared groups
appear once, and assignments and occupant changes update matching immediately.
With no Actor or Zone selected, filtering shows all groups and none are
highlighted. A selected entity without groups produces an empty filtered result.
These display controls do not change assignments, playback, or encounter history.
The Soundboard pop-out has a minimum content width of 370px. After 500ms
without resize events, a narrower window requests one correction to that width.
Each resize resets the delay; ignored corrections at the same width do not loop.
This quiet period approximates drag completion because native resize-handle
release is not observable by the page.
All header icon buttons are 32px square. Pop-out remains separate at the top
right. At Tailwind md and above, title, the evenly justified status/control group,
and pop-out share one row, with selection toggles before status. Below md, title, status, selection toggles and pop-out
stay in the first row in that order; media controls and volume occupy the second
row. That control row can scroll horizontally on the narrowest screens.

Actor and Zone group headers offer a Shuffle toggle immediately left of Play/Pause.
It defaults off and is saved with the group through undo/redo. When enabled,
each trigger occurrence selects one random eligible cue from that group's pool.
Simultaneous trigger pools select independently; a cue selected by multiple pools
plays once and satisfies all those selections. Manual cue and group playback
remain unrestricted. Older snapshots without this setting behave as off.
When a Zone is selected, the Audio panel includes its assigned groups and the
Actor groups assigned to Actors currently within that Zone.
Audio Properties has a Paintbrush immediately left of the Soundboard launcher.
Enabling it retains the source entity and replaces subsequent selected entities'
complete ordered audio group assignments, only within the same entity type.
Empty assignments can be painted. Each selection batch is validated and undoable;
identical assignments do not create history, and undo/redo does not repaint.
Escape, right-click, changing tools or audio sections, and encounter loads clear
the brush. The active brush uses the existing canvas paint cursor and shows
“Applying audio properties from <source entity name>” in the canvas hint overlay.

The Audio tool takes its scope from selection. A selected Zone or Actor scopes
Library cue destinations to that entity's audio groups and shows its reusable
group assignments in Properties. With multiple Zones or Actors selected, the
Library asks for exactly one owner. Clearing selection returns to Encounter scope
and its Ambience and Music destinations. Selecting a different owner type clears
the audio Paintbrush. A Library audio drop on the canvas uses the Actor or Zone
under the pointer, or Encounter scope on empty canvas. Drops leave the
current selection intact. Selectable canvas entities use the pointer cursor
while the Audio tool is active. Audio and Actor assets in the Library panel use a grab
cursor on hover. While dragging audio, the cursor uses the grabbing hand and
carries a small circle with the asset's icon and colors. The hovered Actor or
Zone glows faintly in its outline color. Over empty canvas, the inner edges
glow in the dashed background boundary color. Canceling or completing the drop
clears its preview and glow.

Soundboard group headers have a Play/Pause control immediately left of the drag
handle. An idle group can start all its cues; Music starts its first track only.
Pause/resume applies to that group with the existing section transport behavior.
Track cards have Stop to the left of Play/Pause; Pause retains the seek position
and Stop resets playback. A paused track’s Play control resumes that track alone
even when its group or section is paused, leaving other cues paused.
Audio Settings groups creation preferences under Cue defaults, including cue volume
and Effect repeat delay. Music cue Repeat defaults off; new Music group Loop
defaults on. Both are switch preferences, apply to newly created cues/groups,
and reset with application preferences. Existing cue/group values are preserved.
Ambience cue type defaults offer Asset Icon (initial default), Duration threshold,
Effect, and Track. Library Music icons mark Track assets and Audio icons mark
Effect assets. The asset context menu offers Mark as Track or Mark as Effect
according to the current mark; links share their original asset's mark.
Duration threshold is an independent Audio Cue defaults setting, always editable
regardless of the selected default type. It starts at 30 seconds: strictly longer
sounds become Tracks, and equal/shorter sounds become Effects. Unavailable
metadata falls back to the asset mark. Defaults apply to newly created Ambience
cues with no explicit tool type; explicit Track/Effect choices take precedence.
The Audio tool has a FileHeadphone Use asset cue type button, followed by a Timer
Use duration threshold button, then Track and Effect. Asset mode classifies each
cue by its asset mark; Timer mode uses the same saved duration threshold as
duration-based Soundboard additions, including the asset-mark fallback. Zone/Actor groups remain
Effect-only and Music remains Track-only. Classification does not modify
existing cues or add a second persisted type to Library assets.

Creating an audio group scrolls the Soundboard to reveal the entire group below
its sticky header. Actor audio offers one “Moves” trigger (Person Running) for deliberate actor movement,
including zone transfers and spatial dragging/keyboard steps within a zone.
Automatic repositioning or membership changes from grid, movement-mode, or Zone
edits do not fire Moves. A move crossing a Zone boundary fires Moves once per
Actor, alongside the relevant Zone triggers. Existing saved movement trigger
selections retain their behavior through the stable persisted key. “Takes damage” fires when the Status panel's Apply damage
command reduces an Actor's hit points; manually setting hit points does not fire
that trigger. “Health status becomes” contains independent icon toggles for Dead
(Skull), Unconscious / severely injured (BoneFracture), Injured (HeartCrack),
and Healthy (HeartPulse),
using the same names and icons as the health controls. These health triggers fire
when the Actor changes to the selected status. “Initiative turn” (ContactRound)
fires when the active entry or round changes in a committed action. An Actor
entry plays that Actor's cues, and a linked Actor entry plays its source Actor's
cues. This includes starting combat, stepping forward or backward, choosing
the active entry, and initiative roster changes that hand off the turn.
Named turns, ending combat, loading an encounter, and undo/redo stay silent.

## 8. Themes

Settings color controls for resource bar fills, default Zone fill/border/Engagement
colors, and ruler appearance use an expandable saturation/brightness area, hue
slider, screen eyedropper, swatches, and manual hex entry. The eyedropper is
disabled when unavailable in the browser; cancelling it leaves the color unchanged.
The hue bar has no border and uses a white circular knob with a subtle edge
and raised shadow to show the selected hue. Shared pickers place the hue bar
on its own row directly above the hex input
and screen eyedropper row, followed by preset and recent swatches. Hex entry
stays available when the spectrum is collapsed. Settings pickers omit a repeated
heading above their trigger; reset buttons sit to the right of the hex input
and eyedropper. Picker changes save immediately and keep the
picker expanded. Each color has an
individual reset to its existing default: red/blue for resource bars, inherited
Zone defaults, or theme-based ruler color. Resetting ruler color preserves opacity.
Blank Zone default hex values retain their existing fallback behavior.

Expanding a color picker in a scrollable panel reveals the whole picker with the smallest necessary scroll when it fits the visible area. If it is taller than the available area, align its top with the visible area instead. Already-visible pickers do not move the panel. Scrolling follows motion preferences and never repeats during color adjustments.

Shared color pickers use small rounded-square swatches with tight spacing:
three rows of seven fixed presets, ordered with light-to-dark neutrals first
and then chromatic colors around the hue spectrum. The 21 presets use the
original Zone palette without #fde68a and #fecaca, adding black, red, and blue.
A fourth row of seven slots shows the most recent custom colors, newest first, with
empty slots reserved until colors have been chosen. History is shared across
Settings color pickers, deduplicated, excludes preset colors, persists locally,
and synchronizes across tabs. Only completed pointer/keyboard selections,
screen picks, and committed hex edits enter history, not intermediate drag
values. Selecting a recent color moves it to the front. Individual color resets
do not clear history; Interface category reset and full preference reset clear it.

- Light
- Dark
- System (default): follows the device light/dark preference, including live changes.
  Explicit Light or Dark choices override the device preference. Theme selection
  persists locally, synchronizes across tabs, and resets to System with Interface
  preferences. Existing explicit Light/Dark selections are preserved.
- Extensible theme system (future)

Canvas settings > New encounter defaults > Zone appearance optionally persists default Zone fill and border colors as
six-digit hex values and persist a default Zone opacity from 0–100%. Canvas Settings opacity sliders (default Zone and Ruler) accept continuous values without fixed increments. Blank
Zone fill or border defaults use the first color in the Zone palette. The
optional default Engagement color is blank by default: new Zones then match
their Engagement color to their border. Setting an Engagement default creates
new Zones with matching disabled and that independent color. Empty color
fields display the effective default hex value as their placeholder. Cloned
Zones retain the source Zone's opacity instead of applying the new-Zone
default. A Show border setting, enabled by default, controls border visibility
for newly created Zones; clones retain their source Zone's setting.
Canvas Settings > Line thickness > Edge thickness uses whole canvas units from 1 to 8,
defaulting to 1. Selected Edge paths are one unit thicker. Arrowheads scale with
the configured base thickness and do not grow on selection. Free-drag preview
paths also use the extra unit, preserving their existing appearance at the default.
The preference persists locally, synchronizes across tabs, resets with Canvas
defaults, and stays outside encounter history. Invalid saved values use 1.

Canvas settings > Selection > Select on undo/redo is disabled by default.
When enabled, undo and redo select existing elements changed by the restored
snapshot, using the action's primary entity type for cascading changes.
Removed elements cannot be selected; if no affected elements of that type
remain, existing selection is only pruned for invalid references. Actions
without a selectable primary entity type preserve valid selection. Switch
to Select only when the active tool cannot select the affected type.
This browser-local preference persists, synchronizes across tabs, resets with
Canvas defaults, and stays outside encounter history.
Canvas settings > Selection outlines provides separate Selected Actor outline
and Selected Zone outline choices: Static (default), Pulse, and Pulse limited.
Pulse varies only the selection outline's opacity continuously; Pulse limited
runs two one-second pulses when an entity becomes selected, then leaves its
outline fully visible. Other entity updates do not restart those pulses.
Reselecting an entity or changing its outline mode restarts its animation.
Separate Actor and Zone outline thickness sliders use whole canvas units from
1 through 8 for Actors and the current Zone border thickness through 8 for Zones,
defaulting to Actor 2 and Zone 3.
The Zone slider minimum matches the normal Zone border width and displays that
minimum for older saved values below it. Zone outlines retain their dashed
stroke.
Rendered Zone selection outlines are never thinner than the normal Zone border
(default 2 canvas units), even when the saved selection thickness is lower.
Canvas Settings groups Zone and Actor borders, Edges, and the Grid under
Line thickness. Each uses whole canvas units from 1 through 8. The Grid
control defaults to 1 and applies to regular and warped grid lines. Other defaults
remain Zone 2, Actor 2, and Edge 1. These browser-local preferences reset with the
Canvas category and do not enter encounter history. Hidden Zone borders remain
hidden. Selected Actors retain their existing two-unit increase to the normal
border, separate from the selection outline thickness setting.
Zone selection outlines use the readable color calculated from their border
color's luminance, falling back to the Zone name's color when no border color
exists. Actor selection outlines and external Actor text choose readable black
or white from the surface at their canvas position, compositing Zone fills and
opacity over the local background image pixel or the themed canvas when there
is no image. Text and selection dashes do not add contrast halos.
These browser-local preferences persist and synchronize across tabs, reset with application
preferences, and stay outside encounter history. Unknown saved modes use Static; invalid thicknesses use their entity defaults.
Disabled animations and the existing reduced-motion policy render both outlines
statically while retaining the saved choices.
The same Canvas section provides a separate Selected Edge arrow choice:
Static (default), Pulse, or Pulse limited. It animates the selected Edge's
arrow path and arrowheads with the same opacity timing and accessibility
overrides as Actor and Zone selection outlines. Badges and route diagnostics
remain steady. This browser-local preference follows the same persistence,
cross-tab synchronization, reset, and invalid-value fallback rules.

Settings use a consistent Category → Section → optional Subsection → Setting
hierarchy. Categories have one title and a short summary. Sections use subtle
bordered cards; subsections use smaller headings and inset content. Setting
labels remain subordinate to headings, with setting-specific help beside the
label and group-wide help below the group heading. Shared presentation keeps
widths, spacing, control sizes, focus, hover, disabled states, and field errors
consistent. Ordinary rows stack on compact screens and align labels with
controls on desktop. Sliders use full-width rows and show their current value;
complex controls such as panel order use dedicated full-width rows. Icon
controls provide desktop hover and touch-hold tooltips. Animations use Motion.
Workspace categories
are Audio, Canvas, Combat, Interface, and Keybinds; Account and Data are grouped
separately. Settings navigation remembers the selected category and its scroll
position when closed and reopened during the active application session. This
navigation state is not stored durably and resets on refresh.
Interface > Accessibility includes an Enable animation preference, on by
default, for animated media and motion effects. When the operating system's
reduced-motion setting disables effects, a warning appears at the far right of
the toolbar. The warning can enable an application override that re-enables
effects. The override is stored locally and survives application restarts.
Settings → Data includes an Image compression strategy: None (default), WebP
maximum quality (quality 1.0), or WebP balanced compression (quality 0.88).
Compression is kept only when the result is smaller. Codec failures preserve
the original bytes, and animated PNG bypasses the single-frame encoder.
Browser-side MP4-to-WebM transcoding is not supported. Compression occurs
before storage, so saved assets and exports use the same resulting bytes.
Each Workspace settings category (Audio, Canvas, Combat, Interface, and
Keybinds) has a Reset to defaults action with a confirmation dialog. Cancel
preserves preferences; confirming restores only that category's defaults,
including preferences owned by shared providers. Category resets preserve
encounter data and history. Interface reset restores presentation defaults
without applying the default panel layout to the current encounter; Combat
reset disables automatic health without recalculating existing Actor status.
Account and Data do not provide category preference resets.
Keybind settings group customizable and fixed shortcuts into concept subsections,
with subsection titles and shortcut titles alphabetized and fixed shortcut keys
centered in their control columns. Ruler lists movement-distance toggle (9), clear
rulers (0), and cone-angle adjustment (Shift+Wheel) separately; Viewport also lists
horizontal scrolling as Shift+Wheel. Viewport panning retains
its four-direction row and presets.
Keybind preferences persist only custom overrides, including intentionally unassigned shortcuts. Inherited defaults follow application updates. Legacy snapshots migrate the previous Rename R, Ruler D, and Annotation N default assignments to the current defaults, preserving different custom bindings. A defaults revision distinguishes those legacy snapshots from intentional overrides saved afterward.
Interface > Panels > Default layout and visibility combines each panel’s visibility eye
button with its draggable name, except Zoneless has no visibility control in Settings.
When Zoneless is On canvas, its layout row is muted and cannot be dragged; setting
its location to In sidebar enables reordering. Dragging names edits the default left/right panel
arrangement, with a line preview at the drop position and no arrow controls. Layout sets the global default for new encounters; visibility
changes apply globally and immediately affect the current encounter. Its last
control, Apply layout to current encounter, applies those sides and order to the active
Encounter through undo/redo while preserving each panel's expanded/collapsed
state.
On layouts narrower than the shared 1024px compact breakpoint, the Settings
section navigation starts collapsed to icons, can be expanded for selection,
and collapses again after a section is selected.
