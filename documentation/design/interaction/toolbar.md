# Toolbar interaction

This document contains §5.1 of the interaction model. Selection and entity
gestures are specified in [selection and entity interaction](selection_and_entity_interaction.md);
viewport commands are in [viewport and keyboard](viewport_and_keyboard.md).

## 5.1 Toolbar System

- Tools define interaction behavior:

  - Background Tool
  - Zone Tool
  - Edge Tool
  - Annotation Tool
  - Actor Tool
  - Select

  - On desktop, the non-toggle icon-only Engage and Disengage actions sit in the right sidebar header. When expanded, the actions align left with space between that group and the collapse button on the right. When collapsed, the actions stack beneath the expand button, Engage first and then Disengage from top to bottom. Engage groups the currently selected actors independently per zone: a zone with fewer than two selected actors is a no-op; otherwise those actors are removed from their old Engagements, unselected old members remain, and the selected actors become one Engagement. Any resulting group with fewer than two members dissolves. The complete operation is one history-tracked action.

  - On desktop, the non-toggle icon-only Disengage action appears beside Engage and uses the Lucide `Unlink2` icon. It is enabled when any selected actor belongs to an Engagement and removes only the selected engaged actors; any undersized group auto-dissolves in the same history-tracked action.

  - On compact screens, Engage and Disengage use the canvas action row. When the Actor or Select tool is active, the bottom-left canvas action row shows Engage only when at least two selected actors share a Zone, and shows Disengage when at least one selected actor belongs to an Engagement. If both are shown, Disengage is to the right of Engage. Delete remains the leftmost action when it shares that row.

  - Panning is handled by right-click drag rather than a dedicated toolbar tool.

- Each tool defines:

  - selectable entities
  - drag behavior
  - click behavior
  - keyboard shortcuts
  - tooltip description (mandatory UI element)

  - Interface settings offer a Tool Menu preference: Dropdown, Dropdown (small screen only) (default), or Expanded. The small-screen option uses dropdown selection below 1024px and the expanded toolbar otherwise. Dropdown selection shows the current tool and retains its toolbar element with subtools in their normal position relative to that element. Keep toolbar tool definitions as a compact list without embedded separators; `ToolMenu` supplies a divider between adjacent tools only in Expanded mode. Clicking a tool in Expanded mode scrolls the row to reveal the clicked tool and its subtools first, then the next tool and then the previous tool as space allows. Compact subtools start at the beginning of their own row. Dropdown mode omits tool dividers. Tool switching and keyboard shortcuts share the same active tool state across presentations.

  - Every primary tool has an established icon. At viewport widths below 1024px, the primary toolbar is an icon-only, horizontally scrollable row with a trailing inset and touch targets of at least 44 CSS pixels. The scroll area includes a small trailing inset so the final tool can be brought fully into view. Holding a tooltip-bearing element with a touch pointer for 500ms shows its tooltip without activating the control; mouse input continues to use hover and keyboard focus exposes the same help. The selected tool's subtools render in a horizontally scrollable bar below the primary row. The current zoom percentage remains persistent in the compact toolbar; the Encounter name is available from the far-left rename button's touch-hold tooltip. The rename button is the first icon in the same horizontally scrollable compact toolbar row as the other tools.

  - On mobile, selecting one or more Zones, Edges, or Actors with its matching entity tool shows an icon-only Delete control at the bottom-left of the canvas. The control deletes the complete current same-type selection through the same history-tracked workflow as the keyboard Delete command.

  - Zoom is a utility rather than an entity-editing mode. On compact screens it is a primary toolbar icon whose controls occupy the subtool bar without changing the active editing tool. In compact Dropdown mode the Zoom button sits immediately before Settings. Below 768px, opening Zoom replaces the active tool's subtools. From 768px through 1023px, both sets can share the subtool bar with Zoom aligned to the end. On larger screens the zoom controls remain at the right edge and can collapse to or expand from a single icon. Interface > Toolbar provides an “Expand zoom controls on start” switch, off by default, that sets the initial expanded state on desktop and compact screens. Changing the preference affects the next session; manual expansion remains session-only.
