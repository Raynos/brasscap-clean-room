// Bodies for a still group at a distance. One batch per moving floor. No
// skeleton, shadow pass, collider, or work per frame. All dimensions in m.
import { Mesh, Vector3 } from 'three';
import { stillGroup } from '../../chars/folk/still';
import { NINE } from '../sets/nine';
import { COACH_POSES } from '../../chars/sitting';
import { MeshBuilder, shade } from '../../chars/build';
import { makeLit } from '../../render/lit';
import { clothes } from '../passengers';
import type { Bought } from '../roster';

export interface Place {
  at: Vector3;
  yaw: number;
  seat: number;
  /** As chars/folk/still.ts has them: the head turned, a hand up, and near enough to have eyes. */
  turn?: number;
  wave?: 'L' | 'R';
  fine?: boolean;
}

export function passenger(m: MeshBuilder, p: Bought, place: Place): void {
  const l = clothes(p), h = l.height ?? 1, w = l.bulk ?? 1;
  const coat = l.coat === 'none' ? l.shirt : l.coatCol ?? l.shirt;
  const hair = l.hair ?? 0x2a2018, cap = l.hatCol ?? 0x45362a;
  const sit = place.seat, hip = sit ? sit / h + 0.09 : 0.93;
  const tilt = ((p.lamp * 3) % 5 - 2) * 0.043;
  const { x, y, z } = place.at;
  m.push().translate(x, y, z).rotate(0, place.yaw, 0).scale(h * w, h, h);
  for (const s of [-1, 1]) {
    const knee = (sit ? hip - 0.04 : 0.5);
    const step = sit ? 0.42 : s * (p.lamp % 4 - 1.5) * 0.063;
    const foot = sit ? Math.max(0, knee - 0.52) : 0;
    m.rod([s * 0.094, hip, 0], [s * 0.12, knee, step], 0.104, 0.082, 5, l.pants);
    m.rod([s * 0.12, knee + 0.05, step], [s * 0.13, foot + 0.07, step - 0.04], 0.086, 0.063, 5, l.pants);
    m.box(s * 0.13, foot + 0.063, step + 0.024, 0.143, 0.125, 0.265, l.boots);
  }
  if (!sit && l.coat === 'dress') m.cyl(0, 0.22, hip, 0, 0.26, 0.18, 7, coat);

  m.translate(0, hip, 0).rotate(sit ? 0.1 + tilt : 0.054, 0, tilt * 0.55);
  m.loft([
    { p: [0, -0.08, 0], rx: 0.189, rz: 0.135, col: l.pants },
    { p: [0, 0.11, 0], rx: 0.166, rz: 0.119, col: coat },
    { p: [0, 0.405, 0], rx: 0.224, rz: 0.143, col: coat },
    { p: [0, 0.51, 0], rx: 0.145, rz: 0.106, col: l.shirt },
  ], 7);
  m.cyl(0, 0.46, 0.65, 0, 0.083, 0.075, 6, l.skin);
  m.cyl(0, 0.463, 0.538, 0, 0.141, 0.105, 7, l.bandana ?? l.mantle ?? l.shirt);
  for (const s of [-1, 1]) {
    const fold = sit || ((s > 0 ? 4 : 5) === p.lamp % 6);
    const ex = 0.238 * s, hx = (fold ? 0.085 : 0.21) * s;
    const hy = sit ? 0.134 : fold ? 0.265 : -0.14, hz = sit ? 0.27 : fold ? 0.192 : 0.107;
    m.rod([0.181 * s, 0.432, 0], [ex, 0.12, 0.012], 0.096, 0.074, 6, l.shirt);
    m.rod([ex, 0.145, 0.012], [hx, hy + 0.035, hz - 0.038], 0.079, 0.051, 5, l.shirt);
    m.blob(hx, hy, hz, 0.057, 0.08, 0.063, 5, 2, l.skin);
  }

  m.translate(0, 0.683, 0.027).rotate(tilt * 1.4, tilt * 4, 0);
  m.loft([
    { p: [0, -0.124, 0.033], rx: 0.067, rz: 0.073, col: l.beard ? hair : l.skin },
    { p: [0, 0, 0], rx: 0.119, rz: 0.119, col: l.skin },
    { p: [0, 0.111, 0], rx: 0.117, rz: 0.122, col: l.skin },
    { p: [0, 0.158, 0], rx: 0.085, rz: 0.088, col: hair },
  ], 7);
  m.box(0, -0.007, 0.113, 0.04, 0.059, 0.044, shade(l.skin, 0.81));
  for (const s of [-1, 1]) m.box(0.049 * s, 0.025, 0.099, 0.041, 0.017, 0.024, 0x352422);
  m.blob(0, l.hairStyle === 'long' ? -0.027 : 0.065, -0.063, 0.128, l.hairStyle === 'long' ? 0.242 : 0.12, 0.107, 6, 3, hair);
  if (l.hairStyle === 'bun') m.blob(0, 0.056, -0.166, 0.077, 0.072, 0.075, 5, 2, hair);
  if (l.hat && l.hat !== 'none') {
    const r = l.hat === 'sombrero' ? 0.269 : l.hat === 'stetson' || l.hat === 'gambler' ? 0.219 : 0.161;
    m.cyl(0, 0.088, 0.108, 0.013, r, r, 8, cap);
    m.cyl(0, 0.106, l.hat === 'bowler' ? 0.254 : 0.218, 0, 0.137, 0.11, 7, cap);
    m.cyl(0, 0.106, 0.143, 0, 0.139, 0.133, 7, l.hatBand ?? shade(cap, 0.47));
  }
  m.pop();
}

/** how each of them sits: the nine as they always did, the rest by turns (nobody else asleep) */
const awake = COACH_POSES.filter((p) => p !== 'sit_asleep' && p !== 'sit_door' && p !== 'sit_window');
const sits = (p: Bought, i: number) => NINE.find((n) => n.name === p.name)?.sit ?? awake[i % awake.length]!;

/** In the bodies the town wears (chars/folk/still.ts); in these simpler ones if the wardrobe has not come. */
export function group(people: readonly Bought[], marks: Place[]): Mesh {
  const whole = stillGroup(people.map((p, i) => ({ ...marks[i]!, look: clothes(p), seed: p.lamp, ...(marks[i]!.seat ? { sit: sits(p, i) } : {}) })));
  if (whole) {
    whole.name = 'Underhalt: ' + people.map((p) => p.name).join(', ');
    return whole;
  }
  const m = new MeshBuilder();
  for (const [i, p] of people.entries()) passenger(m, p, marks[i]!);
  const mesh = new Mesh(m.geometry(), makeLit({ wrap: 0.26, rim: 0.2 }));
  mesh.name = 'Underhalt: ' + people.map(p => p.name).join(', ');
  return mesh;
}
