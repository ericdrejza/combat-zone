# Actor domain model

### 4.3 Actor

- Unified entity for:

- creatures
- objects
- objectives
- points of interest

- Properties:

- id
- name
- actorType
- layoutGroup (hero / ally / enemy / neutral; allies share the hero section
- in split layouts)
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
- second = counter ID or none; optional healthDisabled remembers a manual health-switch opt-out; absent defaults to health in first, none in second)
- counters (actor-owned normalized collection of named integer counters with
- optional minimum/maximum bounds)
- status (ordinal overall health: 0 dead, 1 unconscious / severely injured,
- 2 injured, 3 healthy; defaults to healthy)
- metadata

- Actor Properties adds a SquareCenterlineDashedHorizontal header toggle with “Flip actor image” tooltip. It mirrors the selected Actor artwork across its vertical axis, leaving names, outlines, and placement unchanged. It is disabled without an image. This Actor property persists through saves, exports, and sync and supports undo/redo; absent flags in older encounters mean unflipped.

- Actor Properties places a ScanSquare “Adjust actor image focus” button immediately right of the web-link image-source button. It opens the shared focus editor for this Actor only, and is disabled without artwork or in read-only workspaces. Save creates one validated, undoable Actor change; cancelling or saving unchanged framing creates none. The dialog's “Reset to token match” action copies the currently linked token's default into its draft, or centered 100% framing when that token has no custom default. This action is hidden when the Library token cannot be resolved. Saving the match takes a snapshot: subsequent Library edits do not change this Actor. Reset and token match change only the draft until Save. Changing the Actor or its source while editing dismisses the draft.

- The floating Actor drag visual reads the same live Motion position as the canvas Actor. The handoff from rest must not replay an older drag-state position or introduce a backward jump; validation and history continue using their existing encounter snapshots.

- Actor drags, Library transfers, and focus-image drags retain the grabbing cursor across canvas, panels, and dialog controls until release or cancellation. Cursor feedback clears on pointer cancellation, Escape, window blur, and unmount.

- Circle and rectangle artwork uses the saved focus consistently on the canvas, in Properties, Status, Zoneless, and drag/creation previews, with horizontal mirroring applied after framing. Transparent artwork ignores the crop while retaining it for subsequent circle/rectangle rendering. Source replacement or applying an uncropped token clears the prior framing. Schema 32 preserves older encounters' existing centered artwork without adding a crop.

- Transparent uses the SquareDashed icon in Actor toolbar and Properties, with “Transparent” tooltips. Its artwork preserves aspect ratio within the existing square token-size box, without fill, border, or clipping. Placement and hit testing use that square box; selection adds only a temporary outline. Actors without an image retain their centered name fallback. Names wrap within the token interior when they exceed one line, including breaking long single words. Fallback names shrink from 10px only when needed to fit, with a 7px minimum. Preview artwork follows the same presentation. Schema 25 adds this shape while preserving older geometry.

- Engagement membership is owned by Engagement `participants[]`; Actors do not store a duplicate engagement reference.

- The Initiative Tracker owns an ordered list of entries and records the current entry ID and round. An Actor entry uses its Actor ID as its entry ID. A named entry owns an ID and name. A linked entry owns an ID and references one Actor or named entry in the tracker. A link derives its name and Actor details from its source. Its source is fixed, and links cannot reference other links. Each entry owns its optional initiative score. New rows enter at the end of the unscored entries. Bulk Actor adds create only missing Actor entries.

- Removing a source removes its linked rows in the same history action. Removing a link leaves the source in place. Removing any row discards its score. If the active row is among those removed, the turn passes to the next remaining row and increments the round if it wraps. Clearing the tracker leaves any active round in progress. Schema 39 stores the active entry ID and preserves the round, scores, and movement totals from existing Actor-only trackers.

- The initiative row's status control opens a row-width choice strip ordered: remove from initiative, dead, unconscious / severely injured, injured, healthy. Each icon has a descriptive tooltip. Interface settings > Status offers “Reverse health status icon order”, off by default. It reverses the four health choices in both Status and Initiative quick select, including their popouts; Initiative removal stays first. Status keyboard navigation follows the displayed order. This durable interface preference does not enter encounter history. Removing an entry preserves Actor status. Dead Actor participants, including links to them, have muted row text and are skipped when starting combat or stepping forward/backward. Named entries and their links take turns normally. An Actor-linked turn uses its source Actor for auto-selection, audio triggers, dice references, and movement tracking. Dead Actor names also have a strikethrough by default; the standard switch in Interface settings > Initiative toggles this decoration. This durable interface preference applies in the docked list and popout and does not change Actor status or encounter history. Marking the current Actor dead retains its turn until the user steps. When every participant is dead, Start and step controls are disabled with a tooltip explaining that an Actor's status must change to continue; these commands do nothing. Round wrapping counts skipped participants and backward navigation never precedes round 1.

- When `autoResize` is enabled, adding an actor to a FLEX zone automatically enlarges the zone to the smallest size that fits all of its actors. Expansion moves every available vertex away from the zone origin. If a vertex would overlap another zone, it stops at the nearest non-overlapping position while other vertices continue expanding. The original aspect ratio is preserved when all vertices can expand; rectangles remain rectangles when only some sides can expand. When it is disabled, the normal geometric fit validation rejects an actor addition that cannot fit.

- Zone polygons may not overlap. This is a hard geometric validation invariant for zone creation, reshaping, and automatic resizing.

- Actors may be:

- combatants
- interactable objects
- narrative objectives


