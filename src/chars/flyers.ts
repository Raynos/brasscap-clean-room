// What flies: vultures over the flats and bats in the mines. They are seen
// small, from below, against the sky or a lamp, so each is drawn for its
// outline first: the vulture a long plank of a wing held in a shallow V with
// its primaries spread like fingers, a fan of a tail and a small bald head
// on a pale ruff; the bat all ears, with a hand of finger bones through a
// scalloped membrane that folds on every upstroke.
import * as THREE from 'three';
import { MeshBuilder, mixCol, shade, type Col, type Skin } from './build';
import { Base, lerp, smooth, zloft } from './creature';
import type { BoneDef } from './rig';

const F = { body: 0, neck: 1, head: 2, wl1: 3, wl2: 4, wl3: 5, wr1: 6, wr2: 7, wr3: 8, tail: 9, legs: 10 };
const TAU = Math.PI * 2;

type P3 = [number, number, number];

export class Flyer extends Base {
  private burst = 0;
  private burstT: number;

  constructor(
    readonly kind: 'vulture' | 'bat',
    col: Col,
    seed = 1,
    /** Rares: eyes that burn. */
    eyes: Col | null = null,
  ) {
    super();
    this.seed = seed;
    this.burstT = 3 + ((seed * 5) % 6);
    const m = new MeshBuilder();
    const bones = kind === 'bat' ? this.bat(m, col, eyes) : this.vulture(m, col, eyes);
    this.finish(m, bones, 0.7);
    this.height = kind === 'bat' ? 0.4 : 0.7;
    this.radius = kind === 'bat' ? 0.4 : 0.6;
    this.headBone = F.head;
  }

  // ------------------------------------------------------------------ vulture

