// The new people's budgets, read from the files that ship, and the draw: one gun, handed from the hip to the fist.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { buildHumanoid } from '../humanoid';
import { lookFor } from '../looks';
import { B } from '../skeleton';
import { Draw, DRAW } from './draw';
import type { FolkInfo } from './file';

const dir = 'public/people';
const info = (id: string): FolkInfo => {
  const b = readFileSync(`${dir}/${id}.bin`);
  return JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0)).toString('utf8')) as FolkInfo;
};
const tris = (i: FolkInfo, level: string) => Object.entries(i.pieces).filter(([k]) => k.startsWith(level)).reduce((n, [, p]) => n + p.tris, 0);

describe('the people that ship', () => {
  const ids = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.bin')).map((f) => f.slice(0, -4)) : [];

  it('are there', () => expect(ids.length).toBeGreaterThan(0));

  it.each(ids)('%s keeps to its budget at every distance', (id) => {
    const i = info(id);
    // in talk (one at a time): 30,000 for the head with its hair and hat, and a body under it
    expect(tris(i, 'near')).toBeLessThanOrEqual(45000);
    expect(i.pieces['near.flesh']!.tris + i.pieces['near.hair']!.tris).toBeLessThanOrEqual(30500);
    expect(tris(i, 'mid')).toBeLessThanOrEqual(15000);
    expect(tris(i, 'far')).toBeLessThanOrEqual(3500);
    expect(Object.keys(i.pieces).filter((k) => k.startsWith('far'))).toEqual(['far.all']);
  });

  it.each(ids)('%s can blink, speak and close a hand', (id) => {
    const moves = Object.keys(info(id).pieces['near.flesh']!.moves ?? {});
    for (const m of ['blinkL', 'blinkR', 'jaw', 'close', 'smileL', 'browUp', 'gripR']) expect(moves).toContain(m);
  });
});

describe('the draw', () => {
  const who = () => {
    const h = buildHumanoid(lookFor('drifter'), 1);
    h.sockets.hip.position.set(-0.1, 0.005, 0);
    return h;
  };
  const at = (o: { getWorldPosition(v: Vector3): Vector3 }) => o.getWorldPosition(new Vector3());

  it('closes the fist on the gun before the gun leaves the hip', () => {
    const h = who();
    const d = new Draw(h);
    d.pose((DRAW.grab - 0.01) / 60);
    const before = at(d.gun.mesh);
    expect(at(h.sockets.handR).distanceTo(before)).toBeLessThan(0.005);
    d.pose(DRAW.grab / 60);
    expect(at(d.gun.mesh).distanceTo(before)).toBeLessThan(0.005);
  });

  it('never lets the gun jump, there or back', () => {
    const h = who();
    const d = new Draw(h);
    d.pose(0);
    let was = at(d.gun.mesh);
    for (let f = 0.5; f <= DRAW.end; f += 0.5) {
      d.pose(f / 60);
      const now = at(d.gun.mesh);
      expect(now.distanceTo(was), `frame ${f}`).toBeLessThan(0.09);
      was = now;
    }
    expect(d.gun.mesh.parent).toBe(h.sockets.hip);
  });

  it('keeps the boots where they stand and the muzzle level on the target', () => {
    const h = who();
    const d = new Draw(h);
    d.pose(0);
    const feet = [B.footL, B.footR].map((i) => at(h.rig.bones[i]!));
    for (let f = 1; f <= DRAW.end; f++) {
      d.pose(f / 60);
      [B.footL, B.footR].forEach((i, k) => expect(at(h.rig.bones[i]!).distanceTo(feet[k]!)).toBeLessThan(0.01));
    }
    d.pose(DRAW.aimed / 60);
    const muzzle = d.gun.mesh.localToWorld(new Vector3(0, 0, 1)).sub(at(d.gun.mesh));
    expect(Math.abs(muzzle.y)).toBeLessThan(0.05);
    expect(muzzle.z).toBeGreaterThan(0.95);
  });
});
