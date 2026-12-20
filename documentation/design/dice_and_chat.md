# Dice and chat

## Dice rolling and Actor Rollables

Dice rolling and Actor Rollables use full-notation chat rolls, bounded repeat
modifiers, durable results independent of encounter history, ordered actor-owned
Rollables edited in Status, resumable Success/Failure workflows, explicit per-target
healing/damage application with undoable receipts, and text, image, and optional 3D
presentations. Characters and Actor Templates are deferred. Application is manual; dice never determine hits or
change HP without GM action. Existing HP and validation rules remain authoritative.

Rollables require an effect roll; their optional check precedes Success/Failure
resolution. Effect kinds are None, Damage, and Healing. None is for general
rolls and never offers log-card HP application. The Rollables editor selects
and reorders entries inside one dropdown that remains open during ordering.
Its Create new Rollable choice creates/selects a draft, following Edit Counter's
creation interaction. Delete Rollable uses red destructive styling and shares
a responsive footer row with the Cancel/Save button group.

### Notation, execution limits, and result detail

The notation parser supports numbered and custom-sided dice, percentile and
Fate dice, arithmetic and mathematical functions, keep/drop, explosion and
reroll variants, success/failure counting, critical markers, groups, matching,
sorting, labels, and calculated dice counts and sides. A `~m` suffix caps extra
rolls per original die, excluding its initial roll. It applies to exploding,
compounding, penetrating, and repeated-reroll modifiers; omission defaults to
10 extra rolls and `~0` allows none. When a cap is reached, retain generated
results and the last reroll value, mark the affected chain, and explain how to
change the cap with `~m`.

Each formula is limited to 2,000 characters, nesting depth 32, and 1,000 parsed
nodes. A modifier may generate at most 1,000 extra rolls; a formula may consume
at most 10,000 random draws. A chat message may contain at most 20 inline
formulas. Formula evaluation runs in a terminable worker with a four-second
worker timeout and a three-second evaluator deadline. Require complete input
consumption; malformed trailing notation cannot silently become a label.

Results show die faces, modifier effects, dropped rolls, explosion chains,
kept/dropped status, and final totals. Highlight minimum and maximum possible
faces and explicit critical markers. Result trees show dropped and rerolled
values while excluding auxiliary calculations and computed dice counts/sides.
Deleting a chat message also deletes its roll results. The System Log toggle
does not hide roll results. Dice results may use a temporary 3D overlay with
faces matching the simulated result; if 3D is unsupported or fails, show the
text result with an explanation. The overlay is temporary and does not replay
when a saved result is loaded.

Before evaluating a message containing multiple inline expressions, validate
all of them. If any expression is invalid or fails, preserve the draft and
publish neither the message nor partial results.

Rollable, Counter, and Clock list editors share one dialog shell, selector, and
action footer. Their selection menus overlay the dialog without changing its
layout, remain open for ordering, and contain creation as the final choice.
While open, the menu owns pointer/keyboard interaction; selecting, creating,
Escape, or an outside click dismisses it before field editing continues. The
menu fits the owning window (including compact and popout windows) and scrolls
when needed. All three use a red Delete button, then Cancel and Save, with the
same labels and styling. Save/Cancel and undo/redo retain existing draft rules.

The shared configurable shell places a divider below its selection controls.
Rollable, Counter, and Clock creation uses the same Edit dialog as editing, with
a new draft selected and Name focused immediately. Create new from the selector
also focuses Name. When no items exist, show the Create new button directly,
without a dropdown or sort control. Empty Rollables show “No rollables yet. Choose
Create new rollable to add one.” Fields use consistent spacing below the divider.
Unsaved fields, additions, removals, and manual/sorted reordering participate in
the shared discard policy. Pencil icons appear to the right of dirty item names
inside the dropdown; reverting an edit clears its marker. Adding or removing an
item does not mark unchanged neighbors dirty merely because their indices shift.
Escape closes an open selector first; a subsequent Escape in a dirty editor opens
the shared confirmation. Escape or backdrop dismissal of the confirmation returns
to editing. Save remains in the editor, committing the complete draft atomically.

During pointer or touch reordering in a shared edit-dialog dropdown, reaching
the top or bottom edge scrolls that list in the corresponding direction.
Scrolling continues while the dragged item is held at the edge and updates
its order as hidden rows are revealed. It stops on release, cancellation,
leaving the edge, or closing the menu, and stays bounded to the original
content extent. Ordering remains a dialog draft until Save.

