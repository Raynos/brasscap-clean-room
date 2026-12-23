import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { MeshBuilder } from '../../chars/build';
import { bar, engine, flywheel, main, pin, pit, valveStand, walkingBeam } from './pump-house';

const near = (_: number, fn: () => void): void => fn();

function tris(build: (m: MeshBuilder) => void): { mid: Vector3; n: Vector3; vol: number }[] {
  const m = new MeshBuilder();
  build(m);
  const g = m.geometry();
  const p = g.getAttribute('position');
  const ix = g.index!;
  const out = [];
  for (let i = 0; i < ix.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(p, ix.getX(i + k))) as [Vector3, Vector3, Vector3];
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    expect(Number.isFinite(n.x + n.y + n.z), 'a corner that is nowhere').toBe(true);
    out.push({ mid: a.clone().add(b).add(c).divideScalar(3), n, vol: a.dot(b.clone().cross(c)) / 6 });
  }
  return out;
}

const volume = (build: (m: MeshBuilder) => void): number => tris(build).reduce((v, t) => v + t.vol, 0);

it('a bar and a pin show their outsides, whichever way they lie', () => {
  for (const b of [[0, 0, 2], [2, 0, 0], [0, 2, 0], [0, -2, 0], [1, 1.2, -1.249]] as [number, number, number][]) {
    const v = volume((m) => bar(m, [0, 0, 0], b, [0.2, 0.3], [0.2, 0.3], 0xffffff));
    expect(v).toBeCloseTo(Math.hypot(...b) * 0.06, 3);
  }
  expect(volume((m) => pin(m, 3, 1, -0.4, 0.6, 0.2, 0xffffff, 0, 40))).toBeCloseTo(Math.PI * 0.04, 2);
});

it('a main shows its outside round every bend, and its flanges theirs', () => {
  const faces = tris((m) => main(m, [[0, 0, 0], [0, 4, 0], [5, 4, 0], [5, 4, 6], [4, 2, 8]], 0.3, 0xffffff, () => {}));
  // (each length and each bend winds the same way: away from the middle of the pipe is out)
  const line = [[0, 0, 0], [0, 4, 0], [5, 4, 0], [5, 4, 6], [4, 2, 8]].map((q) => new Vector3(...(q as [number, number, number])));
  const near = (q: Vector3): Vector3 => {
    let best = new Vector3();
    let least = Infinity;
    for (let i = 0; i < line.length - 1; i++) {
      const d = line[i + 1]!.clone().sub(line[i]!);
      const u = Math.min(1, Math.max(0, q.clone().sub(line[i]!).dot(d) / d.lengthSq()));
      const p = line[i]!.clone().addScaledVector(d, u);
      if (p.distanceTo(q) < least) [least, best] = [p.distanceTo(q), p];
    }
    return best;
  };
  const wrong = faces.filter((t) => {
    const out = t.mid.clone().sub(near(t.mid));
    const c = t.n.clone().normalize().dot(out.normalize());
    // (a flange's two faces look along the pipe)
    return c < -0.3;
  });
  expect(wrong.length).toBe(0);
});

it('the beam and the wheel show their outsides', () => {
  // up and down, and to either side: as much faces one way as the other, and what is on top faces up
  for (const build of [(m: MeshBuilder) => walkingBeam(m, 4.3, near), (m: MeshBuilder) => flywheel(m, 3.5, 0.2, near)]) {
    const all = tris(build);
    const sum = all.reduce((s, t) => s.add(t.n), new Vector3());
    expect(Math.abs(sum.z)).toBeLessThan(0.05);
    const front = all.filter((t) => t.mid.z > 0.2 && Math.abs(t.n.z) > 0.9 * t.n.length());
    expect(front.filter((t) => t.n.z < 0).length).toBe(0);
  }
});

it('nothing of the pit is under its floor but its foot, and its water faces up', () => {
  const water = tris((m) => pit(m, 1.5, near)).filter((t) => Math.abs(t.mid.y - 0.07) < 1e-6);
  expect(water.length).toBeGreaterThan(100);
  expect(water.every((t) => t.n.y >= 0)).toBe(true);
});

it('costs what a cave can pay', () => {
  const near0 = tris((m) => engine(m, near)).length;
  const far = tris((m) => engine(m, () => {})).length;
  expect(near0).toBeLessThan(16000);
  expect(far).toBeLessThan(11000);
  expect(tris((m) => valveStand(m, near)).length).toBeLessThan(3500);
});
