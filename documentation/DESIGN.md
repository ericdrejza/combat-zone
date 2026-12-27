# DESIGN DOCUMENT — Zone-Based TTRPG Encounter Tool

> This document is the single source of truth for product and domain
> decisions (entities, rules, interaction model, MVP scope). Technical
> implementation decisions (stack, folder structure, Redux history, coding
> process) live in `../AGENT.md`. Per-feature testable acceptance criteria live
> in `ACCEPTANCE.md`. Domain facts should not be duplicated across these
> files — if a rule changes here, `../AGENT.md` and `ACCEPTANCE.md` reference
> it rather than restate it.

The design is organized by topic below. Original section numbers are retained so references elsewhere in the project remain recognizable.

- [Product overview](design/overview.md)
- Domain model
  - [Encounter](design/domain/encounter_domain.md)
  - [Zone](design/domain/zone_domain.md)
  - [Actor](design/domain/actor_domain.md)
  - [Engagement](design/domain/engagement_domain.md)
  - [Edge](design/domain/edge_domain.md)
  - [Annotation](design/domain/annotation_domain.md)
- Interaction
  - [Toolbar](design/interaction/toolbar.md)
  - [Selection and entity interaction](design/interaction/selection_and_entity_interaction.md)
  - [Viewport and keyboard](design/interaction/viewport_and_keyboard.md)
  - [Player view and focus light](design/interaction/player_view_and_focus.md)
- Canvas, placement, and rendering
  - [Actor layout and packing](design/canvas/actor_layout_and_packing.md)
  - [Grid, placement, and movement](design/canvas/grid_placement_and_movement.md)
  - [Rulers and measurement](design/canvas/rulers_and_measurement.md)
  - [Rendering](design/canvas/rendering.md)
- Interface and panels
  - [Canvas layout and panels](design/interface/canvas_and_panels.md)
  - [Library panel](design/interface/library_panel.md)
  - [Initiative panel](design/interface/initiative_panel.md)
  - [Zoneless actors panel](design/interface/zoneless_panel.md)
  - [Properties panel](design/interface/properties.md)
  - [Status and combat settings](design/interface/status_and_combat.md)
  - [Soundboard and audio](design/interface/soundboard.md)
  - [Themes](design/interface/themes.md)
  - [Color pickers](design/interface/color_pickers.md)
  - [Canvas preferences](design/interface/canvas_preferences.md)
  - [Settings](design/interface/settings.md)
- State and data
  - [Undo and redo](design/state/history.md)
  - [Persistence](design/state/persistence.md)
  - [Validation](design/state/validation.md)
- [Dice and chat](design/dice/dice_and_chat.md)
- [MVP scope and future extensions](design/scope_and_extensions.md)
