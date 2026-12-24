// The row at the Halt as it is filmed: everybody the mine ever bought and who lived, each in the pose the scene itself gives
// them, before their name, as they answer and after. Each has a head, two hands and two feet at their bones; and no hand is
// lost in a body, their own or a neighbour's (forearms ended in points, and a loose hand stuck out of somebody's thigh).
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { geometry, unpack, type FolkFile } from '../chars/folk/file';
import { Foe, Gang, type GangInfo } from '../chars/folk/foe';
import { load, rider } from '../chars/folk/rider.node';
import { dressed } from '../chars/folk/town';
import { HumanAnim } from '../chars/humanAnim';
import { B, type Humanoid } from '../chars/humanoid';
import { amiss, lists, posed, type Tri } from '../chars/whole.node';
import { trackFrame } from '../world/rail';
import { clothes } from './passengers';
import { CALLS, COUNT, type Call } from './roll';
import { CountSet } from './sets/count';
import { doffed, looks, manner, MANNERS, stands } from './sets/manner';
import { lensAt, placeOf, ROW } from './sets/row';

const HALT = 520;
const LIVING = CALLS.filter((c) => !c.who.dead && c.t < COUNT.sam);
type Body = { human: Humanoid; anim: HumanAnim; root: THREE.Object3D; at(x: number, y: number, z: number, yaw: number): Body };

let gang: Gang, wen: Humanoid, wenFile: FolkFile;
beforeAll(async () => {
  const b = readFileSync('public/people/town.gang');
  const f = await unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
  gang = new Gang(f.info as unknown as GangInfo, f.data);
  [wen, wenFile] = [await rider('wen-h'), (await load('wen-h')) as unknown as FolkFile];
});

/** What the scene needs of the game to stand them there. */
function set() {
  const halt = new THREE.Group(), f = trackFrame(HALT);
  halt.position.set(f.x, f.y, f.z);
  halt.rotation.y = f.yaw;
  halt.updateMatrixWorld(true);
  const bring = (_key: string, look: never, seed: number, to: THREE.Object3D): Body => {
    const human = look ? new Foe(gang, 'town', look, seed, dressed(gang.info, look, seed)) : wen;
    const anim = new HumanAnim(human);
    anim.seed = seed * 1.7;
    anim.loose = 1;
    to.add(human.root);
    const a: Body = { human, anim, root: human.root, at: (x, y, z, yaw) => (a.root.position.set(x, y, z), (a.root.rotation.y = yaw), a) };
    return a;
  };
  return Object.assign(Object.create(CountSet.prototype), {
    spaces: new Map([['halt', halt]]), g: { train: { haltS: HALT } }, st: { cast: { off() {} } }, lots: [], bornAt: 0, bring,
  });
}

/** Everybody of the row as they are drawn at `t` (whoever answers is `said` seconds from it), by name. */
function row(said: number): Map<string, { a: Body; tris: Tri[]; why: string }> {
  const s = set(), halt = s.spaces.get('halt');
  const bodies = new Map<string, Body>();
  const front: ((dt: number) => void)[] = [];
  const back: Call[] = [];
  for (const [i, c] of LIVING.entries()) {
    if (!c.answer) { back.push(c); continue; }
    const m = MANNERS[c.who.name], p = s.spot(placeOf(i), ROW.front);
    const a = s.bring('', c.who.name === 'Wen Li' ? null : clothes(c.who), c.who.lamp, halt).at(p.at.x, p.at.y, p.at.z, p.yaw) as Body;
    a.anim.still = true;
    a.anim.speed = 0;
    const hands = stands(a as never, m, c.who.lamp);
    if (m?.hat) a.anim.play(m.hat);
    front.push((dt) => {
      if (m?.hat) a.anim.scrub(m.hat, Math.min(0.999, doffed(said)));
      a.anim.lookYaw = (m?.look?.[0] ?? 0) * looks(said);
      a.anim.lookPitch = (m?.look?.[1] ?? -0.08) * looks(said);
      hands(manner(m, said), c.t, doffed(said));
      a.anim.update(dt);
    });
    bodies.set(c.who.name, a);
  }
  // (the others by the scene's own loop, all of them at once; one step back and two, in turns)
  for (let k = 0; k < back.length; k += 4) {
    const who = back.slice(k, k + 4);
    s.lots.push({ who, places: who.map((c, j) => s.spot(placeOf(CALLS.indexOf(c)), ROW.back[j % 2]!)), mesh: { visible: true }, live: [], on: false, z: 0 });
  }
  const t = CALLS[20]!.t;
  for (let i = 0; i < 90; i++) {
    for (const lot of s.lots) lot.z = lensAt(t);
    s.bornAt = 0;
    s.people(t, lensAt(t));
    for (const lot of s.lots) for (const a of lot.live) a.anim.update(1 / 60);
    for (const f of front) f(1 / 60);
  }
  for (const lot of s.lots) lot.who.forEach((c: Call, j: number) => bodies.set(c.who.name, lot.live[j]));
  halt.updateMatrixWorld(true);
  return new Map([...bodies].map(([name, a]) => {
    const drawn = a.human instanceof Foe ? [lists(a.human.mesh.geometry)[0]!]
      : Object.keys(wenFile.info.pieces).filter((k) => k.startsWith('mid.')).map((k) => geometry(wenFile, k)).filter((g) => g.hasAttribute('skinIndex')).map((g): [THREE.BufferGeometry, number, number] => [g, 0, g.index!.count]);
    const tris = posed(a.human, drawn);
    return [name, { a, tris, why: amiss(a.human, tris, a.root.getWorldPosition(new THREE.Vector3()).y) }];
  }));
}

