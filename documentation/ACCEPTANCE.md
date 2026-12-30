# Acceptance Criteria — MVP Scope

Referenced by `AGENT.md`. Each item below must be independently verifiable
(manually or via Vitest) before a feature is considered done. This file
covers `DESIGN.md` §15 "Must have" scope only.

Cloud synchronization remains post-MVP, but its acceptance criteria are
recorded here so completion can be verified against the same product source of
truth.

## Cloud synchronization (post-MVP)

- [ ] Google sign-in starts entitlement resolution and synchronization while
      an unconfigured, signed-out, offline, or failed backend leaves all local
      features usable.
- [ ] Existing local and cloud workspaces offer Merge, Use cloud, and Keep this
      device; backups precede replacement and cloud replacement requires
      `REPLACE CLOUD DATA`.
- [ ] Encounter, Library, and draft changes survive offline use and synchronize
      after reconnect without duplicating mutations; revision conflicts retain
      every valid version through conflict copies.
- [ ] Uploaded background and token images use private object storage with
      server-enforced 25 MB, 10 MB, and 250 MB limits, deduplication, and safe
      delayed deletion.
- [ ] Google Drive Picker links selected images without consuming application
      storage, supports reconnect/relink behavior, and lossless export embeds
      all resolvable external bytes.
- [ ] Cloud and local save state remain distinct and accessible in Settings and
      the toolbar; local reset signs out and clears only application-owned local
      data without deleting remote data.

## Zones (polygon draw/edit)

- [x] Every selected Zone supports a zoom-independent RotateCcw stem/handle with
      the Zone tool. Drag previews free rotation with grab/grabbing feedback;
      signed degree text matches Edge curvature labels, hiding idle zero only.
      The stem and icon follow continuous Zone dragging with snapping on or off
      and share the Zone settling transition.
- [x] Rotation preserves generated shape editing through resize/conversion,
      jointly snaps all four bounds-control corners without shearing generated shapes,
      rotates locked contents upright,
      repacks grid-snapped Actors, and reevaluates unlocked membership.
- [x] Rotation release snaps to nearby valid rectangular bounds with independent
      width/height changes, updating the displayed and persisted angle; the one-by-three
      rectangle rotated near −45° settles to a diagonal rectangle on grid vertices.
- [x] Angle and geometry persist together through save/recovery/export/import;
      legacy migration defaults to zero. Undo/redo, cancellation, validation
      modes, pending edits, and central writer protection preserve correctness.

- [x] GM can draw a new polygonal zone with the Zone Tool via sequential
      point placement, closing the shape on click-near-start or double-click.
- [x] Existing zone vertices can be dragged individually to reshape the
      polygon.
- [x] A zone can be assigned a layout strategy (FLEX / SEQUENTIAL /
      SPLIT_FLEX / SPLIT_SEQUENTIAL) via the Properties Panel, and actors inside
      re-flow immediately per the new strategy.
- [x] A layout strategy or orientation rejected for lack of fit is disabled
      for that Zone with an explanatory tooltip until its packing inputs change.
- [x] Deleting a zone: contained actors become zoneless (verified via state
      inspection, not just visually), edges connected to it are removed,
      engagements parented to the deleted zone are removed to avoid dangling
      zone references, and the whole operation undoes as a single Redux
      history entry.
- [x] A zone with automatic resizing enabled expands to the minimum
      actor-fitting size when an added actor would not fit, preserving aspect
      ratio when possible, keeping rectangles rectangular, and rejecting
      expansions that overlap another zone.

- [x] Zone Properties converts the first selected Zone among Rectangle, Circle,
      Hexagon, and Polygon with one undoable shape/outline change. Generated
      targets use polygon bounds without requiring outline matching; Polygon
      conversion retains the outline subject to snapping. Existing validation,
      actor-fit adjustment, writer protection, and stale-result guards apply.
- [x] Generated shapes require manual Polygon conversion before double-click
      vertex editing; existing insertion/removal and undo/redo rules then apply.
- [x] Activating the color paintbrush copies the first selected Zone's paintable
      appearance to the remaining selected Zones as one validated history entry,
      retains selection and brush mode, and leaves unselected Zones untouched.
      Deactivation and matching colors create no new history.
- [x] Show border stays beside its switch on one line; Match border color follows
      the Engagements color picker, retaining linked-color and disabled behavior.

- [x] Polygon Shape editing help appears only for Polygon and is available through
  keyboard focus and touch hold without triggering conversion.

## Actors (drag/drop)

- [x] Zoneless Select All replaces selection with listed Actors, and accessible
      faction headers select only that faction's listed Actors on desktop and
      compact layouts; repeated activation preserves selection.
- [x] Zoneless pointer transfers support mouse, touch, and pen; internal and
      leave-and-return drops preserve state without history. Drag visuals render
      above the panel. Accepted groups undo/redo as one action; rejected,
      cancelled, stale, and read-only drops add no history.
- [x] Group transfers with Overlap off use distinct snapped anchors, or pack
      unsnapped footprints near release with a 10px gap, avoiding existing Actors
      and canvas overflow. Failed packing rejects the complete group.
- [x] A left sidebar footer toggle beside Settings explicitly hides/shows
      Zoneless while retaining expansion, grouping, and size. Hover makes a
      visible panel opaque without revealing a hidden one. Header expansion defaults on and its Interface
      preference persists, synchronizes, and resets; nested controls and the
      chevron work independently. Compact screens retain the drawer launcher.

- [x] Panel drag previews follow valid drop targets and return to the original
      slot over the canvas or other non-drop surfaces. Revisiting a target
      restores its preview; dropping outside leaves layout and history unchanged.

- [x] Panel dragging scrolls the hovered dock at its top/bottom edge while
      content remains, updates insertion previews without further pointer
      movement, and stops on leaving the edge, dropping, or cancelling.

- [x] Desktop sidebars fit their panels when expanded and their header/footer
      icons when collapsed. Zoneless horizontal resize edges track the cursor
      one-to-one, including when the viewport constrains the initial panel width.

- [x] Zoneless actors are represented in a collapsible bottom-center panel on
      larger screens and in the compact panel drawer below 1024px, sorted
      alphabetically, with optional Hero/Neutral/Enemy grouping.
- [x] Actors can be selected in the zoneless panel and dragged individually or
      as a selected group into a zone; dropping outside a zone leaves them in
      the panel without creating history.
- [x] Actors can be dragged directly from a zone into the zoneless panel.
- [x] The zoneless panel can be resized horizontally and vertically and has a
      reset-size control after resizing by dragging its left, right, or top
      edge.
- [x] While collapsed, the zoneless panel is transparent and uses a
      luminance-derived color for its border and controls.
- [x] Actor name text uses the canvas luminance helpers to choose a readable
      black or white contrast color from their local rendered surface, including
      Zone opacity over background images or the themed canvas. Actor text and
      selection dashes use color alone without contrast halos.
- [x] Uploaded token names omit their source file extension, while actors
      inherit the token name when created from the library.
- [ ] Actor can be dragged from Library Panel onto canvas into a zone.
- [ ] Actor dragged from one zone to another updates `currentZoneId` and
      triggers layout recalculation in both the source and destination zone.
- [ ] Actor dropped on invalid target (e.g. outside any valid drop zone for
      current tool rules) snaps back to its pre-drag position, and this
      snap-back does **not** create a spurious Redux history entry.
- [ ] Actor dragged to empty canvas space becomes zoneless.

## Polygon FLEX actor packing (logic phase)

- [x] A singular actor targets the center of every FLEX zone shape when its
      footprint fits there; otherwise the polygon fit algorithm moves it to a
      valid in-zone position without intersecting the zone border.
- [x] Multiple FLEX actors in rectangle, circle, hexagon, and user-drawn
      polygon zones use rendered rectangle/circle
      footprints, deterministic collection order, and polygon packing without
      overlap.
- [x] Shared polygon packing retains at least 4px actor-footprint clearance in
      dense FLEX, SEQUENTIAL, SPLIT_FLEX, and SPLIT_SEQUENTIAL layouts; FLEX
      additionally distributes spare room around actors in two dimensions
      instead of unnecessarily pushing actors toward zone borders.
- [x] Non-split SEQUENTIAL actors use the shared polygon packer in collection
      order, with clockwise targets and the same incremental border-spacing
      fallback used by FLEX.
- [x] Rectangular SEQUENTIAL actors use an aligned left-to-right,
      top-to-bottom row-major layout based on each actor's footprint, moving
      row baselines as needed to preserve the no-overlap rule.
- [x] SPLIT_FLEX and SPLIT_SEQUENTIAL allocate only the section size required
      by each faction, distribute remaining space by faction actor-footprint
      area, and clip curved sections to circle/hexagon zone boundaries before
      validating footprints.
- [x] Split section boundaries move during zone resizing when an internal
      layout needs a different row/column shape, borrowing spare room across
      adjacent sections before actor-area weighting is applied.
- [x] SPLIT_FLEX lays out each faction independently with section-scoped FLEX
      space-around distribution; actors in another section do not affect its
      internal shape or spacing.
- [x] Single-faction zones without Engagements use the corresponding non-split
      layout and spacing defaults while retaining their saved split strategy;
      faction entry/departure restores splitting automatically. Dedicated
      Engagement sections remain active even with a single faction.
- [x] SPLIT_SEQUENTIAL centers collection-ordered actors on aligned lines
      inside each faction section and wraps to a new line when full.
- [x] Split layouts expose a persisted section-divider visibility control
      beside Orientation; enabled dividers are clipped to the zone and render
      dashed in its border color at 70% opacity.
- [x] The hard polygon no-overlap fit check applies to FLEX, SEQUENTIAL,
      SPLIT_FLEX, and SPLIT_SEQUENTIAL zone layouts in every validation mode.
- [x] Preferred 16px border spacing adaptively falls back to 12px, 8px, and
      4px when the actor set needs more room.
- [x] Actor creation or movement is rejected when no valid non-overlapping
      packing exists in every zone shape, including OFF, ADVISORY, ASSISTED,
      and STRICT modes.
- [x] The pure placement result preserves an incoming drop point and returns
      the packed target for the later animation phase.
- [x] Canvas actor rendering uses the incoming drop point and packed targets
      for animated transitions (requires explicit approval for the animation
      phase).

## Native image drops

- [x] With the Background Tool selected, dropping an external image onto the
      canvas sets or replaces the canvas background.
- [x] With the Actor Tool selected, dropping an external image onto the canvas
      creates an actor using the active actor toolbar configuration and the
      dropped image.
- [x] Native image-drop creation and background changes are undoable and
      redoable as single Redux history entries.

## Canvas background and navigation

- [x] Adding or replacing a background records its intrinsic dimensions,
      defaults to whole-image fit, preserves aspect ratio, and proportionally
      scales existing Zone polygons from the top-left origin.
