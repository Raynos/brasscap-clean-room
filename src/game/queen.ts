// The Silver Queen's hunt: the end of the main quest. With the drifter on
// the roofs and Sato at the regulator, she comes up out of the ground beside
// the line and paces the train, striking at the cars. Two thirds of her
// health drive her off twice; then Sato runs for the trestle, stands the
// train on the middle of it, and she rises out of the river for the last of
// it.
//
// She is an ordinary boss to everything else in the game (health bar, hits,
// loot, the kill): what is special is where she stands. Her "deck" is a frame
// this system carries along beside the train, down on whatever ground is
// there, so her brain (mobs/brains.ts queenFight) fights from a standstill
// while the world goes by.
import * as THREE from 'three';
import { bus } from '../core/events';
import { RAIL_Y } from '../world/layout';
import type { Game, System } from './game';
import type { Mob, MobFrame } from './mobs/mob';
import { HUNT, QUEEN, healthFor, inSpan, phaseFor, spans, standSpeed, type Span } from './queen-logic';

/** Set when the main quest's last chapter is taken (mq13 onAccept, a recorded script). */
const HUNT_FLAG = 'script:queen:hunt';
const _p: [number, number, number] = [0, 0, 0];
const _t: [number, number, number] = [0, 0, 0];
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();

type Stage = 0 | 1 | 2;

export class QueenHunt implements System {
  /** The Queen, while she is in the world. */
  mob: Mob | null = null;
  /** What is left of her, kept across a fall from the train. */
  hp = -1;
  private g: Game;
  private node = new THREE.Object3D();
  private vel = new THREE.Vector3();
  private frame: MobFrame;
  private trestles: Span[] = [];
  private tunnels: Span[] = [];
  /** Signed metres out from the rails (eased across when she changes sides, under the ground). */
  private lat: number = HUNT.lateral;
  /** Her place along the train, metres from its head (eased toward the drifter's). */
  private along = 20;
  private gy = RAIL_Y - 2;
  private off = 0;
  private dustT = 0;
  private shakeT = 0;
  private stood = false;
  private said = new Set<string>();
  private fellT = -1;
  private test: boolean;
  private testOff = 0;
  private wasOpen = false;
  private boomWas = -1;

  constructor(g: Game) {
    this.g = g;
    this.frame = { node: this.node, y: 0, minX: -1, maxX: 1, minZ: -1, maxZ: 1, vel: this.vel };
    g.gfx.scene.add(this.node);
    this.test = new URLSearchParams(location.search).has('queen');
    bus.on('script', ({ key }) => {
      if (key === 'queen:driven_off') {
        this.testOff++;
        this.say(this.testOff >= 2 ? 'sato_2' : 'sato_1', this.testOff >= 2 ? 'Sato: She is under us. The trestle. I am going to stop on the trestle!' : 'Sato: She dives! Other side, other side!');
      }
      if (key === 'ending:roll') this.ending();
    });
    bus.on('enemy:killed', ({ defId }) => {
      if (defId !== QUEEN) return;
      this.fellT = HUNT.after;
      this.hp = -1;
      g.cam.shake(0.9);
      g.hitstop(0.22);
      // the silver goes out of her from the head down
      const m = this.mob;
      if (m) {
        for (let i = 0; i < 9; i++) {
          _v.copy(m.wpos).setY(m.wpos.y + 2 + i * 2.6);
          g.vfx.glitter(_v, 16, [3.2, 4.4, 7]);
          if (i % 3 === 0) g.vfx.poof(_v, [0.8, 0.86, 0.95], 4);
        }
      }
      bus.emit('banner', { title: 'The Silver Queen Falls', sub: 'The rails are quiet' });
      bus.emit('sfx', { name: 'whistle' });
    });
  }

  private say(id: string, text: string): void {
    if (this.said.has(id)) return;
    this.said.add(id);
    bus.emit('toast', { text, kind: 'quest' });
  }

