import { describe, expect, it } from 'vitest';
import { AFTER_TALK, afterTalk, isSet, JUDGE, judgeRays, PAIR, pairTurn, partAngle, partSwing, passes, RANKS, shotSpot, SWING, topShot, TRIES, worth, type Seen, type Shot } from './director-logic';

const ask = (who: string, shot: Shot, n: number) => ({ who, shot, n });

describe('who has the lens', () => {
  it('ranks scene, death, talk, boss, fight, ride, play', () => {
    expect([...RANKS].reverse()).toEqual(['scene', 'death', 'talk', 'boss', 'fight', 'ride', 'play']);
  });

  it('gives it to the highest rank, and of two alike to the later', () => {
    const a = [ask('horse', { rank: 'ride', arm: 6 }, 3), ask('fight', { rank: 'fight', second: null }, 1), ask('cart', { rank: 'ride', arm: 4 }, 4)];
    expect(topShot(a)?.who).toBe('fight');
    expect(topShot(a, (s) => s.arm !== undefined)?.who).toBe('cart');
    expect(topShot([])).toBeNull();
  });

  it('knows a set shot from an arm', () => {
    expect(isSet({ rank: 'talk', subject: { x: 0, y: 0, z: 0 } })).toBe(true);
    expect(isSet({ rank: 'boss', arm: 8, second: { x: 0, y: 0, z: 0 } })).toBe(false);
  });
});

describe('judging a picture', () => {
  const good: Seen = { built: 0, rock: 0, soon: 0, rockSoon: 0, sight: 1, inside: false };
  it('casts 24 rays, spread the way the screen is', () => {
    expect(judgeRays(true)).toHaveLength(24);
    expect(new Set(judgeRays(true).map((r) => r.x)).size).toBe(JUDGE.short);
    expect(new Set(judgeRays(false).map((r) => r.x)).size).toBe(JUDGE.long);
  });

  it('turns down over 15% near the lens, a hidden face, or a lens in something', () => {
    expect(passes(good)).toBe(true);
    expect(passes({ ...good, built: 3 / 24 })).toBe(true);
    expect(passes({ ...good, built: 4 / 24 })).toBe(false);
    expect(passes({ ...good, built: 2 / 24, rock: 2 / 24 })).toBe(false);
    expect(passes({ ...good, sight: 2 / 3 })).toBe(false);
    expect(passes({ ...good, inside: true })).toBe(false);
    // of two that fail: what can fade is the lesser evil
    expect(worth({ ...good, built: 0.4 })).toBeGreaterThan(worth({ ...good, rock: 0.4 }));
    expect(worth({ ...good, built: 0.4 })).toBeGreaterThan(worth({ ...good, sight: 0 }));
  });

  it('stands where the shot says, and tries the other side', () => {
    const o = { x: 0, y: 0, z: 0 };
    const s = { x: 0, y: 1.5, z: 0 };
    const to = { x: 0, y: 0, z: 3 };
    shotSpot(s, to, 2, 0.1, 0, TRIES[0]!, o);
    expect([o.x, o.y, o.z].map((v) => +v.toFixed(6))).toEqual([0, 1.6, 2]);
    // square on from the side: a two-shot
    shotSpot(s, to, 2, 0, 1, TRIES[0]!, o);
    expect(o.x).toBeCloseTo(2, 6);
    shotSpot(s, to, 2, 0, 1, TRIES[1]!, o);
    expect(o.x).toBeCloseTo(-2, 6);
    shotSpot(s, to, 2, 0, -1, TRIES[0]!, o);
    expect(o.x).toBeCloseTo(-2, 6);
  });
});

describe('a foe is not hidden behind the drifter', () => {
  const need = (arm: number) => (SWING.widths * SWING.body) / arm;
  it('parts the two by one and a half of his widths, wherever the foe is ahead', () => {
    for (const arm of [4.3, 4.6, 8.4])
      for (const dist of [1.6, 2, 3, 6, 12, 15])
        for (let off = -1.4; off <= 1.4; off += 0.05)
          for (const side of [-1, 1] as const) {
            const { swing } = partSwing(off, dist, arm, side);
            expect(Math.abs(swing)).toBeLessThanOrEqual(SWING.most);
            if (Math.abs(swing) === SWING.most) continue; // (as far as it goes)
            expect(Math.abs(partAngle(off - swing, dist, arm)), `foe ${off.toFixed(2)} off at ${dist} m, arm ${arm}`).toBeGreaterThan(need(arm) - 0.01);
          }
  });

  it('leaves the arm alone when he is clear already, or far away', () => {
    expect(partSwing(1.3, 3, 4.3, 1).swing).toBe(0);
    expect(partSwing(0.05, SWING.far + 1, 4.3, 1).swing).toBe(0);
  });

  it('stands at least so far round a big one, near or far, on the side asked for', () => {
    for (const dist of [2, 6, 14, 40])
      for (const side of [-1, 1] as const) {
        const { swing } = partSwing(0, dist, 4.1, side, 0.53);
        expect(swing * side).toBeLessThanOrEqual(-0.53 + 1e-9);
        expect(swing * side).toBeGreaterThanOrEqual(-SWING.most);
      }
  });

  it('holds the side he is on until he is well across', () => {
    expect(partSwing(-0.2, 3, 4.3, 1).side).toBe(1);
    expect(partSwing(-0.5, 3, 4.3, 1).side).toBe(-1);
    expect(partSwing(0.2, 3, 4.3, -1).side).toBe(-1);
  });
});

describe('two in one picture', () => {
  it('puts both inside the frame while they can both be in it', () => {
    for (const half of [0.26, 0.75])
      for (let sep = -2 * half + 0.16; sep <= 2 * half - 0.16; sep += 0.03) {
        const mid = pairTurn(sep, half);
        expect(Math.abs(mid)).toBeLessThanOrEqual(half - PAIR.edge + 1e-9);
        if (Math.abs(sep) < Math.PI * 0.6 - 0.5) expect(Math.abs(sep - mid)).toBeLessThan(half);
      }
  });

  it('lets go of a foe behind the lens, with no jump as they pass round', () => {
    expect(pairTurn(Math.PI, 0.3)).toBeCloseTo(0, 9);
    expect(pairTurn(-Math.PI, 0.3)).toBeCloseTo(0, 9);
    let was = pairTurn(0, 0.3);
    for (let a = 0; a < Math.PI; a += 0.01) {
      const t = pairTurn(a, 0.3);
      expect(Math.abs(t - was)).toBeLessThan(0.02);
      was = t;
    }
  });
});

describe('the walking view after a talk', () => {
  const off = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  it('is his own as it was, with the one he spoke with ahead in it', () => {
    for (const d of [-1.1, -0.3, 0, 0.8]) expect(afterTalk(2 + d, 2)).toBe(2 + d);
  });
  it('and else over his shoulder, never from behind the one he spoke with', () => {
    for (let yaw = -Math.PI; yaw < Math.PI; yaw += 0.1)
      for (const to of [-3, -1, 0.5, 3]) {
        const at = afterTalk(yaw, to);
        expect(off(at, to)).toBeLessThanOrEqual(AFTER_TALK.most + 1e-9);
        // (on the side it was)
        if (off(yaw, to) > AFTER_TALK.most && off(yaw, to) < 3) expect(off(at, yaw)).toBeLessThan(off(to, yaw));
      }
  });
});