- [x] Background controls provide dimensions-derived To fit, Fit width, and
      Fit height radio commands plus 10% Shrink and Expand actions. Shrinking
      clamps before an existing Zone/actor layout becomes invalid.
- [x] Background sizing controls remain available without an image, and fit
      commands target the currently zoomed visible viewport.
- [x] Fill appears in the fit group after Fit Height and applies Full from
      Background Settings in one action.
- [x] Canvas-size and background mutations are single undoable/redoable Redux
      history entries; deleting a background retains the current canvas size.
- [x] Background Settings is available with or without an image. Apply fits the
      requested ratio, or both visible dimensions for Full, at the current zoom.
      Cancel and Escape discard the draft. Image media retains its intrinsic ratio
      inside the resized canvas, and the resize uses the existing validation,
      history, and writer boundaries.
- [x] Background Settings matches the installed media's original dimensions
      in canvas units and preserves grid overhang. Overflowing spatial actors
      reposition proportionally to a fitting location or go to the Zoneless
      panel. The System log names actors sent there because they could not fit.
      The resize and actor changes undo and redo together.
- [x] Canvas Settings crops the visible and interactive canvas at the
      unfinished right and bottom grid cells, including irregular grids, with
      the top and left anchored. Clipping still applies with the grid hidden
      and in player views. Panning and Fit use the cropped bounds. The
      per-encounter setting defaults off. Undo and
      redo include actor relocation and Zone movement or permitted resizing.
      A Zone that cannot fit blocks the crop and is named.
- [x] Canvas Settings → Line thickness includes a Grid slider from 1 through 8.
      It defaults to 1 and applies to regular and warped grid lines.
- [x] Zoom to fit, Zoom out, and Zoom in affect perception only, preserve the
      viewed center, stay within 20–400%, and do not create history entries.
- [x] The toolbar displays the current zoom percentage and Reset zoom restores
      the fixed 100% perceptual anchor.
- [x] Canvas resizing preserves zoom and the proportionally centered canvas
      point, centering automatically on axes that no longer overflow.
- [x] The canvas scrolls vertically by wheel, horizontally by Shift + wheel,
      and by explicitly assigned directional pan shortcuts. Default-enabled,
      toggleable right-drag panning scrolls both axes and suppresses context actions only after a pan.
      Native scrollbar chrome remains hidden.
- [x] Drawing, dragging, resizing, selection, overlays, and native drops share
      the same SVG coordinate transform at every zoom and scroll position.
- [x] On touch screens, one pointer performs active-tool editing and two
      pointers pan and pinch zoom without history; touch hold does not emulate
      right-click.

## Engagement groups

- [x] Dragging Actor A onto Actor B creates a new Engagement containing
      exactly {A, B}.
- [x] Actor → unengaged Actor, existing Engagement participant, or Engagement
      token intent appears only after 500ms hover. Any dragged actor’s footprint
      can trigger the hold by overlapping the token. Dropping before that moves
      all dragged actors to the target zone without joining/creating, and
      dropping after creates or joins the intended Engagement.
- [x] Dragging Actor C onto that Engagement adds C to the same group (not a
      nested/sub-group).
- [x] Dragging one Engagement onto another merges both into a single group
      containing all participants from both.
- [x] Dragging multiple selected actors moves every dragged actor, including
      across zones, with the defined actor/group move semantics.
- [x] Dragging a proper subset of an Engagement retracts every connector
      branch touching those actors with the single-actor tether behavior.
      Dragging the complete participant set translates its token and complete
      connector network by exactly the actors' transient drag vector, without
      duplicate overlay tethers.
- [x] Dragging every participant of an Engagement to another zone before
      engagement intent matures preserves its ID and membership while updating
      its parent zone and the participants' actor zone IDs; a matured intent
      instead groups the dragged actors and hovered actor as indicated. A
      partial-group quick drop retains the established leave/unengaged behavior.
- [x] Removing a participant such that the Engagement has fewer than 2
      members auto-dissolves the Engagement (per `AGENT.md` Resolved Edge
      Cases), and this is verified in state, not just visually.
- [x] The non-toggle desktop Engage action immediately right of Select groups selected
      actors independently per zone, ignores zones with fewer than two
      selections, removes only selected actors from prior groups, leaves
      unselected members intact, and records the complete change as one history
      action with auto-dissolution included.
- [x] Engagement respects its assigned layout strategy (FLEX / SEQUENTIAL)
      and orientation for participant positioning.
- [x] Engagements render in their own layer after Edges and before Actors: a
      24px circular token uses the Lucide Swords icon; its fill and border
      match the parent Zone border color and its icon uses luminance-derived
      black or white contrast. Connectors and token are behind actor tokens.
- [x] In settled layouts, engagement participants form non-overlapping,
      comfortably spaced clusters around their token with a 10px preferred and
      4px hard-minimum participant gap. Actor-to-actor connector branches use
      at least a 10px edge-to-edge gap so the line remains visible. Connectors
      avoid actor footprints and other connector lines. Direct connectors
      share only their own token endpoint; bounded routing falls back to a same-style
      actor-to-connected-actor tree whose branches may meet only at their
      connected participant endpoint. Clear token spokes take priority over
      shorter actor branches. Packing uses available room around the actors to
      favor token positions that permit more direct spokes. Other Engagement tokens and accepted
      connectors are obstacles; regression coverage includes three
      Engagements with three actors each in one zone. Every participant has
      one token-to-actor or actor-to-actor connector; incomplete connector
      networks are blocked in every validation mode. The packer-approved token
      point is preserved through worker/cache geometry and shared by rendering
      and hit-testing; 8/4/3-group coverage verifies every token clears every
      actor and every participant line remains present. Collision geometry is
      shape-aware for circle/circle, rectangle/rectangle, circle/rectangle,
      token/actor, and connector/actor pairs; independent 2px connector
      strokes cannot overlap.
- [x] Unequal Engagements use token-owned participant regions: every actor
      remains closer to its own token than another Engagement token, so a
      large group cannot wrap around or contain a smaller group. Elongated
      chains do not reserve circular empty space; a fitting smaller Engagement
      can still gain participants, while a join that requires nesting is
      blocked.
- [x] During a Zone drag, its Engagement tokens and every connector endpoint
      translate by exactly the same transient vector as its actors and polygon,
      without repacking or persisting derived coordinates.
- [x] Dragging an Engagement token works in Actor and Select; dragging an
      engaged actor retains its connector through 30px of movement and then
      recoils it to the token center in approximately 150ms. Returning within
      30px reattaches the tether and preserves membership on drop without a
      history entry. The same connector remains underneath the actor and
      follows its token throughout the return to its settled position.
      Token drag previews use MotionValues, connectors follow the token
      endpoint, and a drop without an eligible target slides home without a
      history entry.
- [x] With Zone lock on, dragging an Engagement token over another Actor
      previews the join with a crossed-swords badge above that Actor. Releasing
      joins the Actor to the dragged Engagement in one undoable change.
      Dropping directly on an Engagement token still merges the groups.
- [x] After 500ms of actor engagement intent, a circular crossed-swords badge
      follows the dragged actor, centered above its token. It uses the same
      Lucide Swords icon as the Engagement token and Engage button and pulses
      in sync with the button when animations are enabled. Leaving or releasing the target clears the
      preview. A token merge target activates Engage and receives a Zone-name-color
      outline. Moving part of an Engagement beyond its tether activates
      Disengage. In the original Zone, a matching Unlink2 badge appears while
      a dragged actor overlaps a remaining member or the token of its original
      Engagement. The badge and button icon pulse together when animations are
      enabled. In open space or another Zone, only the button icon pulses.
      Releasing over another member of that Engagement still
      disengages the dragged actor and records one undoable change.
- [x] Desktop Engage and Disengage actions align left in the expanded right
      sidebar header, with space before the collapse button. When collapsed,
      they stack below the expand button, Engage first and then Disengage.
- [x] Clicking an Engagement token selects all participant actors. The
      icon-only Lucide `Unlink2` Disengage action beside Engage enables when
      any selected actor is engaged and removes only selected participants,
      including auto-dissolution and exact undo/redo coverage.
- [x] On compact screens, Engage and Disengage are contextual bottom-left canvas
      actions for Actor and Select tools. Engage requires at least two selected
      actors in one Zone and appears as a preview during matured actor engagement
      intent. Disengage requires at least one selected engaged actor and is to
      the right of Engage when both are visible.
      Delete remains leftmost when it shares the action row, and the compact
      rename button scrolls with the primary toolbar tools.
- [x] In SPLIT_FLEX and SPLIT_SEQUENTIAL zones, unengaged actors remain in
      faction sections and each Engagement receives a separate isolated section
      in dynamic `engagements.allIds` order between the hero and neutral
      sections; its participants and 24px token fit inside that section.
- [x] In FLEX Zones, loose actors prefer 22 canvas units of clearance from
      each Engagement's participants and token, with a 16-unit preference
      when space is limited. Compact packing remains available in dense Zones.
- [x] In roomy FLEX Zones, spread loose actors and whole Engagements across
      the Zone by balancing neighboring gaps and the distance from Zone
      vertices to nearby Actor footprints. Move each Engagement as a unit
      and retain valid bounds, connectors, and grid reservations.
- [x] In locked FLEX Zones with actor snapping, prefer the interior and use
      fitting outer anchors when actors would otherwise be crowded together.
      Preserve room for Engagement tokens and their spokes, with compact
      packing available in dense Zones.
- [x] In snapped FLEX, prefer fitting perimeter cells to corner contact
      between unrelated actors and icons, and prefer corner contact to sharing a side.
      Where higher-priority scores tie, increase clearance between whole
      Engagements and loose actors, including by using fitting outer cells.
      When a whole Engagement cannot shift, a participant can move into a
      fitting outer cell to clear an unrelated side contact.
- [x] Rank snapped FLEX contact, icon affiliation, actor-to-vertex and
      neighbor balance, and participant cohesion in the documented order.
- [x] In snapped FLEX, try one-cell moves to close isolated participant gaps
      in larger Engagements and allow surrounding groups to settle around the
      compact formation. Prefer better Engagement links over an interior start
      when higher-priority spacing scores tie.
- [x] FLEX spacing prefers direct Engagement spokes and links near their
      preferred length. Prefer equal icon-to-participant distances before
      comparing average link lengths, and penalize icons closer to unrelated
      actors than to their participants. All accepted routes remain complete.
- [x] In snapped FLEX, try surrounding the Engagement icon with its participants
      and connecting them directly. Use fitting grid anchors for the T, cross,
      and larger formations. Prefer link lengths at or above the ideal and
      retain complete fallback routes in crowded Zones. A fitting perimeter
      actor can replace a chained link with a direct spoke even if the new
      formation adds a shared cell side with an unrelated actor.
