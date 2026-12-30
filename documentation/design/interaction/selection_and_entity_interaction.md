# Selection and entity interaction

This document contains entity selection, drag/drop, Engagement, and validation
interaction rules from §5.2–§5.5. Toolbar presentation is in
[toolbar](toolbar.md); viewport and keyboard commands are in
[viewport and keyboard](viewport_and_keyboard.md).

## 5.2 Selection Rules

  - Multi-select allowed per active tool type
  - No cross-type selection (zones vs actors)
  - Shift-click → toggle selection
  - Ctrl-click → contextual action (e.g. disengage)
  - Box select supported
  - Ctrl+Shift → additive box select
  - Number hotkeys focus actor layout groups:
  - - `1` selects all hero actors in the current selection scope. - `2` selects all enemy actors in the current selection scope. - `3` selects all neutral actors in the current selection scope.
  - `Tab` selects the next actor within the currently focused layout group.
  - Repeated `Tab` cycles forward through that filtered group using collection `allIds` order.

## 5.3 Drag & Drop Behaviors

| Action                  | Result            |
| ----------------------- | ----------------- |
| Actor → Zone            | Move actor        |
| Actor → Actor           | Create engagement |
| Actor → Engagement      | Join after intent |
| Actor → empty zone      | Leave engagement  |
| Engagement → Engagement | Merge engagements |
| Engagement → Actor      | Add the actor to the dragged Engagement |
| Actor → Zoneless        | Remove from zone  |

  - Dragging multiple selected actors moves all dragged actors. Cross-zone drops are allowed and preserve the established actor/group move semantics. While a proper subset of an Engagement is dragged, every connector branch touching a dragged participant retracts with the same 30px behavior as a single-actor drag, so no settled branch lingers behind. When every participant of an Engagement is dragged, its token and complete connector network instead translate by the same transient vector as the actors. This complete-group preview applies before drop even when the destination is another Zone. With the Zone tool active, movable Zones show an open hand on hover and a closed hand while dragging. Dragging a Zone translates its derived actor placements, Engagement tokens, and Engagement connectors by the same transient vector as the Zone polygon. The move does not repack Zone contents during the drag.

  - Hovering an unengaged target actor, an existing Engagement participant, or an Engagement token for 500ms during an Actor drag shows an engagement-intent symbol. An Engagement token also starts that hold when any dragged actor overlaps its visible circle, including secondary actors in a group drag. The eligible token under the drag point takes priority, then eligible covered tokens in encounter order, then the actor under the drag point. A token cannot start a join preview when all dragged actors already belong to its Engagement. Dropping after that delay creates or joins the intended Engagement; dropping before it moves the dragged actors to the target zone without joining or creating the target Engagement. When every member of an Engagement is dragged to another zone before intent matures, that Engagement and its membership are preserved and its `parentZoneId` and each participant's `currentZoneId` change to the destination zone. A partial-group quick drop retains the established behavior: moved actors leave their old Engagement and unengaged actors remain unengaged.

  - Once an actor's 500ms engagement intent over an actor or Engagement target has matured, a circular badge follows the dragged actor, centered above its token. The badge uses the Lucide Swords glyph shared by the Engagement token and Engage button. The button uses its active color, and the badge and button icon pulse in sync when animations are enabled. On compact screens, the action appears as a preview even when the current selection cannot be engaged with the button. During a token merge drag, the Engage action uses its active color and the target token is outlined with the same readable color as its Zone name. When an actor from a partially dragged Engagement moves beyond its 30px tether without a matured engagement target, the Disengage action uses its active color and the button icon pulses when animations are enabled. A circular Lucide Unlink2 badge appears above the dragged actor while its footprint overlaps a remaining member or the token of its original Engagement in the original Zone. The badge pulses in sync with the button and clears when the overlap ends. The action preview clears when the actor returns within its tether or the drag ends. Releasing in the current Zone disengages the dragged members even over a participant or token of their own Engagement. These previews are transient interaction state and do not create history entries.