  /** The line, read once: where it is on a trestle, where it is under the rock. */
  private survey(): void {
    if (this.trestles.length || this.tunnels.length) return;
    const g = this.g;
    const path = g.train.path;
    const under = (s: number): number => {
      path.at(s, _p);
      return g.terrain.heightAt(_p[0], _p[2]);
    };
    this.trestles = spans(path.length, 4, (s) => under(s) < RAIL_Y - HUNT.drop).filter((t) => t.s1 - t.s0 > 24);
    this.tunnels = spans(path.length, 4, (s) => under(s) > RAIL_Y + HUNT.wall);
  }

  /** 0 = no hunt; 1 = she is to be driven off; 2 = she is to be finished. And how often she has been driven off. */
  private stage(): [Stage, number] {
    if (this.test) return [this.testOff >= 2 ? 2 : 1, Math.min(2, this.testOff)];
    if (!this.g.state.getFlag(HUNT_FLAG)) return [0, 0];
    const q = this.g.rpg.quests;
    const v = q.list('active').find((x) => x.id === 'mq13');
    if (!v) return [0, 0];
    const o = q.def('mq13')?.objectives[v.current];
    if (!o) return [0, 0];
    if (o.type === 'event' && o.key === 'queen:driven_off') return [1, v.objectives[v.current]?.count ?? 0];
    if (o.type === 'kill') return [2, 2];
    return [0, 0];
  }

  private spawn(drivenOff: number): void {
    const g = this.g;
    const m = g.mobs.spawn(QUEEN, 0, 0, 0, 0, { frame: this.frame, camp: 'queen', level: 20 });
    if (!m) return;
    const frac = this.hp > 0 ? Math.min(this.hp, healthFor(drivenOff)) : healthFor(drivenOff);
    m.hp = Math.max(1, Math.round(m.maxHp * frac));
    m.mem.phase = phaseFor(frac);
    m.mem.side = this.lat >= 0 ? 1 : -1;
    m.mem.blocked = 1;
    m.alerted = true;
    this.mob = m;
    this.stood = false;
    this.say('rails', 'The rails are singing.');
  }

  private dismiss(): void {
    const g = this.g;
    if (this.mob) {
      if (!this.mob.dead) {
        this.hp = this.mob.hp / this.mob.maxHp;
        g.mobs.despawn(this.mob);
      }
      this.mob = null;
    }
    g.train.hold(null);
    this.stood = false;
    this.view(false, 0);
  }

  /** Stand the camera off so there is room in the frame for her. */
  private view(on: boolean, dt: number): void {
    const cam = this.g.cam;
    if (!on) {
      if (this.boomWas >= 0) {
        cam.boom = this.boomWas;
        cam.pivotUp = 0;
        this.boomWas = -1;
      }
      return;
    }
    if (this.g.train.driving) return;
    if (this.boomWas < 0) this.boomWas = cam.boom;
    const up = this.mob && !this.mob.burrowed;
    cam.boom += ((up ? 8.4 : 6) - cam.boom) * Math.min(1, dt * 1.5);
    cam.pivotUp += ((up ? 1.5 : 0.6) - cam.pivotUp) * Math.min(1, dt * 1.5);
  }

