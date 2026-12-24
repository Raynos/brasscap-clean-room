import { expect, it } from 'vitest';
import { GROWN_TALK, numberOf, ownTalk, voiceOfLook } from '../../story/small-talk';
import { getNpc, idleOf } from './npcs';
import { PARTS } from './town-people';
import { STAGES, type Stage } from './town-stages';

it('at the third and fourth stages has six things to say that are somebody’s own, in a voice that is theirs, while they are there', () => {
  for (const stage of [3, 4] as Stage[]) {
    const said = PARTS.filter((p) => stage >= p.from && stage <= p.to).flatMap((p) => {
      const own = ownTalk(p.id, stage);
      return own ? [{ p, ...own }] : [];
    });
    expect(said).toHaveLength(5);
    for (const { p, text } of said) {
      expect(p.child, p.id).toBeUndefined();
      expect(p.place ?? 'street', p.id).toBe('street');
      expect(numberOf(voiceOfLook(p.look), text), `${p.id}: ${text}`).toMatch(/^101\./);
      expect(text.length, text).toBeLessThanOrEqual(56);
    }
    // the sixth is Reed's
    const past = (q: string): boolean => STAGES.some((s) => s.after === q && s.stage <= stage);
    const reed = idleOf(getNpc('tobias')!, past)[0]!;
    expect(numberOf('tobias', reed)).toMatch(/^101\./);
  }
  expect(GROWN_TALK).toHaveLength(12);
  expect(idleOf(getNpc('tobias')!, () => false)).toEqual(getNpc('tobias')!.idle);
});