The Rollables editor places an info icon beside each formula label. Its tooltip reads “Click to open dice notation”; activating it opens Dice settings at the Notation guide, preserving the editor's unsaved draft and returning focus when settings closes.
Each notation-guide example has a top-right copy icon that copies only its formula.
The Labels example is `2d6[Physical] + 1d6[Magic]`.

Hovering or focusing a roll total shows a tooltip below it when the saved result
contains at least one label and another label or an unlabeled portion. Sum repeated
labels into one subtotal and sum unlabeled portions as Other. A result with no
labels or only one label covering the entire result needs no breakdown. Show
contributions to the final total: distribute scalar multiplication/division across
the affected labels, without treating a multiplier/divisor as an Other summand.
Split inseparable mixed-label operations and rounding proportionally by contribution
magnitude, assigning any rounding residual to the last entry so contributions
account for the saved total. A label on a parent expression owns that expression's
whole contribution. Respect
dropped/rerolled values and exclude auxiliary calculations and computed dice
count/sides. Existing formula text and labels in individual results stay unchanged.
Keyboard focus and touch-hold expose the same breakdown without mutating the roll.
The subtotal tooltip uses the active theme's panel background, text, and border
colors for both desktop/focus and touch-hold help.

### Actor Rollables and resolution

An Actor owns an ordered normalized collection of Rollables. Each definition
has a stable ID, name, optional check formula, required effect formula, effect
kind (None, Damage, or Healing), and optional link to an Actor audio group.
Rollables are edited in Status; saving definitions and order is one history
action. None is a general roll and never offers HP application.

Launch with `@Actor/Rollable`; targets may follow `->`, as a target list, or
with quoted names, for example `@"Goblin Chief"/"Heavy Strike" ->
[@"Town Guard", @Scout]`. Resolve Actor and Rollable references to stable IDs
and retain display-name snapshots. A launch snapshots the Rollable definition,
so later editing or deletion does not change pending formulas or historical
results. A deleted target cannot receive HP changes.

Play a linked Actor audio group once at launch. Resolution, refresh, and
undo/redo never replay it. Deleting the group or moving it outside Actor groups
clears the link atomically. A Rollable with no check resolves its effect
immediately. A check launches once and then offers Success/Failure resolution.
If the resolution dialog is dismissed, retain a durable pending result with
Resolve controls. Reopening resumes that result and never rerolls the original
check. An edited effect formula applies only to that invocation and does not
change the saved Rollable definition. When the Log is hidden, Status-launched
checks resolve in a main-window host; pending results can also resume from chat
cards. Successful checks and Rollables without a check open an Effect result
dialog after the effect is rolled. Failed checks close without an effect result.
The final dialog shows the effect total, result details, and header Reroll and
Close controls. Damage and healing effects also offer Defer and their matching
Apply action. Defer retains the rolled effect in the Log for later application;
Apply opens the existing target selection dialog. Reroll replaces only the
effect roll using its actual formula, including one-use edits, and is unavailable
once the result has an HP application in the current encounter or its undo/redo
history.

### Chat completion and references

With no active suggestions, Up from the first visual line of the Log draft recalls
the user's most recent single-line sent message. Continue Up/Down through unique
sent message texts, keeping their most recent occurrence and skipping other
senders and messages containing explicit line breaks. Visually wrapped single-line
messages remain eligible. Stop at the oldest message; Down past the newest restores
the original draft, caret, and chosen reference identities. Preserve edits to each
recalled message while browsing, without changing its sent card. Once browsing
starts, Up/Down continues immediately through history; suggestions stay hidden
until typing or deletion edits the draft again. Outside recall, suggestions take
priority. Successful sending resets browsing. Recall state is session-only and
does not create encounter history entries.

Chat suggests `/r` and `/roll`, actor/zone references, actor Rollables after `/`, and zone-specific references after `.`. Case-insensitive prefix matches precede substring matches. Arrow keys navigate suggestions; Tab, Enter, or Space accepts the focused suggestion without sending. Escape dismisses suggestions. Keyboard focus and pointer hover use the same faction-colored Actor outline pulse; zone/faction suggestions preview their member Actors. Reduced-motion preferences still apply.

Unquoted, single-word reference fragments also compare against names with
whitespace removed, including scoped names and Actor Rollables: `@hero1` suggests
`Hero 1`. Accepting inserts the actual name with necessary quotes. This is only a
suggestion convenience: sending `@hero1` unchanged does not resolve to `Hero 1`.
Quoted fragments retain whitespace-sensitive matching. Compact prefix matches
retain the usual priority and stable inline completion behavior.