- [x] Center an Engagement icon in the empty middle cell of a partial or
      complete snapped formation when routing and clearance allow. Favor
      balanced links when no valid middle cell fits.
- [x] When snapped FLEX participants share a side or corner, prefer
      same-faction contact within the Engagement. Heroes and Allies count
      as one faction.
- [x] In snapped FLEX, prefer the cluster with the most reserved Actor cells
      near the Zone center while preserving direct routes and avoiding shared
      sides with unrelated Actors. Keep two-Actor Engagements compact in a
      crowded 6×7 Zone. Center the Engagement icon itself when the
      largest cluster is an Engagement.
- [x] Small snapped FLEX membership edits keep unrelated Actors on their
      anchors when possible. Joining Actors fill available surrounding cells,
      the largest cluster can reposition to center its icon, and a membership
      or disposition edit can regroup touching participants by faction. Prefer
      fewer moves and shorter travel among similarly placed formations. Actors
      and Engagement icons slide with their connectors, including on undo
      and redo.
- [x] All four Zone layout strategies try nearby valid placements to keep
      Actor resource bars clear of Actor footprints first and Engagement
      tokens second. The same preference applies to snapped Zone layouts and
      preserves grid reservations, section boundaries, and valid connectors.
- [x] Spacious FLEX engagement clusters try wider participant clearance, while
      dense layouts retain the 10px preferred and 4px minimum fallback.
      Multiple Engagements in an ordinary FLEX Zone prefer distant Zone-local
      candidate regions before compact fallback; mixed small/medium groups
      continue to fit beside a larger Engagement and a loose large actor.
      Engagement size has no numeric cap; multi-ring packing and exact-center
      candidates allow at least 20 medium participants in a fitting 500×360
      FLEX Zone in every validation mode. When multiple radial clusters do not
      fit, all groups are rearranged with token-anchored serpentine chains;
      growth from neighboring groups of 9 and 8 actors is covered in every
      validation mode. Circle and hexagon candidate searches discard
      out-of-polygon centers before layout/routing work and meet the shared
      performance budget for neighboring 8/4/3 groups. Every settled
      participant and token retains at least 4px from the actual polygon edge,
      including curved approximations and sloped hexagon edges.
      Engagement participants in split sections prefer one line along the
      divider axis, wrap into parallel lines when a larger group cannot fit,
      and use actor-to-actor connector chaining when direct token spokes are
      obstructed. Eight-actor coverage spans every split strategy/orientation.
- [x] An engagement creation, join, merge, or move that leaves no valid
      non-overlapping in-zone geometry is blocked in every validation mode.
- [x] A final validator independently audits all settled actor and Engagement
      token footprint pairs after packing. Negative actor/actor, actor/token,
      and token/token fixtures hard-block in OFF, ADVISORY, and STRICT;
      positive separated fixtures and multi-actor moves into a Zone containing
      an existing Engagement are accepted.
- [x] Vitest coverage verifies engagement creation, delayed intent (including
      existing groups), join, merge, multi-drag/cross-zone movement, Engage and
      selected-only Disengage actions, token selection, leave/split,
      auto-dissolution, layout/routing contracts, and exact undo/redo snapshots.

## Edges (basic graph)

- [x] GM can drag from a source Zone to a target Zone with the Edge Tool to
      create a bilateral or unilateral Edge.
- [x] A Zone pair supports one bilateral Edge and one unilateral Edge in each
      direction; dragging into an occupied slot replaces it in one history
      entry, while an identical preset only selects it.
- [x] Edge directionality is visually distinguishable with target or
      bidirectional arrowheads and cannot be edited after creation.
- [x] Edge movement rules (`blocked`, `skillCheck`, `difficult`) are
      independently settable via the toolbar and Properties Panel; an empty
      selection means unrestricted movement.
- [x] Edge visibility (`visible`, `obscured`, `hidden`) and shape (`straight`,
      `rightAngled`, `curved`, `sigmoid`) are settable and visually distinct.
      Visible has no redundant path icon; obscured uses dashed-eye, hidden uses
      eye-off, and difficult movement uses chevrons-down consistently.
      Shape is an icon radio group in the toolbar and Properties Panel using
      move-right, corner-down-right, spline, and activity respectively.
- [x] Right-angled Edge arrows are cardinal and follow the dominant direction
      of their local endpoint path segment. Orthogonally facing Zones use a
      straight shortest span unless an obstacle requires 90-degree turns.
      Routing minimizes turns before length, and an unobstructed route has at
      most one turn.
- [x] Curved Edges scale curvature with distance and follow obstacle routing;
      their concavity follows relative Zone position and initially progresses
      toward an unobstructed target.
- [x] Edge routes use derived boundary anchors, avoid Zones, update while Zones
      move, keep 12px preferred obstacle clearance, and separate same-pair
      lanes and boundary anchors. Rule badges stay around the traveled-path
      midpoint rather than overlapping a Zone. Routing geometry is not
      persisted. A target-snapped creation preview participates in pair-lane
      spacing and cannot hide behind another Edge; occupied-slot previews keep
      that slot's lane.
- [x] Valid Edge paths, arrowheads, and creation previews use readable contrast
      selected from the sampled canvas background luminance; red unroutable
      diagnostics remain red.
- [x] Rendered Edge rule icons have tooltips of at most two words, and a
      selected Edge's canvas status badge shows source, target, movement,
      visibility, tags, and notes without shape.
- [x] Edge interaction tags are Enter-created removable pills in Properties.
      Tagged Edges show a tag icon with a read-only, canvas-contrast pill
      tooltip; noted Edges show an info icon last with the note tooltip.
- [x] GM can batch-edit selected Edge rules/shape, delete selected Edges, reset
      the sticky toolbar preset, and clear all Edges through confirmation.
- [x] Deleting either connected zone auto-deletes the edge as part of the
      same Redux history entry (single undo restores both).

## Initiative tracker

- [x] The docked list and popout support named entries and links to a single
      selected Actor or named entry already in initiative. Each row has its own
      score and turn. Links share their source's appearance and applicable
      controls. Named rows can be renamed, and their quick-select placement
      controls follow drag scoring. Removing a source removes all its links in
      the same undoable action. Schema 39 preserves existing turns and scores.

- [x] Active condition icons follow Actor names with name tooltips. If all icons
      cannot fit, Activity shows an icon/name list on hover or keyboard focus.
      Resize and condition/name changes re-evaluate fit in docked and popout views.
      Icons prompt to remove a condition from its Actor; confirmation uses
      validation/history, cancellation preserves it, and read-only removal is
      disabled. Equipment markers are excluded.

- [x] A default-on standard switch in Interface > Panels > Initiative toggles
      strikethrough on dead Actor names in the list and popout; the preference
      persists independently of encounter history and resets to enabled.
- [x] Initiative opens from the ContactRound header control before the drag
      button and toggles with the customizable I shortcut in either window.
      Clicking the active launcher focuses the existing window; its own close
      control closes it.
- [x] The docked Initiative list remains usable while its popout is open;
      both views synchronize edits and undo/redo. Narrow popout windows provide
      horizontal scrolling so controls remain accessible.
- [x] Row status choices use Delete, Skull, BoneFracture, HeartCrack and
      HeartPulse icons with tooltips; removing membership preserves Actor health.
- [x] Dead participants have muted text and are skipped on Start and stepping;
      a newly dead active participant retains the turn until stepping. All-dead
      controls are disabled with an explanation. Health persists and restores
      exactly through undo/redo, including from the popout.
- [x] Actors can be added to and reordered within an initiative list.
- [x] Advancing to the next turn updates the "current actor" indicator.
- [x] Initiative order survives undo/redo of unrelated actions (e.g. moving
      an actor between zones does not corrupt initiative order).
- [x] Actor Effects can use an Initiative turn trigger in the Soundboard and
      show its ContactRound indicator in both audio views. The active Actor's
      matching cues play on committed Actor or round changes. Cue selections
      persist through export and undo/redo, and replaying history stays silent.

## Audio assignment

- [x] Audio Properties and Library activation follow the selected Actor or Zone,
      with Encounter destinations when selection is cleared. Multiple selected
      owners prompt for one owner before any cue is added.
- [x] Canvas drops use the Actor or Zone under the pointer or Encounter on empty
      canvas. New cue groups, cues, and owner assignments validate and undo or
      redo together.
- [x] Audio drags show the Library asset icon, highlight the current owner or
      canvas boundary, and clear both indicators on cancellation or drop.

## Toolbar interaction system

- [x] Every tool has a visible tooltip describing its function
      (per `DESIGN.md` §5.1 mandatory tooltip requirement).
- [x] Holding any tooltip-bearing control for 500ms with a touch pointer shows
      its tooltip without activating it; mouse click-and-hold does not invoke
      the touch tooltip path.
- [ ] Switching tools does not require a global mode change — each tool's
      selection/drag/click rules are self-contained and switching tools
      never leaves stale interaction state (e.g. a half-drawn polygon)
      dangling.

## Responsive workspace

- [x] Interface Tool Menu defaults to Dropdown (small screen only), persists all
      three choices, and uses the default dropdown only below 1024px. Dropdown
      selection and keyboard shortcuts share the active tool; its toolbar
      element and subtools retain their normal relative placement.

- [x] Below 1024px, every primary toolbar tool is an icon-only 44px-minimum
      target in a horizontally scrollable row and active subtools render in a
      separate horizontal bar.
- [x] Expanded tool menus divide adjacent tools and scroll on tool clicks to
      reveal the clicked tool and its subtools first, then the next and previous
      tools in that order as space allows. In compact Dropdown mode, Zoom
      sits before Settings and replaces active subtools below 768px. From 768px
      through 1023px, both can appear with zoom options at the end of the row.
- [x] Compact Zoom opens in the subtool bar without changing the active editing
      tool; desktop Zoom can collapse to one icon. Interface > Toolbar’s
      Expand zoom controls on start switch defaults off, persists across loads,
      and sets the initial expanded state on desktop and compact screens.
- [x] While docked side panels are hidden below 1024px, the compact panel
      launcher defaults to Library and a tap toggles the drawer. A 500ms hold
      expands the chooser. The upward chevron expands it while a drawer is
      open, and the downward chevron collapses it. Taps select a panel and
      dismiss the chooser. Touch drags select the starting panel immediately
      and each newly touched panel live. They preserve the open or closed
      drawer state and leave the chooser open after release. Only the selected
      icon displays its label. The chooser supports keyboard focus, wrapped
      arrow navigation, and activation.
- [x] Compact drawers close through their header, backdrop, launcher, or
      Escape, while touch drags from Library and Zoneless continue after the
      drawer closes.
- [x] Library backgrounds apply on tap without dragging; only actor assets
      support drag-to-canvas, and an actor tap uses a previously selected Zone.
