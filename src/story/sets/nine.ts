// The coach, and the nine in it. One view, seen three times: down the aisle
// through the glass of the end door. The first night there are nine on one
// chain ("Nine, tonight", says Sato, and you have just counted them); in quest
// 8 the benches are empty and the cuffs hang open; at the Halt it is full, and
// nobody is chained to anybody.
//
// The nine are the nine the book has in the coach (roster.ts). They are to be
// counted, so no two have the same outline (hats, sizes, one old, one asleep),
// the small ones sit nearest, and along each bench they lean in and back by
// turns: from the door a row is nearly end on, and level heads hide each other.
import * as THREE from 'three';
import type { HumanLook } from '../../chars/humanoid';
import { MOODS } from '../../chars/folk/face';
import type { VehicleModel } from '../../world/props/rolling';
import type { Actor } from '../actors';
import { COACH_ACTING } from '../../chars/acting';
import { COACH_POSES } from '../../chars/sitting';
import { feel } from './pose';
import type { SceneSet } from './set';

/** What the coach gives a scene (world/props/rolling-coach.ts, the Train lane's). */
export interface CoachRoom {
  /** Nine: 0 to 4 along -x from the lens away, 5 to 8 along +x coming back. y is the top of the bench. */
  seats: { x: number; y: number; z: number; yaw: number }[];
  /** Where each seat's cuffs are, in seat order. */
  cuffs: THREE.Vector3[];
  chain: THREE.Group;
  /** Pivots; the glass hangs 0.35 m under each. */
  lamps: THREE.Object3D[];
  setState(state: 'bound' | 'empty' | 'free'): void;
}
export const coachRoom = (m: VehicleModel): CoachRoom | null => (m as { coach?: CoachRoom }).coach ?? null;

const SKIN = { dark: 0x5a3a28, brown: 0x8a5a3c, tan: 0xb98058, fair: 0xd8a582, pale: 0xe2bd9e };
const COAL = 0x2a2220;

interface Sitter {
  name: string;
  look: HumanLook;
  /** How they sit (Motion's: chars/sitting.ts). */
  sit: (typeof COACH_POSES)[number];
  mood: keyof typeof MOODS;
  /** Where the eyes go. */
  eyes?: [number, number];
  /** Head down on the next one's shoulder. */
  asleep?: boolean;
}

/** In seat order. */
export const NINE: readonly Sitter[] = [
  // ---- along -x, from the lens away
  { name: 'Chen Bao', mood: 'hard', eyes: [0, 0], sit: 'sit_wall', look: { skin: SKIN.tan, hair: 0x14100e, height: 0.92, bulk: 0.95, shirt: 0xd8cdb4, pants: 0x3a3a40, boots: 0x231a14, hat: 'none', coat: 'vest', coatCol: 0x4d6a57 } },
  { name: 'Nettie Boone', mood: 'hard', eyes: [0.4, 0.15], sit: 'sit_window', look: { skin: SKIN.fair, hair: 0xa8452a, hairStyle: 'bun', female: true, bulk: 1.18, shirt: 0x556b8a, pants: 0x4a3a30, boots: 0x30201a, hat: 'none', bandana: 0xe6dcc8 } },
  { name: 'Walker Dunne', mood: 'plain', sit: 'sit_heavy', look: { skin: SKIN.tan, hair: 0x3a2a1c, beard: true, bulk: 1.24, height: 1.08, shirt: 0x8a3f30, pants: 0x4a4038, boots: 0x30201a, hat: 'stetson', hatCol: 0x5a4632, coat: 'vest', coatCol: 0x4a3524 } },
  { name: 'Ezekiel Marsh', mood: 'sad', sit: 'sit_head', look: { skin: SKIN.dark, hair: 0x9a948c, hairStyle: 'bald', beard: true, bulk: 1.08, shirt: 0xc2b48e, pants: 0x3a3340, boots: 0x231a14, hat: 'none', coat: 'vest', coatCol: 0x5a3f2a } },
  { name: 'Josiah Pell', mood: 'plain', eyes: [0.2, 0], sit: 'sit_straight', look: { skin: SKIN.dark, hair: 0x1c1512, specs: true, height: 1.06, bulk: 0.88, shirt: 0xe6dcc8, pants: COAL, boots: 0x231a14, hat: 'bowler', hatCol: 0x24242a, coat: 'vest', coatCol: 0x33363f } },
  // ---- along +x, from the far end back to the lens
  { name: 'Lupe Arriaga', mood: 'startled', eyes: [0.2, 0.2], sit: 'sit_door', look: { skin: SKIN.brown, hair: 0x140f0c, hairStyle: 'long', female: true, height: 0.96, shirt: 0xe6dcc8, pants: 0x2a2428, boots: 0x231a14, hat: 'sombrero', hatCol: 0xb08a4a, hatBand: 0xa8322a } },
  { name: 'Tom Ballou', mood: 'wry', eyes: [-0.3, 0.1], sit: 'sit_sprawl', look: { skin: SKIN.fair, hair: 0x4a3a2a, moustache: true, bulk: 0.94, shirt: 0xe6dcc8, pants: 0x2f2f36, boots: 0x231a14, hat: 'gambler', hatCol: 0xd8c9a8, coat: 'vest', coatCol: 0x6a2f3a } },
  // (asleep, over on the old one next to her)
  { name: 'Hanna Lindqvist', mood: 'plain', asleep: true, sit: 'sit_asleep', look: { skin: SKIN.pale, hair: 0xd8b466, hairStyle: 'long', female: true, height: 1.0, bulk: 0.94, shirt: 0x8a9aa8, pants: 0x4a3a30, boots: 0x30201a, hat: 'none' } },
  { name: 'Ruth Ann Tully', mood: 'plain', eyes: [-0.1, -0.1], sit: 'sit_round', look: { skin: SKIN.brown, hair: 0xe2ded6, hairStyle: 'bun', female: true, height: 0.86, specs: true, shirt: 0xcfc4ae, pants: 0x4a3f56, boots: 0x30201a, hat: 'none', mantle: 0x8c5a4a } },
];

