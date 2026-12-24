// Everybody who can stand in the world has a head, two hands and two feet, each at its bone, and their soles on the ground.
// They are built by the roads the game builds them by: the town's wardrobe (walkers, keepers, passengers, the nine, the
// strangers by the road), the gangs, the named people's own files, and the old bodies that stand in for any of them.
// What is measured is what is drawn: each level's own triangles, on the skeleton that the game's own animator poses.
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { Matrix4, Vector3, type BufferGeometry } from 'three';
import { PEOPLE } from '../game/extras/road';
import { TOWNSFOLK_LOOKS } from '../game/rpg/townlife-logic';
import { BOXES, clothes, COACH } from '../story/passengers';
import { NINE } from '../story/sets/nine';
import { geometry, unpack, type FolkFile } from './folk/file';
import { Foe, Gang, type GangInfo } from './folk/foe';
import { rider } from './folk/rider.node';
import { dressed, type TownWish } from './folk/town';
import { HumanAnim } from './humanAnim';
import { B, buildHumanoid, type Humanoid, type HumanLook } from './humanoid';
import { LOOKS, lookFor } from './looks';

const read = async (name: string) => {
  const b = readFileSync(`public/people/${name}`);
  return unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
};

/** Three corners of a triangle at rest, the same three as posed, and the bone each hangs on most. */
interface Tri { rest: Vector3[]; now: Vector3[]; bone: number[] }

/** the middle of a head at rest, and where from it there must be something, a helm's front at the farthest (never quite along a seam) */
const MIDDLE = new Vector3(0, 1.7, 0.015);
const SIDES: [string, number, number, number, number][] = [
  ['face', 0.02, -0.25, 1, 0.24], ['chin', 0, -0.62, 0.78, 0.2], ['brow', 0, 0.45, 0.9, 0.3], ['left', 1, 0.03, 0.02, 0.3], ['right', -1, 0.03, 0.02, 0.3],
  ['crown', 0, 1, 0, 0.4], ['back', 0, 0, -1, 0.3], ['nape', 0, -0.5, -0.86, 0.3],
];
/** Which bone, how many triangles at the least, how long at the least, how far their middle from the bone at the most (metres). */
const ENDS: [string, number, number, number, number][] = [
  ['head', B.head, 40, 0.15, 0.25], ['left hand', B.handL, 6, 0.06, 0.16], ['right hand', B.handR, 6, 0.06, 0.16], ['left foot', B.footL, 6, 0.12, 0.16], ['right foot', B.footR, 6, 0.12, 0.16],
];
const SOLE = 0.05;