- [x] The current Encounter name is visible at every width and a trimmed,
      non-empty rename is one undoable and redoable history action.
- [x] The workspace, Asset Library, panels, dialogs, and canvas remain usable
      in portrait and landscape from 320px through wide desktop widths.

## Panel Tabs and Zoneless placement

- [x] Interface settings enable Panel Tabs and independently choose Zoneless on
      the canvas or in a sidebar; both preferences persist, synchronize between
      browser tabs, tolerate older data, and reset with Interface settings.
- [x] Each sidebar shows one active tab's panel. Tabs reuse compact-panel icons,
      remain available when collapsed, and support keyboard selection. Clicking
      the active visible tab collapses its sidebar; clicking a collapsed tab opens
      it without changing encounter history or saved per-panel collapse flags.
- [x] The expanded left footer places Settings left, centered tabs in their own
      container, and canvas Zoneless visibility right. Collapsed tabs sit above a
      horizontal separator, Zoneless visibility when present, and Settings. The
      right footer centers its tabs. Empty docks use collapsed header controls.
- [x] Expanded tab rows scroll horizontally and collapsed columns scroll
      vertically, including drag-edge scrolling. Insertion separators track the
      actual beginning, middle, and end drop positions without container rings.
- [x] Tab moves preserve selection within a sidebar and in the destination.
      When the active source tab leaves, the next tab becomes active, falling
      back to the previous tab at the end. Empty destinations activate their
      first arriving tab. Valid moves undo/redo once; unchanged, invalid, cancelled,
      and writer-blocked moves preserve layout and history.
- [x] Zoneless is initially docked last on the left. Canvas placement retains its
      visibility button and omits its tab; sidebar placement shows the panel or
      tab and hides the visibility button. Both presentations use a tooltip-backed
      Users Round grouping toggle and retain actor selection and transfers.
- [x] Schema 31 migrates older encounter panel layouts without mutating source
      records or losing order/collapse flags. Exports, imports, recovery, and cloud
      contracts round trip Zoneless placement; emulator tests reject invalid
      replacements while preserving the last valid snapshot.

## Undo/redo

- [x] Every state-changing action type listed above (zone create/delete/reshape,
      actor move, engagement create/merge/split, edge create/delete,
      initiative reorder) has a passing Vitest test verifying undo exactly
      restores prior state.
- [x] Rapid sequential actions (10+ commits in quick succession) followed
      by 10 undos returns to the exact original state (no drift).
- [x] Redo after undo re-applies the exact same state, not a re-derived
      approximation.

- [x] Undo/Redo remain available beside the expanded left sidebar toggle,
      beneath the collapsed toggle, in an empty left dock, and at the compact
      canvas top-left, with accessible names and desktop/touch tooltips.
- [x] Configurable Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z replay committed snapshots,
      preserve native text editing, and yield to modal workflows.
- [x] Unfinished operations and read-only tabs block both controls and direct
      history actions; stale asynchronous results cannot replace newer state.
- [x] Replay retains valid selections, removes invalid references, and does not
      automatically reselect restored entities on redo.

## Local persistence

- [x] Autosave triggers on every committed Redux history entry (or on a reasonable
      debounce) to local browser storage.
- [x] Manual "Save" / "Load" round-trips the full encounter state including
      all entity types without loss.
- [x] Exported JSON includes a `schemaVersion` field (per `AGENT.md`).
- [x] Reloading the app after a browser refresh restores the last
      autosaved state.

---

Add new sections here as MVP scope is confirmed to have grown; don't fold
these back into `AGENT.md` or `DESIGN.md`.


## Actor Status panel and Combat settings

- [x] Docked Status shows the optional token to the right of the Actor name.
      The popout groups name and health controls together, with the token centered
      vertically to the right and capped at that group's height. It grows into
      available width and hides below its 96px minimum when it cannot fit beside
      the group, responding to window and control resizing without adding height.
      When hit points wraps below, the image can return beside the name and
      Health status, centered and height-capped against that upper group.
      Sizes are independent of Actor size; direct and stored images resolve through
      the shared image resolver. Multiple selected Actors retain inline thumbnails.
      Actors without resolved artwork use the shared canvas token preview and
      can navigate to their canvas placement without changing zoom or history.

- [ ] Canvas tokens show only active catalog Buff icons at the upper left and
      Debuff icons at the upper right; badges wrap without changing placement or
      hit testing and stay upright in isometric views. Selected-token condition
      badges show immediate name tooltips on hover, dismiss on leave/deselection,
      and retain touch-hold help.

- [ ] Actor tokens show up to two bars beneath the token: health maps to Resource 1
      by default; its editor can disable/restore mapping. Counter editor switches
      map a counter to one slot at a time, require a positive maximum, replace prior
      mappings, and save atomically with draft edits. Switching a counter off slot 1
      restores health unless manually disabled in the health editor. Moving that
      counter to slot 2 uses the same fallback. Removal clears the mapping.
      Bars use current/maximum, clamp only their visual fill, and hide when unmapped.
      Hovering a selected Actor’s bar shows its resource name to the left; the label
      hides on pointer leave/deselection and follows custom health naming.
      Combat colors default to red/blue and persist, synchronize, and reset.
      Schema 30 preserves mappings across history, local/cloud saves and import/export.
- [ ] Interface can reverse the health choices in Status and Initiative quick
      select; keyboard navigation follows the displayed order and removal stays first.

- [x] Status opens from a SquareActivity header launcher, focuses its existing
      window on reopening, and closes independently or with the parent. Docked
      and popout views share selection, validated edits, writer enforcement,
      and exact undo/redo. Dialog focus and touch tooltips use the owning window.

- [x] The Status popout caps section widths and wraps health/hit points,
      Weapons/Armor, counters, and clocks as its window narrows. Buffs and Debuffs
      share a row with wrapping icons, and counter controls stay near their names.

- [x] Condition, weapon, and armor icon help appears immediately on hover and
      keyboard focus, supports dismissal, and preserves touch-hold help.

- [x] Status is available in desktop and compact panels with read-only names,
      single-Actor health and counters, and multi-Actor HP/marker commands.
- [x] All 39 approved condition toggles use the approved icons and alphabetical
      labels within muted Buffs/Debuffs subsections, including Galaxy for Stunned
      and ZapOff for Powerless. Concentrating is a Debuff; Enchanted is a Buff.
      Empty subsections are hidden, and visibility and bulk history behavior remain intact.
- [x] Mixed bulk markers apply to all; fully applied markers clear from all.
      Armor replaces known tiers and unknown markers are preserved.
- [x] Weapons includes an independent Magic Focus toggle with a Wand icon and
      tooltip, supporting mixed bulk selection, writer guards, and undo/redo.
- [x] HP setup, damage/healing, partial-selection confirmation, disabled reasons,
      direct edits, and confirmed maximum resets follow the approved rules.
      Capped damage/healing disables at the applicable limit, including when
      every configured Actor in a bulk selection is capped; uncapped directions
      remain enabled and disabled controls explain the reached limit.
- [x] Edit counters always appears before Add counter, even when none exist. Counter
      rows omit edit/remove icons. The editor dropdown preserves edits across
      counters and marks changed names with a pen. Escape confirms discarding any
      dirty draft; Cancel confirms only changes across multiple items. All edits/removals save as one history
      entry; invalid drafts disable saving. Create new counter in the dropdown
      adds/selects an empty draft counter and focuses Name. Pen
      indicators appear only inside the dropdown. Current-value stepping buttons
      and keyboard stepping respect the configured draft bounds.
- [x] Counters support bounded edits, ±1, create/remove, confirmed maximum reset,
      independent duplication, and exact undo/redo. Empty current/minimum fields
      begin at zero in either direction; an empty maximum begins at 1 when
      incremented and 0 when decremented. X controls clear optional
      minimum/maximum bounds on save and cancellation preserves prior bounds.
      New unnamed counters use the first nonconflicting Counter N name starting
      at 1, reusing gaps; custom names take precedence. Current value shortcuts
      set to minimum (zero if unset) or maximum, and the latter is disabled
      with its Set to maximum tooltip when the maximum is unset. An unset minimum
      adds (0 by default) to the Set to minimum tooltip.
- [x] Interface > Panels > Status autosaves condition visibility using the approved wrapped icon
      toggles. Eye/EyeOff controls show/hide Conditions (preserving individual
      choices), Weapons, and Armor. Hidden conditions remain visible if active
      on any selected Actor; hidden equipment sections stay hidden. Preferences
      default to all shown, persist/synchronize/reset, and never mutate Actors.
- [x] Combat preferences support three HP-limit modes and optional configured
      automatic health; manual overrides survive no-op HP commands.
- [x] Combat settings autosave toggles/selects and cutoff inputs on blur. No Save
      or Apply controls remain. Valid automatic-health changes recalculate all
      configured Actors atomically with undo/redo, preserving HP and writer guards.
      Blank cutoffs never trigger their statuses; manual selection does not block
      future automatic triggers. The automation switch appears first and shows threshold controls
      only when enabled. It supports blank cutoffs and preserves them when disabled.
      Invalid drafts preserve the last valid preferences.
- [x] Health counter name defaults to Hit points and durable preferences synchronize
      and reset alongside existing application-owned preferences.
- [x] Resource mutations respect STRICT/ADVISORY validation and read-only writer
      boundaries, with bulk HP and health committed atomically.
- [x] Schema 13 migration, local/draft/export round trips, invalid-write preservation,
      unsupported schemas, cloud contracts and emulator resource round trips pass.

- [x] Clicking current HP or counter values selects the full value for digit-only
      inline edits. Enter/blur commits through existing bounds and undo/redo;
      Escape/empty drafts cancel and read-only encounters disable editing.
- [x] HP and counter increment/decrement controls, including editor fields and
      damage/healing amount, repeat while held and advertise this in tooltips.
      Release, cancellation and bounds stop repeating; counter steps remain
      undoable. Apply damage and Apply healing remain single-click actions.

## Encounter Status panel

- [x] With no entity selected, Status shows the Encounter name, Counters, and
      Clocks in desktop and compact panels; selected entities retain their status.
- [x] Encounter resources reuse Zone creation/editing, generated names, counter
      bounds, clock styles, progress limits, hold controls, and fill/reset dialogs.
      Encounter and Zone resources remain independent.
- [x] Edits and removals preserve exact undo/redo, validation modes, queued steps,
      and central writer guards; read-only sessions disable mutations.
- [x] Schema 16 migration initializes empty encounter resources; saves, recovery,
      duplication, import/export, refresh, navigation, and cloud round trips retain
      them. Invalid data, newer schemas, and conflicts preserve valid saved data.

## Zone Status panel

- [x] Clock cards expose overlaid top-left pen and top-right trash icons on hover/focus and
      touch screens without title layout shifts. Direct removal supports exact
      undo/redo and central writer enforcement in Zone and Encounter scopes.
      The pen opens Edit clocks with its clock selected, preserving draft-only edits
      until Save and restoring exact changes through history.

