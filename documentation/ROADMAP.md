# Project Roadmap

This roadmap is derived from `DESIGN.md`, `ARCHITECTURE.md`, and
`ACCEPTANCE.md`. Work is ordered by dependency: shared state and Redux history
infrastructure must land before feature tools, and feature tools must land
before persistence and final MVP verification.

To reference completed items, see `ROADMAP_COMPLETE.md`.

After completing a numbered section (## X.), move the completed section to the end of `ROADMAP_COMPLETE.md`

## 15. MVP Acceptance Hardening

- [x] Add the default-off Interface > Toolbar “Expand zoom controls on start”
      switch with durable preferences and desktop/compact startup coverage.

- [x] Offer Interface Tool Menu preferences for Dropdown,
      Dropdown (small screen only) (default), and Expanded, preserving selected-tool feedback,
      keyboard switching, and existing subtool placement (#92).

- [x] Add Soundboard selection highlight and filter toggles with white group glow,
      union matching across selected Actors/Zones and Zone occupants, dynamic
      assignments, empty/no-selection results, and unchanged encounter history.

- [x] Generalize Actor audio Changes zones to Moves for deliberate zone/spatial
      movement, preserving saved selections and keeping automatic repositioning,
      no-op movement and undo/redo silent.

- [x] Add Healthy to Actor audio health triggers, with manual and automatic
      status-transition playback, silent undo/redo and no-ops, and persisted selections.

- [x] Add the Actor Initiative turn trigger with ContactRound, and use Person
      Running for Moves (#112). Verify committed turn changes, silent history
      replay, and persisted trigger selections.

- [x] Add named and linked Initiative entries (#111), with row-level scores,
      quick-select actions, source removal and undo/redo, shared popout state,
      and migration of existing initiative trackers.

- [x] Add compact panel launcher chevrons and live touch selection (#108).
      Keep the menu narrow, show the label from the first touched panel, and
      preserve the drawer state while selecting panels.

- [x] Derive Audio Properties and Library cue scope from selection (#114).
      Resolve canvas drops by their target and verify single-owner guidance,
      validation, and atomic undo/redo. Preview Audio drags with the source icon
      and glow the drop target in its outline color.

- [x] Add per-trigger Shuffle to Actor/Zone audio group headers (#105), with
      independent random selections for overlapping pools, shared playback
      deduplication, unrestricted manual playback, persistence and undo/redo.
      Include occupant Actor groups when filtering the Audio panel by Zone.

- [x] Add the Audio Properties paintbrush before the Soundboard launcher, copying
      ordered group assignments to same-type selections with validated atomic
      history, no-op handling, cancellation, and the shared paint cursor.

- [x] Standardize Settings category, section, subsection, and row presentation;
      regroup defaults and panel presentation by purpose. Rename the category
      group Workspace, simplify card size labels, and retain category/scroll
      navigation in memory for the active session. Verify saving, history,
      category placement, accessibility, and compact/desktop layouts.

- [x] Move actor destination warnings and heal/damage dialog preferences to
      Combat, and background resize overflow and Navigation panning to Canvas.
      Verify category placement and preservation of saved preference values.

- [x] Separate Encounters from alphabetized asset tabs and add an empty Characters
      scaffold using shared explorer/card views with adding disabled. Verify tab
      restrictions, view controls, and unchanged Library/encounter state.

- [x] Cycle Library panel views through List, One column, and Two columns,
      independently of modal card sizing. Use Small/Medium/Large/Extra large
      modal size steps and reset hidden-scrollbar visual previews on asset changes.
      Verify view cycling, saved preference compatibility, and preview scroll reset.

- [x] Add the Independent Library card sizes switch with Encounter,
      Background, Character and Token, and Audio sliders; preserve shared/individual values
      across mode changes and apply the selected size in the Library modal.
      Verify preference persistence, synchronization, reset, and size selection.

- [x] Add Timer after the Audio tool asset-type choice; share the always-editable
      Audio Defaults duration threshold with Soundboard default classification.
      Verify destination filtering, metadata fallback, stale reads and undo/redo.

- [x] Add Interface Library preferences for outside-click dismissal (off),
      independent modal/panel view defaults (Grid/Two columns), and discrete modal
      card sizes (Small, Medium, Large, Extra large; initially Medium). Verify persistence, reset, synchronization,
      modal interactions, independent views, and unchanged encounter history.

- [x] Add the Library panel header launcher before the view cycle control; share toolbar
      section selection and verify desktop/compact launch, view controls,
      and absence of encounter history changes.

- [x] Add Ambience type defaults (Asset Icon, Duration threshold, Effect, Track),
      metadata classification with icon fallback, and explicit asset-type Audio
      tool choice; label Library marks as Track/Effect. Verify linked assets,
      atomic creation and undo/redo, preferences, and responsive tool controls.

- [x] Add group Play/Pause before reorder, idle group playback and first-track
      Music playback; add track Stop before Play/Pause with position preservation
      and individual resume. Group Audio Settings defaults with Music Repeat off
      and new Music group Loop on; verify preferences, creation history and playback.

- [x] Use the non-split layout for single-faction zones without Engagements;
      retain dedicated Engagement sections and verify faction-entry/departure
      history, validation, and rendering.

- [x] Fix mixed-size FLEX and same-faction SPLIT_FLEX actor entry with complete
      rendered-shape collision checks and a size-aware packing fallback; verify
      validation modes, asynchronous packing, and exact undo/redo.

- [x] Give loose actors more clearance from Engagements in roomy FLEX Zones
      and retain the existing compact fit in dense Zones.

- [x] Distribute whole Engagements and loose actors across spare FLEX Zone
      space using Zone vertices and neighboring clearances.
- [x] Use size-aware FLEX targets and fitting perimeter cells to improve
      spacing for snapped loose actors and Engagements in locked Zones.
      Let individual participants move to fitting outer cells to separate
      clusters when whole-group movement is blocked.
- [x] Rank side and corner contacts, icon affiliation, vertex balance, and
      participant cohesion when spacing snapped Actors and Engagement icons.
- [x] Close gaps within larger snapped FLEX Engagements and use fitting
      perimeter anchors when they offer better Engagement links.
- [x] Center snapped FLEX Engagement icons among their participants when the
      grid and Zone have room. Favor direct spokes and links no shorter than
      the ideal across Engagement sizes. Use fitting perimeter anchors to
      replace chained links with direct spokes when the formation permits it.
- [x] Center Engagement icons in the empty middle cell of partial and complete
      snapped formations when clearance and routing allow.
- [x] Prefer same-faction side and corner contact within snapped FLEX
      Engagements, grouping Heroes and Allies together.
- [x] Give the largest snapped FLEX cluster the center when space permits.
      Center its icon when it is an Engagement and shorten excessively
      stretched two-Actor Engagements.
- [x] Reuse and locally repair snapped FLEX placements on membership edits.
      Share validated placements with the canvas and animate their changes.

- [x] Prefer keeping Actor resource bars clear of other Actors and then
      Engagement tokens in every automatic Zone strategy, including grid snapping.

- [x] Add touch-only counter swipes for deletion and targeted editing, preserving
      vertical scrolling, value controls, writer enforcement, and undo/redo.

- [x] Reveal newly created Soundboard groups; merge Actor zone triggers and add
      applied-damage and health-status triggers with independent icon toggles,
      undo/redo coverage, and local/cloud persistence round trips.

- [x] Offer confirmed reset to zero when a full clock's maximum is clicked,
      with cancellation, writer enforcement, and exact undo/redo coverage.

- [x] Add Traditional/Box clock styles, two-column mini cards, and
      an Interface default; verify history, schema 15 migration, and cloud.

- [x] Add compact Stack and Row clock styles, alphabetize style choices while
      retaining the Traditional default, and make clock-card trash icons red.
      Verify styles, history, preferences, local/cloud persistence, and card sizing.

- [x] Add clock-card pen controls opening the shared editor at the clicked clock,
      preserving draft editing, cancellation, and exact history.

- [x] Add clock-card trash controls without title layout shifts, with validated
      history and writer enforcement in Zone and Encounter scopes.

- [x] Show Encounter Status with no selected entity, reusing Zone clocks and
      counters with independent resources, schema 16 migration, validated history,
      writer guards, autosave/recovery, and local/cloud round trips.

- [x] Implement Zone Status counters, clocks, shared Edge tags/notes, and schema
      14 persistence; verify validation, writer guards, history, and cloud.

- [x] Make condition, weapon, and armor icon tooltips immediate on hover and
      focus while preserving touch-hold help.

- [x] Group Actor Status conditions into alphabetical Buffs/Debuffs subsections
      with muted headings, preserving visibility, bulk toggles and history.

- [x] Make Actor Conditions collapsible, showing only active conditions and
      nonempty Buffs/Debuffs groups when collapsed; preserve bulk toggles and history.

- [ ] Display active Buffs above the upper-left token corner and Debuffs above
      the upper-right corner, with compact wrapping icons and upright isometric display.

- [ ] Add two Actor token resource bars with exclusive counter switches, automatic
      health mapping, Combat fill colors, schema 30 persistence, and reversible
      health status ordering; verify history, validation, persistence and UI behavior.

- [x] Implement the Actor Status panel, optional hit points, custom counters,
      approved condition/weapon/armor controls, Combat preferences and automatic
      health; verify atomic history, schema 13 persistence and cloud round trips.

- [x] Add a session-only Status browser popout with a SquareActivity launcher,
      shared selection/history, writer enforcement, window focus/closure, and
      dialogs and touch tooltips in the owning window.

- [x] Show each selected Actor's token beside its Status name with shared asset
      resolution, a canvas-token fallback for missing artwork, viewport navigation,
      and a fixed thumbnail size independent of Actor size.

- [x] Group the popout name and health controls beside the token, capping its
      size to that group's height and available width, centering it vertically,
      and hiding it below its minimum on resize; verify in real browser windows.

- [x] Restore the popout token beside just the name and Health status when hit
      points wraps, preserving control positions and checking narrow browser widths.

- [x] Make the Status popout a responsive dashboard with capped section widths,
      wrapping health/equipment groups, paired conditions, and compact wrapping
      counters and clocks.

- [x] Move the single-Actor movement limit from Properties to Status with an
      inline label/input, preserving validation, clearing, and undo/redo.

- [x] Step movement limits to grid-distance multiples while preserving manual
      nonnegative values, the zero bound, and undo/redo.

- [x] Select Movement values on click and provide separate tooltip-equipped
      step controls that commit without leaving the input focused.

- [x] Support mouse/touch hold repetition on Movement step controls, preserving
      grid multiples, the zero bound, and release/leave cancellation.

- [x] Add an independent Shield toggle beside armor tiers with ShieldEllipsis,
      shared tooltips, bulk history, validation, and writer enforcement.

- [x] Add Magic Focus to Weapons with a Wand icon, shared tooltips, independent
      bulk toggles, exact undo/redo, validation, and writer enforcement.

- [x] Add the Initiative browser popout and customizable I shortcut; persist
      ordinal Actor health with row status controls, dead-participant skipping,
      disabled-control explanations, and exact undo/redo coverage.
- [x] Add a durable, default-on Interface > Panels switch for strikethrough
      on dead Actor names in the Initiative panel and popout.
- [x] Implement aspect-preserving background/canvas sizing commands with
      proportional Zone scaling, safe shrink clamping, and exact history.
- [x] Implement session-only zoom-to-fit, zoom stepping, two-axis scrolling,
      focused arrow-key navigation, and toggleable right-drag panning.
- [x] Preserve zoom and the centered canvas point through canvas sizing; hide
      scrollbar chrome and expose zoom percentage/reset controls.
- [x] Verify native image drops for the Background and Actor tools, including
  Redux history undo/redo coverage.
- [x] Show the shared Engagement icon above the dragged Actor and pulse the
      badge and Engage button in sync during matured hover intent. Verify
      preview cleanup and exact drop undo/redo (#128).
- [x] Restore Engagement lines as actors settle and prefer clear spokes
      from the Engagement token, using available room to reduce branching.
- [x] Keep the same Engagement tether beneath a dragged actor through
      recoil, reattachment, and snap-back without a history entry.
- [x] Start the Engagement hover preview when any dragged actor overlaps
      the token and resolve the same target on drop.
- [x] Apply the Disengage preview when an actor is released beyond its
      tether over its own Engagement, with exact undo and redo.
- [x] Join an Actor by dropping an Engagement token onto them, with a
      crossed-swords preview above the target and undoable membership.
- [x] Pulse the broken-link badge in sync with the Disengage button when a
      departing actor still overlaps a remaining member or the original
      Engagement token in its Zone.
- [ ] Create an acceptance test matrix covering every item in
  `ACCEPTANCE.md`.
- [x] Verify every state-changing action type has an undo test.
  - Zone create/delete/reshape
  - Actor move
  - Engagement create/merge/split
  - Edge create/delete
  - Initiative reorder
- [x] Verify Redux history remains exact under rapid sequential actions.
- [x] Add responsive Undo/Redo controls and configurable shortcuts, preserving
      native editing and writer safeguards; verify active-operation blocking,
      stale-result rejection, selection cleanup, and exact mixed-action replay.
- [x] Verify no direct state mutation paths bypass Redux history.
- [ ] Verify tool switching never leaves stale interaction state.
- [ ] Verify non-Strict validation does not block GM actions.
- [ ] Verify state-based assertions for destructive/cascading behaviors.
  - Zone deletion makes contained actors zoneless.
  - Zone deletion removes connected edges.
  - Engagements with fewer than two members do not persist.

## 16. Post-MVP Backlog

These items are explicitly outside the MVP must-have scope but are listed in
the design as future or nice-to-have work.

- [ ] Advanced validation behavior beyond MVP plumbing.
- [ ] Additional layout strategies.
  - Manual
- [x] Default to System theme, following live device appearance with explicit Light/Dark overrides and synchronized preferences.
- [ ] Theme expansion beyond light, dark, and system default.
- [ ] Command palette.
- [ ] Plugins.
- [ ] Cloud sync.
- [ ] Multi-layer encounters.
- [ ] Verticality and multi-level zones.
- [ ] Animated transitions.
- [ ] AI-assisted GM suggestions.
- [ ] Rule system plugins per RPG.

## Expanded keyboard commands

- [x] Directional actor movement, candidate chooser, skill-check adjudication, and destination warning.
- [x] Bulk actor size shortcuts and source-zone-first paste.
- [x] Configurable chords, conflict overrides, pan presets, zoom/Library/audio shortcuts.
- [x] Group customizable and fixed keybind settings into concept subsections with alphabetized titles.
- [x] Keybind preferences store only custom overrides; legacy default snapshots migrate on load. Every declared shortcut has default matching and persistence coverage, with upgraded Ruler/Rename tool-dispatch regressions.
- [x] Heal/damage shortcut dialog and responsive settings.

## Encounter movement strategies and grid

- [x] Zone/Grid/Free strategy cycle, shared Background/Grid controls, and suspended Zone workflows.
- [x] Square and hex Grid Layer, manual settings, and three-click alignment.
- [x] Spatial actor placement, size-dependent snapping, keyboard/group movement, and history.
- [x] Schema 17 migration, persistence/cloud round trips, writer guards, and acceptance coverage.

## Grid alignment refinements

- [x] Vertex-based simple/four-quadrant alignment, explicit standard/warp choice, and bilinear movement geometry.
- [x] Local square/hex grid detection, Waypoints alignment icon, undimmed previews, percentage opacity, visibility switch, and whole-number stepping.
- [x] Symmetry-aware rotation wrapping and five-degree calibration tolerance.
- [x] Schema 18 warp persistence, migration, validation, undo/redo, cloud, and responsive coverage.

## Grid detection reliability

- [x] Preserve faint edges, check larger-resolution matches, and cancel worker analysis without stale previews.
- [x] Detect faint square grids over illustrated terrain with normalized ridge profiles.
- [x] Temporary maximum zoom for vertex alignment, restoring on close unless manual zoom takes over.
- [x] Hold movement keys to repeat Grid/Free steps with validation, writer guards, and individual undo/redo.
- [x] Share Grid Properties/Background settings controls, persist configurable repeat timing, and keep Free nudges at 10/64 of fixed rendered spacing.
- [x] Verify fully contained first/last square rows and columns through validation and browser dragging; refine detected periods to reduce boundary drift.


- [x] Automatically complete cells touching background/original canvas, preserve alignment with bounded margins, hide fragments, and retain history/persistence safeguards.

## Independent background sizing

- [x] Add an undoable per-encounter crop at unfinished background grid cells,
      including the edit boundary and relocation of affected actors and Zones.
      Match the original background image size in Background Settings.
- [x] Add Grid to the Canvas Settings Line thickness controls.

- [x] Add Background Settings for fixed-ratio and Full canvas resizing, with intrinsic image fit and shared validation and history.
- [x] Add Fill after Fit Height as a shortcut for the Background Settings Full resize (#109).
- [x] Decouple all background sizing from grid/token scale and spatial placements; use unpadded coverage and an Interface overflow preference, with history and writer safeguards.

## Shared map sizing and stable actor footprints

- [x] Actor footprints stay identical across Zone/Grid/Free, tools, map sizing, and warped cells.
- [x] Cell-size edits resize coverage inversely with fixed 64-unit rendered spacing; background controls update the same scale value.
- [x] Detection/alignment normalize map coverage and preserve fitted geometry; previews cancel without durable mutations.
- [x] Grid settings remains inside the Grid subtool button group, matching Background on compact and desktop layouts.
- [x] Keep keyboard cell-size previews responsive with snapped Zone actors; avoid exhaustive reservations for disjoint nearest anchors and argument-limit crashes (#59).
- [x] Support hold-to-repeat on every Grid Settings increment/decrement button while preserving whole-number steps, rotation acceleration, and positive cell-size bounds.
- [x] Defer typed cell-size, rotation, and origin previews until blur; restore zero for blank rotation/origins and the last valid positive cell size for a blank size, retaining immediate stepping.
- [x] Select the current text when focusing or clicking any numeric Grid Settings field for quick replacement.
- [x] Schema 21 preserves legacy map alignment and validates local/cloud round trips, history, overflow, and writer boundaries.


## Independent Zone/Grid rules

- [x] Separate Zone/Grid tools and independent actor/Zone snapping rules.
- [x] Reconcile existing Zone vertices before grid alignment fit checks, retaining invalid-geometry rejection and undo/redo.
- [x] Snap interactable polygon/rectangle corners and hexagon/circle bounding resize controls, retaining outline samples with rotated/warped grid and undo/redo coverage.
- [x] Merge consecutive coincident Polygon vertices during snapping with atomic undo/redo and invalid-geometry validation.
- [x] Grid-aware Zone packing, occupancy adjustments, and unlocked relationships.
- [x] Canvas defaults, membership policies, and ordered choice dialogs.
- [x] Cell Tracer with whole-segment removal and invalid-route policies.
- [x] Hex token Trim and complete history/persistence/validation coverage.
- [x] Grid appearance blur commits, collapsible Zone color fields, rigid snapped Zone moves, full-cell occupancy, and tracer closing previews.
- [x] Zone drops settle with the Actor movement spring, retaining the drop frame during validation and respecting reduced motion.
- [x] Hide the Zoneless panel during Zone drawing and support validated double-click polygon vertex edits with screen-based spacing.
- [x] Fade the Zoneless panel during Zone drawing, moving, and resizing while preserving panel state and respecting reduced motion.

Implementation plan: [Zone/Grid rules](plans/zone_grid_rules.md).

## 2:1 isometric grids

- [x] Projected Square topology, reservations, Zone interactions, rendering, alignment, and detection.
- [x] Browser-local token projection with upright names and unchanged logical placement.
- [x] Schema 23 migrations and synchronized local/Firebase validation.
- [x] Fractional rotation controls with accelerated holds and hundredth precision.

Implementation plan: [Isometric grids](plans/isometric_grid.md).

- [x] Navigate directly to each required quadrant during complex alignment, including the initial top-left corner, without changing zoom or encounter history.

- [x] Configurable 1–45° isometric angle, automatic angle detection, and schema 24 migration preserving prior geometry.

- [x] Transparent Actor shape uses SquareDashed controls with tooltips, keeps aspect-preserving unframed artwork and square placement, and supports history and schema 25 persistence.
- [x] Projected Actor names follow token size, angle, and rotation with a constant gap.
- [x] Manual grid rotation accepts a full turn and wraps 360° to 0° while retaining hundredth precision and fractional-to-whole held steps.

- [x] Actor Properties header mirrors the selected image with SquareCenterlineDashedHorizontal, tooltip and toggle feedback, preserving upright labels, placement, history, and local/cloud persistence.
- [x] Add an undoable Delete actor button at the bottom of Actor Properties (#113).

## Zone Properties conversion and color controls (#85, #39)

- [x] Disable rejected Zone layout choices until the layout inputs change.
- [x] Add manual shape conversion using current bounds, validated reshaping,
      first-selected-Zone semantics, and atomic shape/outline undo/redo.
- [x] Apply colors immediately to selected Zones when activating the paintbrush,
      retaining existing painting and export-all behavior with atomic history.
- [x] Keep Show border inline and place Match border color below its picker.
- [x] Add separate Canvas Actor/Zone selection outline modes and thickness
      preferences with persistence, cross-tab synchronization, reset, and
      reduced-motion coverage; expose Polygon editing help for keyboard/touch.

## Zone rotation

- [x] Rotate all Zone shapes using a stem/RotateCcw handle, signed degree labels,
      oriented resize/conversion, locked Actor previews and packing, vertex
      snapping, validated history, and schema 27 persistence.

- [x] Keep rotation controls attached during Zone dragging and preserve generated
      shapes when snapping to rotated, warped, hex, or isometric grids.
- [x] Jointly snap all four generated-shape bounds controls and every Polygon
      vertex, allowing size adjustment; synchronize rotation-control settling.

- [x] Settle rotated generated shapes onto nearby grid rectangles, allowing angle
      and independent width/height changes; persist and display the snapped angle.

Implementation plan: [Zone rotation](plans/zone_rotation.md).

## Ruler and grid styles (#26)

- [x] Live name previews for Actor, Zone, and Ruler Properties and rename dialogs on canvas, selected Zone/Actor Status names, and Actor Initiative names (including popouts), with cancellation/cleanup, multi-selection support, and existing draft/history commit behavior.

- [x] Expanding shared panel color pickers reveals the complete picker when it fits, otherwise its top, with clipping-aware scrolling, reduced-motion support, and user-scroll cancellation.

- [x] Continuous opacity sliders in Zone Properties and Canvas Settings (default Zone and Ruler), preserving precise values, preview/commit history, and preference reload.

- [x] Extend smooth Circle dragging to all ruler point handles: frame-coalesced updates, preserved grab offsets, direct rendering, final-release flushing, and cancellation/history regression coverage.

- [x] Ruler Properties with Ruler-tool-only context targeting, active-edit precedence, shared radial properties/actions, Highlight above distance, a Color section with direct gesture commits and no Save/Cancel buttons, Shape last with equal-width icons fitting one row without overflow, adjacent Delete/Lock actions, guarded shape conversion, and draft/history integration; Escape cancels uncommitted Name typing across properties panels.

- [x] Cone left-corner angle drag handle with fixed origin/range, projected/snapped geometry, temporary edits, and exact re-lock undo/redo; hide visible point markers on locked rulers.

- [x] Smooth Circle center dragging: frame-coalesced updates, unchanged-snap suppression, shared AoE derivation, synchronized visuals, and exact release/lock/cancellation behavior.

- [x] Click locking, Circle center translation, mobile point removal, per-ruler distance/glow radial toggles with undo/redo, and Canvas overlap-highlight intensity.

- [x] Solid, dashed, dotted and crosshair grid styles.
- [x] Ruler shapes, cell highlighting and independent map measurement scale.
- [x] Actor movement previews, advisory limits and optional turn/round accounting.
- [x] Right-click backtracking during pivoted movement, preserving the live drag and single-step movement undo/redo.
- [x] Recenter the movement range on the latest pivot using the remaining distance and accumulated diagonal costs; restore the range when pivots are removed.
- [x] Schema 28 local/cloud persistence, history and acceptance verification.

Implementation plan: [Ruler, movement and grid styles](plans/ruler_movement_and_grid_styles.md).

- [x] Ruler interaction refinements: icon subtools, automatic three-corner highlighting, editable locked artifacts, Shift pivots, movement range glow and ruler color preferences.

- [x] Ruler polish: no drop-boundary flash, automatic outward cone origins, corner-or-center AoE inclusion, optional area values, bounded labels, angle editing and R/number shortcuts; N supports Actor, Zone, and targeted Ruler rename; T activates Annotation and B remains Background.

- [x] Persist locked ruler artifacts in schema 29 with standard undo/redo, one-step edit locking, cancel/restore and fresh-history reload recovery.
- [x] State-aware ruler hints including point-click/Spacebar locking, endpoint pickup, Path defaults and clicked-waypoint-only locking; Canvas Ruler feel preference and white cursor preview.
- [x] Place through existing ruler artifacts, preserving idle context actions and suppressing artifact menus during creation/editing.

- [x] Canvas measurement cell-coverage preferences: corners-or-center, center only, strict majority area, and one/all forward cone-origin neighbor exceptions; square/isometric use 3 corners and hex uses 4.

- [x] Artifact color dialog uses a collapsible custom picker, Cancel/Save with deferred one-step history, and exact alpha support; ruler right-click backtracks one placed point during creation/editing.

- [x] Prevent original-position flashes on actor drop: retain the true pointer endpoint through validation and snap settling, including Strict Mode and existing return/cross-zone motion behavior.

- [ ] Keep Actors hoverable and draggable beneath saved ruler AoEs while preserving
      ruler context actions, and prevent selection of ruler captions.

- [ ] Preserve a shared occupied-cell pivot across snapped Actor size changes and
      show two-column condition groups on Small and Medium tokens.

- [ ] Add a Status-header Eye toggle before its popout launcher to show/hide all
      canvas Actor resource bars and conditions without changing Actor data.

- [ ] Navigate to an Actor by clicking its Status image in sidebar/popout, centering
      at current zoom with canvas-bound clamping and disabled unplaced navigation.

- [ ] Animate Status-image viewport centering with Motion, preserving zoom and
      clamping, respecting reduced motion, and cancelling on manual input.

- [ ] Preview ruler appearance drafts without history in a movable, undimmed color
      dialog; Save commits once and Cancel/outside click discard the preview.

## Zoneless workflow improvements (#40, #87, #88)

- [x] Add panel-only Select All and faction-header selection on desktop and compact layouts.
- [x] Preserve internal transfers, elevate drag visuals, and place groups atomically with non-overlapping placement when Overlap is off.
- [x] Add sidebar-footer show/hide controls, opaque hover feedback, and configurable header expansion.
- [x] Fit sidebars to their panels or collapsed icon controls and match Zoneless horizontal resizing to cursor movement.
- [x] Move desktop Engage and Disengage actions into the right sidebar header, retaining compact canvas actions.

- [x] Auto-scroll docked panels during edge dragging and refresh insertion previews as hidden positions appear.

## Panel Tabs and configurable Zoneless placement

- [x] Add persisted Panel Tabs and independent Zoneless canvas/sidebar preferences.
- [x] Add accessible, draggable footer tabs with active-panel retention, collapsed
      access, overflow/edge scrolling, and accurate insertion separators.
- [x] Refine expanded/collapsed footer controls and use icon-only faction grouping.
- [x] Add configurable Q shortcut to collapse both sidebars when either is open,
      otherwise expand both, preserving encounter history and shortcut guards.
- [x] Migrate Zoneless docking through schema 31 with history, local persistence,
      cloud contract, and Firebase emulator coverage.

## Player view and projected viewport (#43)

Implementation plan: [Player view and projected viewport](plans/player_view.md).

- [x] Add player-window fullscreen with browser-state synchronization, support
      detection, and rejected-request handling; document logical resolution sizing.
- [x] Add replacement GM preview, canvas-only browser popout, live scene parity,
      GM follow/independent camera controls, and player-hidden Skill Check badges.
- [x] Add configurable V/Ctrl+Shift+V shortcuts, Select S migration, projected
      aspect-ratio presets/custom ratios, and a saved Canvas default without history.
- [x] Mirror fullscreen beside the GM preview ratio selector and migrate legacy
      pixel dimensions to aspect ratios, with automatic display scaling.
- [x] Provide a GM fullscreen handoff with automatic player-window focus and
      Enter/Spacebar confirmation, using immediate entry when the browser permits.

- [x] Start the extended zoom dropdown with Follow GM View, Player Preview, and
      Player Window on desktop, compact layouts, and preview navigation. All
      three retain the open dropdown across preview transitions; Follow GM View
      keeps its unbroken link icon and indicates following through active state.
- [x] Publish matched zoom/scroll camera snapshots before paint and accumulate
      rapid preview navigation without intermediate jumps or lost zoom steps.
- [x] Add live Full framing, frame-based fit, and independent navigation with local zoom options in the player popout. Refine compact dropdown zoom placement and subtool sharing. Reveal the active tool and subtools, then neighboring tools in priority order, when clicking an expanded toolbar button.
- [x] Offer the same aspect ratios in Canvas Settings and Player Preview,
      including Full as a saved default.


## Focus light

Implementation plan: [Focus light](plans/focus_light.md).

- [x] Add shared glowing laser pointer and flowing trail, configurable F hold or
      toggle activation, temporary edit suppression, and Canvas Focus preferences.

## Token image focus — #52

- [x] Edit shared Library token default focus with fixed square/circle guides,
      constrained 100–400% zoom, dragging, keyboard input, and draft reset/cancel.
- [x] Add Actor Properties ScanSquare focus editing and reset to current token
      match, preserving independent actor snapshots and exact undo/redo.
- [x] Preserve source media, consistent previews, Transparent behavior, schema 32
      persistence/sync validation, source replacement resets, and writer guards.
- [x] Keep the grabbing cursor active throughout Actor and focus-image drags,
      including over panels, and restore it on release or cancellation.
- [x] Share live Motion positions between canvas Actors and floating drag visuals
      so the first drag frame does not jump back to an older state snapshot.

## Encounter chat

- [x] Add durable Game Master chat independent of undo/redo, validated migration and sender snapshots.
- [x] Add the system-log wrench toggle and responsive multiline composer with mobile Send.
- [x] Add browser-wide chat name color and matching message text settings.
- [x] Clear all chat/system entries and delete individual user messages with plain theme-aware red trash icons on hover/focus, chat independent of undo/redo, and writer protection.

## Dice rolling and Actor Rollables (#35)

- [x] #129. Target Damage and Healing Rollables from the canvas or Zoneless panel,
      with batch confirmation and cancellation.
- [x] Suggest spaced entity/Rollable names from compact unquoted reference
      fragments while keeping sent-reference resolution strict.

- [x] #73: Full-notation chat rolls, capped repeat modifiers, a terminable worker,
      durable individual results, and the Dice settings guide.
- [x] #75: Ordered actor Rollables in Status, shared counter/clock ordering,
      chat mentions, target previews, and launch audio.
- [x] #75: Durable Success/Failure resolution, one-use formula overrides, manual per-target
      healing/damage amounts, and undoable HP/application receipts.
- [x] Show live health bars in roll application tiles, accept capped applications,
      and retain the completed dialog until Close.
- [x] Clamp roll application amounts at zero and permit undoable zero-amount
      applications, with standard red blocking warnings.
- [x] #74: Text and dice-face images, lazy 3D canvas tray, physical-face result
      parity, safe text fallback, and optional dice-ui evaluation.

- [x] Refine Rollables with None effects, mandatory effect rolls, in-selector
      creation/reordering that stays open, and a shared destructive-action footer.

- [x] Share the Rollable/Counter/Clock list editor shell and red Delete / Cancel /
      Save footer. Overlay selection menus without shifting fields; preserve
      ordering, creation, focus containment, outside dismissal, and draft history.

- [x] Auto-scroll shared edit-dialog dropdowns at drag edges, including stationary
      pointer reordering, bounded content, pointer ownership, and cancellation.

- [x] Add keyboard-accessible slash/reference completion with prefix ranking,
      general colored chat references, scoped Zone/faction targets, and durable
      historical reference colors and selected identities.

- [x] Refine chat completion with saved-caret four-way keyboard navigation,
      toolbar entity icons, an editor-anchored Send button, initiative/selection
      priorities for bare references, and tool-aware canvas reference picking.
- [x] Build ordered Log target lists through canvas batch selection, Zone
      double-clicks, and Engagement picks, preserving Actor identities and
      removing deselected Actors.

- [x] Initially highlight the first match for every Log suggestion, including
      slash commands and Actor Rollables, preview its remaining text
      inline, and support sent-reference outline previews and tool-aware selection.

- [x] Make Check and Effect target labels Actor references with crosshair icons,
      and offer Tab-only inline target-arrow completion in the Log draft.

- [x] Include the crosshair in the target reference, center Log resolution
      controls, and use the available height for the Log tab. Show faction
      colors and parent scope underlines, style valid items in open reference
      lists, and retain suggestion navigation when adding spaces.
- [x] Stabilize Log completion by updating the draft and suffix in the same render
      and retaining a matching suggestion while typing or deleting its prefix.
- [x] Recall unique own single-line messages with Up/Down, preserving draft/caret,
      reference choices, and recalled edits while keeping suggestion priority.
- [x] Hide completion while browsing recalled messages until typing resumes;
      resolve hierarchical selector lists with scope-filtered suggestions, Actor
      leaves, durable item identities, interactive unions, and conditional group pan.
- [x] Apply Actor-group selection to every faction reference and support direct
      faction roots, global membership, actor refinement, and Zoneless reveal.
- [x] Make Log reference clicks select from every tool, switching incompatible
      tools to Select and preserving Audio's selection-driven scope without changing history.
- [x] Lighten dark-theme Actor reference faction hues to meet AA text contrast
      while preserving historical color snapshots and Zone colors.
- [x] Keep Space literal for quoted references with any multiword match, even when
      the highlighted match is single-word; support matching
      single/double quotes through completion and reference resolution.

- [x] Show click-only stale-reference warning tooltips and reveal selected Zoneless
      Actors in canvas, sidebar/tab, and compact presentations without history changes.

- [x] Center the viewport on double-clicked canvas references using the Status image pan
      behavior, preserving zoom, tool restrictions, and Zoneless navigation.
- [x] Group Log settings into Colors and Reference navigation, rename Sender name
      color, and explain single-click selection versus double-click navigation.

- [x] Add alphabetical draft sorting beside Create new in the shared list editor.
- [x] Standardize configurable creation/editing with a shared divider, dirty
      indicators, discard policy, Name focus, direct empty-list creation, and field spacing.

- [x] Share a wrapping row for roll totals and Apply controls; omit redundant
      whole-expression parentheses while preserving meaningful inner grouping.
- [x] Add a total tooltip with per-label final contributions and Other for mixed labeled and
      unlabeled results, preserving existing result labels and saved data.

- [x] Add `/rr` batches and current-reference Roll again cards; simplify repeat
      examples and align right-justified Damage/Healing controls with totals.
- [x] #118: Roll again resolves the saved source Actor ID after renaming.

- [x] Replace application-list checkboxes with wrapping Actor token tiles,
      faction grouping/color markers, overlaid checks, and missing-HP tooltips.
- [x] Keep sidebar headers/footers pinned by confining scroll to panel/tab
      viewports and suggestion navigation to its own menu.
- [x] Match application tile previews to canvas tokens, compact amount editing,
      show receipt-derived reapplication markers and centered applied counts,
      expose Rollable formula tooltips, and refine attack/formula editor controls.
- [x] Add per-Rollable shared/per-target/Ask me check modes with the 20-target
      limit, versioned migration, target-linked results, Success/Failure/Mixed
      outcomes, Check result headings, and right-aligned target resolution.
- [x] #119: Workspace chat reference shortcut, overlay suggestions, targeted
      check dialog footer and spacing, Success highlight, and per-Actor amount revert.
- [x] Return from the Effect result to edit the original check, reusing its
      unapplied effect until all targets fail or its formula is changed.
- [x] Add shared/per-target/Ask me effect modes, independent target formula
      edits, saved target assignment rerolls, and keyboard adjudication with
      responsive empirical multi-result rows.
- [x] Reuse Actor token previews beside target names in Check and Effect result dialogs.
- [x] Refine result headings and formula presentation; support Rollable-specific
      audio cues, assigned-group filtering and repair of unassigned sound links.
- [x] Locate Actors from result-dialog previews and application tiles with a dimmed canvas, pulsing
      outline, Zoneless panel fallback, and click/key return to the same dialog.
- [x] Add Ctrl+F canvas Find for named Actors, Zones and Rulers with live matching and
      selection-based navigation while retaining the active tool.
- [x] Allow repeated target assignment rerolls after HP applications, preserving
      previous result records and receipts on the original Log card.
- [x] Offer Resolve effect(s) at the bottom of targeted effect cards while any
      eligible unapplied target remains. Split Apply provides immediate application
      and a separate editor with only those targets preselected.
- [x] Present quick and custom HP applications as sequential Actor confirmations,
      with health animations, audio, active highlighting, auto-scroll and Skip/Close.
      Keep Locate active through viewport zoom shortcuts and Ctrl+wheel.
- [x] Add individual die rerolls in empirical views and eligible Log cards,
      preserving unrelated faces and recalculating formula rules. Align the
      formula icon at the left of centered result formulas.
- [x] Retain and restore previous die faces, identify Check and Effect Log
      sections, reopen resolved checks, preserve applied effects and receipts,
      and exclude dice-dependent count and size pools from individual rerolls.
- [x] Stack Log checks and effects by target, with one full result per shared roll.
- [x] Align Log roll labels with their outcomes and group the formula and dice below.
- [x] Highlight committed check decisions, pulse the focused uncommitted choice,
      review saved target formulas, and focus the singular/plural resolve action
      when keyboard adjudication is complete.
- [x] Limit targeted effect applications to eligible targets, place Undo2 Back
      beside faction grouping and Defer opposite Apply, and prevent backdrop
      dismissal during dice-roll flows.
- [x] Render interactive draft reference colors and complete unfinished mentions
      by clicking named Actor or Zone references in chat.
- [x] Keep chat suggestions visible only within the draft and suggestion focus boundary.
- [x] Use interactive entity references and user-facing action descriptions in system
      logs, including roll applications, validation warnings, and history operations.