All Log suggestions, including slash commands, Actor Rollables, and entity
references, initially highlight the first match, allowing immediate
completion with Tab, Enter, or Space. At the end of the draft, a prefix match shows
the remaining name muted after the typed portion; this preview is not draft text
until accepted. Substring matches remain selectable without an inline suffix.
Typing or deleting within the same reference retains the current suggestion while
its name still matches the typed prefix; otherwise the best-ranked match takes
over. The typed text and remaining muted suffix update together without a
temporary gap, duplication, or clearing the preview between characters.
When the typed reference starts with a single or double quote and any matching
suggestion is multiword, Space inserts a space to refine the name, even if the
highlighted suggestion is a single word. Tab, Enter, and clicking still explicitly
accept it. Unquoted references and quoted references with only single-word
matches retain Space completion. Single-quoted names resolve
like double-quoted names, and completion preserves the manually entered quote style.
Hovering a sent reference previews the same Actor outlines as its suggestion;
Zone/faction references preview their matching current members. References show a
pointer cursor and clicking selects their saved Actor or Zone identity. Like other
panel selection controls, a reference click switches to Select if the current tool
cannot select that entity type. Audio stays active and switches to the appropriate
Actor/Zone owner section. Compatible tools stay active. Deleted entities retain their display text
without selecting a replacement entity. A single click (or keyboard activation)
only selects; double-click selects and navigates. Pointer clicks use the existing
250 ms gesture window so selection-driven panel expansion cannot move the target
before the second click. Keyboard activation selects immediately. Pending pointer
gestures are canceled on unmount or encounter-session changes. Selection remains session-only.
Deleted references retain their saved color and use the same pointer, hover, and
keyboard-focus affordances as live references. Activating one only shows a
warning-styled “Stale reference” tooltip beneath it; hover or focus alone never
shows that warning. Escape, focus loss, or an outside pointer interaction dismisses
it. Stale references never select another entity, preview outlines, move the
viewport, or mutate history. Restoring the entity restores normal reference
navigation. Double-clicking a Zoneless Actor reference opens its Zoneless presentation and
scrolls its token into view, including canvas, sidebar/tab, and compact drawer
layouts. This navigation does not change encounter history or saved panel settings.
Double-clicking a live canvas reference animates the viewport to that entity,
preserving zoom like Status Actor images. Actors use their current rendered
placement (including Zone-locked layouts), while Zones use their polygon center.
Zoneless Actors keep their panel reveal behavior. Stale or empty references never
change the active tool or selection.
Interface settings call this section Log, with Colors and Reference navigation
subsections. Colors includes Sender name color and the message-color switch.
Reference navigation explains single-click selection and double-click navigation.
There is no navigation switch or stored preference; obsolete saved values are
ignored. Single clicks do not pan or open/scroll the Zoneless panel. Status image
navigation remains independent and retains its existing click behavior.

The shared Rollable/Counter/Clock editor dropdown includes a Sort alphabetically
icon to the right of Create new. It orders the draft items by name without
changing the selected item or closing the dropdown; Save commits the order and
Cancel discards it, like manual reordering.

Plain `@Actor` or `@Zone` references can appear anywhere in chat without invoking dice validation. Only explicit `/r`, `/roll`, `/rr`, inline `[[...]]`, or `@Actor/Rollable` syntax initiates rolling. Unknown prose references remain ordinary text. Duplicate Actor/Zone names require an explicit choice with entity/Zone context; references are never silently resolved to an arbitrary duplicate.

`@Zone` targets every Actor currently in that Zone. `@Zone.heroes`, `.allies`, `.enemies`, and `.neutrals` target that faction's members; only these plural faction names are accepted. `@Zone.Actor` identifies an Actor within the Zone, allowing same-named Actors in different Zones to be distinguished. Scoped suggestions include only that Zone's Actors and populated factions. Zone references can be mixed with individual references in target lists; overlapping targets are deduplicated. Empty Zone/faction targets block sending with a no-matching-targets explanation. Targets are resolved and snapshotted when sent, retaining the existing per-target Success/Failure and application workflow.