- [x] A single selected Zone exposes name, counters, clocks, tags, and notes;
      multiple Zones show a single-Zone selection prompt.
- [x] Zone counters reuse Actor controls, bounds, naming, and atomic draft saves.
- [x] Clocks support 1–12 segments, default four, bounded progress, shared draft
      editing/removal, inline values, hold-to-repeat, and confirmed filling.
- [x] Zones and Edges share Enter-created removable tag pills and blur-saved
      notes; Zone Properties and property export exclude Zone status fields.
- [x] Zone status mutations have exact undo/redo, no-op suppression, validation
      mode coverage, and central writer enforcement.
- [x] Schema 14 migrations and local/cloud round trips retain Zone status;
      invalid resources and unsupported schemas preserve valid data.

- [x] Clock style choices are alphabetical: Box, Row, Stack, Traditional.
      Traditional remains the default. Stack fills upward and Row fills rightward
      across the full available vertical/horizontal visual axis; all styles
      have identical card dimensions.
      Box segments wrap into
      rows. Two-column mini cards show name, centered visual, and current value/controls.
      /maximum sits beside the visual without shifting its center and still confirms filling.
      All styles retain the same bounds and progress mechanics.
- [x] Interface > Panels > Status persists Default clock style, initially Traditional;
      it affects new clocks only and synchronizes/resets with Interface preferences.
- [x] Clock styles survive atomic editor saves, undo/redo, schema 15 migration,
      persistence, and cloud round trips; invalid styles are rejected.

- [x] Clicking a full clock's maximum confirms resetting progress to zero. Both
      styles support cancellation, exact undo/redo, and writer enforcement;
      clicking a non-full clock's maximum continues to confirm filling.

## Expanded keyboard commands

- [x] Actor and Select directional movement resolves connected/fallback destinations,
      supports pulsing choice, individual skill checks, differing-destination confirmation,
      and atomic validated undo/redo including Engagement membership.
- [x] Size shortcuts step bulk actors within bounds; paste prefers the copied zone.
- [x] Keybind override and pan presets are atomic, persisted, and protect fixed shortcuts.
- [x] Legacy keybind snapshots inherit updated Ruler R, Rename N, Annotation T, and Background B defaults. Only custom overrides (including cleared assignments) persist; versioned intentional overrides survive reload, tab synchronization, and resets. Every declared shortcut has unit coverage for matching and preference round trips.
- [x] Zoom, Library, and global audio shortcuts use existing application behaviors.
- [x] H toggles responsive heal/damage UI with shared HP rules, dismissal, and keep-open preference.

## Encounter movement strategies and grid

- [x] Cycle Zone → Grid → Free → Zone using a standalone subtool; toolbar label/icon and subtools follow the strategy on desktop and compact layouts.
- [x] Background exposes grid controls in every strategy; Grid exposes the same controls. Hidden grid lines retain snapping.
- [x] Configure square/pointy/flat hex grids with size, origin, rotation, color, opacity, visibility, and cancellable preview.
- [x] Align square and hex grids with three consecutive vertices; calibration is one undoable action and degenerate clicks cannot commit.
- [x] Suspend and hide Zone, Edge, and Engagement workflows outside Zone while preserving relationships; shortcuts cannot reactivate hidden workflows.
- [x] Grid/Free share durable positions, retain unplaced actors in the Zoneless panel, and support canvas/panel transfers and copies.
- [x] Medium nearly fills a cell; Large uses square intersections/hex vertices, and other sizes use cell centers.
- [x] Free permits arbitrary positions; Grid snaps movement and size/geometry edits; group moves commit atomically.
- [x] Spatial overlap is allowed, full footprints stay in bounds, and square/hex arrows step while Free arrows nudge.
- [x] Undo/redo restores switches, moves, grid edits, calibration, canvas scaling, transfers, and deletion. Zone behavior and validation modes remain correct.
- [x] Schema 17 migrates supported older records; local/cloud exports and recovery preserve spatial facts and reject invalid/newer data without replacing valid records.
- [x] Read-only guards block strategy, grid, and actor mutations; repository revision and failure handling remain intact.

## Grid alignment refinements

- [x] Simple alignment uses four square vertices or three hex vertices; four-quadrant alignment repeats four cells with numbered guidance, right-click point removal, movable instructions, and cancellable preview. Grid type and complexity have clear selected states.
- [x] Distorted samples require choosing standard or warped alignment. Warp transforms rendering, snapping, adjacent movement, and token scale; unsafe warps cannot commit.
- [x] Square/hex detection previews reliable image-based alignment without manual clicks; failure preserves the encounter and keeps vertex alignment available.
- [x] Settings preserve background brightness, show percent opacity and a visibility switch, and step fractional size/origin/rotation values to whole numbers. Square/hex rotations wrap with their own symmetry.
- [x] Auto-alignment snaps within five degrees of 45-degree multiples.
- [x] Schema 18 migrates existing records and preserves warps through history, resizing, local/cloud round trips, invalid-write rejection, and writer boundaries.

- [x] Grid Settings permits default/custom zoom shortcuts from focused fields without changing drafts/history; other modal shortcuts remain blocked.

- [x] Large faint-grid images use higher-resolution evidence to recover actual cell spacing; detection workers terminate on cancellation/success, preserve Encounter state before Apply, and avoid stale previews.
- [x] The vertex instruction row offers temporary 400% zoom. Apply, Cancel, Escape, and the Waypoints toggle restore prior zoom; later manual zoom commands retain their value, including commands at the maximum. Changing alignment strategy preserves temporary zoom until closing.
- [x] Grid/Free movement accepts held-key repeats, validates each accepted step, honors the writer boundary, and restores each step through undo/redo. Pending validation does not queue movement after key release.
- [x] Grid tool settings appear in Properties with cancellable previews, Apply history, undo/redo, and stale-validation protection. Background keeps the shared settings dialog; calibration owns its preview while active.
- [x] Combat settings persist, validate, synchronize, and reset the held-movement interval; accepted repeats respect that interval. Free movement keeps a constant fraction of fixed rendered spacing after map resizing.
- [x] Medium actors can occupy all fully contained outer square cells in every validation mode, and native browser drags reach both outer rows and columns.


- [x] Automatically complete cells touching background/original canvas, preserve alignment with bounded margins, hide fragments, and retain history/persistence safeguards.

## Independent background sizing

- [x] Shrink/enlarge, Fit/Width/Height, and adding/replacing images retain rendered grid spacing/rotation/warp and relative spatial placements; Zone polygons retain their uniform scaling. Percentage and fit controls use unpadded image coverage, preserving its top-left anchor before shared completion rebases.
- [x] Interface overflow defaults to moving affected actors to Zoneless after full-cell completion, preserving all other actor facts and suspended relationships. The alternative limits resizing to retain full token containment, including saved spatial positions in Zone mode. Preferences persist, synchronize, reset, and safely default for invalid values.
- [x] Background resizing and overflow unplacement undo/redo together, read-only writes are blocked, and existing square/hex/warped data stays valid without a schema change.

## Shared map sizing and stable actor footprints

