// The bells the Deacon calls his flock with: three of brass on the walls of the
// nave. Hurt enough, he sets them tolling, and while any of them tolls another
// of the flock comes in at the door every so often. A ball or a blade stops a
// bell; the last to stop leaves him open, listening for it.
import * as THREE from 'three';
import { MeshBuilder } from '../chars/build';
import { bus } from '../core/events';
import { makeLit } from '../render/lit';
import type { Game, System } from './game';
import type { Mob } from './mobs/mob';

const FLOOR = 336.1;
/** The brackets: on blank wall, between the windows and clear of the fallen stretch (places/mission-top.ts). `out`: which way is into the room. */
export const BELLS = [
  { x: 88.2, z: 215, out: 1 },
  { x: 98, z: 215, out: 1 },
  { x: 91.4, z: 223.4, out: -1 },
] as const;
const REACH = 0.75;
const UP_BY = 2.95;
/** In at the great door. */
const DOOR = { x: 87.2, z: 219.2 };
/** Seconds to the first who answers and between those after, and the most of the flock there may be about him. */
export const ANSWERS = { first: 5, every: 9, most: 3 } as const;
/** Seconds he stands listening when the last bell has stopped. */
export const LISTENS = 5;

interface Bell {
  pos: THREE.Vector3;
  out: number;
  tolling: boolean;
  /** Seconds since it was struck. */
  t: number;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const X = new THREE.Vector3(1, 0, 0);
const ONE = new THREE.Vector3(1, 1, 1);

function bellShape(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const brass = 0xd29a3c;
  // (it swings about its own top, so that is the origin)
  m.cyl(0, -0.12, 0, 0, 0.05, 0.05, 6, 0x2c2826, 0.4);
  m.cyl(0, -0.24, -0.12, 0, 0.2, 0.12, 12, brass, 0.75);
  m.cyl(0, -0.52, -0.24, 0, 0.25, 0.2, 12, brass, 0.75);
  m.cyl(0, -0.66, -0.52, 0, 0.36, 0.25, 12, brass, 0.75);
  m.cyl(0, -0.7, -0.66, 0, 0.38, 0.38, 12, 0x9a6a24, 0.6);
  m.blob(0, -0.76, 0, 0.07, 0.08, 0.07, 6, 4, 0x2c2826, 0.4);
  return m.geometry();
}

function bracketShape(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const iron = 0x2c2826;
  // from the wall, along +z into the room, its end over the bell
  m.box(0, 0.06, -REACH / 2, 0.09, 0.1, REACH + 0.1, 0x4a3424, 0.1);
  m.box(0, -0.1, -REACH + 0.04, 0.16, 0.6, 0.08, iron, 0.4);
  m.rod([0, -0.32, -REACH + 0.06], [0, 0.02, -0.18], 0.025, 0.025, 5, iron, 0.4);
  return m.geometry();
}

export class DeaconBells implements System {
  readonly bells: Bell[] = BELLS.map((b) => ({ pos: new THREE.Vector3(b.x, FLOOR + UP_BY, b.z + b.out * REACH), out: b.out, tolling: false, t: 99 }));
  private brass: THREE.InstancedMesh | null = null;
  private iron: THREE.InstancedMesh | null = null;
  private phase = 1;
  private next = 0;
  private toll = 0;
  private calm = 0;
  private told: string | null = null;

  constructor(private readonly g: Game) {}

  get tolling(): number {
    return this.bells.filter((b) => b.tolling).length;
  }

  update(dt: number): void {
    const g = this.g;
    const p = g.player.pos;
    const here = Math.hypot(p.x - 94, p.z - 219.2) < 40 && Math.abs(p.y - FLOOR) < 14;
    const m = here ? (g.mobs.list.find((o) => o.def.id === 'boss_deacon') ?? null) : null;
    if (!m || m.dead) {
      this.stop();
      this.phase = 1;
      if (this.brass) this.brass.visible = this.iron!.visible = here;
      if (here && this.brass) this.draw(dt);
      return;
    }
    this.build();
    this.brass!.visible = this.iron!.visible = true;
    // called off, he starts over
    this.calm = m.aggro ? 0 : this.calm + dt;
    if (this.calm > 3) {
      this.stop();
      this.phase = 1;
    }
    const ph = m.mem.phase ?? 1;
    if (m.aggro && ph > this.phase) {
      this.phase = ph;
      // (hurt that far with the great bell still to come down, it is that one's turn: deacon-fall.ts)
      if (ph < 3 || !m.least) this.start();
    }
    if (this.tolling) this.call(m, dt);
    this.tell(this.tolling ? `Shoot the bells silent: ${this.tolling} left` : null);
    this.draw(dt);
  }

