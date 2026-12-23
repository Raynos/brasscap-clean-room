// 1. Thrown off the train (docs/v3/art/scenes/thrown-off.jpg). The cord and
// the cuffed hand; the courier in the light of the fire; Bess; the blow; and
// the drop, seen from the river.
//
// One light from first to last: the fire in the cab. The storm behind it is
// dust with the sun somewhere in it, and the far side of the gorge is violet.
import * as THREE from 'three';
import { lookFor } from '../../chars/looks';
import { B } from '../../chars/skeleton';
import { buildWeapon } from '../../chars/weapons';
import { RIVER_Y } from '../../world/layout';
import type { Actor } from '../actors';
import { RUN } from '../opening-logic';
import { Cab } from './cab';
import { CORD, HAND as BEATS } from './marks';
import { SceneSet } from './set';

/** The dusty amber of the board, from the cab to the river. */
export const STORM = { exposure: 0.92, desat: 0.04, dust: 0.5, fog: 0.0016, eye: 1, vignette: 0.95, sun: [2.6, 1.15, 0.4], sky: [0.4, 0.26, 0.4], ground: [0.5, 0.22, 0.16], cool: [0.2, 0.13, 0.17] } as const;
/** Along the line: the middle of the span, and where the lens lies on the water. */
const SPAN = { s: 121, lens: 110, off: -15 } as const;

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _q = new THREE.Quaternion();
const ease = THREE.MathUtils.smoothstep;

export class HandSet extends SceneSet {
  private cab!: Cab;
  private bess: Actor | null = null;
  private tender!: THREE.Object3D;
  private fell = false;
  private readonly from = new THREE.Vector3();
  private hat: THREE.Object3D | null = null;

  enter(): void {
    const g = this.g;
    const tr = g.train;
    this.cab = new Cab(this);
    this.cab.bringSam();
    this.tender = this.car(1, 'tender').node;
    tr.hold('story', RUN);
    tr.speed = RUN;
    // the drop comes when it is over the water, so everything before it is that much back up the line
    tr.jump(SPAN.s - RUN * BEATS.drop - 6);
    g.player.mode = 'ride';
    tr.riding = null;
    this.grade({ ...STORM, warm: { from: [0.1, -0.1, 1], color: [2.6, 0.95, 0.24] } });
    // on the courier: the same fire, coming up out of the cab
    this.lamp([-0.75, 3.35, 3.3], 0xff8a34, 4.2, { on: this.tender, intensity: 1.0, flicker: 0.2 });
    this.lamp([0.9, 3.1, 3.4], 0xff7a26, 5, { on: this.tender, intensity: 0.7, flicker: 0.25 });
    // over Sam's shoulder, off the lantern: the back of the hand
    this.lamp([-0.75, 3.3, -2.15], 0xffa050, 2.4, { on: this.cab.node, intensity: 0.42 });
    // the river's end of it
    const lens = this.space('river', 0, 0, 0, 0);
    const p = tr.path.at(SPAN.lens);
    const t = tr.path.tangent(SPAN.lens);
    // (its own +z the way the train goes, +x the train's left)
    lens.rotation.y = Math.atan2(t[0], t[2]);
    lens.position.set(p[0] + t[2] * SPAN.off, RIVER_Y, p[2] - t[0] * SPAN.off);
  }