  private vulture(m: MeshBuilder, col: Col, eyes: Col | null): BoneDef[] {
    const dark = shade(col, 0.55);
    const flight = mixCol(col, 0xb8ab98, 0.42); // the pale flight feathers that show from below
    const skin: Col = 0xa8443a;
    const pale: Col = 0xe8e0d0;
    // body: a hunched keel, heaviest at the breast
    zloft(
      m,
      [
        { z: -0.3, y: 0.01, w: 0.04, h: 0.035, col: dark, skin: F.body },
        { z: -0.17, y: 0, w: 0.1, h: 0.085, col, skin: F.body },
        { z: 0.03, y: -0.015, w: 0.125, h: 0.12, col, skin: F.body },
        { z: 0.17, y: 0, w: 0.105, h: 0.1, col: dark, skin: F.body },
        { z: 0.23, y: 0.02, w: 0.06, h: 0.06, col: dark, skin: F.body },
      ],
      7,
      0.5,
    );
    // ruff: a collar of pale feathers the bare neck comes out of
    zloft(
      m,
      [
        { z: 0.15, y: 0.005, w: 0.1, h: 0.095, col: pale, skin: F.body },
        { z: 0.205, y: 0.02, w: 0.135, h: 0.125, col: pale, skin: F.body },
        { z: 0.255, y: 0.035, w: 0.07, h: 0.065, col: shade(pale, 0.8), skin: F.body },
      ],
      7,
      0.5,
    );
    // neck and head: bare and red, the beak ivory with a hook to it
    m.rod([0, 0.03, 0.2], [0, 0.085, 0.36], 0.04, 0.032, 5, skin, 0, [F.body, F.neck, 0.7]);
    m.rod([0, 0.085, 0.36], [0, 0.1, 0.43], 0.032, 0.036, 5, skin, 0, F.neck);
    zloft(
      m,
      [
        { z: 0.4, y: 0.105, w: 0.03, h: 0.032, col: skin, skin: F.head },
        { z: 0.445, y: 0.115, w: 0.046, h: 0.046, col: skin, skin: F.head },
        { z: 0.5, y: 0.105, w: 0.036, h: 0.036, col: shade(skin, 0.85), skin: F.head },
        { z: 0.535, y: 0.095, w: 0.022, h: 0.026, col: 0xd8c690, gloss: 0.4, skin: F.head },
        { z: 0.585, y: 0.082, w: 0.016, h: 0.02, col: 0xe8dcb0, gloss: 0.4, skin: F.head },
      ],
      5,
      0.5,
    );
    m.poly(
      [
        [-0.013, 0.09, 0.578],
        [0.013, 0.09, 0.578],
        [0, 0.04, 0.6],
      ],
      0xe8dcb0,
      0.4,
      F.head,
    );
    for (const sx of [-1, 1]) m.box(sx * 0.04, 0.128, 0.455, 0.014, eyes ? 0.03 : 0.022, eyes ? 0.03 : 0.022, eyes ?? 0x100c0a, eyes ? 0 : 0.9, F.head);
    this.headOff.set(0, -0.02, 0.2);

    // wings: arm, hand, and six primaries fanned at the tip
    const WRIST = 0.5;
    const TIP = 0.9;
    const Y = 0.035;
    for (const sx of [-1, 1]) {
      const b1 = sx > 0 ? F.wl1 : F.wr1;
      const b2 = b1 + 1;
      const b3 = b1 + 2;
      const X = (x: number) => sx * x;
      const quad = (a: P3, b: P3, c: P3, d: P3, cc: Col, sk: Skin[]) => {
        const i0 = m.vert(X(a[0]), a[1], a[2], cc, 0, sk[0]);
        const i1 = m.vert(X(b[0]), b[1], b[2], cc, 0, sk[1]);
        const i2 = m.vert(X(c[0]), c[1], c[2], cc, 0, sk[2]);
        const i3 = m.vert(X(d[0]), d[1], d[2], cc, 0, sk[3]);
        m.quadI(i0, i1, i2, i3);
      };
      // coverts in front (dark), flight feathers behind (pale), with a little camber between
      quad([0.07, Y, 0.17], [WRIST, Y, 0.21], [WRIST, Y + 0.02, 0.0], [0.07, Y + 0.02, -0.02], dark, [b1, b1, b1, b1]);
      quad([0.07, Y + 0.02, -0.02], [WRIST, Y + 0.02, 0.0], [WRIST, Y - 0.005, -0.25], [0.07, Y - 0.005, -0.2], flight, [b1, b1, b1, b1]);
      quad([WRIST, Y, 0.21], [TIP, Y, 0.14], [TIP, Y + 0.015, -0.02], [WRIST, Y + 0.02, 0.0], dark, [b2, b2, b2, b2]);
      quad([WRIST, Y + 0.02, 0.0], [TIP, Y + 0.015, -0.02], [TIP - 0.02, Y - 0.005, -0.23], [WRIST, Y - 0.005, -0.25], flight, [b2, b2, b2, b2]);
      // secondaries: a sawtooth along the trailing edge
      for (let i = 0; i < 6; i++) {
        const x0 = 0.09 + i * 0.135;
        const bone = x0 + 0.07 < WRIST ? b1 : b2;
        const zt = lerp(-0.2, -0.25, Math.min(1, (x0 - 0.07) / (WRIST - 0.07)));
        m.poly(
          [
            [X(x0), Y - 0.005, zt + 0.01],
            [X(x0 + 0.13), Y - 0.005, zt + 0.005],
            [X(x0 + 0.085), Y - 0.012, zt - 0.075],
          ],
          shade(flight, 0.85),
          0,
          bone,
        );
      }
      // the bone of the wing along its leading edge
      m.rod([X(0.05), Y, 0.14], [X(WRIST), Y + 0.005, 0.195], 0.026, 0.02, 4, dark, 0, b1);
      m.rod([X(WRIST), Y + 0.005, 0.195], [X(TIP), Y, 0.13], 0.02, 0.012, 4, dark, 0, b2);
      // primaries: each a blade, the gaps between them what a vulture is known by
      const tipc = shade(col, 0.42);
      for (let i = 0; i < 6; i++) {
        const k = i / 5;
        const th = lerp(0.26, -1.05, k);
        const len = 0.46 - 0.2 * k * k + (i === 1 || i === 2 ? 0.05 : 0);
        const bx = TIP - 0.03 - k * 0.04;
        const bz = lerp(0.12, -0.2, k);
        const dx = Math.cos(th);
        const dz = Math.sin(th);
        const wide = 0.05;
        const i0 = m.vert(X(bx - dz * wide), Y, bz + dx * wide, tipc, 0, b2);
        const i1 = m.vert(X(bx + dz * wide), Y, bz - dx * wide, tipc, 0, b2);
        const i2 = m.vert(X(bx + dx * len * 0.7 + dz * wide * 0.9), Y + 0.02, bz + dz * len * 0.7 - dx * wide * 0.9, tipc, 0, b3);
        const i3 = m.vert(X(bx + dx * len), Y + 0.045, bz + dz * len, shade(tipc, 0.8), 0, b3);
        const i4 = m.vert(X(bx + dx * len * 0.7 - dz * wide * 0.9), Y + 0.02, bz + dz * len * 0.7 + dx * wide * 0.9, tipc, 0, b3);
        m.idx.push(i0, i1, i2, i0, i2, i4, i4, i2, i3);
      }
    }
    // tail: a fan of five
    for (let i = 0; i < 5; i++) {
      const a = (i - 2) * 0.24;
      const s = Math.sin(a);
      const c = Math.cos(a);
      m.poly(
        [
          [s * 0.02 - c * 0.035, 0.012, -0.24],
          [s * 0.02 + c * 0.035, 0.012, -0.24],
          [s * 0.36 + c * 0.06, 0.0, -0.24 - c * 0.36 + Math.abs(s) * 0.03],
          [s * 0.39, 0.0, -0.24 - c * 0.4],
          [s * 0.36 - c * 0.06, 0.0, -0.24 - c * 0.36 + Math.abs(s) * 0.03],
        ],
        i % 2 ? dark : shade(col, 0.75),
        0,
        F.tail,
      );
    }
    // feet, tucked up under the tail until it stoops
    for (const sx of [-1, 1]) {
      m.rod([sx * 0.05, -0.07, -0.08], [sx * 0.055, -0.1, -0.21], 0.018, 0.012, 4, 0xd8ccb0, 0, F.legs);
      for (const t of [-1, 0, 1]) m.rod([sx * 0.055, -0.1, -0.21], [sx * 0.055 + t * 0.03, -0.115, -0.27], 0.008, 0.003, 3, 0x2a221c, 0.4, F.legs);
    }
    return [
      { name: 'body', parent: -1, pos: [0, 0, 0] },
      { name: 'neck', parent: F.body, pos: [0, 0.03, 0.2] },
      { name: 'head', parent: F.neck, pos: [0, 0.07, 0.2] },
      { name: 'wl1', parent: F.body, pos: [0.07, Y, 0] },
      { name: 'wl2', parent: F.wl1, pos: [WRIST - 0.07, 0, 0] },
      { name: 'wl3', parent: F.wl2, pos: [TIP - WRIST, 0, 0] },
      { name: 'wr1', parent: F.body, pos: [-0.07, Y, 0] },
      { name: 'wr2', parent: F.wr1, pos: [-(WRIST - 0.07), 0, 0] },
      { name: 'wr3', parent: F.wr2, pos: [-(TIP - WRIST), 0, 0] },
      { name: 'tail', parent: F.body, pos: [0, 0.01, -0.24] },
      { name: 'legs', parent: F.body, pos: [0, -0.06, -0.06] },
    ];
  }

