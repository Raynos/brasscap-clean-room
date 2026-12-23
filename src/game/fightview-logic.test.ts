import { describe, expect, it } from 'vitest';
import { partAngle, partSwing, SWING } from './director-logic';
import { FOE, foeAlpha } from './fightview-logic';

describe('a foe at his back', () => {
  it('is swung clear of him and of the lens, not looked through', () => {
    for (const arm of [2.5, 4.3, 6])
      for (const dist of [0.8, 1.5, 2.5, 3.5])
        for (let off = Math.PI - 0.5; off < Math.PI + 0.3; off += 0.05)
          for (const side of [1, -1] as const) {
            const a = Math.atan2(Math.sin(off * side), Math.cos(off * side));
            const { swing } = partSwing(a, dist, arm, side);
            if (Math.abs(swing) >= SWING.most - 1e-9) continue; // (as far as it goes)
            const now = a - swing;
            const lens = Math.sqrt(arm * arm + dist * dist + 2 * arm * dist * Math.cos(now));
            expect(lens, `${dist} m behind, arm ${arm}`).toBeGreaterThan(Math.min(SWING.clear, arm) - 0.05);
            expect(Math.abs(partAngle(Math.abs(Math.atan2(Math.sin(now), Math.cos(now))), dist, arm)), `${dist} m behind, arm ${arm}`).toBeGreaterThan((SWING.body * 0.5) / lens);
          }
  });

  it('stays on the side he is held on when he steps across the line', () => {
    expect(partSwing(Math.PI - 0.05, 1.5, 4.3, 1).side).toBe(1);
    expect(partSwing(-Math.PI + 0.1, 1.5, 4.3, 1).side).toBe(1);
    expect(partSwing(-Math.PI + 0.6, 1.5, 4.3, 1).side).toBe(-1);
    // (and no jump as he does)
    const a = partSwing(Math.PI - 0.01, 1.5, 4.3, 1).swing;
    const b = partSwing(-Math.PI + 0.01, 1.5, 4.3, 1).swing;
    expect(Math.abs(a - b)).toBeLessThan(0.05);
  });

  it('is nobody\'s trouble behind the lens', () => {
    expect(partSwing(Math.PI, 8, 4.3, 1).swing).toBe(0);
  });

  it('never goes to a ghost, but for one against the lens', () => {
    expect(foeAlpha(FOE.whole)).toBe(1);
    expect(foeAlpha(2)).toBe(1);
    expect(foeAlpha(0.1)).toBe(0);
  });
});