  override update(t: number, dt: number): void {
    const g = this.g;
    const pl = g.player;
    // ---- the hand: it is on its way when the picture opens, and shuts on the cord for the first note
    this.cab.reach(ease(t, 0.05, 0.95), 0.05 * ease(t, 0.95, 1.12) * (1 - ease(t, 2.05, 2.2)) + 0.05 * ease(t, 2.5, 2.6) * (1 - 0.3 * ease(t, 2.75, 2.85)));
    this.cab.update(dt);
    const sam = this.cab.sam!;
    if (t < BEATS.sam) {
      sam.at(0.13, 1.55, CORD.z + 0.14, 0.1);
      sam.anim.lookYaw = -0.35;
      sam.anim.lookPitch = -0.12;
    } else {
      // round to see who shouted
      const k = ease(t, BEATS.sam - 0.05, BEATS.sam + 0.45);
      sam.at(0.1, 1.55, CORD.z + 0.1, -1.5);
      sam.anim.lookYaw = -0.25 - 0.55 * k;
      sam.anim.lookPitch = 0.05;
    }

    // ---- the courier, on the front of the tender
    if (t < BEATS.bess) {
      this.stand(this.tender, [0.15, 2.8, 1.35], 0);
      pl.anim.lookYaw = -0.1;
      pl.anim.lookPitch = -0.12;
    } else if (t < BEATS.blow) this.stand(this.tender, [0.3, 2.3, 0.3], 0);
    else if (t < BEATS.drop) this.blown(t - BEATS.blow);
    else this.falling(t - BEATS.drop);

    // ---- Bess, up out of the cab
    if (t >= BEATS.bess - 0.1) this.rise(t);
  }

  private rise(t: number): void {
    if (!this.bess) {
      const b = (this.bess = this.bring('bess', lookFor('boss_bess'), 9, this.tender));
      const m = buildWeapon('maul');
      b.human.sockets.handR!.add(m.mesh);
      b.anim.weapon = m;
      b.anim.carry = 'heavy';
    }
    const b = this.bess;
    const up = ease(t, BEATS.bess + 0.05, BEATS.bess + 0.95);
    if (t < BEATS.blow) {
      b.at(0.02, 1.5 + 1.42 * up, 2.35, Math.PI);
      b.anim.lookPitch = -0.2;
    } else {
      b.at(0.05, 2.85, 1.75, Math.PI);
      if (!this.swung) {
        this.swung = true;
        b.anim.play('heavy_2', { exclusive: true, speed: 0.8 } as never);
      }
    }
  }
  private swung = false;

  /** Off the roof, from the side, at half the speed of life: the maul lands and they go. */
  private blown(s: number): void {
    const pl = this.g.player;
    const HIT = 0.36;
    const k = Math.max(0, s - HIT);
    this.stand(this.tender, [-0.1 - 2.6 * k, 2.8 + 2.5 * k - 2.4 * k * k, 0.55 - 2.6 * k], 0.2);
    const root = pl.human.root;
    root.rotation.set(-0.9 * Math.min(1, k * 2.6), pl.yaw, 0.5 * Math.min(1, k * 2.6), 'YXZ');
    if (k > 0 && !this.hit) {
      this.hit = true;
      this.sprawl();
    }
  }
  private hit = false;

  /** Arms and legs flung wide: over whatever the body was doing. */
  private sprawl(): void {
    const a = this.g.player.anim;
    const was = a.after;
    this.after(() => (a.after = was));
    a.after = (dt) => {
      const b = this.g.player.human.rig.bones;
      const w = this.t * 5.5;
      const set = (i: number, x: number, y: number, z: number) => b[i]!.quaternion.setFromEuler(new THREE.Euler(x, y, z, 'ZXY'));
      set(B.armL, -1.2 + Math.sin(w) * 0.25, 0, 1.5 + Math.sin(w * 0.7) * 0.2);
      set(B.armR, -1.6 + Math.sin(w + 2) * 0.3, 0, -1.2 + Math.sin(w * 0.8) * 0.2);
      set(B.foreL, -0.5 + Math.sin(w * 0.9) * 0.2, 0, 0);
      set(B.foreR, -0.35, 0, 0);
      set(B.thighL, -0.75 + Math.sin(w * 0.8) * 0.3, 0, 0.25);
      set(B.thighR, 0.25 + Math.sin(w * 0.8 + 2) * 0.3, 0, -0.2);
      set(B.shinL, 0.9, 0, 0);
      set(B.shinR, 0.6 + Math.sin(w) * 0.2, 0, 0);
      set(B.head, -0.3, 0.1, 0);
      set(B.tailL, 1.3 + Math.sin(w * 2.1) * 0.25, 0, 0.35);
      set(B.tailR, 1.2 + Math.sin(w * 2.3 + 1) * 0.25, 0, -0.35);
      set(B.tailL2, 0.5 + Math.sin(w * 2.4) * 0.4, 0, 0);
      set(B.tailR2, 0.5 + Math.sin(w * 2.7) * 0.4, 0, 0);
      was?.(dt);
    };
  }