  private start(): void {
    const g = this.g;
    for (const b of this.bells) {
      b.tolling = true;
      b.t = 99;
      // (the ball goes for the brass, not for the place it hangs from)
      g.combat.gongs.set(b, { pos: _v.copy(b.pos).setY(b.pos.y - 0.42).clone(), radius: 0.52, struck: () => this.struck(b) });
    }
    this.next = ANSWERS.first;
    this.toll = 0;
  }

  /** All of them, at once. */
  stop(): void {
    for (const b of this.bells) {
      b.tolling = false;
      this.g.combat.gongs.delete(b);
    }
    this.tell(null);
  }

  private struck(b: Bell): void {
    if (!b.tolling) return;
    const g = this.g;
    b.tolling = false;
    b.t = 0;
    g.combat.gongs.delete(b);
    g.sound.cue('knock_iron', b.pos, 1.5);
    g.vfx.burst(b.pos, { n: 16, speed: [3, 9], dir: _v.set(0, 0, b.out), cone: 1.2, life: [0.3, 0.8], size: [0.03, 0.09], color: [5, 3, 0.9], add: true, gravity: 12 });
    g.hitstop(0.04);
    if (this.tolling) return;
    const m = g.mobs.list.find((o) => o.def.id === 'boss_deacon' && !o.dead);
    if (!m || m.invulnerable) return;
    m.knockOpen(LISTENS);
    g.mobs.bark(m, 'Who... who stopped the bell?');
    g.hud.number(m.center(_v).setY(m.wpos.y + m.body.height + 0.35), 'OPEN', 'crit');
    g.cam.shake(0.3);
  }

  /** They toll in turn, and the flock hears. */
  private call(m: Mob, dt: number): void {
    const g = this.g;
    if ((this.toll -= dt) <= 0) {
      const up = this.bells.filter((b) => b.tolling);
      const b = up[Math.floor(g.time) % up.length]!;
      this.toll = 1.7;
      g.sound.cue('bell_toll', b.pos, 0.7);
      g.vfx.ring(_v.copy(b.pos).setY(b.pos.y - 0.45), 0.3, 1.9, 0.6, [3, 1.9, 0.6]);
    }
    if ((this.next -= dt) > 0) return;
    this.next = ANSWERS.every;
    let n = 0;
    for (const o of g.mobs.list) if (o.def.id === 'acolyte' && !o.dead && o.wpos.distanceTo(m.wpos) < 30) n++;
    if (n < ANSWERS.most) g.mobs.spawnAdd(m, 'acolyte', DOOR.x, DOOR.z);
  }

  private build(): void {
    if (this.brass) return;
    const mat = makeLit({});
    this.brass = new THREE.InstancedMesh(bellShape(), mat, BELLS.length);
    this.iron = new THREE.InstancedMesh(bracketShape(), mat, BELLS.length);
    this.brass.name = this.iron.name = 'deacon bells';
    for (const o of [this.brass, this.iron]) {
      o.frustumCulled = false;
      o.castShadow = true;
      this.g.gfx.scene.add(o);
    }
    this.bells.forEach((b, i) => {
      _q.setFromAxisAngle(_v.set(0, 1, 0), b.out > 0 ? 0 : Math.PI);
      this.iron!.setMatrixAt(i, _m.compose(b.pos, _q, ONE));
    });
    this.iron.instanceMatrix.needsUpdate = true;
  }

  private draw(dt: number): void {
    this.bells.forEach((b, i) => {
      b.t += dt;
      // tolling it swings right up; stopped, it shivers and hangs still
      const a = b.tolling ? 0.75 * Math.sin(this.g.time * 3.7 + i * 2.1) : 0.35 * Math.exp(-b.t * 1.6) * Math.sin(b.t * 17);
      this.brass!.setMatrixAt(i, _m.compose(b.pos, _q.setFromAxisAngle(X, a), ONE));
    });
    this.brass!.instanceMatrix.needsUpdate = true;
  }

  private tell(text: string | null): void {
    if (text === this.told) return;
    this.told = text;
    bus.emit('task', { by: 'deacon', title: 'The Deacon', text });
  }
}