  // ------------------------------------------------------------------ bat

  private bat(m: MeshBuilder, col: Col, eyes: Col | null): BoneDef[] {
    const dark = shade(col, 0.5);
    // the membrane is thin skin: it takes the light warmer and paler than the fur
    const web = mixCol(col, 0x70504a, 0.5);
    const webLo = shade(web, 0.72);
    const ear: Col = mixCol(col, 0xc88a78, 0.55);
    zloft(
      m,
      [
        { z: -0.16, y: -0.01, w: 0.03, h: 0.03, col: dark, skin: F.body },
        { z: -0.06, y: 0, w: 0.075, h: 0.07, col, skin: F.body },
        { z: 0.06, y: 0.005, w: 0.08, h: 0.075, col, skin: F.body },
        { z: 0.13, y: 0.02, w: 0.05, h: 0.05, col: dark, skin: F.body },
      ],
      6,
      0.5,
    );
    // head: a blunt face between two ears as tall as the rest of it
    m.blob(0, 0.04, 0.17, 0.062, 0.058, 0.066, 5, 2, col, 0, F.head);
    m.taper(0, 0.022, 0.235, 0.05, 0.04, 0.04, 0.6, 0.6, dark, 0, F.head);
    for (const sx of [-1, 1]) {
      m.push().translate(sx * 0.045, 0.08, 0.16).rotate(0.25, 0, sx * -0.42);
      m.taper(0, 0.085, 0, 0.085, 0.17, 0.02, 0.08, 0.5, dark, 0, F.head, 0, -0.012);
      m.taper(0, 0.075, 0.012, 0.05, 0.12, 0.008, 0.08, 0.5, ear, 0, F.head, 0, -0.008);
      m.pop();
      m.box(sx * 0.03, 0.055, 0.226, eyes ? 0.024 : 0.016, eyes ? 0.024 : 0.016, 0.014, eyes ?? [3, 0.6, 0.3], 0, F.head);
      // fangs
      m.taper(sx * 0.014, 0.0, 0.25, 0.01, 0.026, 0.01, 0.1, 0.1, 0xf0ead8, 0.3, F.head);
    }
    this.headOff.set(0, 0.0, 0.14);

    // wings: shoulder, elbow, wrist; four fingers from the wrist; membrane scalloped between their tips
    const Y = 0.02;
    const SH: P3 = [0.05, Y, 0.05];
    const EL: P3 = [0.19, Y + 0.02, -0.03];
    const WR: P3 = [0.34, Y + 0.01, 0.12];
    const TIPS: P3[] = [
      [0.78, Y, 0.03],
      [0.68, Y - 0.01, -0.24],
      [0.47, Y - 0.01, -0.37],
      [0.27, Y - 0.01, -0.36],
    ];
    const ANK: P3 = [0.06, Y - 0.01, -0.26];
    for (const sx of [-1, 1]) {
      const b1 = sx > 0 ? F.wl1 : F.wr1;
      const b2 = b1 + 1;
      const b3 = b1 + 2;
      const X = (p: P3): P3 => [sx * p[0], p[1], p[2]];
      const v = (p: P3, cc: Col, sk: Skin) => {
        const q = X(p);
        return m.vert(q[0], q[1], q[2], cc, 0, sk);
      };
      const mid = (a: P3, b: P3, pull: number): P3 => [(a[0] + b[0]) / 2 + (WR[0] - (a[0] + b[0]) / 2) * pull, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 + (WR[2] - (a[2] + b[2]) / 2) * pull];
      // the hand: a fan of membrane from the wrist, each panel cut back in a curve between two fingertips
      for (let i = 0; i < TIPS.length - 1; i++) {
        const a = TIPS[i]!;
        const b = TIPS[i + 1]!;
        const sa: Skin = i === 0 ? b3 : [b2, b3, 0.5];
        const sb: Skin = i === 0 ? [b2, b3, 0.5] : b2;
        const cc = i % 2 ? web : webLo;
        const w = v(WR, cc, b2);
        const ia = v(a, cc, sa);
        const im = v(mid(a, b, 0.3), cc, [b2, b3, 0.25]);
        const ib = v(b, cc, sb);
        m.idx.push(w, ia, im, w, im, ib);
      }
      // the arm: membrane from the last finger to the ankle, and the small panel ahead of the elbow
      {
        const last = TIPS[TIPS.length - 1]!;
        const w = v(WR, web, b2);
        const il = v(last, web, b2);
        const im = v(mid(last, ANK, 0.22), web, b1);
        const ia = v(ANK, webLo, F.body);
        const ie = v(EL, webLo, b1);
        const is = v(SH, webLo, F.body);
        m.idx.push(w, il, im, w, im, ie, ie, im, ia, ie, ia, is);
        const p0 = v(SH, webLo, F.body);
        const p1 = v([0.2, Y + 0.012, 0.1], webLo, b1);
        const p2 = v(WR, webLo, b2);
        const p3 = v(EL, webLo, b1);
        m.idx.push(p0, p1, p3, p1, p2, p3);
      }
      // bones: arm, forearm, a thumb claw, and the fingers
      const rod = (a: P3, b: P3, r0: number, r1: number, sk: Skin) => m.rod(X(a), X(b), r0, r1, 3, dark, 0, sk);
      rod(SH, EL, 0.018, 0.014, b1);
      rod(EL, WR, 0.014, 0.012, b1);
      rod(WR, [WR[0] + 0.02, WR[1] + 0.02, WR[2] + 0.075], 0.008, 0.002, b2);
      TIPS.forEach((tp, i) => {
        const h: P3 = [lerp(WR[0], tp[0], 0.55), lerp(WR[1], tp[1], 0.55) + 0.004, lerp(WR[2], tp[2], 0.55)];
        rod(WR, h, 0.01, 0.007, b2);
        rod(h, tp, 0.007, 0.003, i < 2 ? b3 : b2);
      });
    }
    // legs and the membrane between them
    for (const sx of [-1, 1]) m.rod([sx * 0.04, -0.02, -0.12], [sx * 0.06, Y - 0.012, -0.27], 0.012, 0.006, 3, dark, 0, F.tail);
    m.poly(
      [
        [-0.06, Y - 0.012, -0.26],
        [-0.03, 0, -0.13],
        [0.03, 0, -0.13],
        [0.06, Y - 0.012, -0.26],
        [0, Y - 0.012, -0.22],
      ],
      webLo,
      0,
      F.tail,
    );
    return [
      { name: 'body', parent: -1, pos: [0, 0, 0] },
      { name: 'neck', parent: F.body, pos: [0, 0.02, 0.1] },
      { name: 'head', parent: F.neck, pos: [0, 0.01, 0.03] },
      { name: 'wl1', parent: F.body, pos: [SH[0], Y, 0.03] },
      { name: 'wl2', parent: F.wl1, pos: [WR[0] - SH[0], 0, 0.06] },
      { name: 'wl3', parent: F.wl2, pos: [0.26, 0, -0.14] },
      { name: 'wr1', parent: F.body, pos: [-SH[0], Y, 0.03] },
      { name: 'wr2', parent: F.wr1, pos: [-(WR[0] - SH[0]), 0, 0.06] },
      { name: 'wr3', parent: F.wr2, pos: [-0.26, 0, -0.14] },
      { name: 'tail', parent: F.body, pos: [0, 0, -0.12] },
      { name: 'legs', parent: F.body, pos: [0, -0.02, -0.1] },
    ];
  }

