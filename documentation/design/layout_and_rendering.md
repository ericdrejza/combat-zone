# Layout and rendering

## 6. Layout System

### 6.1 Zone Layout Strategies

- FLEX (default)
  - Center-weighted distribution
  - Dynamic spacing
- SEQUENTIAL
  - CSS-ordered placement using deterministic collection order
- SPLIT_FLEX
  - Three logical partitions:
    - hero
    - neutral
    - enemy
  - CSS-distributed placement inside each partition
- SPLIT_SEQUENTIAL
  - Three logical partitions:
    - Heroes
    - Enemies
    - Neutral actors
  - Split orientation is toggleable between `LEFT_RIGHT` and `TOP_BOTTOM`
- Each partition uses sequential placement internally

### 6.2 Engagement Layout Strategies

Engagement-internal layouts use:

- FLEX
- SEQUENTIAL
- Layout orientation is toggleable between `LEFT_RIGHT` and `TOP_BOTTOM`
- Future strategies: radial / stack / manual

## 13. Rendering System

Render order:

1. Background
2. Grid
3. Zones
4. Edges
5. Engagement layer (connectors and tokens)
6. Actors (free-floating and engagement participants)
7. Annotations
8. UI overlays

Within the Actor layer, unselected Actors’ external names, resource bars, and condition
icons render below all Actor tokens. Selected Actors’ names, resource bars, and
condition icons render above all Actor tokens. These overlays follow their
Actor during dragging and animated placement changes.

The Engagement layer is after Edges and before Actors. Its connectors and
tokens therefore render behind actor tokens. Direct connectors may share only
their own Engagement-token endpoint; a fallback tree may meet at its connected
participant endpoint, but otherwise connectors do not intersect. In a zone
with multiple Engagements, other Engagement tokens and accepted connectors are
routing obstacles. Engagement clusters are separated by token ownership:
every participant center must remain closer to its own Engagement token than
to another Engagement token. One Engagement therefore cannot wrap around or
occupy the interior of another, while elongated chains do not reserve an
unnecessarily large circular area.
The token coordinate accepted by packing is the single derived coordinate
used by rendering, connector routing, drag/drop hit-testing, and Zone-move
cache translation. Those consumers must not independently recompute a settled
token from participant centers.