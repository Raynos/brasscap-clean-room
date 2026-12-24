// Everybody who can be brought has a whole head, whichever road their body is built by: the named people's files, the gangs,
// the town's wardrobe, and the old bodies that stand in. Rays go in from outside and must meet a head.
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { Vector3, type BufferGeometry } from 'three';
import { TOWNSFOLK_LOOKS } from '../../game/rpg/townlife-logic';
import { PEOPLE } from '../../game/extras/road';
import { BOXES, clothes, COACH } from '../../story/passengers';
import { NINE } from '../../story/sets/nine';
import { HumanAnim } from '../humanAnim';
import { B, buildHumanoid, type HumanLook } from '../humanoid';
import { LOOKS, lookFor } from '../looks';
import { floats, unpack, view, type FolkFile } from './file';
import { Foe, Gang, type GangInfo } from './foe';
import { dressed, type TownWish } from './town';

const read = async (name: string) => {
  const b = readFileSync(`public/people/${name}`);
  return unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
};

/** the middle of a head at rest, and where from it there must be something, a helm's front at the farthest (never quite along a seam) */
const MIDDLE = new Vector3(0, 1.7, 0.015);
const SIDES: [string, number, number, number, number][] = [
  ['face', 0.02, -0.25, 1, 0.24], ['chin', 0, -0.62, 0.78, 0.2], ['brow', 0, 0.45, 0.9, 0.3], ['left', 1, 0.03, 0.02, 0.3], ['right', -1, 0.03, 0.02, 0.3],
  ['crown', 0, 1, 0, 0.4], ['back', 0, 0, -1, 0.3], ['nape', 0, -0.5, -0.86, 0.3],
];

/** the sides of the head where a list of triangles has nothing */
function bare(P: ArrayLike<number>, size: number, T: ArrayLike<number>, from = 0, n = T.length): string {
  const near: number[] = [];
  for (let i = from; i < from + n; i += 3) if (P[T[i]! * size + 1]! > 1.4) near.push(i);
  const [a, b, c, e, f, h, s, q, d] = Array.from({ length: 9 }, () => new Vector3());
  const at = (v: Vector3, k: number) => v.set(P[k * size]!, P[k * size + 1]!, P[k * size + 2]!);
  return SIDES.filter(([, x, y, z, far]) => {
    d!.set(x, y, z).normalize();
    return !near.some((i) => {
      at(a!, T[i]!); at(b!, T[i + 1]!); at(c!, T[i + 2]!);
      e!.subVectors(b!, a!); f!.subVectors(c!, a!); h!.crossVectors(d!, f!);
      const det = e!.dot(h!);
      if (Math.abs(det) < 1e-12) return false;
      const u = s!.subVectors(MIDDLE, a!).dot(h!) / det;
      if (u < 0 || u > 1) return false;
      const v = d!.dot(q!.crossVectors(s!, e!)) / det;
      const t = f!.dot(q!) / det;
      return v >= 0 && u + v <= 1 && t > 0.04 && t < far;
    });
  }).map((k) => k[0]).join();
}
const all = (g: BufferGeometry) => (g.userData.cuts as [number, number][]).map(([from, n]) => bare(g.getAttribute('position').array, 3, g.index!.array, from, n)).filter(Boolean).join(' / ');

let town: Gang, info: GangInfo;
beforeAll(async () => {
  const f = await read('town.gang');
  info = f.info as unknown as GangInfo;
  town = new Gang(info, f.data);
});

/** everybody who is put together from the town's clothes */
const folk: [string, HumanLook, number, TownWish?][] = [
  ...Object.entries(PEOPLE).flatMap(([k, look]) => Array.from({ length: 24 }, (_, i): [string, HumanLook, number] => [`by the road: ${k}`, look, 60 + i])),
  ...Array.from({ length: 160 }, (_, i): [string, HumanLook, number, TownWish] => [`in the street ${i}`, lookFor(TOWNSFOLK_LOOKS[i % TOWNSFOLK_LOOKS.length]!), 401 + i * 23, { vary: true, sits: i % 5 === 0 }]),
  ...[...COACH, ...BOXES[0]!, ...BOXES[1]!].map((p, i): [string, HumanLook, number, TownWish] => [`on the train ${i}`, clothes(p), p.lamp, { sits: true }]),
  ...NINE.map((s, i): [string, HumanLook, number] => [`of the nine ${i}`, s.look, 60 + i]),
  ...Object.entries(LOOKS).map(([k, look], i): [string, HumanLook, number] => [k, look as HumanLook, i]),
];

