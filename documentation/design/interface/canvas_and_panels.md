# Canvas layout and panels

Positive/Confirm/Affirm type buttons should always be on the right.

### 7.1 Canvas Layout

- [Toolbar] [Left Panel] [Canvas] [Right Panel] [Bottom Status / Initiative / Log]
- On compact screens, the canvas hint sits to the right of Undo and Redo with a gap between the controls and the hint. Its minimum height matches the buttons, and the hint grows when its text wraps.

- Panels:

  - dock left/right at viewport widths of 1024px and above
  - collapsible
  - stackable vertically
  - multiple tabs for panel groups
  - each Encounter persists every panel's dock side, order within that dock, and
  - individual expanded/collapsed state; whole-sidebar collapse remains session-only
  - sidebar widths fit their contents: expanded docks use the panels' width,
  - while collapsed docks fit only their header and footer icon controls
  - panel insertion previews track the current valid drop destination; hovering
  - over the canvas or another non-drop surface previews the panel's original position, matching its unchanged placement if released there
  - dragging a panel near the top or bottom of a scrollable dock continuously
  - scrolls in that direction while more content is available, refreshing the insertion preview beneath the pointer; leaving the edge or ending the drag stops scrolling without changing encounter history
  - the insertion target before the first docked panel previews in the gap
  - below the sidebar header without reserving blank space above the panel
  - an empty dock is treated as collapsed, including its header action layout,
  - and retains a narrow drop target so panels can be moved back to it, while its sidebar expand/collapse control remains hidden

  - Below 1024px, the canvas owns the workspace and docked panels are replaced by a bottom-right launcher and one right-side overlay drawer. The upward launcher rail orders targets from closest to furthest from the launcher as Log, Initiative, Status, Audio, Zoneless, Properties, and Library. Library is the initial target. A short tap toggles the targeted panel drawer. When the drawer is open and the target menu is collapsed, an upward chevron expands the menu. Holding the launcher for 500ms also expands the menu and leaves the drawer in its current state. A downward chevron above the expanded menu collapses it. Tapping outside the menu closes it. Tapping a menu item selects that target and closes the menu. Touching an icon selects it immediately. Sliding a held finger across the icons selects each newly touched target as the finger moves and leaves the menu open on release. Only the selected target displays its label under its icon, including when the drawer is closed. A stationary long press on a menu item shows its tooltip. An open panel replaces its content in place, while a closed panel remains closed until the next launcher tap. Panels fade in and out without horizontal travel. The panel leaves the launcher rail visible and closes from the launcher, its header, backdrop, or Escape. Keyboard users can open and select menu targets using equivalent focus and activation controls. Focus remains within the open drawer until it closes, then returns to the launcher.

  - The compact panel launcher is only available below 1024px, while the docked side panels are hidden.

### 7.2 Panels

See also [Library](library_panel.md), [Initiative](initiative_panel.md), and [Zoneless actors](zoneless_panel.md) for their panel-specific behavior.

  - Library
  - Initiative
  - Properties
  - Log displays saved encounter chat messages. A wrench toggle (off initially)
  - additionally shows session-only committed actions and blocked validation attempts. The header trash button clears all saved chat and system entries, including hidden system entries. Only user messages offer individual deletion, using a theme-aware red trash icon without button chrome, revealed on message hover or keyboard focus (also reachable by focusing the card on touch). System entries cannot be individually deleted. Chat sending, deletion, and clearing are independent of encounter undo/redo; removed system entries remain session-only. Deletion requires the writer boundary. The composer stays at the bottom with a Send icon at its lower right. Its textbox starts at one row, grows and shrinks with its content (including wrapped lines), hides its scrollbar, and cannot be resized manually. Desktop Enter sends, Shift+Enter inserts a newline, and mobile Enter inserts a newline; mobile users send with the icon. Blank messages are not sent. Each saved message includes an ID, timestamp, text, and a sender User snapshot (ID, name, optional name color). Until user identities exist, the sender is Game Master. Messages use repository persistence independently of encounter history; sending requires the writer boundary. Chat does not affect encounter spatial validation. Interface settings store a browser-wide chat name color (theme text by default) and a switch (off by default) to render message text in its sender's name color. The name color is captured when sending; the text matching switch applies to displayed messages. Future shared encounter participation will share messages.
  - Status
  - Audio
  - Zoneless (when located in a sidebar)

  - Interface Settings includes Panel Tabs, off by default and synchronized between browser tabs. At desktop widths, enabling it shows one active panel per sidebar. Each footer contains icon tabs using the compact launcher's panel icons. In the left footer, Settings sits left, tabs occupy their own centered container, and the canvas Zoneless visibility button sits right, with space between these groups while expanded. When collapsed, the left tabs stack above a bottom control group, separated by a horizontal rule. That group places the canvas Zoneless visibility button, when present, above Settings. The right footer also centers its tabs. Zoneless uses plain Users Round. Tabs remain available while a sidebar is collapsed. Clicking one opens that sidebar and shows its panel. The active tab is highlighted only while its panel is visible; clicking the active visible tab collapses its sidebar. Clicking any tab in a collapsed sidebar opens it. Arrow keys, Home, and End switch available tabs. Library cannot be activated with an unsupported tool, but its tab can still be dragged.

  - Tab selection is session-only and resets for a different encounter. Each sidebar starts with its first available expanded panel, falling back to its first available panel. Reordering within a sidebar preserves its active tab. Moving a tab to the other sidebar preserves that sidebar's active tab; when its active tab leaves, the source activates the next tab in its prior sequence, or the previous tab if there is no next tab. The first tab arriving in an empty sidebar becomes active. Tab activation and sidebar expansion do not alter saved per-panel collapse flags or enter encounter history. Inactive panel content stays mounted to retain local drafts. In the Log tab, the message list scrolls within the available sidebar height and the composer sits below it. Disabling Panel Tabs restores the existing stacked-panel layout.

  - Footer tabs can be dragged to reorder within a footer or move to the other footer, including collapsed sidebars and an empty dock. Overflowing expanded tab rows scroll horizontally; collapsed tab columns scroll vertically, including edge scrolling during a drag. Their order and side are the same Encounter panel layout used by stacked panels, with one undoable move per accepted reorder. Invalid, cancelled, and unchanged drops do not mutate the encounter. Hover previews are separators following insertion positions in the tab orientation, including the beginning and end of the list; leaving the footer returns the preview to the original slot. Compact screens keep their existing launcher and drawer.

  - Zoneless is a dockable panel, initially placed last in the left dock. Interface Settings separately chooses On canvas (default) or In sidebar, independently of Panel Tabs. On canvas retains the visibility button and omits the Zoneless tab; In sidebar shows its tab when Panel Tabs is on and omits the visibility button. The sidebar presentation retains actor selection, faction grouping, and transfers. Both presentations use a Users Round icon toggle with a pressed state and tooltip for Group by faction.

  - Panels update based on selection context. The Library panel can expand only with the Actor, Background, or Audio tool active. Its expand button is disabled for other tools; an already expanded panel can still be collapsed.
