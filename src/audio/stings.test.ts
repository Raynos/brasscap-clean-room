import { expect, it } from 'vitest';
import { ENDING_PACK, PIECES } from '../game/audiobridge';
import BANK from './bank.json';
import { HITS, HOLD_BAR, HOLD_BARS, STING_IDS, STINGS, under } from './stings';

it('every piece is written, ends after its last hit, and a finish has the air to itself', () => {
  for (const id of STING_IDS) {
    expect(STINGS[id], id).toBeTypeOf('function');
    expect(Math.max(...HITS[id].at), id).toBeLessThan(HITS[id].end);
    expect(under(id)).toBe(id.endsWith('_finish') || id === 'ending_sight' ? 0 : 0.22);
  }
});

it('every piece is recorded too, as long as the one in code, in a pack that is fetched for its fight', () => {
  const packs = BANK.packs as unknown as Record<string, { clips: Record<string, [number, number][]> }>;
  const fetched = new Set([...Object.values(PIECES), ENDING_PACK]);
  for (const id of STING_IDS) {
    const pack = Object.keys(packs).find((k) => packs[k]!.clips[id]);
    expect(pack && fetched.has(pack), id).toBe(true);
    expect(packs[pack!]!.clips[id]![0]![1], id).toBeCloseTo(HITS[id].end, 0);
  }
  expect(packs.boss_hold!.clips.hold![0]![1]).toBeGreaterThanOrEqual(HOLD_BAR * HOLD_BARS + 0.03);
});
