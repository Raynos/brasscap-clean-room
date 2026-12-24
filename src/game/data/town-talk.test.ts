import { expect, it } from 'vitest';
import { GROWN_TALK, numberOf, ownTalk, voiceOfLook } from '../../story/small-talk';
import { getNpc, idleOf } from './npcs';
import { PARTS } from './town-people';
import { STAGES, type Stage } from './town-stages';

it('at the third and fourth stages has six things to say in town that are somebody’s own, and one in each stronghold, in a voice that is theirs', () => {
  for (const stage of [3, 4] as Stage[]) {
    const said = PARTS.filter((p) => stage >= p.from && stage <= p.to).flatMap((p) => {
      const own = ownTalk(p.id, stage);
      return own ? [{ p, ...own }] : [];
    });
    const where = said.map(({ p }) => p.place ?? 'street');
    expect(where.filter((w) => w === 'street')).toHaveLength(5);
    expect(where.filter((w) => w !== 'street').sort()).toEqual(['houses', 'mission']);
    for (const { p, text } of said) {
      expect(p.child, p.id).toBeUndefined();
      expect(numberOf(voiceOfLook(p.look), text), `${p.id}: ${text}`).toMatch(/^101\./);
      expect(text.length, text).toBeLessThanOrEqual((p.place ?? 'street') === 'street' ? 56 : 70);
    }
    // the sixth is Reed's
    const past = (q: string): boolean => STAGES.some((s) => s.after === q && s.stage <= stage);
    const reed = idleOf(getNpc('tobias')!, past)[0]!;
    expect(numberOf('tobias', reed)).toMatch(/^101\./);
  }
  // (a stronghold is won from the second stage on, or from quest 9, and says so at once)
  for (const id of ['rim-cook', 'gate-keeper']) expect(ownTalk(id, 2)?.text, id).toBeTruthy();
  expect(GROWN_TALK).toHaveLength(14);
  expect(idleOf(getNpc('tobias')!, () => false)).toEqual(getNpc('tobias')!.idle);
});
