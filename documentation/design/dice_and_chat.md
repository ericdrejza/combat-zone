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
kind (None, Damage, or Healing), and optional link to an assigned Actor audio group
and specific cue. Check roll mode is disabled when the check formula is empty.
Rollables are edited in Status; saving definitions and order is one history
action. None is a general roll and never offers HP application.

Launch with `@Actor/Rollable`; targets may follow `->`, as a target list, or
with quoted names, for example `@"Goblin Chief"/"Heavy Strike" ->
[@"Town Guard", @Scout]`. Resolve Actor and Rollable references to stable IDs
and retain display-name snapshots. A launch snapshots the Rollable definition,
so later editing or deletion does not change pending formulas or historical
results. A deleted target cannot receive HP changes.

Play a linked Actor audio group once at launch. The Audio cue selector defaults
to Random, retaining the group’s existing shuffle and eligible non-repeating
effect playback. Choosing a specific effect plays only that cue once, even if
it is configured to repeat. Resolution, refresh, and undo/redo never replay it.
Deleting the group, moving it outside Actor groups, or deleting the selected cue
clears the sound group and cue links atomically. Moving the selected cue follows
it to the destination group when that group is assigned to the Actor; otherwise
clear the sound links. Unassigning a group preserves existing Rollable links until
the Rollable is edited. Launches skip unassigned groups. The Rollable editor
warns about the unassigned group and offers an immediate undoable assignment
to repair the link; saving an edited Rollable with an unrepaired link clears it.
A Rollable with no check resolves its effect
immediately. A check launches once and then offers Success/Failure resolution.
If the resolution dialog is dismissed, retain a durable pending result with
Resolve controls. Reopening resumes that result and never rerolls the original
check. An edited effect formula applies only to the chosen target in that
invocation and does not change the saved Rollable definition. When the Log is
hidden, Status-launched checks resolve in a main-window host; pending results can also resume from chat
cards. Successful checks and Rollables without a check open an Effect result
dialog after the effect is rolled. Failed checks close without an effect result.
The final dialog shows the effect total, result details, and header Reroll control.
Below the Check and Effect result headings, the captured Rollable name aligns
left and a common formula aligns right. A long formula moves to its own row.
The evaluated dice appear beneath the total in single-result dialogs. Single-target
Check and Effect results share the centered Actor preview, total, dice spacing,
and footer divider. A single Check has Defer on the left and Failure, Success,
and the effect formula editor on the right.
Every effect offers Defer. Damage and healing effects also offer a split Apply
action below a muted divider. The main button immediately applies the rolled
amounts to eligible unapplied targets, respecting HP limits and validation. The
Pencil button opens the target and amount editor. If no eligible targets are
preselected or an amount requires editing, the main button also opens that editor.
Quick application opens the Apply dialog directly in its confirmation state. Defer and Escape retain the rolled effect in the Log for later
application. Back (Undo2) in its header returns to
the effect result, positioned immediately left of Group by faction. Defer in
the lower-left footer closes the roll flow and retains the unapplied result,
opposite Apply. The header Reroll control replaces only the
effect roll using its actual formula, including one-use edits, and is unavailable
once the result has an HP application in the current encounter or its undo/redo
history.

An Effect result reached from a Check result also offers the Undo2 icon with
the tooltip “Return to check result.” Returning reopens the existing check for
editing and preserves its rolls, previous decisions, and rolled effect. While
the check is pending again, the existing effect cannot be applied. Confirming
at least one Success reuses its applicable effect unless the user edits its
formula. Confirming all Failures discards the unapplied effects. The header Return to check result control is
unavailable while a roll is in progress, in read-only mode, or when an effect application
exists in the current encounter or its undo/redo history.

### Chat completion and references

Shift+@ outside an input or dialog opens the configured Log and focuses its
message draft. Closed panels, inactive tabs, and the compact drawer open without
changing the Settings visibility preference. A Log disabled in Settings stays
hidden. The shortcut appends a bare @, or the reference to a single selected
Actor, Zone, or Engagement, preserving existing draft text. The shortcut does
not create encounter history entries.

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

