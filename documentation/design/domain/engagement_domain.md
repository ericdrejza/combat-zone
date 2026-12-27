# Engagement domain model

### 4.4 Engagement

- Melee interaction group.

- Properties:

- id
- participants[]
- parentZoneId
- layoutStrategy
- layoutOrientation
- - see Zone layout strategies

- Rules:

  - Transitive membership
  - Participants are not pair-linked; they belong to a group
  - Actors can move between engagements via drag/drop
  - Engagement layout strategies are `FLEX` and `SEQUENTIAL`; their orientation
  - is `LEFT_RIGHT` or `TOP_BOTTOM`.
  - **Auto-dissolution:** an Engagement automatically dissolves (is deleted)
  - the moment its participant count drops below 2. An Engagement with 0 or 1 participants must never persist as a visible entity — this happens automatically as part of whatever action caused the drop (participant leaving, actor deleted, split, etc.), not as a separate manual step.
  - An Engagement renders as a 24px-diameter circular token using the Lucide
  - crossed-swords icon. Its fill, border, and connectors use its parent Zone's Engagement color. That color matches the Zone border by default; a Zone can disable matching and retain an independent Engagement color. The swords use the existing luminance-derived readable black-or-white text color for that fill.
  - Participant, token, connector, and cluster positions are derived render
  - targets, not persisted EncounterState facts.