describe('everybody has a head', () => {
  it('who wears the town\'s clothes', () => {
    const none = folk.flatMap(([who, look, seed, wish]) => {
      const g = town.geometry(dressed(info, look, seed, wish));
      const miss = [all(g.mid), all(g.far)].filter(Boolean).join(' | ');
      return miss ? [`${who}, ${seed}: ${miss}`] : [];
    });
    expect(none).toEqual([]);
  });

  it('who rides with a gang', async () => {
    const none: string[] = [];
    let n = 0;
    for (const file of readdirSync('public/people').filter((f) => f.endsWith('.gang') && f !== 'town.gang')) {
      const f = await read(file);
      const gang = new Gang(f.info as unknown as GangInfo, f.data);
      for (const id of Object.keys(gang.info.foes)) {
        n++;
        const g = gang.geometry(id);
        const miss = [all(g.mid), all(g.far)].filter(Boolean).join(' | ');
        if (miss) none.push(`${file} ${id}: ${miss}`);
      }
    }
    expect(none).toEqual([]);
    expect(n).toBeGreaterThan(10);
  });

  it('who has a name, far off, near, and in a talk', async () => {
    const none: string[] = [];
    let n = 0;
    for (const file of readdirSync('public/people').filter((f) => f.endsWith('.bin'))) {
      const f: Pick<FolkFile, 'info' | 'data'> = await read(file);
      for (const level of ['near', 'mid', 'far']) {
        const P: number[] = [], T: number[] = [];
        for (const [k, p] of Object.entries(f.info.pieces)) {
          if (!k.startsWith(`${level}.`)) continue;
          const v = floats(f.data, p.attributes.position!), size = p.attributes.position!.size, from = P.length / 3;
          for (let i = 0; i < p.points; i++) P.push(v[i * size]!, v[i * size + 1]!, v[i * size + 2]!);
          for (const i of view(f.data, p.index) as Uint16Array) T.push(i + from);
        }
        if (!T.length) continue;
        n++;
        const miss = bare(P, 3, T);
        if (miss) none.push(`${file} ${level}: ${miss}`);
      }
    }
    expect(none).toEqual([]);
    expect(n).toBeGreaterThan(60);
  });

  it('who has to stand in the old body', () => {
    const none = [...Object.entries(LOOKS), ...Object.entries(PEOPLE)].flatMap(([k, look], i) => {
      const g = buildHumanoid(look as HumanLook, i).mesh.geometry;
      const P = g.getAttribute('position');
      const miss = bare(P.array, P.itemSize, g.index?.array ?? Uint32Array.from({ length: P.count }, (_, j) => j));
      return miss ? [`${k}: ${miss}`] : [];
    });
    expect(none).toEqual([]);
  });
});

describe('a bun', () => {
  it('sits in the hair it belongs to, on every head', () => {
    let n = 0;
    for (const key of Object.keys(info.pieces).filter((k) => /\.bun@/.test(k))) {
      const [level, body, part] = key.split('.') as ['mid' | 'far', string, string];
      const face = part.split('@')[1]!;
      const reach = (wears: string, by: (z: number, y: number) => boolean, of: typeof Math.max) => {
        const g = town.geometry({ body, wears: [wears] } as never)[level], P = g.getAttribute('position'), [from, many] = (g.userData.cuts as [number, number][])[0]!;
        const z: number[] = [];
        for (let i = from; i < from + many; i++) if (by(P.getZ(g.index!.getX(i)), P.getY(g.index!.getX(i)))) z.push(P.getZ(g.index!.getX(i)));
        return of(...z);
      };
      const front = reach(`bun@${face}`, () => true, Math.max), back = reach(`whole hair@${face}`, (_, y) => y > 1.7 && y < 1.76, Math.min);
      expect(front - back, key).toBeGreaterThan(0.01);
      n++;
    }
    expect(n).toBeGreaterThan(5);
  });
});

it('the novice on her knees shows her face to whoever comes', () => {
  const look = PEOPLE.novice!, h = new Foe(town, 'town', look, 67, dressed(info, look, 67)), anim = new HumanAnim(h);
  anim.play('dazed');
  const down = (pitch: number) => {
    anim.lookPitch = pitch;
    for (let i = 0; i < 120; i++) anim.update(1 / 60);
    h.root.updateMatrixWorld(true);
    return -Math.asin(new Vector3(0, 0, 1).transformDirection(h.rig.bones[B.head]!.matrixWorld).y);
  };
  expect(down(0)).toBeGreaterThan(0.95); // the clip's own: only the crown to be seen
  expect(down(1.25)).toBeLessThan(0.6);
  expect(dressed(info, look, 67).wears.some((w) => w.startsWith('headscarf'))).toBe(true);
});