## 5.4 Engagement Interaction

  - Engagement = group of participants
  - Transitive by definition
  - Supports merge/split via drag interactions
  - Objects (Actors) can participate (not just combatants)
  - An Engagement token is draggable in the Actor and Select tools.
  - Clicking an Engagement token selects all of its participant actors.
  - With Zone lock on, dragging an Engagement token over an Actor outside its group immediately shows the crossed-swords badge above that Actor and activates the Engage preview. Leaving the Actor clears the badge. Releasing adds that Actor to the dragged Engagement through the existing join rules, including moving them into its Zone and leaving any previous Engagement. A drop directly over another Engagement token instead merges the groups. Token drag previews use MotionValues, and connector endpoints follow the dragged icon. A cancelled or blocked drop slides the token back to its settled position without a history entry.
  - Dragging an engaged actor keeps its connector visible until it has moved 30px from its settled position, then recoils it to the Engagement token center in approximately 150ms using Motion. If the actor returns within that same 30px tether distance before drop without a matured intent over another Engagement token, the actor remains in its Engagement and returns to its settled position without a domain mutation. The same connector stays beneath the actor and follows it throughout the return. The settled layout, rather than this drag transition, owns connector-routing guarantees.

## 5.5 Edge Interaction Toggle

  - Validation modes:

  - OFF (freeform)
  - ADVISORY (warnings only)
  - ASSISTED (soft blocking + prompt)
  - STRICT (hard validation blocks invalid moves)

  - Geometric fit is a universal invariant across all validation modes: an actor move or creation, or an engagement change, that would place overlapping actors or would leave no valid in-zone footprint is rejected in OFF, ADVISORY, ASSISTED, and STRICT modes. Other validation messages retain the mode behavior above.

  - When a FLEX zone is resized below the minimum size needed for its actors, the attempted polygon is uniformly enlarged to the smallest size that supports every actor without overlap. Uniform scaling preserves the shape proportions and the aspect ratio of the attempted resize. If an actor footprint resize would require this automatic zone enlargement, STRICT rejects the actor resize, ADVISORY and OFF apply it with a validation note, and ASSISTED asks for confirmation before applying both changes.

## 9. Selection System

  - Tool-dependent selection scope
  - No cross-type selection
  - Multi-select supported
  - Familiar modifier keys (Shift, Ctrl, Box select)

### Actor target outlines

Use the Actor’s faction outline color for an editor-only targeting preview. The outline is rectangular for rectangular tokens and round for other token shapes. In a pointing interaction, show a steady outline while the cursor hovers an eligible Actor. Add a glow to that same outline when the Actor joins the pending target selection. The selected variant remains visible after the cursor leaves. Deselecting an Actor removes the glow immediately and restores the steady outline if the cursor is still over the Actor. It uses the faction color and a white halo for contrast. Both variants follow the rendered token and leave its hit area unchanged.

### Find and locate entities

  - Ctrl+F opens Find on the GM canvas with a search field and a close control. The canvas dims and case-insensitive substring matches for named Actors, Zones and locked Ruler artifacts remain uncovered, including Actor resource bars, conditions, token labels and ruler measurement captions. The preselected suggestion has a steady outline; hovering or focusing a suggestion gives its entity a glowing outline. Choosing a suggestion completes the field, highlights only that entity, and pans to its location while preserving zoom. Returning focus to the search field restores matching suggestions and their previews without another pan. Repeating Ctrl+F focuses the field and selects its current text. Unplaced Actors are revealed in the Zoneless Actors panel. Enter selects the located entity, switching to Select if the current tool cannot select an Actor or Zone. For Ruler artifacts, Enter or clicking the located artifact opens its saved Properties target. A different unfinished ruler measurement remains active and the located artifact stays highlighted until that measurement is finished. Selecting any entity, pressing Escape, or using the close control ends Find. The active tool and ordinary canvas interactions remain available throughout Find, which is session-only and does not change encounter history.