  /** From the river: over and over, past the lens, while the engine goes on without them. */
  private falling(s: number): void {
    const g = this.g;
    const pl = g.player;
    const river = this.spaces.get('river')!;
    if (!this.fell) {
      this.fell = true;
      g.train.jump(SPAN.s + 1);
      if (!this.hit) {
        this.hit = true;
        this.sprawl();
      }
    }
    // (the tender's side is 13 m over: they leave it at 1.5 and are in the water by 2)
    const q = s + 0.42;
    const y = 14.2 - 0.5 * 9.2 * q * q;
    _v.set(11.2 - 10.6 * (q / 1.8), y, 1.8 + 1.0 * (q / 1.8));
    river.updateWorldMatrix(true, false);
    river.localToWorld(_v);
    pl.placeUnchecked(_v.x, _v.y, _v.z);
    pl.yaw = river.rotation.y - 1.9;
    pl.human.root.rotation.set(0.75 + 0.35 * s, pl.yaw, 0.5 - 0.5 * s, 'YXZ');
    if (!this.hat) this.hat = this.looseHat();
    this.hat.position.set(8.6 - 5.4 * (q / 1.8), y + 1.9 + 0.7 * s, 3.4 + 1.9 * s);
    this.hat.rotation.set(0.6 + s * 3.1, s * 2, 0.7 + s * 1.4);
    if (y < 1.2 && !this.splashed) {
      this.splashed = true;
      g.vfx.impact(_w.copy(_v).setY(RIVER_Y + 0.05), new THREE.Vector3(0, 1, 0), 'water');
    }
    void _q;
  }
  private splashed = false;

  private looseHat(): THREE.Object3D {
    const geo = new THREE.LatheGeometry(
      [[0.001, 0.145], [0.06, 0.14], [0.088, 0.118], [0.1, 0.05], [0.104, 0.012], [0.15, 0.0], [0.215, 0.012], [0.232, 0.022], [0.215, 0.004], [0.13, -0.008], [0.001, -0.008]].map(([a, b]) => new THREE.Vector2(a, b)),
      26,
    );
    const h = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x2a2320, roughness: 0.95, side: THREE.DoubleSide }));
    return this.add(h, this.spaces.get('river')!);
  }

  override act(e: string): boolean {
    const g = this.g;
    if (e === 'grip') {
      g.sound.cue('cloth', undefined, 0.6);
      this.cab.jolt();
      return true;
    }
    if (e === 'bess' || e === 'thrown') return true;
    if (e === 'hit') {
      if (this.t < BEATS.black) {
        g.sound.cue('hit_heavy', g.player.pos);
        g.cam.shake(0.8);
        g.vfx.clang(_v.copy(g.player.pos).setY(g.player.pos.y + 1.1), new THREE.Vector3(0, 1, 0));
      }
      return true;
    }
    if (e === 'splash') {
      g.sound.cue('splash');
      this.st.page.black(1, 0.05);
      return true;
    }
    return false;
  }

  override leave(): void {
    const pl = this.g.player;
    pl.mode = 'move';
    pl.anim.stopAll();
    pl.anim.lookYaw = pl.anim.lookPitch = 0;
    pl.human.root.rotation.set(0, pl.yaw, 0);
    this.g.train.riding = null;
  }
}