Chat suggests `/r` and `/roll`, actor/zone references, actor Rollables after `/`, and zone-specific references after `.`. Case-insensitive prefix matches rank ahead of substring matches. The menu appears above the composer with ranked suggestions flowing left to right within each row and wrapping upward from the bottom row, closest to the draft. Up and Right move toward lower-ranked suggestions, while Down and Left move toward the highest-ranked suggestion. Tab, Enter, or Space accepts the focused suggestion without sending. Escape dismisses suggestions. Keyboard focus and pointer hover use the same faction-colored Actor outline pulse; zone/faction suggestions preview their member Actors. Reduced-motion preferences still apply.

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
The suggestion list is an absolutely positioned, scrollable overlay above the
draft and does not consume Log panel space.
Suggestions and inline completion are visible only while the draft or its
suggestion options own focus. Leaving that focus boundary dismisses the visible
suggestions and their canvas preview while preserving the draft text.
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

Completion preserves manually entered quotes and automatically quotes names containing spaces or reference syntax separators. Simple names remain unquoted. Selecting an Actor reference does not force a trailing `/`; typing `/` offers its Rollables.

Sent reference spelling, selected identity, and display color are historical snapshots, unaffected by later renaming, recoloring, movement, or deletion. Actor names use faction colors. Zone names use their fill color at full opacity if the fill is visible, otherwise their visible border color, otherwise default message text color. In qualified Actor references, the Zone portion uses the Zone color and the Actor portion uses its faction color. Reference spans are saved with chat independently of encounter undo/redo; older messages are preserved without inventing historical reference colors.

System log messages use `@` references with the same quoting, colors, and
interactions for the Actor and Zone names they report, including validation
warnings and history entries. Audit entries describe the action in user-facing
terms. Roll applications name the source Actor when available and state the
damage or healing amount for each affected Actor.
Their reference spans preserve the logged entity's identity, spelling, and color
for the current log session. They support selection, navigation, previews, stale
reference warnings, and completion of unfinished draft mentions.
In dark theme, render saved automatic Actor faction colors using lighter matching
hues that meet WCAG AA normal-text contrast (at least 4.5:1) on Log cards. Apply
this to live and stale Actor references without changing their stored color.
Light-theme rendering and Zone reference colors retain their existing behavior.

Resolved references in a message draft use the same live Actor, Zone, and faction
colors, pointer cursor, hover/focus preview, click selection, and double-click
navigation as sent references. Incomplete or ambiguous names remain editable
plain text until resolved. The native message field retains its keyboard editing,
selection, and inline completion behavior.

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

A single click on a named Actor or Zone reference in a sent message or the
current draft also completes an unfinished reference at the draft caret,
including a bare @ or partial name. The clicked identity is retained even with
duplicate names, surrounding text and valid scope are preserved, and focus
returns to the draft. Complete references are left intact. Faction clicks
continue to select their matching Actors without completing the draft.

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
applicable result total. Editing one target's amount affects only that target and
application; later applications start from the saved roll. When the amount has
no manual edits, a RefreshCw button rerolls its formula for that target and saves
the new result on the original Log card. The new result becomes that target's
starting amount and the other targets retain their own results. An assignment
reroll remains available after application. A superseded assignment with an
application in the current encounter or undo/redo history remains on the Log
card as a previous result, retaining its receipt and original roll. The newest
assignment is used for future applications.
`/2` uses integer division. Application amounts are nonnegative whole numbers.
Clamp negative amounts to zero, including original roll totals and edited amounts.
Zero is a valid application and retains a receipt without changing HP. Reapplying
the same effect to an Actor already affected by it requires confirmation. Resolved
Rollable effects with explicit targets show Resolve effect or Resolve effects
at the bottom of the Log card while any eligible successful target has no
receipt for its current effect result. The label reflects the number of
outstanding rolled effects. The button reopens the Effect result dialog,
and the Pencil button opens the application dialog with only unapplied targets
preselected. Quick Apply uses those same targets and their saved amounts.
The button disappears after all eligible targets have applied the effect.
Pending checks offer Resolve check or Resolve checks according to the number
of check rolls. Untargeted effects retain the existing
per-result application controls.

