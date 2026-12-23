// The courier's clothes through everything a player does: no seam comes apart, and no cloth is drawn out like rubber.
// The shipped mesh is skinned here on the processor, on the skeleton the game's own animator poses.
import { readFileSync } from 'node:fs';
import { Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BodyDraw } from '../../game/body-draw';
import { DRAW } from '../../game/hands-logic';
import { HumanAnim } from '../humanAnim';
import { B, buildHumanoid } from '../humanoid';
import { lookFor } from '../looks';
import { buildWeapon } from '../weapons';
import { floats, unpack, view, type FolkFile } from './file';

const read = async (id: string) => {
  const b = readFileSync(`public/people/${id}.bin`);
  return unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
};

/** How far past 1.6 times its own length an edge may go. With both arms straight up the yoke rides up with the
 *  shoulders and its longest edges reach 0.12: looked at from behind and in front, that reads as a cape lifting. */
const STRETCH = 0.125;

/** one mesh ready to be skinned: its points, which of them share a place, and its edges */
function cloth(file: Pick<FolkFile, 'info' | 'data'>, name: string) {
  const p = file.info.pieces[name]!;
  const raw = floats(file.data, p.attributes.position!);
  const size = p.attributes.position!.size;
  const P = Array.from({ length: p.points }, (_, i) => new Vector3(raw[i * size], raw[i * size + 1], raw[i * size + 2]));
  const bones = view(file.data, p.attributes.skinIndex!);
  const weights = floats(file.data, p.attributes.skinWeight!);
  const T = view(file.data, p.index);
  const places = new Map<string, number[]>();
  P.forEach((v, i) => {
    const k = [v.x, v.y, v.z].map((c) => Math.round(c * 1e4)).join();
    places.set(k, [...(places.get(k) ?? []), i]);
  });
  const edges: [number, number, number][] = [];
  const seen = new Set<number>();
  for (let i = 0; i < T.length; i += 3)
    for (const [a, b] of [[0, 1], [1, 2], [2, 0]] as const) {
      const [x, y] = [T[i + a]!, T[i + b]!].sort((m, n) => m - n) as [number, number];
      const key = x * p.points + y;
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push([x, y, P[x]!.distanceTo(P[y]!)]);
    }
  return { P, bones, weights, seams: [...places.values()].filter((g) => g.length > 1), edges };
}

const [file, talk] = [await read('drifter-h'), await read('drifter-h.near')];
const LEVELS = ['near.wear', 'mid.wear', 'far.all'];
const cloths = LEVELS.map((n) => cloth(n.startsWith('near') ? talk : file, n));

/** pose, then skin: how far the worst seam gapes and how far the worst edge is drawn out, metres */
function strain(h: ReturnType<typeof buildHumanoid>) {
  h.root.updateMatrixWorld(true);
  const sk = h.rig.skeleton;
  const M = sk.bones.map((b, i) => new Matrix4().multiplyMatrices(b.matrixWorld, sk.boneInverses[i]!));
  let gape = 0;
  let long = 0;
  let where = '';
  cloths.forEach((c, n) => {
    const v = new Vector3();
    const Q = c.P.map((p, i) => {
      const q = new Vector3();
      for (let k = 0; k < 4; k++) if (c.weights[i * 4 + k]) q.addScaledVector(v.copy(p).applyMatrix4(M[c.bones[i * 4 + k]!]!), c.weights[i * 4 + k]!);
      return q;
    });
    for (const g of c.seams) for (const i of g) gape = Math.max(gape, Q[i]!.distanceTo(Q[g[0]!]!));
    for (const [a, b, rest] of c.edges) {
      const more = Q[a]!.distanceTo(Q[b]!) - rest * 1.6;
      if (more > long) {
        long = more;
        where = `${LEVELS[n]} at ${c.P[a]!.toArray().map((x) => x.toFixed(2)).join(' ')}`;
      }
    }
  });
  return { gape, long, where };
}