  // ------------------------------------------------------------------ motion

  update(dt: number): void {
    this.common(dt);
    const r = this.rig;
    const R = r.rot;
    const O = r.off;
    r.clear();
    const bat = this.kind === 'bat';
    const c = this.curve(dt);
    const t = this.t + this.seed * 2.3;
    const acting = c.name === 'swoop' || c.name === 'bite' || c.name === 'claw';

    // a vulture soars, and rows a few deep strokes now and then to keep its height; a bat never stops
    this.burstT -= dt;
    if (this.burstT <= 0) {
      this.burstT = 5 + ((this.t * 3 + this.seed * 7) % 6);
      this.burst = 1.3;
    }
    this.burst = Math.max(0, this.burst - dt);
    const soar = bat ? 0 : smooth(3.5, 8, this.speed) * (acting ? 0 : 1) * (1 - smooth(0, 0.3, this.burst));
    const fl = 1 - soar;
    const hz = bat ? 3.7 + Math.sin(t * 1.3) * 0.5 : 2.3;
    this.phase += dt * TAU * hz * (0.25 + 0.75 * fl);
    const a = this.phase + this.seed * 2.3;
    const s = Math.sin(a);

    // arm, hand and tip each a beat behind the last, so the wing rolls through the stroke
    let arm = bat ? 0.12 + 0.86 * s : 0.14 + 0.62 * s;
    let hand = (bat ? 0.62 : 0.48) * Math.sin(a - 0.85);
    let tip = (bat ? 0.5 : 0.45) * Math.sin(a - 1.6);
    // on the way up the hand folds back and the wing shortens
    let fold = (bat ? 0.8 : 0.34) * Math.max(0, Math.cos(a - 0.35));
    let sweep = bat ? 0.12 * Math.cos(a) : 0;
    // soaring: a shallow V, the tips curled up under the load, teetering on the air
    const rock = Math.sin(t * 1.15) * 0.07 + Math.sin(t * 0.43) * 0.05;
    arm = lerp(0.2 + Math.sin(t * 0.8) * 0.02, arm, fl);
    hand = lerp(0.1, hand, fl);
    tip = lerp(0.26 + Math.sin(t * 7.3) * 0.02, tip, fl);
    fold = lerp(0.03, fold, fl);
    sweep *= fl;

    let pitch = bat ? 0.1 : 0.06;
    let legs = 0;
    let fan = 0;
    if (acting) {
      // the stoop: wings half shut and the feet brought through, then everything thrown open to strike
      const w = c.a;
      arm = lerp(arm, 0.55, w);
      hand = lerp(hand, -0.9, w);
      fold = lerp(fold, 1.0, w);
      tip = lerp(tip, -0.2, w);
      pitch += w * 0.7 - c.s * 0.75;
      legs = w * 0.9 + c.s * 1.5;
      fan = c.s;
      arm = lerp(arm, -0.1, c.s);
      hand = lerp(hand, 0.25, c.s);
      fold = lerp(fold, -0.25, c.s);
      tip = lerp(tip, 0.4, c.s);
    }
    const sides: [number, number][] = [
      [F.wl1, 1],
      [F.wr1, -1],
    ];
    for (const [b, sx] of sides) {
      // +z roll raises the left side; +y sweeps the left tip back
      const tilt = soar * rock * 0.5 * sx;
      R[b * 3 + 2] = sx * (arm + tilt);
      R[b * 3 + 1] = sx * sweep;
      R[(b + 1) * 3 + 2] = sx * hand;
      R[(b + 1) * 3 + 1] = sx * fold;
      R[(b + 2) * 3 + 2] = sx * tip;
      R[(b + 2) * 3 + 1] = sx * fold * 0.5;
    }
    // the body rides the stroke: up as the wings come down
    O[F.body * 3 + 1] = -Math.sin(a - 0.5) * (bat ? 0.05 : 0.07) * fl;
    if (bat) {
      // a bat's line through the air is never straight
      O[F.body * 3] = Math.sin(t * 7.3) * 0.035;
      O[F.body * 3 + 1] += Math.sin(t * 5.1) * 0.03;
    }
    R[F.body * 3 + 2] = THREE.MathUtils.clamp(-this.turn * 0.35, -0.7, 0.7) + soar * rock;
    R[F.body * 3] = pitch + Math.sin(a - 0.5) * 0.06 * fl;
    // head: a vulture hangs its head and quarters the ground; a bat's stays on what it hunts
    R[F.neck * 3] = bat ? 0 : 0.35 * soar - pitch * 0.5;
    R[F.neck * 3 + 1] = bat ? 0 : Math.sin(t * 0.5) * 0.3 * soar;
    R[F.head * 3] = bat ? 0.25 - pitch : 0.3 + 0.2 * soar + (acting ? -c.s * 0.5 : 0);
    R[F.head * 3 + 1] = bat ? Math.sin(t * 3.1) * 0.12 : Math.sin(t * 0.5 + 0.6) * 0.3 * soar;
    // tail steers against the roll, and spreads to brake
    R[F.tail * 3] = Math.sin(a + 1) * 0.12 * fl - fan * 0.6 + (bat ? 0.15 * s : 0);
    R[F.tail * 3 + 2] = -R[F.body * 3 + 2]! * 0.5;
    R[F.legs * 3] = -legs;

    R[F.body * 3] += this.flinchX * 1.2;
    R[F.body * 3 + 2] += this.flinchX * 0.9;
    if (this.dead) {
      // shot out of the air: one wing up, one folded, turning over as it falls
      const k = smooth(0, 0.3, this.deadT);
      R[F.wl1 * 3 + 2] = lerp(R[F.wl1 * 3 + 2]!, 1.2, k);
      R[F.wr1 * 3 + 2] = lerp(R[F.wr1 * 3 + 2]!, -0.4, k);
      R[F.wl2 * 3 + 2] = lerp(R[F.wl2 * 3 + 2]!, -0.9, k);
      R[F.wr2 * 3 + 2] = lerp(R[F.wr2 * 3 + 2]!, 0.5, k);
      R[F.wl2 * 3 + 1] = lerp(R[F.wl2 * 3 + 1]!, 0.9, k);
      R[F.wr2 * 3 + 1] = lerp(R[F.wr2 * 3 + 1]!, -0.3, k);
      R[F.wl3 * 3 + 2] = k * -0.6;
      R[F.wr3 * 3 + 2] = k * 0.4;
      R[F.neck * 3] = k * 0.6;
      R[F.legs * 3] = k * -0.8;
      R[F.body * 3 + 2] = this.deadT * 5 * (1 - smooth(0.6, 1.4, this.deadT));
    }
    r.apply();
  }
}