/** Coach floor to bench top: where the hips go, over the boots. */
const BENCH = 0.46;
/** How long Motion's nine clips are. */
const LOOKS = 6;
/** Seconds between one body built and the next, so that no frame has to make them all. */
const EVERY = 0.22;

/**
 * The dark on the coach's floor. Lamps here throw no shadow, so boards under a bench were as bright as those
 * in the aisle: this lies on them, and lets through a pool under each lamp and a little down the middle.
 */
export function floorShade(room: CoachRoom): THREE.Mesh {
  const W = 1.3;
  const [z0, z1] = [-4.9, 4.9];
  const nx = 14;
  const nz = 44;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const y = room.seats[0]!.y - BENCH + 0.012;
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const x = -W + (2 * W * i) / nx;
      const z = z0 + ((z1 - z0) * j) / nz;
      let lit = 0;
      for (const l of room.lamps) lit += Math.exp(-((x - l.position.x * 0.45) ** 2 / 0.5 + (z - l.position.z) ** 2 / 0.42));
      const bench = THREE.MathUtils.smoothstep(Math.abs(x), 0.5, 0.86);
      const near = THREE.MathUtils.smoothstep(z, -2.2, -4.4);
      pos.push(x, y, z);
      col.push(0.035, 0.014, 0.03, Math.min(0.94, Math.max(0.46 + 0.4 * near - 0.4 * lit, 0.9 * bench)));
      if (i < nx && j < nz) {
        const a = j * (nx + 1) + i;
        idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, fog: false, side: THREE.DoubleSide }));
  m.name = 'Coach floor shade';
  return m;
}

/** Everybody on the benches, built one at a time while the pictures before theirs are up. */
export class Nine {
  private readonly who: { a: Actor; clip: string | null; felt?: object }[] = [];
  private readonly bound: boolean;
  private shown = false;

  constructor(
    private readonly set: SceneSet,
    private readonly room: CoachRoom,
    private readonly node: THREE.Object3D,
    state: 'bound' | 'free',
  ) {
    this.bound = state === 'bound';
    room.setState(state);
    set.after(() => room.setState('empty'));
  }

  private bring(): void {
    const i = this.who.length;
    const s = NINE[i]!;
    const seat = this.room.seats[i]!;
    // (their own heads are for the count: the first night nobody is that near, and nobody waits for a file)
    const a = this.set.bring(`nine${i}`, s.look, 60 + i, this.node, undefined, this.bound ? undefined : s.name);
    a.at(seat.x, seat.y - BENCH, seat.z, seat.yaw);
    a.anim.seat = { y: BENCH, z: 0 };
    // (chained, the acting has their wrists: one after another they see that somebody is at the glass)
    const clip = this.bound ? COACH_ACTING[i]! : null;
    if (clip) a.anim.play(clip);
    else a.anim.play(s.sit, { exclusive: false, fadeIn: 0 });
    a.root.visible = this.shown;
    this.who.push({ a, clip });
  }

  /** `t` seconds into the scene. `on`: how long their picture has been up (nine bodies are not free: they are drawn in no other). */
  update(t: number, on: number): void {
    const up = on >= 0;
    while (this.who.length < NINE.length && (up || t > this.who.length * EVERY)) this.bring();
    // (once for each body they get: a head of their own comes a little later)
    for (const [i, w] of this.who.entries()) {
      if (w.felt === w.a.human) continue;
      w.felt = w.a.human;
      const s = NINE[i]!;
      feel(w.a.human, s.asleep ? { ...MOODS.plain, blinkL: 1, blinkR: 1 } : MOODS[s.mood]!, s.eyes ?? [0, -0.1]);
    }
    if (up !== this.shown) {
      this.shown = up;
      for (const w of this.who) w.a.root.visible = up;
    }
    if (up) for (const w of this.who) if (w.clip) w.a.anim.scrub(w.clip, Math.min(0.999, on / LOOKS));
    if (up && this.rise) this.who.forEach((w, i) => this.stand(w.a, i, this.rise!(i)));
  }

  /** At the Halt: seconds since each of them was called (less than nothing: not yet). They get up, and go down the aisle to the far door. */
  rise: ((i: number) => number) | null = null;
  private stand(a: Actor, i: number, s: number): void {
    if (s <= 0) return;
    const seat = this.room.seats[i]!;
    if (a.anim.seat) {
      a.anim.seat = null;
      a.anim.stop(NINE[i]!.sit);
      feel(a.human, MOODS.plain!, [0, 0]);
    }
    // a step out from the bench, a turn, and after the others
    const out = THREE.MathUtils.smoothstep(s, 0.15, 0.9);
    const walk = Math.max(0, s - 0.95);
    const z = seat.z + 1.15 * walk;
    a.at(seat.x * (1 - 0.62 * out), seat.y - BENCH, Math.min(z, 5.2), seat.yaw * (1 - THREE.MathUtils.smoothstep(s, 0.5, 1.1)));
    a.anim.speed = walk > 0 && z < 5.2 ? 1.15 : 0;
    a.root.visible = this.shown && z < 5.1;
  }

  /** Whoever has been built, in seat order. */
  each(f: (a: Actor, i: number) => void): void {
    this.who.forEach((w, i) => f(w.a, i));
  }
}