References may continue through Zone → faction → Actor, for example
`@Zone1.heroes.Actor1`. Flat comma-separated selector lists are supported at every
level, including `@[Zone1,Zone2].[heroes,enemies].["Hero One","Enemy One"]`.
Each step selects from the union of the previous scope's children; suggestions
are filtered to that scope, and Actor leaves have no further entity suggestions.
Quotes preserve literal names, including spaces and separators. A scoped Rollable
source must resolve to exactly one Actor. Invalid/out-of-scope list entries block
rolling with an explanation, with no partial roll or sent message. Actor target
overlaps are deduplicated. Ambiguous names retain explicit choices per list item.

Factions can also be referenced directly as `@heroes`, `@allies`, `@enemies`, or
`@neutrals`. Direct faction scope includes all current encounter members, including
Zoneless Actors. Lists such as `@[heroes,enemies]` and paths such as
`@heroes.ActorName` use the same scope filtering. Only populated factions appear in
suggestions. Clicking any faction reference—direct, Zone-scoped, or a union—selects
its matching Actors, never its parent Zone. Direct faction text uses its faction
color with the dark-theme accessibility variant. Double-clicking Zoneless members opens
their panel and reveals the first matching Zoneless Actor.
If a direct faction name also names an Actor or Zone, require an explicit choice,
as with other ambiguous root references. Quoting a name denotes a named entity;
accepted suggestions and saved reference choices preserve the intended match.

Each actual Zone/Actor name retains its historical clickable reference identity.
A faction selector belonging to multiple selected Zones uses the same interaction:
hover/focus previews its matching current Actors, and clicking selects all of them,
adapting the active tool through the same selection flow. Double-click additionally
pans to the center of the selected token bounds only when all selected
Actors have canvas placements and their complete bounds fit at the current zoom.
Otherwise leave the viewport unchanged; union selection never changes zoom.
Union membership is derived from saved parent identities; deleted parents cannot
silently select replacement entities with the same name.

Completion preserves manually entered quotes and automatically quotes names containing spaces. Simple names remain unquoted. Selecting an Actor reference does not force a trailing `/`; typing `/` offers its Rollables.

Sent reference spelling, selected identity, and display color are historical snapshots, unaffected by later renaming, recoloring, movement, or deletion. Actor names use faction colors. Zone names use their fill color at full opacity if the fill is visible, otherwise their visible border color, otherwise default message text color. In qualified Actor references, the Zone portion uses the Zone color and the Actor portion uses its faction color. Reference spans are saved with chat independently of encounter undo/redo; older messages are preserved without inventing historical reference colors.
In dark theme, render saved automatic Actor faction colors using lighter matching
hues that meet WCAG AA normal-text contrast (at least 4.5:1) on Log cards. Apply
this to live and stale Actor references without changing their stored color.
Light-theme rendering and Zone reference colors retain their existing behavior.

While keyboard suggestion focus is active, the textarea caret is hidden and all
four arrow keys navigate suggestions. Native text selection stays at its saved
position; typing resumes there with the caret visible. Escape or clicking the
editor returns to text editing. Suggestions show Actor/Zone primary toolbar
icons and the UsersRound group icon for factions; entity type names remain in
accessible labels, with Zone context retained to distinguish duplicate Actors.
The Send button stays inside the textarea wrapper, above the suggestion area.

For a bare `@`, the current Actor is suggested first while initiative is running,
followed by currently selected Actors, then other matches. Without an active
combat Actor, selected Actors lead. Once any reference name characters are
typed, only prefix/substring matching determines order.

With a bare `@` pending at the caret, clicking an Actor, Zone, or Engagement on
the canvas completes the prompt after normal tool selection. The active tool
must permit selecting the clicked type. Actor/Zone picks insert that entity's
reference; an Engagement pick inserts its current participants as an Actor
reference list, extending an existing list without nesting brackets. Picks
retain exact Actor identities even when names duplicate. Ordinary canvas
selection still occurs, then keyboard focus returns to the prompt. Typed
reference fragments and messages without a pending `@` are not replaced.

Roll cards place their total and Apply-button container in one wrapping flex row:
they share a line when space permits and wrap on compact screens. Result trees
omit parentheses enclosing the complete expression, retaining parentheses that
preserve nested arithmetic grouping or function-call notation.


`/rr formula count` repeats one formula independently 1–20 times in one atomic
chat message; the formula may be wrapped in parentheses and contain spaces.
Every result has its own identity, faces, total, and eligible Apply controls.
Invalid formulas or repeat counts keep the draft and publish nothing.

