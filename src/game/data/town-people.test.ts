import { passesAt } from '../rpg/townlife-logic';
import { describe, expect, it } from 'vitest';
import { STREET_CLIPS } from '../../chars/streetClips';
import { CLIP_NAMES } from '../../chars/humanAnim';
import { LOOKS } from '../../chars/looks';
import { ROSTER } from '../../story/roster';
import { HOMECOMING } from '../../story/sets/marks';
import { PARTS, partsAt, standAt, wayLength } from './town-people';

describe('who has a place in town', () => {
  it.each(['street', 'halt', 'hill'] as const)('has more of them at each stage in the %s', (place) => {
    const n = ([1, 2, 3, 4] as const).map((s) => partsAt(s).filter((p) => (p.place ?? 'street') === place).length);
    for (let i = 1; i < 4; i++) expect(n[i]).toBeGreaterThan(n[i - 1]!);
    // (nine in the street: the first sight of the town is what decides whether one stays)
    expect(n[0]).toBeLessThanOrEqual(place === 'street' ? 9 : 3);
    // (a body is a draw, and one more in the sun's map)
    expect(n[3]).toBeLessThanOrEqual(30);
  });

  it('has two children wait at the well until they come home, and all the others only then', () => {
    expect(PARTS.filter((p) => p.child && p.from < 4).map((p) => [p.id, p.from, p.to])).toEqual([['at-the-well', 1, 3], ['at-the-well-too', 1, 3]]);
  });

  it('sends nobody through somebody who stands', () => {
    const bad: string[] = [];
    for (const n of [1, 2, 3, 4] as const) {
      const all = partsAt(n);
      for (const w of all.filter((p) => p.way)) {
        const way = w.round ? [...w.way!, w.way![0]!] : w.way!;
        for (const s of all.filter((p) => !p.way && !p.dance && (p.place ?? 'street') === (w.place ?? 'street') && Math.abs((p.y ?? 0) - (w.y ?? 0)) < 2)) {
          const near = passesAt(way[0]!, way, 1, s.at);
          // (two bodies of 0.3 m, and a hand between)
          if (near < 0.7) bad.push(`stage ${n}: ${w.id} comes within ${near.toFixed(2)} m of ${s.id}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('puts the knot of life where the town is first seen from, and nobody between the lens and the drifter', () => {
    // (story/scenes.ts `lift`, its last picture: 24 degrees either side of 8 east of north, on a wide screen)
    const lens = { x: 222.6, z: 120.5 };
    const seen = partsAt(1).filter((p) => (p.place ?? 'street') === 'street').filter((p) => {
      const off = Math.atan2(p.at.x - lens.x, lens.z - p.at.z) - 0.14;
      return Math.abs(off) < 0.42 && lens.z - p.at.z < 32;
    });
    expect(seen.map((p) => p.id).sort()).toEqual(['at-the-well', 'at-the-well-too', 'packs', 'packs-too', 'quarrels', 'reads-board']);
    for (const p of seen) for (const s of [p.at, ...(p.way ?? [])]) expect(Math.hypot(s.x - 222.5, s.z - 115.5), p.id).toBeGreaterThan(7);
  });

  it('puts three on the rim over the Houses and two at the gate of the Mission whatever the day, and the rest only while no foe is back', () => {
    const at = (place: string, daily: boolean) => PARTS.filter((p) => p.place === place && !!p.daily === daily);
    expect(at('houses', false)).toHaveLength(3);
    expect(at('mission', false)).toHaveLength(2);
    // (a floor of its own is always inside: where the day's run is)
    for (const p of [...at('houses', true), ...at('mission', true)]) expect(p.y, p.id).toBeDefined();
    for (const p of PARTS.filter((q) => !q.daily)) expect(p.y, p.id).toBeUndefined();
    for (const p of PARTS.filter((q) => q.place === 'houses' || q.place === 'mission')) expect([p.from, p.to], p.id).toEqual([2, 4]);
  });

  it('gives each a body that exists and something it can do', () => {
    expect(new Set(PARTS.map((p) => p.id)).size).toBe(PARTS.length);
    for (const p of PARTS) {
      expect(LOOKS[p.look], p.id).toBeDefined();
      if (p.act) expect(CLIP_NAMES, p.id).toContain(p.act);
      expect(!!p.act || !!p.way || !!p.dance, p.id).toBe(true);
    }
    for (const c of Object.keys(STREET_CLIPS)) expect(CLIP_NAMES).toContain(c);
  });

  it('has some of those the train brought home among them, each once, grown, and under a name from the book', () => {
    const named = PARTS.filter((p) => p.who);
    expect(named.length).toBeGreaterThan(20);
    expect(new Set(named.map((p) => p.who)).size).toBe(named.length);
    for (const p of named) {
      const b = ROSTER.find((r) => r.name === p.who);
      expect(b && !b.dead, p.id).toBeTruthy();
      expect(p.from, p.id).toBe(4);
      expect(p.child, p.id).toBeUndefined();
    }
  });

  it('leaves room round the drifter when they come home, and four metres behind them for the lens', () => {
    const { x, z } = HOMECOMING.you;
    for (const p of partsAt(4).filter((p) => (p.place ?? 'street') === 'street'))
      for (const [dz, r] of [[0, 1.8], [2, 1.8], [4, 1.8]] as const) {
        const d = p.way ? passesAt(p.way[0]!, p.way, 1, { x, z: z + dz }) : Math.hypot(p.at.x - x, p.at.z - z - dz);
        expect(d, `${p.id}, ${dz} m behind`).toBeGreaterThan(r);
      }
  });

  it('never jumps: a way joins up at its ends, and so does a dance', () => {
    for (const p of PARTS) {
      const secs = p.way ? (2 * wayLength(p)) / (p.pace ?? 1.3) + 8 : 20;
      for (let t = 0; t < secs; t += 0.05) {
        const [a, b] = [standAt(p, t), standAt(p, t + 0.05)];
        expect(Math.hypot(b.x - a.x, b.z - a.z), p.id).toBeLessThan(0.05 * (Math.max(a.speed, b.speed) + 0.1) + 1e-6);
      }
    }
  });
});