/** Is a point inside somebody: is there something of them on all four sides of it, at its height? (Arms do not hide a hand.) */
function hides(tris: Tri[], { x, y, z }: THREE.Vector3): boolean {
  const n = [0, 0, 0, 0];
  for (const { now, bone } of tris) {
    if (bone[0]! >= B.armL && bone[0]! <= B.handR) continue;
    const [a, b, c] = now as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
    if (Math.min(a.y, b.y, c.y) > y || Math.max(a.y, b.y, c.y) < y) continue;
    const cut: [number, number][] = [];
    for (const [p, q] of [[a, b], [b, c], [c, a]] as const) {
      if (p.y > y === q.y > y) continue;
      const u = (y - p.y) / (q.y - p.y);
      cut.push([p.x + (q.x - p.x) * u, p.z + (q.z - p.z) * u]);
    }
    if (cut.length < 2) continue;
    const [[x1, z1], [x2, z2]] = cut as [[number, number], [number, number]];
    if (z1 > z !== z2 > z) n[x1 + ((x2 - x1) * (z - z1)) / (z2 - z1) > x ? 0 : 1]!++;
    if (x1 > x !== x2 > x) n[z1 + ((z2 - z1) * (x - x1)) / (x2 - x1) > z ? 2 : 3]!++;
  }
  return n.every((k) => k > 0);
}

/** Whose hand is lost, and in whom; and whose forearm goes through a neighbour, so that the hand comes out of them by itself. */
function lost(all: ReturnType<typeof row>): string[] {
  const out: string[] = [];
  const place = new Map([...all].map(([k, v]) => [k, v.a.root.getWorldPosition(new THREE.Vector3())]));
  for (const [name, { tris }] of all) for (const [part, bone] of [['left hand', B.handL], ['right hand', B.handR], ['left forearm', B.foreL], ['right forearm', B.foreR]] as const) {
    const of = tris.filter((t) => t.bone.filter((b) => b === bone).length > 1).filter((_, i) => i % 3 === 0).map((t) => t.now[0]!);
    const low = Math.min(...of.map((p) => p.y)), high = Math.max(...of.map((p) => p.y));
    const by = [...all].filter(([o]) => place.get(o)!.distanceTo(place.get(name)!) < 1.1)
      .map(([o, v]) => [o, v.tris.filter(({ now: [a, b, c] }) => Math.min(a!.y, b!.y, c!.y) <= high && Math.max(a!.y, b!.y, c!.y) >= low)] as const);
    const hand = part.endsWith('hand');
    for (const [o, v] of by) {
      // (a forearm lies in the folds of its own sleeves and skirt; a few fingertips in a trouser leg are let be)
      if (o === name && !hand) continue;
      const share = of.filter((p) => hides(v, p)).length / of.length;
      if (share > (o === name || !hand ? 0.5 : 0.25)) out.push(`${name}'s ${part} is ${Math.round(100 * share)}% in ${o === name ? 'their own clothes' : o}`);
    }
  }
  return out;
}

describe('the row at the Halt', () => {
  it.each([['before their names', -4], ['as the hats come off', -2.9], ['as they answer', 0.3], ['after it', 3]] as const)('is whole, and every hand of it is to be seen, %s', (_, said) => {
    const all = row(said);
    expect(all.size).toBe(LIVING.length);
    expect([...all].filter(([, v]) => v.why).map(([k, v]) => `${k}: ${v.why}`)).toEqual([]);
    expect(lost(all)).toEqual([]);
  }, 120_000);
});