- [x] Actor footprints stay identical across Zone/Grid/Free, tools, map sizing, and warped cells.
- [x] Cell-size edits resize coverage inversely with fixed 64-unit rendered spacing; background controls update the same scale value.
- [x] Detection/alignment normalize map coverage and preserve fitted geometry; previews cancel without durable mutations.
- [x] Grid settings remains inside the Grid subtool button group, matching Background on compact and desktop layouts.
- [x] Replacing cell size with keyboard input, including intermediate `64` → `6` text, remains local until blur and responsive with snapped Zone actors; Cancel preserves the encounter, and Apply is one undoable/redoable change (#59).
- [x] Grid Settings increment/decrement buttons repeat while held with mouse, touch, or pen; cell size remains positive, origins can cross zero, and release or leaving the control stops repetition without an extra step.
- [x] Typed cell-size, rotation, and origin edits update the preview on blur; blank rotation/origins become zero and blank cell size restores its last valid positive value. Buttons, held repeats, and arrow-key stepping remain immediate.
- [x] Clicking or focusing numeric Grid Settings fields selects their current text, including distance per cell and the isometric angle, so typing replaces the value.
- [x] Schema 21 preserves legacy map alignment and validates local/cloud round trips, history, overflow, and writer boundaries.


## Independent Zone/Grid rules and Cell Tracer

- Zone and Grid are separately selectable; Background contains no grid controls.
- Zone lock and actor snapping work independently and together; Overlap cannot
  coexist with lock. Locked snapped packing reserves all cells belonging to each
  actor; unlocked Overlap behavior uses anchor equality.
- Rule changes reconcile or unplace individual actors atomically; regular moves
  reject when no viable placement exists, and adjusted grid moves are logged.
- Zone vertex snapping is independent, reconciles existing Zones, snaps
  interactable polygon/rectangle corners while keeping edge samples collinear,
  preserves hexagon/circle outlines by snapping their bounding resize controls,
  and applies throughout geometry mutations. Zone moves
  preserve all edge vectors with one snapped translation; incompatible warped
  moves are rejected without history.
- Consecutive Polygon vertices that snap to the same grid vertex merge, including
  the closing pair and collapsed-edge samples. Undo restores every original
  vertex; fewer than three distinct corners and self-intersections remain blocked.
- Zone drops settle from the drop position to the final position using the Actor
  movement spring; direct dragging and reduced-motion movement remain immediate.
  Asynchronous validation retains the drop frame until the final position is ready.
- Zone drawing, moving, and resizing fade out the canvas Zoneless panel with a
  200ms Motion fade and restore its previous expansion state afterward. Hiding
  immediately disables panel interaction; reduced motion disables the fade.
- Zone-tool double-click editing inserts/removes polygon vertices with a 12px
  screen hit range, 24px minimum insertion spacing after snapping, and at least
  three vertices. Generated shapes remain unchanged. Edits respect reshape
  validation and undo/redo; invalid geometry never adds history.
- Unlocked movement ignores edges, updates configurable Zone membership, and
  preserves Engagements without drag activation or automatic disengagement.
- Cross-zone Engagements reconcile on locking, dissolving when necessary without
  unnecessarily unplacing their participants.
- Canvas settings provides compact defaults, membership methods/fallback, ordered
  deciders with Ask Me/fallback/cancellation, and Cell Tracer route policy.
- Grid Properties commits type immediately and previews color and opacity.
  Completing a color edit or leaving the opacity slider creates one history
  entry. Both grid views use the shared color picker. Grid Settings retains
  every field and Apply/Cancel previews. The Show grid lines switch immediately
  shows or hides the lines, and Cancel restores the saved visibility.
- Cell Tracer requires vertex snapping and an unwarped grid, routes along cell
  edges by edge count then turns, traces closure, removes whole incoming segments
  on right-click, previews the closing route, and persists ordinary polygons.
- Zone color fields show their selected swatch/hex value, open on click, and
  close on selection or a repeat click. Matching Engagement colors preview the
  inherited border color. Selections preserve history and multi-Zone edits.
- Trim clips Large/xLarge hex artwork while preserving fit and hit testing.
- Every encounter mutation and cascade is undoable, validated, writer-guarded,
  persisted through the repository, and covered by relevant regression tests.

## 2:1 isometric grids

- [x] Isometric renders 64×32 diamonds, shares Square reservations, and supports actor snapping, Zone packing, rigid moves, Cell Tracer, boundary completion, and directional stepping.
- [x] Simple and quadrant alignment accept four vertices in either winding; detection previews rotated isometric grids. Isometric is the last alignment type option.
- [x] Properties retains immediate type history; Settings and alignment retain Apply/Cancel. Read-only guards prevent writes.
- [x] Rotation clicks step 0.1 degrees, repeat after a 400ms hold, reach the next whole degree in fractional steps before accelerating to 1 degree, stop on release/cancellation, and round to hundredths.
- [x] Optional Canvas token projection defaults off, keeps names upright and logical footprints intact, and supports reset and cross-tab preferences.
- [x] Schema 23 round trips isometric grids through local exports/repository and Firebase validation; schema 22 geometry is preserved and unsupported schemas are rejected.

- [x] Four-quadrant alignment provides initial top-left and subsequent top-right, bottom-right, and bottom-left jumps, retaining zoom, temporary zoom restoration, sampled points, and Encounter history; undoing/resetting samples updates the destination.

- [x] Isometric angle accepts 1–45° in Apply/Cancel Settings, drives geometry and token projection, is estimated automatically, and preserves default 2:1 geometry through schema 24 migration.

- [x] Transparent Actor shape uses SquareDashed controls with tooltips, keeps aspect-preserving unframed artwork and square placement, and supports history and schema 25 persistence.
- [x] Projected Actor names follow token size, angle, and rotation with a constant gap.
- [x] Manual grid rotation accepts a full turn and wraps 360° to 0° while retaining hundredth precision and fractional-to-whole held steps.

- [x] Actor Properties header mirrors the selected image with SquareCenterlineDashedHorizontal, tooltip and toggle feedback, preserving upright labels, placement, history, and local/cloud persistence.
- [x] Delete actor at the bottom of Actor Properties removes the displayed actor
      through the shared deletion action, with undo/redo for the actor and its
      initiative entry in Strict and Advisory modes.


## Settings presentation and navigation

- [x] All categories share predictable category, section, subsection, and setting
  styles, responsive controls, accessible labels/help, and save timing hints.
- [x] Creation tool and Zone appearance defaults live in Canvas; health counter
  naming lives in Combat. Initiative and Status presentation live in Interface
  > Panels, including default clock style.
- [x] Workspace labels the main category group. Closing and reopening Settings
  restores the category and scroll position during the active session; refresh
  resets navigation without adding durable preferences.
- [x] Library card size labels omit “grid”; independent card sliders remain
  alphabetical, with the shared Character and Token size preference.

- [x] Canvas > Selection outlines stores separate Actor and Zone Static/Pulse/
  Pulse limited modes and whole-unit thickness from 1–8, preserving Actor 2 and
  Zone 3 defaults. Preferences survive reload, synchronize across tabs, reset
  cleanly, and remain usable after storage write failures. Animation overrides
  keep saved choices while rendering static outlines.

## Ruler, movement measurement, and grid styles (#26)

- [x] Actor, Zone, and Ruler name typing previews on canvas; Zone/Actor names also preview in Status and Actor names in Initiative, including popouts, without altering EncounterState or history. Other lists retain committed names. Properties Escape and dialog cancellation restore saved/draft labels; commits remain undoable, multi-selection previews all targets, and active ruler edits keep their draft boundary. Tool/selection changes, editor cleanup, and snapshot loads discard transient names.

- [x] Opening a panel color picker scrolls only its owning scroll area enough to reveal it; oversized pickers align at the visible top. Fully visible pickers do not scroll. Ancestor clipping, scroll limits, motion preferences, manual interruption, and no repeated scrolling during edits are covered.

- [x] Zone Properties and Canvas Settings opacity sliders accept values between former increments; Zone dragging previews without history and commits once with exact undo/redo, and default Zone/Ruler preferences survive reload without quantization.

- [x] All ruler point handles coalesce pointer bursts per frame, preserve grab offsets, skip unchanged snapped points, and flush the final release/Space position. Touch and isometric input, cancellation, saved geometry, and exact undo/redo retain their behavior; Circle translation and cone-angle dragging remain covered.

- [x] Ruler Properties opens for right-click/touch-hold targets only while the Ruler tool is active and always resolves active editing drafts. Name, display/glow toggles, a Color section with direct gesture commits and no Save/Cancel buttons, Delete, and shared shape icons work without an Edit button. Shape is the last section with equal-width icons fitting one row without overflow, and Highlight precedes distance. Lock sits to the right of Delete ruler with a gap and matching height, keeping Delete ruler on one line; it commits the active draft through shared locking and disables for saved/incomplete/read-only rulers. Paths with more than two placed points cannot convert through UI, commands, or editing options. Saved changes undo/redo exactly; pending changes join re-lock or cancel with the draft. Writer guards block saved and pending command changes. All properties-panel Name inputs restore their last committed value on Escape without a later blur history entry.

- [x] Editable Cones expose a left arc-corner handle. Mouse/touch drags change only the angle (1–180°), update the existing angle field, retain two control points and fixed origin/range, work through projection/snapping, and commit once on re-lock with exact undo/redo. Escape discards pending edits and read-only drafts cannot be locked. Locked rulers hide point markers while retaining context actions; editing restores their handles.

- [x] Circle center drags use the latest pointer position per display frame, skip unchanged snapped origins, preserve radius/grab offset, and keep visuals synchronized. Release and Space retain the final geometry; cancellation/reload never replay queued edits; re-lock remains one undoable edit.

- [x] Path point clicks and completed-area clicks lock with Space retained; Circle center drags preserve radius. Mobile point removal supports tap/hold with touch-only hints. Radial distance/glow toggles persist per artifact with exact undo/redo and writer guarding. Glow uses shared cells when snapped, continuous AoE overlap or the Path line otherwise, and live actor positions. Canvas intensity defaults to 50%, persists/synchronizes/resets locally, and does not mutate encounter history.

- [x] Four grid styles preserve appearance through settings, alignment and sizing.
- [x] Independent whole-number cell measurement scale and units persist locally/cloud.
- [x] Transient ruler supports all approved shapes, snapping, highlighting, touch, cancellation and read-only use.
- [x] Unlocked actor movement previews and waypoints use shared geometry and advisory limits.
- [x] Right-click during pivoted movement removes the latest pivot without moving the live actor, ending the drag, or panning. Repeated removal returns to a direct path; new pivots remain available and the final movement uses one undo/redo step.
- [x] Combat diagonal costs and optional turn/round accounting preserve exact undo/redo.
- [x] Schema 28 migration, writer guards and invalid-data preservation pass.

- [x] Ruler icon subtools, shared snapping/configurable cell highlighting, multiple saved artifacts and editable points support mouse and touch locking.
- [x] Shift movement pivots, abbreviated captions, pivot-centered reachable-area glow using the remaining movement budget and local ruler appearance preferences pass regression/browser verification.

- [x] Drop previews stop before position publication; automatic outward source-cell cone origins, corner-or-center AoE inclusion, optional area labels, bounded captions, grouped controls and R/number shortcuts pass browser and regression verification. N renames selected Actors, Zones, and targeted Rulers with exact undo/redo; T activates Annotation and B remains Background.

- [x] Hotkey Zone rename and undo/redo immediately update the selected Zone’s Properties name field without reselection or a stale blur overwrite.

- [x] Locked ruler geometry, names and appearance survive autosave/reload, draft recovery, export/import and Firebase validation; schema 28 migration and invalid-write preservation pass. Writer guards block durable ruler mutations and replay in read-only tabs.
- [x] Ruler create/delete/clear/name/color and completed geometry edits use shared undo/redo. Initial drafts stay outside history; edits commit once on re-lock, and Escape restores the saved artifact.
- [x] Ruler hints match lockable/idle states and advertise point-click/Spacebar locking; second-point clicks restore the live preview. Path is the default; locking excludes unplaced cursor points. Rigid/Flexible feel preferences persist/synchronize/reset without changing saved geometry.
- [x] Saved ruler hit targets allow primary placement and preview through occupied cells; touch taps place and holds offer options. During creation/editing, right-click over another artifact picks up the last placed point without opening its menu.

- [x] Five Canvas cell-coverage choices update saved and draft ruler highlights and optional area labels without encounter/history mutations. Corner thresholds are 3 square/isometric vertices and 4 hex vertices; center-only and exact geometric strict-majority decisions are covered, including half-area equality and tangencies. Cone-origin variants include either the first forward cell or all forward cells touching the origin, excluding the source. Settings persist, synchronize and reset; compact browser verification passes.

- [x] Ruler color picker toggles closed without dismissing the dialog. Cancel at lower left and Save at lower right discard or commit local color/opacity drafts; Save creates one appearance history step, unchanged Save preserves inherited overrides, and hex-alpha values survive exact undo/redo. Escape collapses the picker before cancelling the dialog.
- [x] Right-click during ruler creation/editing picks up the last placed point while retaining earlier waypoints and a cursor preview, including over other artifacts and editable points. Re-locking saves only placed points as one history step; exhausting an existing edit restores the saved artifact without deletion history. Escape cancels/restores the full draft.

- [x] The lead actor remains at its pointer endpoint during drop validation and settles from there to the accepted position, without replaying motion from the original placement. Regression coverage passes normally and under Strict Mode; delayed-validation browser sampling preserves the drop-to-snap corridor and existing range-overlay suppression.

- [ ] Saved ruler AoE interiors, outlines, points, and captions do not block Actor
      hover or dragging; unobstructed rulers retain context menus and touch holds.
      Ruler captions cannot be highlighted as text.

- [ ] Snapped Actor size changes reuse the top-left occupied grid cell as a pivot,
      avoiding drift during repeated growth/shrink cycles while preserving collision,
      bounds validation and atomic undo/redo. Appearance edits do not relocate actors.
- [ ] Small and Medium token conditions use two columns per Buff/Debuff group,
      extending outward to avoid overlap between groups.

- [ ] The Status header Eye/EyeOff toggle sits left of popout, hides all Actor
      canvas resource bars/condition icons and hover help, preserves panel controls
      and Actor values, and persists/synchronizes/resets as a Canvas preference.

- [ ] Status Actor images pan the main viewport toward their actual canvas placement
      without changing zoom, centering when possible and clamping at canvas bounds.
      Sidebar, popout, keyboard and touch use the same action; unplaced Actors cannot
      navigate, and no encounter/history mutation occurs.

- [ ] Status-image navigation animates from the current viewport position to its
      clamped destination using Motion, preserves zoom, respects reduced motion,
      and yields to manual viewport input or a newer navigation request.

- [ ] Ruler appearance edits preview live with no history, Save commits once, and
      Cancel/outside click/Escape restore saved appearance. The undimmed dialog
      moves by its centered drag handle or arrow keys and stays within viewport bounds.

- [ ] Right-button dragging while the ruler color dialog is open pans the canvas
      using the existing pan preference, preserves the dialog and appearance preview,
      suppresses the context menu, and cancels any ongoing animated centering.

- [ ] Ruler color sliders retain their pointer-position values through dragging
      and release with mouse or touch, including after moving the dialog. Selecting
      a palette color keeps it expanded. Right-dragging over saved rulers with any
      non-ruler tool never creates a shared focus rectangle or a history entry.

## Player view and projected viewport (#43)

- [x] The player window and GM preview header provide fullscreen toggles for the
      player window that track browser exits, disable unavailable fullscreen,
      handle rejection, and preserve framing. The preview header offers a window
      opener until the popout exists. GM entry uses automatic permission or existing player activation when
      available; otherwise it focuses the player window for an Enter/Spacebar confirmation,
      without requiring a player-button click. Escape/blur/closure cancel the
      shared pending handoff; exit remains immediately available.
- [x] V replaces the GM workspace with player preview and a responsive GM-only
      navigation strip; Ctrl+Shift+V toggles a canvas-only player window. Shortcuts
      are configurable and yield to typing/modals/repeats. Select defaults to S;
      old inherited V bindings migrate while real customizations remain intact.
- [x] Preview and popout mirror live movement, names, appearance, conditions,
      resource bars, and ruler measurements. Player output omits Skill Check edge
      badges, selection/target cues, handles, tool cursors, and editor dialogs.
- [x] Follow starts enabled and expands the GM region to the player frame at the
      same center and zoom. Preview navigation while following adjusts the GM
      camera. Unfollowing preserves framing and enables independent navigation in
      the preview and popout. Popout zoom controls appear only when unfollowed and
      have their own zoom options menu. All three fit commands use the player frame.
- [x] Full uses the popout's available dimensions when open and the preview's
      drawable area otherwise. Both outputs use the same frame. Fixed presets
      and valid custom ratios can letterbox when the display differs.
      Invalid drafts preserve the valid frame. Canvas Settings offers the same
      aspect ratios as Player Preview, saves the chosen default, and resets to
      16:9. Preview overrides remain session-only and survive encounter changes.
      Loading an encounter resets follow. Popup close/reopen retains session state.
      Legacy pixel dimensions migrate to their equivalent aspect ratio.
- [x] Preview, popout, camera, and sizing controls preserve encounter history and
      logs in every validation mode and read-only tabs. Undo/redo of GM edits is
      reflected in both outputs. Exiting preview restores the GM tool/selection.

- [x] Start the extended zoom dropdown with Follow GM View, Player Preview, and
      Player Window on desktop, compact layouts, and preview navigation. All
      three retain the open dropdown across preview transitions; Follow GM View
      keeps its unbroken link icon and indicates following through active state.
- [x] Publish matched zoom/scroll camera snapshots before paint and accumulate
      rapid preview navigation without intermediate jumps or lost zoom steps.

## Focus light

- [x] F defaults to held Focus; Canvas settings offer toggle activation, shared
      color picker, flow/tail length and glow intensity. Preferences persist and
      reset, while invalid stored fields fall back safely.
- [x] GM canvas, preview and player window share matching pointer/trail geometry
      through zoom and letterboxing. Focus prevents canvas edits, respects input
      guards and reduced motion, releases reliably, and preserves encounter
      state/history/logs in every validation mode and read-only tabs.

## Token image focus — #52

- [x] Right-clicking a token asset or its Library link opens default focus editing;
      links share the original asset's setting and thumbnails update on Save.
- [x] The square and circle guides remain fixed while the artwork moves; zoom
      spans 100–400%, dragging stays within source bounds, and arrow keys work.
- [x] Reset, Cancel, Escape, backdrop dismissal, load failures, and read-only
      workspaces preserve saved data until a valid Save.
- [x] Actor Properties has a ScanSquare button immediately after the web-link
      button; custom framing changes only that Actor and supports undo/redo.
- [x] Reset to token match copies today's token default into the actor draft, is
      hidden without a resolvable token, and does not follow future token edits.
- [x] Creation/application copies defaults; source replacement clears framing;
      all token views agree, mirroring follows framing, and Transparent stays whole.
- [x] Legacy migration retains artwork; saves, exports/imports, and cloud sync
      retain valid focus and reject invalid data without replacing the last snapshot.
- [x] Keep the grabbing cursor active throughout Actor and focus-image drags,
      including over panels, and restore it on release or cancellation.
- [x] Share live Motion positions between canvas Actors and floating drag visuals
      so the first drag frame does not jump back to an older state snapshot.

## Encounter chat

- [x] Saved chat preserves message IDs, timestamps, multiline text, and Game Master
      sender snapshots through repository saves, recovery, and export/import;
      legacy encounters migrate to an empty chat. Undo/redo preserves current chat; writer guards apply.
- [x] The wrench toggle adds system logs to chat; the header trash button clears all
      chat and system entries. Only user messages have a plain trash icon revealed on hover/focus; saved
      chat deletions stay outside undo/redo and respect the writer boundary.
      Desktop Enter sends, Shift+Enter inserts a newline, and mobile sends only
      through its Send icon. Blank and composing input do not send.
- [x] System log actions, warnings, and undo/redo entries use interactive Actor and
      Zone references bound to their exact historical identities. Roll application
      entries identify the source when available and each target's damage or healing.
- [x] Browser-wide Interface chat settings choose the sender name color and toggle
      matching message text, with validated storage and category reset support.

## Dice rolling and Actor Rollables (#35)

- [x] #129. Damage and Healing Rollables in Status offer crosshair targeting on
      the canvas and in the Zoneless panel. A plain Actor pick launches immediately.
      Clicking a Zone or Engagement picks its Actors, and box selection picks
      individual Actor tokens. Shift-click, Ctrl-click, and touch multi-select stage targets for
      Space, Enter, or the checkmark.
      Escape, right-click, and the X cancel. Picking preserves normal selection
      and history, including when launching from compact Status or its popout.

- [x] `/roll`, `/r`, and multiple inline rolls preserve the message and show each
      face, modifier effect, and total/count below it. Invalid messages remain in
      the composer and publish no partial results; worker limits terminate work.
- [x] Up on the draft's first visual line starts browsing the user's unique sent
      single-line messages. Skip explicit multiline messages and other senders;
      keep visually wrapped messages. Down restores the original draft/caret and
      reference choices. Recalled edits survive browsing, suggestions take priority,
      and sending resets browsing without modifying older cards or undo history.
      During recall, suggestions remain hidden until typing or deleting edits text.
- [x] Full parser notation and `~m` extra-roll caps are supported and documented
      under Dice settings. Capped chains retain results and explain the notation.
      Each notation-guide card copies its formula independently; clipboard failures
      are reported and can be retried.
- [x] Mixed-label or labeled/unlabeled results expose label contributions below the
      total on hover/focus, with unlabeled portions summed as Other. Single-label
      and unlabeled-only results omit the tooltip. Drops, rerolls, and computed
      dice do not duplicate contributions; existing formula/result labels remain.
      Contributions account for final-total arithmetic, with inseparable operations
      and rounding split proportionally across labels.
- [x] Status edits actor-owned Rollables in one Save/Cancel history step. The
      reusable ordering interaction also persists counter and clock order-only
      changes with exact undo/redo.
- [x] Rollables disable check mode without a check formula and can select an
      assigned sound group and a specific audio cue, including repeating cues
      played once. Random retains group playback. Unassigned sound links offer
      repair in the editor; cue deletion and moves reconcile links with undo/redo.
      Check and Effect dialogs show the saved Rollable name and formula below the
      header, with evaluated dice below the total. Single-target Check and Effect
      results share their target preview and result layout, with Check decisions
      in the footer.
- [x] Quoted/autocompleted Actor/Rollable mentions and target lists resolve stable
      IDs, disambiguate duplicates, and preview available canvas tokens with
      faction-colored Motion outlines.
- [x] Hierarchical Zone/faction/Actor references accept lists at every level;
      suggestions reflect scope and stop at Actor leaves. Scoped sources resolve
      to one Actor, invalid entries block without partial rolls, and per-item
      choices preserve duplicate-name identities through saved references.
- [x] Union faction selectors preview/select all matching current Actors. Click
      selects only; double-click also pans if the entire selection fits at the
      current zoom, without changing zoom.
- [x] Every faction reference selects matching Actors rather than its Zone.
      Direct `@heroes`/`@allies`/`@enemies`/`@neutrals` references support global
      scope, lists, actor refinement, and Zoneless membership/reveal.
- [x] Automatic Actor faction reference colors meet AA normal-text contrast on
      dark Log cards, including stale references, without modifying saved colors.
- [x] Checks ask Success/Failure per target and roll effects for successful targets.
      One-use formula edits support Back/Revert/Roll. Pending decisions survive
      refresh and definition changes without rerolling the check. Status launches
      open resolution even when Log is hidden; audio plays once at launch.
- [x] Rollables independently select shared, per-target, or Ask me effect modes.
      A target formula edit is isolated, separate results apply only to their
      eligible targets, and keyboard decisions advance to the next target or focus
      the singular or plural resolve button after the last outstanding decision.
      Multi-target formula saves commit Success, display the modified formula,
      and survive deferred resolution. Multi-result dialogs show the formula
      and each target's evaluated terms.
- [x] Apply controls use each Rollable's effect kind, or both kinds for ordinary
      sums. Targeted applications list only applicable targets, limited to successful
      targets following a check. Untargeted applications retain the Actor picker.
      Header Back returns to the previous result or Log. Footer Defer retains the
      unapplied roll in the Log, and dice-flow backdrops do not dismiss dialogs.
      Target selection offers
      faction/alphabetical ordering. Independent
      amount editors support integer /2, decrement, increment, and ×2; manual edits
      never replace the original result or carry into a later application.
      Assignment rerolls persist the new target result in its original Log card.
- [x] HP and receipts commit atomically through existing health/validation rules;
      undo/redo restores both, repeat application requires confirmation, missing
      targets cannot receive adjustments, and all mutations honor writer access.
- [x] Results, pending snapshots, definitions, and receipts round trip through
      repository recovery/export/import and cloud validation. Legacy data migrates
      without generated rolls; invalid replacements preserve valid records.
- [x] Text and dice-face images remain readable on compact screens. 3D uses an
      optional lazy canvas overlay and calculates outcomes from simulated faces;
      unsupported formulas/render failures use explained text fallback. Loading
      saved results does not replay simulations.

- [x] Rollable effect kinds include None, which offers no log-card application.
      Effect rolls are required in the editor and domain/persistence validation.
      Existing check-only definitions migrate to equivalent non-applicable None
      effect rolls without changing historical results.
      Creation and ordering live in the Rollable selector; ordering leaves the
      popup open. Delete Rollable uses red destructive styling and shares the
      footer row with Cancel/Save.

- [x] Rollable, Counter, and Clock editors use a shared selector/action shell with
      identical Delete / Cancel / Save controls. Menus overlay the form, remain
      open during ordering, own focus until dismissed, and consume outside clicks
      without activating covered controls. Selection/creation returns to field
      editing; counter/clock defaults, draft validation, and undo/redo survive.

- [x] Dragging near either dropdown edge continuously scrolls only that list and
      reorders newly revealed rows without closing the menu. Hover does not scroll;
      release/cancellation, disable, blur, and teardown stop it. Scrolling clamps
      to the original content even when the dragged row extends its overflow.

- [x] Chat suggests all supported slash commands, ranks prefix matches first,
      and accepts focused suggestions with Tab or Enter. Keyboard focus
      previews Actors like hover. Plain references send without dice errors;
      ambiguous entity names require a choice. Zone/faction/member completion
      respects membership, faction targets use plural names, overlapping targets
      deduplicate, and empty target sets block sending. Sent reference colors
      survive rename/recolor/deletion and persistence round trips. Names with
      spaces are quoted; manually entered quotes are retained.

- [x] Keyboard suggestion focus hides the text caret; left/right/up/down move
      suggestion focus and typing resumes at the original insertion point.
      Suggestions use Actor/Zone toolbar icons and UsersRound for factions.
      Send stays inside the editor. Bare references prioritize the active combat
      Actor, then selected Actors; typed names use matching order. Canvas picks
      respect the active tool, fill Actor/Zone references, expand Engagement
      participants into lists without nested brackets, and return focus to chat.
- [x] Canvas batch gestures add each Actor once in gesture order. Deselecting
      removes the affected Actors. A Zone click selects the Zone reference,
      while a Zone double-click adds its Actors to the active draft list.

- [x] All Log suggestions (slash commands, Actor Rollables, and entity references)
      initially select the first suggestion for immediate
      Tab or Enter completion without sending. Prefix matches preview their
      untyped suffix without changing the draft. Typing/deletion retains a matching
      current prefix suggestion and updates the draft/preview together, switching
      to the best match when invalidated. Sent references show a pointer,
      preview matching Actor outlines on hover/focus, and select their saved
      identity, switching incompatible tools to Select. Compatible tools remain
      active, including Audio when its scope changes with selection. Deleted
      references do not select replacement entities or change encounter history.

- [x] Space inserts whitespace in the draft, including while navigating suggestions.
      Tab, Enter, and clicking accept reference suggestions. Single-quoted references
      preserve quote style and resolve to the intended entities/Rollables.

- [x] Unquoted reference suggestions compare names with whitespace removed,
      including scoped selectors and Rollables. Accepting inserts the actual
      quoted name; sending an unaccepted compact spelling does not resolve a
      spaced name. Quoted matching stays whitespace-sensitive, and compact
      prefixes retain ranking and stable inline suffixes.

- [x] Deleted Actor/Zone references show a warning-styled Stale reference tooltip
      below the reference on activation only, with no selection, outline preview,
      viewport movement, or history mutation. Hover/focus alone do not show it;
      Escape, focus loss, or outside interaction dismisses it. Restoring an entity
      restores navigation. Live Zoneless Actor
      references open the owning panel/drawer and scroll the selected token into
      view, adapting the active tool and leaving encounter history unchanged.
      This navigation happens only on double-click; single-click selects only.

- [x] Double-clicking a live canvas Actor/Zone reference pans to its current rendered
      location without changing zoom/history. Actor navigation matches Status
      images in Zone-locked and spatial modes. Stale references do not pan;
      off-canvas Actors retain Zoneless panel navigation.
- [x] Interface → Log separates Colors and Reference navigation guidance. Remove
      the navigation preference/control and ignore obsolete saved values. Single
      clicks select only, double-clicks select/navigate, and Status image clicks
      retain their existing navigation behavior.

- [x] Rollable/Counter/Clock editor dropdowns sort their draft items alphabetically
      from an icon beside Create new, preserving selection and keeping the menu open.
- [x] All three configurable editors share a divider, dirty-item pencil indicators,
      and discard confirmation: Escape confirms any dirty draft; Cancel confirms
      multiple dirty items only. Discard receives initial focus at bottom right;
      Continue editing at bottom left preserves the draft and restores focus.
      Add and Create new focus Name, empty editors offer direct creation, and
      field spacing is consistent. Counter/Clock add uses the Edit dialog,
      including encounter-owned Clocks, preserving atomic saves and undo/redo.

- [x] Log roll labels and outcomes share a header that wraps when needed.
      The formula and dice follow in order, with available Apply controls
      aligned with the bottom of the dice. Results omit enclosing parentheses around the
      whole expression while retaining nested arithmetic and function-call grouping.

- [x] `/rr formula count` independently rolls 1–20 times, supports parenthesized
      formulas, and rejects invalid batches atomically. Rolled cards expose a
      clockwise Roll again action before Delete under the same visibility rule;
      it creates a new card using current references/definitions and preserves
      old results and applications. Rollable replays retain the source Actor ID
      after renaming, including when another Actor uses the former name.
      Damage precedes Healing when both Apply controls are shown.
      Basic guide examples omit caps; Extra roll limits
      retains the cap explanation and examples.

- [x] Eligible empirical dice offer individual rerolls with RefreshCw hover and
      keyboard focus feedback. Rerolling updates the saved result, preserves
      unrelated faces, re-evaluates modifiers, and clears only the affected
      check decisions. Resolved checks reopen for adjudication, and applied
      effects retain their earlier HP changes and receipts. Previous faces form
      muted diagonal-struck chains and can be restored in their original chronological
      position. Dynamic count and size
      pools and their parameter dice cannot be individually rerolled or restored.
      Log roll sections identify Check and Effect, retaining superseded applied
      effects as previous records.
      Result formula rows remain below the header and wrap when necessary.

- [x] Targeted Log rolls with a check group each Actor's check and effect in
      target order under one clickable Actor reference. Dice and controls stay
      visible. Shared rolls have a single full result with labeled totals in
      the applicable target stacks. Failures show No effect after resolution.

- [x] Application dialogs show uniform-size tokens with names below and selected
      checks over the token area. A header UsersRound toggle controls faction
      grouping, headings include faction color circles, and unavailable Actors
      have disabled tiles, muted names, and hover/touch help without static text.
      Selection and amount drafts survive regrouping; application undo/redo works.
      Health bars show live current/maximum HP with the mapped resource color or
      default health red. Applications at HP limits and zero-amount applications
      retain undoable receipts. Negative assignment amounts clamp to zero.
      Completed applications remain open with confirmation and a Skip or Close button.
      Targeted effect cards offer a remaining-application button until eligible
      targets have applied their current effects, preselecting only unapplied targets.
- [x] Scrolling stacked/tabbed/collapsed sidebars cannot move past footer controls.
      Panels and designated footer strips remain scrollable; keyboard suggestion
      focus reveals menu rows without scrolling ancestor containers.
- [x] Application previews reuse canvas tokens; amount editing retains independent
      drafts with increment/decrement, halve/double, and edit controls. Existing
      receipts identify previously applied Actors and a centered card target count.
      Target rerolls remain available after application, and superseded applied
      assignments remain on the original Log card with undoable receipts.
      Rollables expose configured formulas; attack adjudication shows the check
      total, and exact-original drafts disable the effect editor's Revert control.
      Check and Effect result dialogs show canvas token previews beside target names.
      Clicking a preview or the Apply dialog tile’s Locate button locates the Actor
      with a dimmed canvas and pulsing token
      outline, or reveals the Zoneless panel. A click or non-zoom key restores the same dialog
      without changing the selection or encounter history.
- [x] Ctrl+F opens Find with named Actor, Zone and Ruler suggestions, reveals matching
      entities on the dimmed canvas, and centers only the chosen entity while
      retaining the active tool. Escape or Close ends Find.
- [x] Check roll mode defaults to one shared check. Independent checks identify
      each target; Ask me prompts only for multiple targets and Cancel preserves
      the draft without rolling. At most 20 independent checks are allowed.
      Resolved checks show Success/Failure/Mixed as appropriate, successful
      targets share one effect roll, and legacy saves retain shared behavior.
- [x] #119: Shift+@ opens and focuses the enabled Log from the workspace, with
      a selected entity reference or bare @, and respects input/dialog focus
      and disabled Log settings. Suggestions overlay the draft without resizing
      the Log. Both newly launched and reopened targeted checks offer Defer and
      Defer and roll again. Focused or selected Success has
      a complete highlight on its own four sides. Per-Actor edited amounts expose a reset beside the value and
      retain independent drafts.
- [x] Deferred targeted effects reopen the Effect result from the Log’s Resolve
      effect(s) button. Split Apply applies original amounts to unapplied targets
      immediately, or opens the editor if no targets are available or the amounts
      require editing. The Pencil action opens the editor directly. Quick Apply
      shows the application confirmation and commits HP and receipts atomically.
      Quick and custom applications replay only affected Actors’ HP changes and audio
      sequentially, with active highlighting, auto-scroll, focused Skip and Close.
      Skip completes all bars and bypasses future sounds while current audio finishes.
      Locate remains active through configured zoom shortcuts and Ctrl+wheel.
- [x] An Effect result reached through a check offers Return to check result.
      Reopening preserves the check and effect rolls, prevents application while
      pending, reuses an unchanged effect on Success, and removes unapplied
      effects on all Failures. The header Return to check result control is
      disabled for applied effects, including after undo. Individual check die
      rerolls may reopen adjudication while preserving earlier HP applications.
      Rollables without a check omit the control.
- [x] Draft references render live Actor, Zone, and faction colors and support
      pointer hover previews, click selection, and double-click navigation.
      Clicking a named Actor or Zone reference in a sent message or draft fills
      an unfinished @ reference at the caret, including partial names, preserving
      surrounding text and duplicate-name identities. Faction clicks preserve
      the draft. Ambiguous and incomplete text stays editable.
- [x] Suggestions and inline completion close when focus leaves the draft and
      suggestion options, clearing their preview and preserving the draft.
