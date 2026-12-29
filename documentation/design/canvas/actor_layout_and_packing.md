# Actor layout and packing

## 6. Layout System

### 6.1 Zone Layout Strategies

- FLEX (default)
- - Center-weighted distribution - Dynamic spacing
- SEQUENTIAL
- - CSS-ordered placement using deterministic collection order
- SPLIT_FLEX
- - Three logical partitions: - hero - neutral - enemy - CSS-distributed placement inside each partition
- SPLIT_SEQUENTIAL
- - Three logical partitions: - Heroes - Enemies - Neutral actors - Split orientation is toggleable between `LEFT_RIGHT` and `TOP_BOTTOM`
- Each partition uses sequential placement internally

### 6.2 Engagement Layout Strategies

- Engagement-internal layouts use:

  - FLEX
  - SEQUENTIAL
  - Layout orientation is toggleable between `LEFT_RIGHT` and `TOP_BOTTOM`
  - Future strategies: radial / stack / manual

## 14. Actor Placement System

- Zones & engagements share layout engines.

- Layout strategies:

  - FLEX
  - - Tokens are spread evenly around the zone
  - - Loose actors and Engagements in the same FLEX Zone prefer 22 canvas units between their footprints, including the Engagement token. Packing tries 16 units when space is limited, then uses the existing compact spacing and connector checks.
  - - Once an ordinary FLEX Zone fits, loose actors and whole Engagements can spread into spare space. Each Engagement moves with its participants and token together. The preference balances clearance between neighboring items and the distance from each Zone vertex to the nearest Actor footprint, giving the boundary a share of the space in both dimensions. Dense Zones keep a valid layout when no better spacing fits. Snapped placements keep the actors on valid grid anchors.
  - SEQUENTIAL
  - - Tokens are placed in a predictable order around a zone based on the shape. - For non-circles, start with populating the zone just inside the corners (verticies) - For circles, start populating inside the circle at the top and work clockwise
  - SPLIT (SPLIT is not a layout strategy, but rather a category of layout strategies)
  - - With exactly one active faction section and no Engagements, use the corresponding non-split strategy, including its spacing defaults. Hero and Ally share one faction section. Retain the saved split strategy so additional factions automatically restore splitting. Engagements retain their dedicated sections even when all actors belong to one faction. - SPLIT_FLEX - Each faction is an isolated section whose tokens use section-scoped FLEX space-around distribution. - SPLIT_SEQUENTIAL - Tokens are centered in predictable, aligned, wrapping lines within their isolated section in a zone. - options: left -> right, top -> bottom - Engaged actors are excluded from faction sections. Each active Engagement dynamically receives one isolated section, ordered by `engagements.allIds`, between the hero and neutral sections. Its participants and 24px token fit within that section. Unengaged actors remain in their faction sections.

  - In Zone movement, Actor and engagement positions inside zones are not persisted in EncounterState. Unlocked actor coordinates follow §17. Layout strategies derive render targets from the normalized entity collections, collection `allIds` ordering (which records the latest zone-entry order for actors), each entity's layout strategy, and each entity's layout orientation. All strategies derive deterministic polygon-footprint coordinates using rendered actor shapes for every Zone shape. Automatic packing prefers a 16 canvas-unit Zone-border gap, retrying at 12, 8, then 4 canvas units; 4 is the hard minimum. Actor footprints prefer 16 canvas units of separation and may reduce to a 4-unit hard minimum in dense layouts. Zone geometry itself remains coordinate-based because Zones are canvas objects.

  - All automatic Zone layout strategies, including snapped layouts, prefer nearby positions that leave configured Actor resource bars unobstructed by other Actor footprints. When space allows, they also keep the bars clear of Engagement tokens. Packing tries Actor clearance first and may adjust the Engagement token to clear a bar while preserving valid connectors. These preferences preserve Zone and section boundaries and grid reservations, and dense layouts may retain an otherwise valid fit with covered bars.

  - Engagement clusters keep participant tokens comfortably close to their Engagement token without overlap. Participant spacing prefers a 10 canvas-unit gap and uses 2 canvas units as the hard minimum in dense layouts unless two actors are joined by an actor-to-actor connector. Anchored actors retain at least 10px of visible edge-to-edge space so the 2px connector remains legible. Settled connectors avoid actor footprints and other connector lines. Routing uses bounded best-effort direct paths; when a direct path is unavailable, it falls back to a same-style actor-to-connected-actor network/tree. Direct routes may share their own Engagement-token endpoint. A fallback tree may instead meet at a connected participant endpoint, but otherwise preserves those avoidance rules. Use clear token-to-actor spokes first, including when an actor branch would be shorter. Use an actor branch when it is needed to complete the network without crossing footprints or other connectors. When the preferred cluster placement needs branches, packing tries nearby valid token positions for more direct spokes while preserving the actor layout and keeping a complete network. In locked grid layouts, the same preference applies to token placement around the snapped actors. Every participant must have exactly one routed connector either from the Engagement token or from an already connected actor. A derived layout with an unreachable participant is invalid and is blocked in every validation mode. Collision checks use complete rendered shapes rather than center-distance proxies: circle/circle, axis-aligned rectangle/rectangle, and circle/rectangle pairs must retain the minimum gap. Tokens are circular footprints. Connectors avoid complete circle and rectangle areas, and independent 2px connector strokes retain enough center-line separation that their painted areas do not overlap; only the already-defined shared token or participant endpoints are exempt. Engagement membership has no numeric layout cap: FLEX first tries multiple concentric participant rings. If radial candidates cannot fit all groups, the complete Zone is repacked with token-anchored serpentine chain candidates, from elongated to compact and from the Zone boundary inward. Capacity is limited only by whether all actor and token footprints fit the Zone with valid connectors. Every settled Engagement actor and token retains at least 4 canvas units between its outer footprint and the Zone boundary. Curved and sloped Zone edges use the shortest center-to-polygon-edge distance for this check rather than sampling only cardinal footprint points. In a FLEX Zone with sufficient room, engagement participants prefer 10 canvas units between footprints, with a 2 canvas-unit minimum in dense layouts. In split layouts, Engagement participants first align in a line along the visible section-divider axis: LEFT_RIGHT splits use a vertical line and TOP_BOTTOM splits use a horizontal line. If that line cannot fit a larger group, participants wrap into parallel lines within the same section. Obstructed token spokes use the same actor-to-actor connector chaining described above. When an ordinary FLEX Zone contains multiple Engagements, candidate centers prefer separate Zone-local regions: each later group balances distance from already accepted Engagement tokens with usable distance from the Zone edge. This is a placement preference, not reserved space; compact and chain fallbacks remain available when density requires them. Split layouts continue to use their isolated sections instead.

  - Rule:

    - Actors dropped within zone outside engagement return to original position if invalid drop
    - Engagement changes and actor/zone layout changes are rejected when any
    - Engagement participant cannot receive a token-to-actor or actor-to-actor connector; this applies in every validation mode.
    - After packing, a separate hard validator audits every actor/actor,
    - actor/token, and token/token pair. Any intersecting rendered area blocks the state change in every validation mode, independently of the candidate packer's internal checks.
    - Actor movement or creation is rejected when FLEX cannot fit the
    - resulting actor footprints without overlap; this rejection applies in every validation mode.
    - FLEX zone resizing enlarges an undersized target to the smallest uniformly
    - scaled polygon that fits its actors.
    - Actor footprint resizing follows the validation-mode policy in §5.5 when
    - enlarging its zone is required.
