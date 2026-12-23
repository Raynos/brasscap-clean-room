import * as THREE from 'three';
import { SUN_DIR } from './atmosphere';
import { indoors, lights } from './lit';

/**
 * The light that draws the edge of a body: the low sun wherever there is sky, the nearest lamp under
 * the ground. One light only, so the edge is on one side and the other falls away dark; an edge all
 * round is an outline. Each body asks for its own (base/rim.ts paints it), and how strong it is says
 * who matters: the drifter and whoever he is fighting have all of it, the rest of the world a little.
 */
export const ROLE = { hero: 1, foe: 1, fray: 0.5, other: 0.22 };

/** The sun's edge and a lamp's, in the light the picture is lit with. */
const SUN = new THREE.Color(4.4, 2.7, 1.25);
const LAMP = 2.6;
/** Of the sun's edge, what is left in the shade of a whole mesa: the bright quarter of the sky lights it. */
const SHADED = 0.6;
/** The highest a lamp is taken to hang, as the height of its direction. */
const HIGH = 0.42;
/** Metres past which no lamp is the nearest lamp. */
const FAR = 60;

/** What a material must hold to take an edge. */
export interface KeyHandles {
  uRole: { value: number };
  uKeyDir: { value: THREE.Vector3 };
  uKeyCol: { value: THREE.Color };
}

/** The edge where the drifter stands, for all that is no body: a gun, a hand at the lens (`keyHere`). */
const here: KeyHandles = { uRole: { value: ROLE.other }, uKeyDir: { value: SUN_DIR.clone() }, uKeyCol: { value: SUN.clone().multiplyScalar(ROLE.other) } };

/** Fresh handles. Until a body asks for an edge of its own it has the one where the drifter stands. */
export const keyHandles = (role = ROLE.other): KeyHandles => ({ uRole: { value: role }, uKeyDir: { value: here.uKeyDir.value }, uKeyCol: { value: here.uKeyCol.value } });

/** Once a frame, with where the drifter stands. */
export const keyHere = (p: THREE.Vector3, frame: number, dt: number): void => keyTo(here, p.x, p.y + 1, p.z, frame, dt);

/** What the render base knows of the air (gfx.ts sets these; without it all is open sky). */
export const keyAir = {
  sky: (_p: THREE.Vector3): number => 1,
  shaded: (_x: number, _y: number, _z: number): boolean => false,
};

export interface Key {
  dir: THREE.Vector3;
  col: THREE.Color;
}

const _p = new THREE.Vector3();

/** Is `p` under the roof of the room the light knows of (lit.ts `indoors`)? The probes know nothing of roofs. */
const inRoom = (p: THREE.Vector3): boolean =>
  Math.abs(p.x - indoors.mid.x) < indoors.half.x && Math.abs(p.y - indoors.mid.y) < indoors.half.y && Math.abs(p.z - indoors.mid.z) < indoors.half.z;

/** The light that draws the edge of a body whose chest is at `p`; `whose` is its handles, for a lamp that is its own. */
export function pickKey(p: THREE.Vector3, out: Key, whose?: object): Key {
  const sky = inRoom(p) ? 0 : THREE.MathUtils.smoothstep(keyAir.sky(p), 0.06, 0.3);
  if (sky > 0.5) {
    out.dir.copy(SUN_DIR);
    // (it still reaches in at the mouth of a tunnel, where a foe is a black shape against the day)
    out.col.copy(SUN).multiplyScalar((0.4 + 0.6 * sky) * (keyAir.shaded(p.x, p.y, p.z) ? SHADED : 1));
    return out;
  }
  let best = 0;
  let k = 0;
  const L = lights.lights;
  for (let i = 0; i < L.length; i++) {
    const l = L[i]!;
    if (l.ttl !== Infinity || l.intensity <= 0) continue; // (a shot's flash is not a lamp)
    const d2 = l.pos.distanceToSquared(p);
    if (d2 > FAR * FAR || d2 < 0.25) continue;
    if (l.edges && l.edges !== whose) continue;
    const w = l.edges ? Infinity : (l.radius * l.radius * l.intensity) / (d2 + 1);
    if (w <= best) continue;
    best = w;
    out.dir.subVectors(l.pos, p).normalize();
    out.col.copy(l.color);
    // (a far lamp still draws an edge: a foe nobody can see is not a fair one)
    k = 0.3 + 0.7 * THREE.MathUtils.smoothstep(2.6 * l.radius - Math.sqrt(d2), 0, 1.8 * l.radius);
  }
  if (!best) {
    out.col.setScalar(0);
    return out;
  }
  // a lamp's colour, at one brightness whatever its paint
  const top = Math.max(out.col.r, out.col.g, out.col.b, 1e-3);
  out.col.multiplyScalar((LAMP * k) / top);
  // a lamp hung high lights a hat and nothing under it: taken as no higher than a little over the shoulder
  if (out.dir.y > HIGH) {
    const flat = Math.hypot(out.dir.x, out.dir.z);
    const to = Math.sqrt(1 - HIGH * HIGH);
    if (flat > 0.02) out.dir.set((out.dir.x * to) / flat, HIGH, (out.dir.z * to) / flat);
    else out.dir.set(to, HIGH, 0);
  }
  return out;
}

interface Held extends Key {
  goal: Key;
  role: number;
  at: THREE.Vector3;
  frame: number;
  next: number;
}
const held = new WeakMap<object, Held>();
let turn = 0;

/**
 * Give a body standing at x, y, z (its middle) its edge for this frame. The light is looked for a few
 * times a second and eased, so an edge slides from one lamp to the next and never jumps.
 */
export function keyTo(h: KeyHandles, x: number, y: number, z: number, frame: number, dt = 1 / 60): void {
  let s = held.get(h.uKeyDir);
  const first = !s;
  if (!s) {
    if (h !== here) {
      h.uKeyDir.value = h.uKeyDir.value.clone();
      h.uKeyCol.value = h.uKeyCol.value.clone();
    }
    s = { dir: new THREE.Vector3(), col: new THREE.Color(), goal: { dir: SUN_DIR.clone(), col: new THREE.Color() }, role: h.uRole.value, at: new THREE.Vector3(x, y, z), frame: -1, next: 0 };
    held.set(h.uKeyDir, s);
  }
  if (s.frame === frame) return; // (a body in several pieces shares its handles)
  _p.set(x, y, z);
  const snap = first || frame - s.frame > 30 || s.at.distanceToSquared(_p) > 36;
  s.at.copy(_p);
  s.frame = frame;
  if (snap || frame >= s.next) {
    s.next = frame + 12 + (turn++ % 5);
    pickKey(_p, s.goal, h);
  }
  if (snap) {
    s.dir.copy(s.goal.dir);
    s.col.copy(s.goal.col);
    s.role = h.uRole.value;
  } else {
    const k = 1 - Math.exp(-dt * 5);
    s.dir.lerp(s.goal.dir, k);
    if (s.dir.lengthSq() < 1e-4) s.dir.set(0, 1, 0);
    s.dir.normalize();
    s.col.lerp(s.goal.col, k);
    s.role += (h.uRole.value - s.role) * k;
  }
  h.uKeyDir.value.copy(s.dir);
  h.uKeyCol.value.copy(s.col).multiplyScalar(s.role);
}