  pre(dt: number): void {
    const g = this.g;
    const tr = g.train;
    const pl = g.player;

    // she is dead: the train stands a moment over the river, then goes on
    if (this.fellT >= 0) {
      this.fellT -= dt;
      tr.hold(this.fellT > 0 ? 0 : null);
      if (this.fellT <= 0) {
        this.fellT = -1;
        this.mob = null;
        this.view(false, 0);
      }
      return;
    }

    const [stage, drivenOff] = this.stage();
    const aboard = !!tr.riding && !g.state.dead;
    if (aboard) this.off = 0;
    else this.off += dt;
    if (stage === 0 || g.state.dead || this.off > HUNT.lose) {
      if (this.mob || this.stood) this.dismiss();
      if (stage === 0) this.said.clear();
      return;
    }
    if (this.mob?.dead) return;
    this.survey();
    if (!this.mob) {
      if (!aboard) return;
      this.spawn(drivenOff);
      if (!this.mob) return;
    }
    const m = this.mob;
    const path = tr.path;
    const L = path.length;

    // ---- where the drifter is along the train, and so where she runs
    const car = tr.riding ?? tr.vehicles[Math.min(2, tr.vehicles.length - 1)]!;
    let want = car.off;
    if (tr.riding) want = car.off - tr.toLocal(car, pl.pos, _v).z;
    this.along += (want - this.along) * Math.min(1, dt * 1.2);
    const s = (((tr.s - this.along) % L) + L) % L;
    const inTunnel = this.tunnels.some((t) => inSpan(t, s, L));

    // ---- Sato's hand on the regulator
    const last = stage === 2 || (m.mem.phase ?? 1) >= 3;
    if (last) {
      // run for the trestle, and stand on the middle of it
      const st = standSpeed(s, this.trestles, L, HUNT.run);
      tr.hold(st.speed);
      if (st.on && tr.speed < 0.6 && !this.stood) {
        this.stood = true;
        this.say('stand', 'Sato: Brakes are on. She is coming up out of the river. Finish it!');
      }
    } else tr.hold(inTunnel ? HUNT.run : HUNT.cruise); // no station stops with her alongside

    // ---- her side of the line: she crosses only under the ground
    const side = (m.mem.side ?? 1) >= 0 ? 1 : -1;
    if (m.burrowed) this.lat += (side * HUNT.lateral - this.lat) * Math.min(1, dt * 1.6);

    path.at(s, _p);
    path.tangent(s, _t);
    const yaw = Math.atan2(_t[0], _t[2]);
    // out to the side: the frame's own +x
    const x = _p[0] + Math.cos(yaw) * this.lat;
    const z = _p[2] - Math.sin(yaw) * this.lat;
    const ground = g.terrain.heightAt(x, z);
    const wall = inTunnel || ground > RAIL_Y + HUNT.wall;
    // on the last of it she waits for the trestle
    const blocked = wall || Math.abs(Math.abs(this.lat) - HUNT.lateral) > 2.5 || (last && !this.stood);
    m.mem.blocked = blocked ? 1 : 0;
    if (!wall) this.gy += (Math.min(ground, RAIL_Y - 0.6) - this.gy) * Math.min(1, dt * (m.burrowed ? 8 : 2.5));
    this.node.position.set(x, this.gy, z);
    this.node.rotation.y = yaw;
    this.node.updateMatrixWorld(true);
    this.vel.set(_t[0], 0, _t[2]).multiplyScalar(tr.speed);

    this.view(true, dt);

    // ---- the ground she tears up
    const up = !m.burrowed;
    if (up !== this.wasOpen) {
      this.wasOpen = up;
      if (up) {
        g.cam.shake(0.5);
        _v.set(x, this.gy + 0.5, z);
        for (let i = 0; i < 5; i++) g.vfx.poof(_w.copy(_v).add(_v.clone().set((Math.random() - 0.5) * 7, Math.random() * 3, (Math.random() - 0.5) * 7)), [0.9, 0.6, 0.4], 3);
      }
    }
    if (up) {
      this.dustT -= dt;
      if (this.dustT <= 0) {
        this.dustT = tr.speed > 2 ? 0.07 : 0.4;
        const a = Math.random() * Math.PI * 2;
        const wet = ground < RAIL_Y - HUNT.drop;
        _v.set(x + Math.cos(a) * 3.2, Math.max(this.gy, wet ? 8.2 : -1e9) + 0.3, z + Math.sin(a) * 3.2);
        g.vfx.dust(_v, tr.speed > 2 ? 3.5 : 1.4, wet ? [0.75, 0.85, 0.9] : [0.95, 0.62, 0.38]);
      }
      // the roofs shake with her
      this.shakeT -= dt;
      if (this.shakeT <= 0) {
        this.shakeT = 0.5;
        g.cam.shake(0.07);
      }
    }
  }

  update(_dt: number): void {
    // keep what is left of her, in case the drifter comes off the train
    if (this.mob && !this.mob.dead) this.hp = this.mob.hp / this.mob.maxHp;
  }

  private ending(): void {
    bus.emit('banner', { title: 'Brasscap Mesa', sub: 'The line runs free from rim to river' });
    setTimeout(() => bus.emit('toast', { text: 'The mesa is yours to ride. Bounties, courses and Old Thunder are still out there.', kind: 'quest' }), 6000);
  }
}
