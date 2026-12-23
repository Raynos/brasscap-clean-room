// The figure under the clothes: torso, neck, arms, hands, legs and boots.
// About seven and a half heads tall, with a slope to the shoulders, a taper
// to the waist, forearms and calves, and hands that close on a grip.
// Everything is modelled in the rest pose (arms straight down) in metres at
// height 1, and skinned so elbows and knees bend without collapsing: three
// rings share each joint.
import { Rng } from '../core/noise';
import { MeshBuilder, type Col, type Skin } from './build';
import type { HumanLook } from './humanoid';
import { B, HUMAN, REST } from './skeleton';
import { add, chunk, facing, links, mul, oval, tube, type CV, type RGB, type V3 } from './sculpt';

/** One height of the torso: half width, depth to the front and to the back, where its middle sits, how square it is. */
interface Section {
  y: number;
  rx: number;
  zf: number;
  zb: number;
  cz: number;
  e: number;
}

/** What the clothes need to know about the body they hang on. */
export interface Body {
  fem: boolean;
  bulk: number;
  /** Shoulder, hip and depth scales. */
  sw: number;
  hw: number;
  dp: number;
  skin: RGB;
  /** x of the shoulder joint and of the hip joint (left side). */
  armX: number;
  legX: number;
  /** The torso's cross-section at a height. */
  section(y: number): Section;
  /** A point on the torso at height y and angle a (0 = left, pi/2 = front), `grow` metres off the surface. */
  at(y: number, a: number, grow?: number): V3;
  /** The angle at which the front of the torso is `x` metres left of the middle (mirror it for the right). */
  angleAt(y: number, x: number): number;
  /** Which bones own the torso at a height. */
  skinAt(y: number): Skin;
  /** Sleeves: to the wrist, rolled to the elbow, or none. */
  sleeves: 'long' | 'rolled' | 'bare';
  /** Trousers tucked into tall boots. */
  tucked: boolean;
  /** Built to an enemy's budget. */
  lean: boolean;
  rng: Rng;
}

const TORSO_SIDES = 12;

