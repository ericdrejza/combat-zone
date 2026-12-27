# Product overview

## 1. Product Vision

- A real-time encounter management tool for tabletop RPG Game Masters that enables zone-based tactical abstraction of combat while preserving narrative flexibility.

- Zone movement offers tactical abstraction through:

  - Zones (polygonal spatial regions)
  - Engagement groups (melee clusters)
  - Flexible movement edges (graph relationships)
  - Actor-based participation (creatures, objects, objectives)

- The goal is to reduce GM cognitive load while maintaining clarity for players.

## 2. Core Principles

### 2.1 GM Authority First

- The GM can always override system constraints.
- Validation is advisory unless Strict mode is enabled.

### 2.2 Everything is Direct Manipulation

- No hidden state.
- No multi-step modals for core actions.
- Drag, drop, and context actions are primary.

### 2.3 Spatial Abstraction over Simulation

- Zones represent narrative spaces, not measured distances.
- Zone movement is relationship-based. Grid and Free movement follow §17.

### 2.4 Tool-Driven Interaction

- Toolbar determines interaction mode.
- No global "Setup vs Combat" modes.

### 2.5 Everything is an Entity

- All canvas elements are entities:

  - Zones
  - Actors
  - Engagements
  - Edges
  - Annotations

## 3. System Overview

### 3.1 Workspace Structure

- Workspace ├── Asset Library │ ├── Actor Templates │ ├── Backgrounds │ └── Tokens ├── Encounter Templates └── Active Encounters