Store each application receipt with result ID, target Actor ID, kind, and
amount atomically with the HP change. Derive applied indicators from receipts;
undo and redo restore the receipt and HP together. Application amounts and
receipts remain part of the result's historical record. Applying at an HP limit
records a receipt even when the bounded HP value remains the same.

The damage/healing application dialog uses wrapping Actor token tiles, ordered
left-to-right within each faction. All token previews use the same display size,
retaining image shape, crop, and mirroring, with the Actor name below. Selected
tiles show a check over the token area. A Locate icon button in each tile’s
upper-left corner appears on hover or keyboard focus and remains available on touch.
It temporarily hides the dialog and locates that Actor. A click or non-zoom key
restores the same dialog with its selection and amount drafts intact.
Actors without configured hit points cannot be selected; their names are muted
and their hover/touch tooltip reads “No hit points configured,” without permanent
helper text. A UsersRound toggle in the dialog's upper-right header controls
faction grouping, enabled by default. Faction names have a faction-colored circle
on the right. Turning grouping off produces the existing alphabetical ordering;
selection and per-Actor amount drafts survive regrouping. A targeted roll lists
only its applicable targets, or its successful targets when a check was required.
An untargeted roll offers all Actors with the existing selection rules. The
Back (Undo2) button sits immediately left of Group by faction and returns to
the effect result or closes the application dialog when opened from the Log.
Defer sits at the left end of the footer, opposite Apply, and closes the roll
flow with the result retained in the Log. Actor tiles show configured current and
maximum HP in a health bar, using the mapped resource color or the default health
red. Quick and custom applications show only affected Actors in the confirmation
with Damage applied or Healing applied in place of Defer. After the tiles mount,
health bars slide smoothly at a constant proportional rate from their captured
previous values to the committed values, taking longer for larger changes,
in tile order (left-to-right, top-to-bottom), scrolling the tile list as needed.
The active tile has a red damage or green healing highlight. Each Actor's
animation and associated damage/status audio finish before the next begins.
The focused Skip button completes all remaining health bars and skips future sounds
while the current sound finishes. When the sequence finishes, Skip becomes Close.
Applications with no animation or sound to play immediately show Close.

Sidebar headers and footers stay fixed within their dock. Only the nested panel
viewports and designated footer tab strips may scroll; the whole sidebar cannot
scroll past footer controls. Suggestion navigation reveals rows within its own
menu, without scrolling ancestor docks or shifting the footer.

Application tiles reuse the canvas Actor renderer, including faction fill and
artwork/video preferences. Per-Actor amounts stay centered independently of the
edit toggle. Place the pencil to the left of the amount, and a RotateCcw control
to the right whenever the draft differs from the saved target result total. Revert
restores only that Actor's amount and changes to RefreshCw when the saved total
is restored. Editing uses a compact number field without native spinners, with
decrement, halve, double, and increment controls beneath it. Decrement and increment
use the shared hold-to-repeat behavior; halve and double act once per click.
Previously applied Actors show a RotateCcwClock marker at the tile's
upper left, with “This actor has already applied this effect” hover/touch help.
The distinct applied-target count is centered at the bottom of the roll card.

Hovering or focusing a Rollable reveals its configured check and effect rolls,
separated by a middle dot when a check exists. A non-None effect kind follows
another dot in italics. Touch-hold exposes the same setup as text.

