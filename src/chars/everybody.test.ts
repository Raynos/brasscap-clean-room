// Everybody who can stand in the world has a head, two hands and two feet, each at its bone, and their soles on the ground.
// They are built by the roads the game builds them by: the town's wardrobe (walkers, keepers, passengers, the nine, the
// strangers by the road), the gangs, the named people's own files, and the old bodies that stand in for any of them.
// What is measured is what is drawn: each level's own triangles, on the skeleton that the game's own animator poses.
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { Vector3, type BufferGeometry } from 'three';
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
import { amiss, ENDS, lists, posed } from './whole.node';

const read = async (name: string) => {
  const b = readFileSync(`public/people/${name}`);
  return unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
};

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