function torsoTable(fem: boolean, bulk: number, sw: number, hw: number, dp: number): Section[] {
  // a belly comes with bulk; a bust and a narrower waist with the female build
  const belly = Math.max(0, bulk - 1) * 0.16;
  const w = fem ? 0.9 : 1;
  const T: Section[] = [
    { y: 0.855, rx: 0.1 * hw, zf: 0.08 * dp, zb: 0.092 * dp, cz: -0.004, e: 0.85 },
    { y: 0.925, rx: 0.166 * hw, zf: 0.104 * dp, zb: 0.118 * dp, cz: -0.004, e: 0.78 },
    { y: 0.995, rx: 0.16 * hw, zf: 0.106 * dp + belly * 0.5, zb: 0.108 * dp, cz: -0.002, e: 0.78 },
    { y: 1.04, rx: 0.15 * hw * w, zf: 0.104 * dp + belly * 0.9, zb: 0.098 * dp, cz: 0, e: 0.8 },
    { y: 1.12, rx: (fem ? 0.134 : 0.148) * bulk, zf: 0.1 * dp + belly, zb: 0.096 * dp, cz: 0.002, e: 0.8 },
    { y: 1.24, rx: 0.166 * sw, zf: (fem ? 0.112 : 0.114) * dp + belly * 0.5, zb: 0.104 * dp, cz: 0.004, e: 0.76 },
    { y: 1.355, rx: 0.186 * sw, zf: (fem ? 0.138 : 0.128) * dp, zb: 0.116 * dp, cz: 0.004, e: 0.72 },
    { y: 1.435, rx: 0.19 * sw, zf: 0.116 * dp, zb: 0.118 * dp, cz: 0, e: 0.72 },
    { y: 1.492, rx: 0.165 * sw, zf: 0.088 * dp, zb: 0.104 * dp, cz: -0.004, e: 0.74 },
    { y: 1.532, rx: 0.088 * (0.6 + 0.4 * sw), zf: 0.062, zb: 0.08, cz: -0.006, e: 0.85 },
    { y: 1.556, rx: fem ? 0.05 : 0.058, zf: 0.05, zb: 0.06, cz: -0.004, e: 0.95 },
  ];
  return T;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function makeBody(look: HumanLook, seed: number): Body {
  const bulk = look.bulk ?? 1;
  const fem = !!look.female;
  // no two builds quite alike: a few percent in the shoulders, the hips and the depth of the chest
  const jr = new Rng(seed * 5351 + 29);
  const j = () => 1 + (jr.next() + jr.next() - 1) * 0.06;
  const sw = (fem ? 0.9 : 1) * bulk * j();
  const hw = (fem ? 1.06 : 1) * bulk * j();
  const dp = bulk * j();
  const T = torsoTable(fem, bulk, sw, hw, dp);
  const section = (y: number): Section => {
    if (y <= T[0]!.y) return T[0]!;
    for (let i = 0; i < T.length - 1; i++) {
      const a = T[i]!;
      const b = T[i + 1]!;
      if (y <= b.y) {
        const t = (y - a.y) / (b.y - a.y);
        return { y, rx: lerp(a.rx, b.rx, t), zf: lerp(a.zf, b.zf, t), zb: lerp(a.zb, b.zb, t), cz: lerp(a.cz, b.cz, t), e: lerp(a.e, b.e, t) };
      }
    }
    return T[T.length - 1]!;
  };
  const at = (y: number, a: number, grow = 0): V3 => {
    const s = section(y);
    const [x, z] = oval(a, s.rx + grow, s.zf + grow, s.zb + grow, s.e);
    return [x, y, s.cz + z];
  };
  const angleAt = (y: number, x: number): number => {
    const s = section(y);
    return Math.acos(Math.pow(Math.max(0, Math.min(1, x / s.rx)), 1 / s.e));
  };
  const skinAt = (y: number): Skin => (y < 1.0 ? B.hips : y < 1.07 ? [B.hips, B.spine, 0.5] : y < 1.17 ? B.spine : y < 1.3 ? [B.spine, B.chest, 0.5] : B.chest);
  const coat = look.coat ?? 'none';
  const sleeved = coat === 'duster' || coat === 'cavalry';
  const bare = look.shirt === look.skin;
  const rng = new Rng(seed * 7919 + 13);
  const sleeves: Body['sleeves'] = look.sleeves ?? (bare ? 'bare' : sleeved || coat === 'dress' || coat === 'poncho' ? 'long' : coat === 'vest' || coat === 'apron' ? 'rolled' : 'long');
  const tucked = look.tucked ?? (!!look.spurs || coat === 'duster' || (look.tin ?? 0) >= 2);
  return { fem, bulk, sw, hw, dp, skin: mul(look.skin, 1), armX: HUMAN.shoulderX * sw, legX: HUMAN.hipX * hw, section, at, angleAt, skinAt, sleeves, tucked, lean: !!look.lean, rng };
}

/** A ring of the torso at a height, in loft order, `grow` metres off the body. */
export function torsoRing(body: Body, y: number, grow = 0, n = TORSO_SIDES): V3[] {
  const out: V3[] = [];
  for (let i = 0; i < n; i++) out.push(body.at(y, ((i + 0.5) / n) * Math.PI * 2, grow));
  return out;
}

export function buildTorso(m: MeshBuilder, body: Body, look: HumanLook, skin: Col): void {
  const pants = look.pants;
  const bareChest = look.shirt === look.skin;
  const top: Col = look.coat === 'dress' ? (look.coatCol ?? look.shirt) : bareChest ? skin : look.shirt;
  const ys = [0.855, 0.925, 0.995, 1.04, 1.12, 1.24, 1.355, 1.435, 1.492, 1.532, 1.556];
  const rr: CV[][] = ys.map((y, k) => {
    const col: Col = y < 1.02 ? mul(pants, y < 0.9 ? 0.85 : 1) : mul(top, k === 4 ? 0.92 : k >= 8 ? 1.05 : 1);
    const sk: Skin = y > 1.54 ? [B.chest, B.neck, 0.5] : body.skinAt(y);
    return torsoRing(body, y, 0, body.lean ? 10 : TORSO_SIDES).map((p) => ({ p, col, skin: sk }));
  });
  tube(m, rr, true, true);
  // the neck: a column with a lean, wider at the root where the shoulders run into it
  const fem = body.fem;
  const nr = (fem ? 0.043 : 0.05) * (0.8 + 0.2 * body.bulk);
  const neck: CV[][] = [
    { y: 1.535, r: nr * 1.22, z: -0.008, sk: B.chest as Skin, k: 0.88 },
    { y: 1.575, r: nr * 1.02, z: -0.004, sk: B.neck as Skin, k: 0.92 },
    { y: 1.62, r: nr, z: 0.002, sk: [B.neck, B.head, 0.6] as Skin, k: 0.8 },
    { y: 1.65, r: nr * 0.98, z: 0.004, sk: B.head as Skin, k: 0.74 },
  ].map((r) => {
    const ring: CV[] = [];
    const NN = body.lean ? 6 : 8;
    for (let i = 0; i < NN; i++) {
      const a = ((i + 0.5) / NN) * Math.PI * 2;
      const [x, z] = oval(a, r.r, r.r * 1.08, r.r * 1.12, 0.9);
      // the two cords at the front of the throat stand a little proud
      ring.push({ p: [x, r.y, r.z + z], col: mul(skin, r.k * (Math.sin(a) > 0.5 ? 0.94 : 1)), skin: r.sk });
    }
    return ring;
  });
  tube(m, neck, false, false);
}

/**
 * An arm, shoulder to wrist: the bare arm where it shows, a sleeve over it
 * (to the wrist with a cuff, or rolled in a thick fold below the elbow).
 */
export function buildArm(m: MeshBuilder, body: Body, look: HumanLook, side: number, skin: Col, sleeveCol: Col, fat: number, plated: { col: Col } | null): void {
  const arm = side > 0 ? B.armL : B.armR;
  const fore = side > 0 ? B.foreL : B.foreR;
  const x = side * body.armX;
  const b = 0.84 + 0.16 * body.bulk;
  const fem = body.fem ? 0.88 : 1;
  const eY = REST.elbowY;
  // y, radius across, radius fore-aft, forward shift, who owns it
  const prof: [number, number, number, number, Skin][] = [
    [1.506, 0.022, 0.036, 0, arm],
    [1.486, 0.045, 0.055, 0, arm],
    [1.44, 0.057, 0.064, 0, arm],
    [1.38, 0.055, 0.061, 0.002, arm],
    [1.3, 0.05, 0.056, 0.004, arm],
    [eY + 0.05, 0.045, 0.05, 0.002, [arm, fore, 0.12]],
    [eY, 0.046, 0.052, -0.002, [arm, fore, 0.5]],
    [eY - 0.05, 0.046, 0.05, 0, [arm, fore, 0.88]],
    [1.085, 0.047, 0.05, 0.003, fore],
    [1.0, 0.04, 0.043, 0.002, fore],
    [0.94, 0.03, 0.036, 0, fore],
  ];
  const N = body.lean ? 6 : 8;
  const ring = (k: number, grow: number, col: Col, gloss = 0, fold = 0): CV[] => {
    const [y, rx, rz, cz, sk] = prof[k]!;
    const out: CV[] = [];
    for (let i = 0; i < N; i++) {
      const a = ((i + 0.5) / N) * Math.PI * 2;
      const j = fold ? 1 + (body.rng.next() - 0.5) * fold : 1;
      // the head of the arm runs in under the slope of the shoulder, so the sleeve does not stand up in a puff
      const top = k === 0 ? -side * 0.026 : k === 1 ? -side * 0.008 : 0;
      out.push({ p: [x + top + Math.cos(a) * (rx * b * fem + grow) * j, y, cz + Math.sin(a) * (rz * b * fem + grow) * j], col: mul(col, 1 + (j - 1) * 2.5), gloss, skin: sk });
    }
    return out;
  };
  if (plated) {
    // one arm all in plate, shoulder to wrist
    const rr: CV[][] = [];
    for (let k = 0; k < prof.length; k++) rr.push(ring(k, 0.008, mul(plated.col, k % 2 ? 0.8 : 1), 0.85));
    tube(m, rr, true, true);
    return;
  }
  const sleeves = body.sleeves;
  // bare skin: all of it, or the forearm below a roll
  const skinFrom = sleeves === 'bare' ? 0 : sleeves === 'rolled' ? 7 : prof.length;
  if (skinFrom < prof.length) {
    const rr: CV[][] = [];
    for (let k = skinFrom; k < prof.length; k++) rr.push(ring(k, 0, mul(skin, k === prof.length - 1 ? 0.92 : 1)));
    tube(m, rr, skinFrom === 0, true);
  }
  if (sleeves !== 'bare') {
    const g = 0.008 * fat + (fat > 1 ? 0.006 : 0);
    const to = sleeves === 'rolled' ? 7 : prof.length - 1;
    const rr: CV[][] = [];
    for (let k = 0; k <= to; k++) rr.push(ring(k, (k <= 2 ? g * 0.55 : g) + (k >= 5 && k <= 7 ? 0.003 : 0), mul(sleeveCol, k === 0 ? 1.06 : k === 6 ? 0.9 : 1), 0, k > 1 ? 0.1 : 0));
    tube(m, rr, true, true);
    if (sleeves === 'rolled') {
      // the roll: two thick turns of cloth, lighter where the inside of the sleeve shows
      const y0 = prof[7]![0];
      const roll: CV[][] = [];
      const lay: [number, number, number][] = [
        [y0 + 0.03, g + 0.004, 0.96],
        [y0 + 0.022, g + 0.013, 1.12],
        [y0 - 0.008, g + 0.015, 1.16],
        [y0 - 0.026, g + 0.012, 1.02],
        [y0 - 0.03, g + 0.002, 0.86],
      ];
      for (const [y, grow, k] of lay) {
        const r: CV[] = [];
        for (let i = 0; i < N; i++) {
          const a = ((i + 0.5) / N) * Math.PI * 2;
          const j = 1 + (body.rng.next() - 0.5) * 0.08;
          r.push({ p: [x + Math.cos(a) * (0.046 * b * fem + grow) * j, y, Math.sin(a) * (0.05 * b * fem + grow) * j], col: mul(sleeveCol, k), skin: fore });
        }
        roll.push(r);
      }
      tube(m, roll, false, false);
    }
  }
}

/**
 * A hand, half closed: a palm, four fingers curled round where a grip goes,
 * and a thumb laid over them. Built for the left; `side` mirrors it. The
 * weapon socket sits at (0, -0.085, 0.03) from the wrist with its handle
 * running back along z, so the fingers curl round that line.
 */
export function buildHand(m: MeshBuilder, body: Body, side: number, col: Col, gloss: number, gloved: boolean): [number, number] {
  const hand = side > 0 ? B.handL : B.handR;
  const fore = side > 0 ? B.foreL : B.foreR;
  const ox = side * body.armX;
  const oy = REST.wristY;
  const k = (body.fem ? 0.9 : 1) * (0.9 + 0.1 * body.bulk) * (gloved ? 1.06 : 1);
  // local (lateral, down, forward) to the body
  const P = (x: number, y: number, z: number): V3 => [ox + side * x * k, oy + y * k, z * k];
  const tone = (c: Col) => (_p: V3, n: V3) => facing(c, n, 0.1, 0.22);
  const dark = mul(col, 0.8);
  // the palm and the back of the hand: a wedge from the wrist widening to the knuckles
  chunk(
    m,
    [
      P(-0.012, 0.012, -0.022),
      P(0.019, 0.012, -0.022),
      P(-0.012, 0.012, 0.026),
      P(0.019, 0.012, 0.026),
      P(0.027, -0.03, -0.034),
      P(0.027, -0.03, 0.034),
      P(0.0, -0.035, -0.036),
      P(0.0, -0.035, 0.03),
      P(0.034, -0.088, -0.04),
      P(0.034, -0.092, 0.036),
      P(0.012, -0.1, -0.04),
      P(0.012, -0.104, 0.036),
      P(0.004, -0.07, -0.04),
      P(0.004, -0.07, 0.034),
    ],
    tone(col),
    gloss,
    hand,
  );
  // four fingers: knuckle, down and under the grip, up the far side, the tip turned back in
  const fingers: [number, number, number, number][] = body.lean
    ? [
        // lean: the forefinger, and the other three as one block
        [0.016, 0.037, 0.96, -0.002],
        [-0.04, 0.0145, 0.94, 0.002],
      ]
    : [
        // z0, z1, length scale, knuckle drop
        [0.016, 0.037, 0.96, -0.002],
        [-0.004, 0.0155, 1.0, 0],
        [-0.0225, -0.0045, 0.95, 0.002],
        [-0.04, -0.023, 0.8, 0.006],
      ];
  const start = m.count;
  for (const [z0, z1, len, drop] of fingers) {
    // the right hand is closed for a grip; the left hangs looser, each finger a little more open than the last
    const o = side > 0 ? 0.5 + z0 * 4 : 0;
    const path: [number, number, number][] = [
      // lateral, down, half thickness
      [0.027, -0.09 + drop, 0.0105],
      [0.008 + 0.01 * o, -0.09 + drop - (0.036 + 0.004 * o) * len, 0.0098],
      [-0.028 + 0.026 * o, -0.09 + drop - (0.028 + 0.036 * o) * len, 0.009],
      [-0.038 + 0.02 * o, -0.09 + drop - (0.002 + 0.066 * o) * len, 0.0075],
    ];
    const st: V3[][] = path.map(([x, y, h], i) => {
      const prev = path[Math.max(0, i - 1)]!;
      const next = path[Math.min(path.length - 1, i + 1)]!;
      const dx = next[0] - prev[0];
      const dy = next[1] - prev[1];
      const l = Math.hypot(dx, dy) || 1;
      const nx = (-dy / l) * h;
      const ny = (dx / l) * h;
      const zi = (z1 - z0) * 0.06;
      const sq: V3[] = [P(x + nx, y + ny, z0 + zi), P(x - nx, y - ny, z0 + zi), P(x + nx, y + ny, z1 - zi), P(x - nx, y - ny, z1 - zi)];
      // the back of a finger is two planes meeting in a ridge
      return body.lean ? sq : [...sq, P(x + nx * 1.22, y + ny * 1.22, (z0 + z1) / 2)];
    });
    links(m, st, (p, n) => facing(n[1] > 0.6 ? dark : col, n, 0.12, 0.26), gloss, hand);
  }
  const end = m.count;
  // the thumb: from the heel of the hand forward and over the top of the grip
  const tp: [number, number, number, number][] = [
    [0.014, -0.022, 0.024, 0.013],
    [0.006, -0.05, 0.044, 0.0115],
    [-0.014, -0.066, 0.046, 0.0098],
    [-0.028, -0.068, 0.036, 0.008],
  ];
  const ts: V3[][] = tp.map(([x, y, z, h]) => [P(x, y + h, z - h * 0.6), P(x, y - h, z - h * 0.6), P(x + h * 0.5, y, z + h), P(x - h * 0.9, y + h * 0.3, z + h * 0.4), P(x - h * 0.6, y - h * 0.5, z - h)]);
  links(m, body.lean ? [ts[0]!, ts[2]!, ts[3]!] : ts, tone(col), gloss, hand);
  if (gloved) {
    // a gauntlet: the cuff flares up the forearm, a strap across the wrist
    const N = 8;
    const cuff: CV[][] = [
      [0.012, 0.0, 0.9],
      [0.085, 0.017, 1.12],
      [0.088, 0.013, 0.7],
    ].map(([dy, grow, kk]) => {
      const r: CV[] = [];
      for (let i = 0; i < N; i++) {
        const a = ((i + 0.5) / N) * Math.PI * 2;
        r.push({ p: [ox + Math.cos(a) * (0.03 + grow!) * k, oy + dy! - 0.012, Math.sin(a) * (0.036 + grow!) * k], col: mul(col, kk!), gloss, skin: dy! > 0.02 ? fore : ([fore, hand, 0.5] as Skin) });
      }
      return r;
    });
    tube(m, cuff, false, true);
  }
  return [start, end];
}

/** A leg, hip to ankle, in trousers; the knee is three rings so it bends without folding flat. */
export function buildLeg(m: MeshBuilder, body: Body, look: HumanLook, side: number): void {
  const thigh = side > 0 ? B.thighL : B.thighR;
  const shin = side > 0 ? B.shinL : B.shinR;
  const x = side * body.legX;
  const b = 0.82 + 0.18 * body.bulk;
  const hwk = body.fem ? 1.05 : 1;
  const kY = REST.kneeY;
  const pants = look.pants;
  const prof: [number, number, number, number, Skin][] = [
    [0.95, 0.084 * hwk, 0.094, -0.004, thigh],
    [0.85, 0.085 * hwk, 0.097, 0.0, thigh],
    [0.7, 0.071, 0.084, 0.004, thigh],
    [kY + 0.06, 0.057, 0.066, 0.006, [thigh, shin, 0.12]],
    [kY, 0.055, 0.064, 0.013, [thigh, shin, 0.5]],
    [kY - 0.055, 0.05, 0.058, 0.004, [thigh, shin, 0.88]],
    [0.36, 0.054, 0.07, -0.012, shin],
    [0.25, 0.044, 0.052, -0.006, shin],
    [0.15, 0.04, 0.046, 0, shin],
  ];
  const N = body.lean ? 6 : 8;
  // over the boot the trouser falls a little wide to a hem; tucked in, it stops inside the shaft
  const tucked = body.tucked;
  const rr: CV[][] = [];
  const last = tucked ? 6 : prof.length - 1;
  for (let k = 0; k <= last; k++) {
    const [y, rx, rz, cz, sk] = prof[k]!;
    const flare = !tucked && k >= 7 ? 0.012 + (k - 7) * 0.006 : 0;
    const r: CV[] = [];
    for (let i = 0; i < N; i++) {
      const a = ((i + 0.5) / N) * Math.PI * 2;
      const j = k > 1 ? 1 + (body.rng.next() - 0.5) * 0.07 : 1;
      // the inside of the leg is in its own shade
      const inner = Math.cos(a) * side < -0.5 ? 0.88 : 1;
      r.push({ p: [x + Math.cos(a) * (rx * b + flare) * j, y, cz + Math.sin(a) * (rz * b + flare) * j], col: mul(pants, inner * (k === 4 ? 0.9 : 1) * (1 + (j - 1) * 2)), skin: sk });
    }
    rr.push(r);
  }
  tube(m, rr, true, true);
  if (!tucked) {
    // the hem: a turned edge standing off the boot
    const hem: CV[][] = [
      [0.165, 0.021, 1.08],
      [0.14, 0.022, 0.96],
      [0.138, 0.012, 0.6],
    ].map(([y, grow, kk]) => {
      const r: CV[] = [];
      for (let i = 0; i < N; i++) {
        const a = ((i + 0.5) / N) * Math.PI * 2;
        r.push({ p: [x + Math.cos(a) * (0.042 * b + grow!), y!, Math.sin(a) * (0.048 * b + grow!)], col: mul(pants, kk!), skin: shin });
      }
      return r;
    });
    tube(m, hem, false, false);
  }
}

/**
 * A boot: a pointed foot with a welted sole and a stacked heel, and a shaft
 * up the shin (tall with a scalloped top and pull straps when the trousers
 * are tucked in).
 */
export function buildBoot(m: MeshBuilder, body: Body, look: HumanLook, side: number): void {
  const shin = side > 0 ? B.shinL : B.shinR;
  const foot = side > 0 ? B.footL : B.footR;
  const x = side * body.legX;
  const b = 0.85 + 0.15 * body.bulk;
  const col = look.boots;
  const sole = mul(col, 0.5);
  const N = body.lean ? 6 : 8;
  // the shaft
  const tall = body.tucked;
  const topY = tall ? 0.43 : 0.3;
  const shaft: CV[][] = [];
  const lay: [number, number, number, number, Skin][] = [
    [0.09, 0.043, 0.052, 0.92, [shin, foot, 0.6]],
    [0.15, 0.044, 0.05, 1, shin],
    [0.25, 0.049, 0.056, 1, shin],
    [topY - 0.04, 0.057, 0.07, 1.08, shin],
    [topY, 0.062, 0.074, 1.2, shin],
  ];
  for (let k = 0; k < lay.length; k++) {
    const [y, rx, rz, kk, sk] = lay[k]!;
    const r: CV[] = [];
    for (let i = 0; i < N; i++) {
      const a = ((i + 0.5) / N) * Math.PI * 2;
      // the top dips at the sides and stands up front and back
      const scallop = k === lay.length - 1 && tall ? 0.03 * Math.abs(Math.sin(a)) - 0.012 : 0;
      r.push({ p: [x + Math.cos(a) * rx * b, y + scallop, -0.006 + Math.sin(a) * rz * b - (k >= 3 ? 0.004 : 0)], col: mul(col, kk), gloss: 0.12, skin: sk });
    }
    shaft.push(r);
  }
  tube(m, shaft, false, false);
  if (tall) {
    // the dark mouth of the boot, and a pull strap each side
    const mouth: CV[] = shaft[shaft.length - 1]!.map((v) => ({ p: [x + (v.p[0] - x) * 0.86, v.p[1] - 0.012, v.p[2] * 0.86] as V3, col: mul(col, 0.35), skin: shin }));
    tube(m, [shaft[shaft.length - 1]!.map((v) => ({ ...v, col: mul(col, 0.7) })), mouth], false, true);
    for (const s of body.lean ? [] : [1, -1]) {
      chunk(m, [
        [x + s * 0.06 * b, topY - 0.012, -0.022],
        [x + s * 0.06 * b, topY - 0.012, 0.012],
        [x + s * 0.066 * b, topY - 0.085, -0.016],
        [x + s * 0.066 * b, topY - 0.085, 0.006],
        [x + s * 0.054 * b, topY - 0.085, -0.016],
        [x + s * 0.054 * b, topY - 0.012, -0.005],
      ], mul(col, 1.3), 0.1, shin);
    }
  }
  // the foot: heel counter, instep, a toe that comes to a blunt point and turns up
  const fx = (z: number, w: number, yb: number, ym: number, yt: number, tw = 0.55): V3[] => [
    [x + w, ym, z],
    [x + w, yb, z],
    [x - w, yb, z],
    [x - w, ym, z],
    [x - w * tw, yt, z],
    [x + w * tw, yt, z],
  ];
  const fw = b;
  const up: CV[][] = [
    { pts: fx(-0.078, 0.03 * fw, 0.03, 0.07, 0.105, 0.7), k: 0.9 },
    { pts: fx(-0.04, 0.041 * fw, 0.026, 0.075, 0.125, 0.8), k: 1 },
    { pts: fx(0.03, 0.044 * fw, 0.024, 0.07, 0.11, 0.6), k: 1 },
    { pts: fx(0.1, 0.046 * fw, 0.022, 0.05, 0.068, 0.6), k: 1.06 },
    { pts: fx(0.165, 0.036 * fw, 0.024, 0.042, 0.052, 0.55), k: 1.12 },
    { pts: fx(0.212, 0.014 * fw, 0.03, 0.04, 0.046, 0.6), k: 1.2 },
  ].map((r) => r.pts.map((p) => ({ p, col: mul(col, r.k), gloss: 0.18, skin: foot })));
  tube(m, up, true, true);
  // the welt and sole: a slab a little wider than the foot, thin at the toe
  const sl: CV[][] = [
    { pts: fx(-0.008, 0.045 * fw, 0.012, 0.02, 0.028, 1), k: 1 },
    { pts: fx(0.03, 0.046 * fw, 0.008, 0.016, 0.026, 1), k: 1 },
    { pts: fx(0.105, 0.049 * fw, 0.0, 0.012, 0.024, 1), k: 1 },
    { pts: fx(0.168, 0.039 * fw, 0.004, 0.016, 0.026, 1), k: 1 },
    { pts: fx(0.218, 0.016 * fw, 0.016, 0.026, 0.032, 1), k: 1 },
  ].map((r) => r.pts.map((p) => ({ p, col: sole, gloss: 0.05, skin: foot })));
  tube(m, sl, true, true);
  // the heel: stacked leather, undercut at the front
  chunk(
    m,
    [
      [x + 0.034 * fw, 0.032, -0.084],
      [x - 0.034 * fw, 0.032, -0.084],
      [x + 0.044 * fw, 0.032, -0.03],
      [x - 0.044 * fw, 0.032, -0.03],
      [x + 0.042 * fw, 0.032, 0.0],
      [x - 0.042 * fw, 0.032, 0.0],
      [x + 0.03 * fw, 0, -0.078],
      [x - 0.03 * fw, 0, -0.078],
      [x + 0.038 * fw, 0, -0.03],
      [x - 0.038 * fw, 0, -0.03],
      [x + 0.036 * fw, 0, -0.012],
      [x - 0.036 * fw, 0, -0.012],
    ],
    (_p, n) => facing(mul(col, 0.62), n, 0.1, 0.2),
    0.05,
    foot,
  );
  void add;
}