Success/Failure adjudication is headed “Check result” with a prominent centered
check total. The saved formula sits below the header, and the evaluated dice
and terms appear beneath the total. Each Log roll section has a muted Check or Effect label when
applicable. In the empirical view and Log cards, hovering or focusing an individual
eligible die shows a RefreshCw icon with “Click to reroll” help. Activating it
re-evaluates the saved formula rules with a new face, preserving unrelated
physical draws wherever possible. Superseded faces remain adjacent to the active
die with muted color and a diagonal strike. Die faces remain in their original
chronological order. Selecting a previous face activates it in its original
position and mutes the formerly active face in place. A fresh reroll appends a face.
Pools with dice-dependent
counts or sizes and their parameter dice do not support individual rerolls or
face restoration. Independent dice in the same formula remain eligible.
Individual Effect rerolls retain prior applications and their original HP amounts,
using a stable result ID and a new revision. Rerolls and face restoration on a
completed check reopen adjudication. Shared checks clear their decisions, and
independent checks clear only the affected target's decision. Unchanged applicable
effects may be reused. Superseded effects with an application, including its
undo/redo history, remain as previous effect records and cannot be applied directly.
Persist draw identities and prior faces so they survive sorting, modifiers and
reloads. Older results are replayed when their saved faces reproduce the original
evaluated result exactly.
Opening or reopening the dialog focuses the first target's Success button so
Enter can confirm success immediately, including for shared and per-target checks.
Success and its edit control form a joined button group. The effect editor spaces
Back (Undo2), Revert to original (RotateCcw), and Roll (Dices) icon controls across
its footer. Revert is disabled when the draft exactly equals the original formula.
For multiple targets, the Roll control is labeled Save modified effect roll. It
commits Success for that target and returns to the check results without rolling
until all targets are adjudicated. Saved modifications survive dismissal and
reopening. A committed Failure has a red outline and a committed Success has a
green outline. The focused uncommitted choice has a slow pulsing white outline,
which remains static when animations are disabled. If Success uses a modified
formula, show the formula in muted text prefixed with an asterisk to the left of
the Success group and outline the entire group in green. Enter or Space on
Success or Failure moves focus to the same decision in the next target row.
Committing the last outstanding decision by keyboard focuses the resolve button.
Left and Right arrows move between controls in the current row. Targeted check
dialogs separate the result and target controls with space and a muted divider.
Their footer places Defer and Defer and roll again at the left for both newly
launched and reopened checks. Both actions retain the pending result and
decisions.
Dice-roll dialogs, including mode choices, the check and effect result steps,
the effect editor, application, and application confirmation, remain open when
their backdrop is clicked. Escape retains its keyboard dismissal behavior.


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
target's name, centered token preview, and right-aligned evaluated dice in separate
columns in the top grid row. The outer columns have equal widths, expanding the
dialog for longer names or dice expressions. Each total sits between Failure
and Success in a separate grid row. Check and Effect result dialogs display
a larger canvas token preview to the right of each target name, including
shared results. Hovering a token replaces the pointer with the Lucide Locate icon and clicking it hides
the result dialog temporarily. Center the canvas on the Actor and dim the
canvas around their uncovered token, with a pulsing glowing outline that
respects reduced-motion preferences. The canvas status badge explains that a
click or non-zoom key stops locating and restores the original dialog and focus.
Configured zoom shortcuts and Ctrl+wheel remain available during Locate.
Unplaced Actors are revealed in the Zoneless Actors panel instead. Locating
leaves the roll, selection and encounter history intact. A removed Actor retains
its saved target name. Resolve effect aligns right and is
labeled Resolve effects when multiple separate effect rolls are planned.
Effect roll mode independently offers One effect for all targets (default), One
effect per target, or Ask me. Ask me prompts before launching with multiple
targets. Zero/one target uses one effect. Independent effects support at most
20 targets. Shared mode rolls once for successful targets using the configured
formula. A target with an edited formula receives a separate effect. Per-target
mode rolls once for each successful target, using that target's formula. Without
a check, all referenced targets receive effects. Targeted application lists and
initially selects only targets with an applicable rolled effect. Multi-result
dialogs center a common formula above the first target divider. Multi-target Effect
results align the name, token preview, centered evaluated dice and total in consistent grid columns
across targets. Check and Effect result dialogs widen to accommodate evaluated dice expressions
up to twice their initial width or the available viewport width. If an expression
still cannot fit alongside the target name and preview, it occupies a separate
centered row beneath them, with the token preview at the upper right. Effect formulas
are centered without a leading icon, and evaluated dice wrap into centered rows
when needed. Roll again uses current
definitions and targets, prompting again when appropriate.
