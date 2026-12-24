import { expect, it } from 'vitest';
import { HITS, STING_IDS, STINGS, under } from './stings';

it('every piece is written, ends after its last hit, and a finish has the air to itself', () => {
  for (const id of STING_IDS) {
    expect(STINGS[id], id).toBeTypeOf('function');
    expect(Math.max(...HITS[id].at), id).toBeLessThan(HITS[id].end);
    expect(under(id)).toBe(id.endsWith('_finish') ? 0 : 0.22);
  }
});