const [e1, e2, h, s, q, d] = Array.from({ length: 6 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
/** does a ray from the middle of the head meet this triangle, no farther than `far`? */
function meets([a, b, c]: Vector3[], far: number): boolean {
  h.crossVectors(d, e2.subVectors(c!, a!));
  const det = e1.subVectors(b!, a!).dot(h);
  if (Math.abs(det) < 1e-12) return false;
  const u = s.subVectors(MIDDLE, a!).dot(h) / det;
  const v = d.dot(q.crossVectors(s, e1)) / det;
  const t = e2.dot(q) / det;
  return u >= 0 && v >= 0 && u + v <= 1 && t > 0.04 && t < far;
}

/** the triangles of some meshes, as they are drawn on this body now */
function posed(body: Humanoid, drawn: [BufferGeometry, number, number][]): Tri[] {
  body.root.updateMatrixWorld(true);
  const sk = body.rig.skeleton;
  const M = sk.bones.map((b, i) => new Matrix4().multiplyMatrices(b.matrixWorld, sk.boneInverses[i]!));
  const v = new Vector3();
  return drawn.flatMap(([g, from, n]) => {
    const P = g.getAttribute('position'), I = g.getAttribute('skinIndex'), W = g.getAttribute('skinWeight');
    const known = new Map<number, [Vector3, Vector3, number]>();
    const corner = (i: number) => {
      const k = g.index ? g.index.getX(i) : i;
      let c = known.get(k);
      if (!c) {
        const rest = new Vector3(P.getX(k), P.getY(k), P.getZ(k)), now = new Vector3();
        let most = 0, bone = -1;
        for (let j = 0; j < 4; j++) {
          const w = W.getComponent(k, j), b = I.getComponent(k, j);
          if (w) now.addScaledVector(v.copy(rest).applyMatrix4(M[b]!), w);
          if (w > most) [most, bone] = [w, b];
        }
        known.set(k, (c = [rest, now, bone]));
      }
      return c;
    };
    return Array.from({ length: Math.floor(n / 3) }, (_, i): Tri => {
      const c = [corner(from + i * 3), corner(from + i * 3 + 1), corner(from + i * 3 + 2)];
      return { rest: c.map((x) => x[0]), now: c.map((x) => x[1]), bone: c.map((x) => x[2]) };
    });
  });
}

/** What is amiss with somebody: '' when they are whole. `ground`: how high it lies under them. */
function amiss(body: Humanoid, tris: Tri[], ground = 0): string {
  const out: string[] = [];
  const near = tris.filter((t) => t.rest[0]!.y > 1.4);
  const gaps = SIDES.filter(([, x, y, z, far]) => (d.set(x, y, z).normalize(), !near.some((t) => meets(t.rest, far)))).map((k) => k[0]);
  if (gaps.length) out.push(`nothing at the ${gaps.join(', ')} of the head`);
  let low = 9;
  for (const [name, bone, least, long, off] of ENDS) {
    const lo = new Vector3(9, 9, 9), hi = new Vector3(-9, -9, -9), mine = tris.filter((t) => t.bone.filter((b) => b === bone).length > 1);
    for (const t of mine) for (const p of t.now) lo.min(p), hi.max(p);
    if (mine.length < least) out.push(`${mine.length ? `only ${mine.length} triangles of a` : 'no'} ${name}`);
    else {
      if (lo.distanceTo(hi) < long) out.push(`${name} shrunk to ${lo.distanceTo(hi).toFixed(3)}`);
      const away = lo.add(hi).multiplyScalar(0.5).distanceTo(body.rig.bones[bone]!.getWorldPosition(new Vector3()));
      if (away > off) out.push(`${name} ${away.toFixed(2)} from its bone`);
      if (name.endsWith('foot')) low = Math.min(low, ...mine.flatMap((t) => t.now.map((p) => p.y)));
    }
  }
  if (low < 9 && Math.abs(low - ground) > SOLE) out.push(`soles ${(low - ground).toFixed(3)} over the ground`);
  return out.join('; ');
}

/** both levels of a body from a pool, whole and in fewer */
const lists = (g: BufferGeometry): [BufferGeometry, number, number][] => (g.userData.cuts as [number, number][]).map(([from, n]) => [g, from, n]);
const SEAT = 0.4725;
/** stand, or sit as they do on the train, till the pose has settled */
function settle(body: Humanoid, sits = false): void {
  const anim = new HumanAnim(body);
  // (the idle sway begins anywhere: the same place each time here, or the answer is a throw of dice)
  anim.seed = 0;
  if (sits) {
    anim.seat = { y: SEAT, z: 0 };
    anim.play('sit_straight');
  }
  for (let i = 0; i < 90; i++) anim.update(1 / 60);
}
function foe(body: Foe, sits = false): string {
  settle(body, sits);
  return [...lists(body.mesh.geometry), ...lists(body.far.geometry)].map((x, i) => [['near', 'half', 'far', 'least'][i], amiss(body, posed(body, [x]))]).filter((x) => x[1]).map((x) => x.join(': ')).join(' | ');
}

let town: Gang, info: GangInfo;
beforeAll(async () => {
  const f = await read('town.gang');
  info = f.info as unknown as GangInfo;
  town = new Gang(info, f.data);
});

/** everybody who is put together from the town's clothes */
const folk: [string, HumanLook, number, TownWish?][] = [
  ...Object.entries(PEOPLE).flatMap(([k, look]) => [60, 67, 74, 81].map((i): [string, HumanLook, number] => [`by the road: ${k}`, look, i])),
  ...Array.from({ length: 80 }, (_, i): [string, HumanLook, number, TownWish] => [`in the street ${i}`, lookFor(TOWNSFOLK_LOOKS[i % TOWNSFOLK_LOOKS.length]!), 401 + i * 23, { vary: true }]),
  ...[...COACH, ...BOXES[0]!, ...BOXES[1]!].map((p, i): [string, HumanLook, number, TownWish] => [`on the train ${i}`, clothes(p), p.lamp, { sits: true }]),
  ...NINE.map((p, i): [string, HumanLook, number] => [`of the nine ${i}`, p.look, 60 + i]),
  ...Object.entries(LOOKS).map(([k, look], i): [string, HumanLook, number] => [k, look as HumanLook, i]),
];

describe('everybody has a head, two hands and two feet, and their soles on the ground', () => {
  it('who wears the town\'s clothes', () => {
    const wrong = folk.flatMap(([who, look, seed, wish]) => {
      const why = foe(new Foe(town, 'town', look, seed, dressed(info, look, seed, wish)), wish?.sits);
      return why ? [`${who}, ${seed}: ${why}`] : [];
    });
    expect(wrong).toEqual([]);
  }, 120_000);

  it('who rides with a gang', async () => {
    const wrong: string[] = [];
    let n = 0;
    for (const file of readdirSync('public/people').filter((f) => f.endsWith('.gang') && f !== 'town.gang')) {
      const f = await read(file);
      const gang = new Gang(f.info as unknown as GangInfo, f.data);
      for (const id of Object.keys(gang.info.foes)) {
        n++;
        const why = foe(new Foe(gang, id, lookFor(id), 5));
        if (why) wrong.push(`${file} ${id}: ${why}`);
      }
    }
    expect(wrong).toEqual([]);
    expect(n).toBeGreaterThan(10);
  }, 120_000);

  it('who has a name and a body of their own', async () => {
    const wrong: string[] = [];
    let n = 0;
    for (const id of readdirSync('public/people').filter((f) => /^[^.]+\.bin$/.test(f)).map((f) => f.slice(0, -4))) {
      const body = await rider(id);
      settle(body);
      // (each level by itself: the far one lies under the others for its shadow, and would hide what they lack)
      for (const file of [await read(`${id}.bin`), await read(`${id}.near.bin`)]) {
        for (const level of new Set(Object.keys(file.info.pieces).map((k) => k.split('.')[0]!))) {
          const drawn = Object.keys(file.info.pieces).filter((k) => k.startsWith(`${level}.`)).map((k) => geometry(file as FolkFile, k)).filter((g) => g.hasAttribute('skinIndex'));
          n++;
          const why = amiss(body, posed(body, drawn.map((g) => [g, 0, g.index!.count])));
          if (why) wrong.push(`${id} ${level}: ${why}`);
        }
      }
    }
    expect(wrong).toEqual([]);
    expect(n).toBeGreaterThan(60);
  }, 120_000);

  it('who has to stand in the old body', () => {
    const wrong = [...Object.entries(LOOKS), ...Object.entries(PEOPLE)].flatMap(([k, look], i) => {
      const body = buildHumanoid(look as HumanLook, i), g = body.mesh.geometry;
      settle(body);
      const why = amiss(body, posed(body, [[g, 0, g.index?.count ?? g.getAttribute('position').count]]));
      return why ? [`${k}: ${why}`] : [];
    });
    expect(wrong).toEqual([]);
  }, 120_000);

  it('and whoever had lost one of them, or hung in the air, would be found', () => {
    const look = PEOPLE.map_seller!, body = new Foe(town, 'town', look, 60, dressed(info, look, 60));
    settle(body);
    const whole = posed(body, [lists(body.mesh.geometry)[0]!]);
    expect(amiss(body, whole)).toBe('');
    for (const [name, bone] of ENDS) expect(amiss(body, whole.filter((t) => !t.bone.includes(bone))), name).toContain(`no ${name}`);
    expect(amiss(body, whole.filter((t) => !t.bone.includes(B.head)))).toContain('nothing at the face');
    expect(amiss(body, whole, -0.08)).toContain('soles 0.0');
  });
});

describe('a bun', () => {
  it('sits in the hair it belongs to, on every head', () => {
    let n = 0;
    for (const key of Object.keys(info.pieces).filter((k) => /\.bun@/.test(k))) {
      const [level, body, part] = key.split('.') as ['mid' | 'far', string, string];
      const face = part.split('@')[1]!;
      const deep = (wears: string, low = 0, high = 9) => {
        const g = town.geometry({ body, wears: [wears] } as never)[level], P = g.getAttribute('position'), [from, many] = (g.userData.cuts as [number, number][])[0]!;
        return Array.from({ length: many }, (_, i) => g.index!.getX(from + i)).filter((k) => P.getY(k) > low && P.getY(k) < high).map((k) => P.getZ(k));
      };
      expect(Math.max(...deep(`bun@${face}`)) - Math.min(...deep(`whole hair@${face}`, 1.7, 1.76)), key).toBeGreaterThan(0.01);
      n++;
    }
    expect(n).toBeGreaterThan(5);
  });
});

it('the novice on her knees shows her face to whoever comes', () => {
  const look = PEOPLE.novice!, body = new Foe(town, 'town', look, 67, dressed(info, look, 67)), anim = new HumanAnim(body);
  anim.play('dazed');
  const down = (pitch: number) => {
    anim.lookPitch = pitch;
    for (let i = 0; i < 120; i++) anim.update(1 / 60);
    body.root.updateMatrixWorld(true);
    return -Math.asin(new Vector3(0, 0, 1).transformDirection(body.rig.bones[B.head]!.matrixWorld).y);
  };
  expect(down(0)).toBeGreaterThan(0.95); // the clip's own: only the crown to be seen
  expect(down(1.25)).toBeLessThan(0.6);
  expect(dressed(info, look, 67).wears.some((w) => w.startsWith('headscarf'))).toBe(true);
});
