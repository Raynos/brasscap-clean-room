// What is sown at a spot depends on that spot (scatter.ts `spot`): a new keep-out moves nothing on the far side of the
// country. It did, when every layer drew from one stream: a boulder rolled across the way out of the Needles camp
// because a keep-out was added somewhere else. On a made-up land, so it needs no bake.
import { describe, expect, it, vi } from 'vitest';
import { MeshBuilder } from '../chars/build';
import type { Dresser } from './dress';
import { RIVER_Y } from './layout';
import type { KeepOut } from './scatter';

vi.mock('../chars/creaturesHerd', () => ({ dressHerd: () => {} }));

/** Two mesas and a canyon between them with a river down its middle; one ledge 5.4 m wide along the west wall. */
const land = (x: number, z: number): number => {
  const roll = 1.5 * Math.sin(x / 31) * Math.cos(z / 43);
  const ramp = (a: number, b: number, v: number): number => Math.max(0, Math.min(1, (v - a) / (b - a)));
  const mid = Math.abs(x - 250 - 20 * Math.sin(z / 90));
  if (mid < 9) return RIVER_Y - 1;
  if (mid > 84 && mid < 89.4 && x < 250) return 130;
  return RIVER_Y + 1 + 6 * ramp(9, 30, mid) + (250 - RIVER_Y - 7) * ramp(70, 100, mid) + roll;
};

interface Sown {
  what: string;
  x: number;
  z: number;
}

async function sow(keep: KeepOut[]): Promise<{ all: Sown[]; solid: Sown[]; hung: Sown[] }> {
  const { scatterNature } = await import('./scatter');
  const all: Sown[] = [];
  const solid: Sown[] = [];
  /** Stones with half their foot or more over nothing. */
  const hung: Sown[] = [];
  const at = (kind: string, x: number, z: number, ...n: number[]): Sown => ({ what: [kind, x, z, ...n].map((v) => (typeof v === 'number' ? v.toFixed(4) : v)).join(' '), x, z });
  const d = {
    ground: { heightAt: land },
    put: (kind: string, x: number, y: number, z: number, yaw: number, s: number) => all.push(at(kind, x, z, y, yaw, s)),
    place: (x: number, z: number, yaw: number, fn: (m: MeshBuilder, y: number) => void, y = 0) => {
      const m = new MeshBuilder();
      fn(m, y);
      const s = at('built', x, z, y, yaw, m.pos.length, m.pos[0] ?? 0, m.pos[m.pos.length - 1] ?? 0);
      all.push(s);
      // (a loose rock by its grain, build.ts)
      if (m.count && m.grn[0] === -127) {
        const ys = m.pos.filter((_, i) => i % 3 === 1);
        const lo = Math.min(...ys);
        const foot = ys.flatMap((v, i) => (v < lo + (Math.max(...ys) - lo) * 0.3 ? [i * 3] : []));
        const [c, sn] = [Math.cos(yaw), Math.sin(yaw)];
        const air = foot.filter((i) => y + m.pos[i + 1]! > land(x + m.pos[i]! * c + m.pos[i + 2]! * sn, z - m.pos[i]! * sn + m.pos[i + 2]! * c) + 0.5);
        if (air.length >= foot.length / 2) hung.push(s);
      }
    },
    post: (x: number, y: number, z: number, r: number, h: number) => {
      const s = at('post', x, z, y, r, h);
      all.push(s);
      solid.push(s);
    },
    // (a big rock's own shape: ring points and corners, about its foot)
    hull: (x: number, z: number, yaw: number, y: number, pts: readonly (readonly number[])[]) => {
      const s = at('hull', x, z, yaw, y, ...pts.flat());
      all.push(s);
      solid.push(s);
    },
  };
  scatterNature(d as unknown as Dresser, keep);
  return { all, solid, hung };
}

describe('the sowing', () => {
  const NEW: KeepOut = { x: 90, z: 80, r: 14 };

  it('is the same every time, and a keep-out changes only what lies near it', async () => {
    const a = await sow([]);
    const again = await sow([]);
    expect(again.all.map((s) => s.what)).toEqual(a.all.map((s) => s.what));
    expect(a.all.length).toBeGreaterThan(20_000);
    expect(a.solid.length).toBeGreaterThan(200);

    const b = await sow([NEW]);
    const was = new Set(a.all.map((s) => s.what));
    const is = new Set(b.all.map((s) => s.what));
    const moved = [...a.all.filter((s) => !is.has(s.what)), ...b.all.filter((s) => !was.has(s.what))];
    expect(moved.length).toBeGreaterThan(0);
    const far = moved.filter((s) => Math.hypot(s.x - NEW.x, s.z - NEW.z) > 60);
    expect(far.map((s) => s.what)).toEqual([]);
  }, 120_000);

  it('hangs no stone in the air on the lip of a drop, but for a boulder one can stand on', async () => {
    const { hung, solid } = await sow([]);
    const loose = hung.filter((s) => !solid.some((b) => Math.hypot(b.x - s.x, b.z - s.z) < 0.01));
    expect(loose.map((s) => s.what)).toEqual([]);
  }, 120_000);

  it('sets nothing solid on a path less than six metres wide', async () => {
    const { solid } = await sow([]);
    const onLedge = solid.filter((s) => s.x < 250 && Math.abs(land(s.x, s.z) - 130) < 0.01);
    expect(onLedge.map((s) => s.what)).toEqual([]);
  }, 120_000);
});