Rolled chat cards show a clockwise Roll again icon immediately left of Delete,
under the same card hover/focus visibility rule. Roll again creates a new message
by resolving the original command and references against the current encounter,
including the current Rollable definition and current Zone/faction membership.
For a Rollable, the source Actor is identified by its saved Actor ID and the
new card uses its current name, even after renaming. Other explicit duplicate-name
choices are reused only while their names still match.
Missing references report an error without modifying the original card. Old
results, pending decisions, and applications remain intact. Roll again respects
writer access and disables duplicate clicks while its request is pending.

Roll totals and Apply controls justify to opposite sides when sharing a row.
When both application types are offered, Damage precedes Healing. The notation
guide uses basic repeating-modifier examples without `~m`; the separate Extra
roll limits section retains its limits and capped-notation examples.

Ordinary numeric sums and success/match counts may offer Apply Healing and
Apply Damage; check results may not. Rollable effects offer only their
configured kind, while None offers neither. Each target starts with the
original result total. Editing one target's amount affects only that target and
application; later applications start from the unchanged roll. `/2` uses
integer division. Applying requires a positive whole number. Reapplying the
same effect to an Actor already affected by it requires confirmation.

Store each application receipt with result ID, target Actor ID, kind, and
amount atomically with the HP change. Derive applied indicators from receipts;
undo and redo restore the receipt and HP together. Application amounts and
receipts remain part of the result's historical record.

The damage/healing application dialog uses wrapping Actor token tiles, ordered
left-to-right within each faction. All token previews use the same display size,
retaining image shape, crop, and mirroring, with the Actor name below. Selected
tiles show a check over the token area rather than a checkbox beside the name.
Actors without configured hit points cannot be selected; their names are muted
and their hover/touch tooltip reads “No hit points configured,” without permanent
helper text. A UsersRound toggle in the dialog's upper-right header controls
faction grouping, enabled by default. Faction names have a faction-colored circle
on the right. Turning grouping off produces the existing alphabetical ordering;
selection and per-Actor amount drafts survive regrouping.

Sidebar headers and footers stay fixed within their dock. Only the nested panel
viewports and designated footer tab strips may scroll; the whole sidebar cannot
scroll past footer controls. Suggestion navigation reveals rows within its own
menu, without scrolling ancestor docks or shifting the footer.

Application tiles reuse the canvas Actor renderer, including faction fill and
artwork/video preferences. Per-Actor amounts stay centered independently of the
edit toggle. Editing places decrement/increment beside a compact three-digit
number field without native spinners, with edit, halve, and double controls
beneath. Previously applied Actors show a RotateCcwClock marker at the tile's
upper left, with “This actor has already applied this effect” hover/touch help.
The distinct applied-target count is centered at the bottom of the roll card.

Hovering or focusing a Rollable reveals its configured check and effect rolls,
separated by a middle dot when a check exists. A non-None effect kind follows
another dot in italics. Touch-hold exposes the same setup as text.

Success/Failure adjudication is headed “Check result” with a prominent centered
check total. The shared check and effect result dialogs have a details switch
between Formula (the rolled formula) and Empirical (the evaluated dice and
terms). Settings → Dice configures the default result details view, initially
Empirical. Switching views only changes the display.
Opening or reopening the dialog focuses the first target's Success button so
Enter can confirm success immediately, including for shared and per-target checks.
Success and its edit control form a joined button group. The effect editor spaces
Back (Undo2), Revert to original (RotateCcw), and Roll (Dices) icon controls across
its footer. Revert is disabled when the draft exactly equals the original formula.


Each Rollable configures Check roll mode: One check for all targets (default),
One check per target, or Ask me. Ask me prompts for the two modes before rolling
only when there are multiple deduplicated targets. Cancel retains the chat draft
and publishes nothing. Zero/one target always uses one check. Rollables without
a check skip this setting. Per-target checks allow at most 20 targets; larger
groups require fewer targets or a shared check.

Shared checks append · Success, · Failure, or · Mixed beside the total after all
decisions resolve. Mixed means target decisions differ. Per-target check cards
identify each saved target and show its individual outcome; pending checks have
no outcome suffix, and no aggregate total is added. The shared-check dialog is
headed Check result with a separate total; independent checks use Check results with each
target's total beside its decision controls. Resolve targets aligns right.
One shared effect roll follows when any target succeeds; only successful targets
are initially selected for application. Roll again uses current definitions and
targets, prompting again when appropriate.
