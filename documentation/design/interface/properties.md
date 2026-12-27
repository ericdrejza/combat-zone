# Properties panel

### 7.3 Properties Panel

- Context-sensitive editor:

  - Actor properties
  - Zone properties
  - Edge properties
  - Engagement properties
  - Ruler properties

  - Delete actor appears at the bottom of Actor Properties and deletes the actor shown in the panel using the shared, undoable actor deletion action.

  - Properties-panel Name fields commit on blur or Enter. Escape discards only the uncommitted typing in that field and restores its last committed value; later blur must not create an undo step. Field values follow undo/redo and selection. Typing a Ruler, Zone, or Actor name in Properties or its rename dialog previews the name on canvas labels, selected Zone/Actor names in Status, and Actor names in Initiative, including their popout windows. Other lists retain committed names. Multi-selection rename previews all targeted canvas labels. Previews are session-only, leave EncounterState and history untouched, and are cleared on commit, cancellation, editor unmount, target/tool changes, and encounter load. Committing follows the existing history boundary; a ruler name committed while editing joins that geometry draft, while cancelling its input restores the draft’s last committed name.

  - Ruler Properties targets the artifact opened by right-click/touch-hold and stays available after the radial menu closes. An active ruler edit always takes priority and shows its current draft properties, even if the context target was cleared. The panel orders sections as Name, Display, Color (including opacity), then Shape. Display places “Highlight actors” above distance text. Shape icons share one row with equal-width compact buttons that fit the panel without horizontal scrolling. Delete ruler and Lock follow the sections as equal-height buttons on one row with space between them; Delete ruler stays on one line, with Lock narrowing when needed; Lock sits on the right and uses the same lock action as Space. Lock is disabled for already-locked rulers, edits with fewer than two points, and read-only editors. The panel has no Edit button. The Color section has no Save or Cancel buttons. Valid hex/palette choices and completed color/opacity gestures commit directly, with live previews during dragging and one history step per completed gesture. Cancelled gestures discard previews. The radial color dialog retains explicit Save/Cancel. Panel changes during geometry editing join that same draft, commit once on re-lock, and restore with Escape outside an input. Shape conversion preserves endpoints, name, and appearance. A Path can become an AoE only when at most two points are placed; longer Paths must remove points first. Enforce this at the command boundary and disable unavailable shape controls. The panel target and appearance previews are session-only, and durable actions require the writer boundary and shared undo/redo.

