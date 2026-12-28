import { expect, it } from "vitest";
import { ACTOR_LAYOUT_GROUP_COLORS } from "@entities/actor/actorVisuals";
import { actorReferenceColor, rollTargetReferenceColor } from "@ui/dice/actorReferenceColor";
import { getHexLuminance } from "@ui/canvas/canvasLuminance";
import { resolveInvocation } from "@core/dice/resolveInvocation";
import { snapshotReferences } from "@core/dice/referenceSnapshots";
import { scopedReferenceEncounter } from "@tests/core/dice/fixtures";

it.each(Object.entries(ACTOR_LAYOUT_GROUP_COLORS))('meets AA normal-text contrast for %s references on the dark Log card', (_group, { fill }) => {
  const background = getHexLuminance('#343438');
  const foreground = getHexLuminance(actorReferenceColor(fill, 'dark')!);
  const contrast = (Math.max(background, foreground) + .05) / (Math.min(background, foreground) + .05);
  expect(contrast).toBeGreaterThanOrEqual(4.5);
});
it('preserves saved colors, light-theme colors, and unrecognized historical colors', () => {
  for (const { fill } of Object.values(ACTOR_LAYOUT_GROUP_COLORS)) expect(actorReferenceColor(fill, 'light')).toBe(fill);
  expect(actorReferenceColor('#123456', 'dark')).toBe('#123456');
  expect(actorReferenceColor(null, 'dark')).toBeNull();
});

it.each(['@enemies', '@Zone1.enemies', '[@heroes, @enemies]', '@Zone1', '@[Guard,Scout]'])(
  'uses each resolved target’s faction color for %s', targets => {
    const state = scopedReferenceEncounter();
    const message = '@"Goblin Chief"/Slash -> ' + targets;
    const invocation = resolveInvocation(state, message);
    const references = snapshotReferences(state, message);
    expect(invocation.targets.some(target => target.id === 'b')).toBe(true);
    for (const { id } of invocation.targets) {
      const group = state.actors.byId[id].layoutGroup;
      expect(rollTargetReferenceColor(id, references, group)).toBe(ACTOR_LAYOUT_GROUP_COLORS[group].fill);
    }
  }
);

it('prefers the saved Actor color after reassignment or deletion', () => {
  const state = scopedReferenceEncounter();
  const references = snapshotReferences(state, '@Guard');
  expect(rollTargetReferenceColor('b', references, 'ally')).toBe(ACTOR_LAYOUT_GROUP_COLORS.enemy.fill);
  expect(rollTargetReferenceColor('b', references, undefined)).toBe(ACTOR_LAYOUT_GROUP_COLORS.enemy.fill);
  expect(rollTargetReferenceColor('b', [], undefined)).toBeNull();
});