function body() {
  const h = buildHumanoid(lookFor('drifter'), 1);
  const a = new HumanAnim(h);
  a.loose = 1;
  a.seed = 0;
  return { h, a };
}
/** run the animator on and take the worst of what it shows */
function through(seconds: number, set: (a: HumanAnim, t: number, h: ReturnType<typeof buildHumanoid>) => void, stride = 3) {
  const { h, a } = body();
  const worst = { gape: 0, long: 0, where: '' };
  for (let f = 0; f < seconds * 30; f++) {
    set(a, f / 30, h);
    a.update(1 / 30);
    if (f % stride) continue;
    const s = strain(h);
    worst.gape = Math.max(worst.gape, s.gape);
    if (s.long > worst.long) Object.assign(worst, { long: s.long, where: s.where });
  }
  return worst;
}

describe("the courier's coat holds together", () => {
  const once = (name: string) => (a: HumanAnim, t: number) => void (t === 0 && a.play(name));
  const moves: [string, number, (a: HumanAnim, t: number, h: ReturnType<typeof buildHumanoid>) => void][] = [
    ['walking', 2, (a, t, h) => ((a.speed = 1.6), h.root.position.set(0, 0, t * 1.6))],
    ['running along the roofs', 2, (a, t, h) => ((a.speed = 6.5), h.root.position.set(0, 0, t * 6.5))],
    ['standing in the wind of the train', 2, (_a, t, h) => h.root.position.set(0, 0, t * 9)],
    ['riding', 2, (a, t, h) => ((a.seated = 1), (a.reins = 1), t === 0 && a.play('ride'), h.root.position.set(0, 0, t * 8))],
    ['climbing', 1.6, once('climb')],
    ['hanging from the wire', 1.6, once('hang')],
    ['vaulting', 1.2, once('vault')],
    ['rolling', 1.2, once('roll')],
    ['falling', 1.2, (a) => ((a.grounded = false), (a.vy = -11))],
    ['going down', 2, once('death_back')],
    // Include the phase that used to pull the yoke furthest (34.4).
    ...Array.from({ length: 20 }, (_, i): typeof moves[number] => [
      'throwing, phase ' + i, 1, (a, t) => {
        if (t === 0) {
          a.seed = i * 4.3;
          a.play('throw');
        }
      },
    ]),
  ];
  it.each(moves)('%s', (name, seconds, set) => {
    const s = through(seconds, set, name.startsWith('throwing') ? 1 : 3);
    if (process.env.COAT) console.log(name.padEnd(34), 'seam', (s.gape * 1000).toFixed(1), 'mm, stretch', (s.long * 1000).toFixed(3), 'mm', s.where);
    expect(s.gape).toBeLessThan(0.004);
    expect(s.long, s.where).toBeLessThan(STRETCH);
    if (name.startsWith('throwing')) expect(s.long, s.where).toBeLessThan(STRETCH - .004);
  });

  it('lies down behind the saddle at a gallop, and does not stand up over the back', () => {
    const { h, a } = body();
    a.seated = 1;
    a.forward = 1;
    a.play('ride');
    let top = -1;
    for (let f = 0; f < 60; f++) {
      h.root.position.set(0, 0, (f / 30) * 13);
      a.update(1 / 30);
      h.root.updateMatrixWorld(true);
      const hips = h.rig.bones[B.hips]!.getWorldPosition(new Vector3()).y;
      // the far end of each tail: 0.35 m below its lower bone
      for (const b of [B.tailL2, B.tailR2]) top = Math.max(top, new Vector3(0, -0.35, 0).applyMatrix4(h.rig.bones[b]!.matrixWorld).y - hips);
    }
    expect(top).toBeLessThan(0.12);
  });

  it('drawing', () => {
    const { h, a } = body();
    const d = new BodyDraw(h, a);
    const gun = buildWeapon('revolvers');
    const worst = { gape: 0, long: 0, where: '' };
    for (let f = 0; f <= DRAW.end; f += 3) {
      d.at(gun, f);
      a.update(1 / 20);
      const s = strain(h);
      worst.gape = Math.max(worst.gape, s.gape);
      if (s.long > worst.long) Object.assign(worst, { long: s.long, where: s.where });
    }
    if (process.env.COAT) console.log('drawing', (worst.gape * 1000).toFixed(1), (worst.long * 1000).toFixed(0), worst.where);
    expect(worst.gape).toBeLessThan(0.004);
    expect(worst.long, worst.where).toBeLessThan(STRETCH);
  });
});
