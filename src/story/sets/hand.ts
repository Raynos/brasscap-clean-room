// 1. Thrown off the train (docs/v3/art/scenes/thrown-off.jpg). The cord and
// the cuffed hand; the courier in the light of the fire; Bess; the blow; and
// the drop, seen from the river.
//
// One light from first to last: the fire in the cab. The storm behind it is
// dust with the sun somewhere in it, and the far side of the gorge is violet.
import * as THREE from 'three';
import { take } from '../props/kept';
import { MOODS } from '../../chars/folk/face';
import { lookFor } from '../../chars/looks';
import { B } from '../../chars/skeleton';
import { buildWeapon, type WeaponModel } from '../../chars/weapons';
import { RIVER_Y } from '../../world/layout';
import type { Actor } from '../actors';
import { RUN } from '../opening-logic';
import { Steam } from '../props/steam';
import { Cab } from './cab';
import { CORD, HAND as BEATS } from './marks';
import { feel, fromChest, handTo, lastWord, pointHeld, setPose } from './pose';
import { SceneSet } from './set';

/** The dusty amber of the board, from the cab to the river. */
export const STORM = { exposure: 0.88, desat: 0.02, dust: 0.85, fog: 0.0011, eye: 1, vignette: 1.05, sun: [2.9, 1.2, 0.42], sky: [0.42, 0.25, 0.34], ground: [0.55, 0.22, 0.14], cool: [0.2, 0.13, 0.17] } as const;
/**
 * Along the line: where the engine is when they go over, and where the lens lies on the water: ahead
 * of it, looking back, so the headlamp leads and the cars trail away. `cab`: open track for the first picture.
 */
const SPAN = { s: 104, lens: 118, off: -14, cab: 40 } as const;

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _d = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const ease = THREE.MathUtils.smoothstep;

/** A soft round light. */
export const glow = (): THREE.Texture => {
  const n = 64;
  const d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const r = Math.hypot((i % n) - 31.5, Math.floor(i / n) - 31.5) / 32;
    const k = Math.max(0, 1 - r) ** 2.6;
    d.fill(Math.round(k * 255), i * 4, i * 4 + 4);
  }
  const t = new THREE.DataTexture(d, n, n);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
};

export class HandSet extends SceneSet {
  private cab!: Cab;
  private bess!: Actor;
  private risen = false;
  private maul!: WeaponModel;
  private tender!: THREE.Object3D;
  private steam!: Steam;
  private puffAt = 0;
  private beam!: THREE.Sprite;
  private onYou: { light: { intensity: number } }[] = [];
  private onSam!: { light: { intensity: number } };
  private fell = false;
  private back = false;

  enter(): void {
    const g = this.g;
    const tr = g.train;
    this.cab = new Cab(this);
    this.cab.bringSam();
    this.tender = this.car(1, 'tender').node;
    tr.hold('story', RUN);
    tr.speed = RUN;
    tr.jump(SPAN.cab);
    tr.quiet = true;
    this.after(() => (tr.quiet = false));
    g.player.mode = 'ride';
    tr.riding = null;
    this.grade({ ...STORM, warm: { in: this.cab.node, from: [0.05, -0.12, 1], color: [2.6, 0.95, 0.24] } });
    // on the courier: the same fire, coming up out of the cab
    this.onYou = [this.lamp([-0.75, 3.35, 3.3], 0xff8a34, 4.2, { on: this.tender, intensity: 1.0, flicker: 0.08 }), this.lamp([0.9, 3.1, 3.4], 0xff7a26, 5, { on: this.tender, intensity: 0.7, flicker: 0.1 })];
    this.onSam = this.lamp([-0.7, 3.5, -2.35], 0xffa050, 2.8, { on: this.cab.node, intensity: 0.5 });
    // (she is made with the rest of it, not in the picture she comes up in)
    this.bess = this.bring('bess', { ...lookFor('boss_bess'), pack: undefined }, 9, this.tender);
    this.bess.root.visible = false;
    this.maul = buildWeapon('maul');
    this.bess.human.sockets.handR!.add(this.maul.mesh);
    lastWord(this.bess, () => this.shoulder(this.bess));
    this.steam = take('steam', () => new Steam());
    this.steam.look.lit.value.setRGB(1.15, 0.62, 0.36);
    this.steam.look.dark.value.setRGB(0.26, 0.13, 0.11);
    this.steam.look.torn.value = 0.5;
    this.add(this.steam.mesh);
    // the headlamp, for whoever sees it from the river
    this.beam = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: new THREE.Color(5, 3.4, 1.7), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    this.beam.scale.setScalar(2.6);
    this.beam.position.set(0, 3.3, 5.1);
    this.add(this.beam, tr.loco.node);
    // the river's end of it
    const lens = this.space('river', 0, 0, 0, 0);
    const p = tr.path.at(SPAN.lens);
    const t = tr.path.tangent(SPAN.lens);
    // (its own +z the way the train goes, +x the train's left)
    lens.rotation.y = Math.atan2(t[0], t[2]);
    lens.position.set(p[0] + t[2] * SPAN.off, RIVER_Y, p[2] - t[0] * SPAN.off);
    this.after(lastWord(g.player, () => this.body()));
  }

  override mark(name: string, out: THREE.Vector3): THREE.Vector3 | null {
    if (name === 'hand') return this.cab.node.localToWorld(out.set(CORD.x, CORD.y, CORD.z));
    return null;
  }

  override update(t: number, dt: number): void {
    const g = this.g;
    const pl = g.player;
    if (t >= BEATS.you && !this.back) {
      // (the drop comes when it is over the water, so what is before it is that much back up the line)
      this.back = true;
      g.train.jump(SPAN.s - RUN * (BEATS.drop - t) - 6);
    }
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
      sam.at(0.1, 1.55, CORD.z + 0.1, -1.7);
      sam.anim.lookYaw = -0.15 - 0.6 * k;
      sam.anim.lookPitch = 0.02;
    }

    // (each picture has its own lamps: those of the next do not flood this one)
    const cabin = t < BEATS.you || (t >= BEATS.sam && t < BEATS.bess);
    this.onYou.forEach((l, i) => (l.light.intensity = cabin || t > BEATS.drop ? 0 : i ? 0.7 : 0.75));
    this.onSam.light.intensity = t < BEATS.you ? 1.2 : 1.9;

    // ---- the courier, on the front of the tender
    if (t < BEATS.bess) {
      this.stand(this.tender, [0.15, 2.8, 1.35], 0);
      pl.anim.lookYaw = -0.12;
      pl.anim.lookPitch = -0.1;
      feel(pl.human, t > BEATS.you + 0.7 ? { ...MOODS.startled, jaw: 0.05, wide: 0.5 } : MOODS.hard!, [-0.12, -0.16]);
    } else if (t < BEATS.blow) {
      // (a hat at the foot of the picture)
      this.stand(this.tender, [-0.2, 2.08, 0.62], 0);
      pl.anim.lookYaw = 0;
    } else if (t < BEATS.drop) this.blown(t - BEATS.blow);
    else this.falling(t - BEATS.drop);

    // ---- Bess, up out of the cab
    if (t >= BEATS.bess - 0.1) this.rise(t);
    this.smoke(t, dt);
  }

  /** The engine's own smoke, thrown back over the train. */
  private smoke(t: number, dt: number): void {
    const loco = this.g.train.loco;
    const s = this.steam;
    this.puffAt -= dt;
    if (this.puffAt <= 0 && t > BEATS.you - 0.6) {
      this.puffAt = t < BEATS.drop ? 0.12 : 0.15;
      this.g.train.toWorld(loco, _v.set(...loco.model.stack!), _w);
      this.g.train.velocity(loco, _d);
      _d.multiplyScalar(0.35).setY(5.5);
      s.puff({ at: _w, vel: _d, size: 0.9, grow: 4.6, life: 2.6, alpha: 0.8, rise: 0.4, drag: 1.3, white: 0.55 + Math.random() * 0.3 });
    }
    s.wind.set(-3.5, 0.2, 1.2);
    s.update(dt, this.g.gfx.camera.position);
  }

  private rise(t: number): void {
    if (!this.risen) {
      this.risen = this.bess.root.visible = true;
      this.lamp([0.75, 4.5, 0.7], 0xff9244, 3.6, { on: this.tender, intensity: 0.95, flicker: 0.08 });
    }
    const b = this.bess;
    if (t < BEATS.blow) {
      const up = ease(t, BEATS.bess + 0.02, BEATS.bess + 0.85);
      b.at(0.03, 1.42 + 1.42 * up, 2.2, Math.PI + 0.12);
      b.anim.lookPitch = -0.22;
      b.anim.lookYaw = -0.1;
    } else b.at(-0.05, 2.85, 1.55, Math.PI - 0.1);
  }

  /** The maul: along the shoulders, a hand on the end of it; then round and through. */
  private shoulder(b: Actor): void {
    // (her own body may come after the plain one was given it: it goes along)
    if (this.maul.mesh.parent !== b.human.sockets.handR) b.human.sockets.handR.add(this.maul.mesh);
    const h = b.human;
    const s = this.t - BEATS.blow;
    if (s < 0) {
      const cock = 0.05 * Math.sin(this.t * 7);
      setPose(h, { armL: [-0.15, 0, 0.42], foreL: [-1.25, 0, -0.55], chest: [0.02, -0.1 + cock * 0.3, 0.05] });
      handTo(h, 'R', fromChest(h, -0.44, 0.15, 0.08, _v), _w.set(-0.8, -0.7, 0.1));
      _v.set(1, 0.3, -0.5).transformDirection(h.rig.bones[B.chest]!.matrixWorld);
      h.root.updateWorldMatrix(true, true);
      pointHeld(this.maul, _v);
      return;
    }
    // back, and flat across: 0.34 s to the blow, then follows through
    const back = 1 - ease(s, 0.12, 0.34);
    const on = ease(s, 0.3, 0.62);
    const turn = 1.05 * back - 0.5 * on;
    setPose(h, {
      hips: [0.06, turn * 0.35, 0], spine: [0.12, turn * 0.4, 0], chest: [0.16, turn * 0.55, 0], head: [0, -turn * 0.9, 0],
      thighL: [-0.7, 0, 0.12], shinL: [0.75, 0, 0], thighR: [0.42, 0, -0.14], shinR: [0.35, 0, 0], footR: [-0.4, 0, 0],
    });
    h.root.updateWorldMatrix(true, true);
    const a = 1.35 * back - 0.55 * on; // where the hands are round the body, + to her left
    handTo(h, 'R', fromChest(h, Math.sin(a) * 0.42 - 0.04, 0.0, Math.cos(a) * 0.46 + 0.04, _v), _w.set(-0.7, -0.6, -0.2));
    handTo(h, 'L', fromChest(h, Math.sin(a + 0.24) * 0.5 - 0.02, 0.03, Math.cos(a + 0.24) * 0.52 + 0.04, _v), _w.set(0.7, -0.6, -0.2));
    h.root.updateWorldMatrix(true, true);
    _v.set(Math.sin(a * 1.15), 0.06, Math.cos(a * 1.15)).transformDirection(h.rig.bones[B.chest]!.matrixWorld);
    pointHeld(this.maul, _v);
  }

  /** Off the roof, from the side, at half the speed of life: the maul lands and they go. */
  private blown(s: number): void {
    const pl = this.g.player;
    const k = Math.max(0, s - 0.34);
    feel(pl.human, k > 0 ? { ...MOODS.startled, jaw: 0.6 } : MOODS.startled!);
    // (it turns about the hips, not the heels)
    const back = 1.0 * Math.min(1, k * 2.2);
    this.stand(this.tender, [-0.05 - 0.4 * k, 2.8 + 1.3 * k - 1.0 * k * k + 0.95 * (1 - Math.cos(back)), -0.02 - 1.0 * k + 0.95 * Math.sin(back)], 0.1);
    pl.human.root.rotation.set(-back, pl.yaw, 0.15 * Math.min(1, k * 2.4), 'YXZ');
  }

  /** Arms and legs flung wide: over whatever the body was doing. */
  private body(): void {
    const t = this.t;
    const h = this.g.player.human;
    if (t < BEATS.blow) {
      if (t < BEATS.bess) setPose(h, { armL: [-0.1, 0, 0.16], armR: [0.1, 0, -0.14], foreL: [-0.35, 0, 0], foreR: [-0.3, 0, 0] });
      return;
    }
    const k = ease(t, BEATS.blow + 0.32, BEATS.blow + 0.5);
    if (k <= 0) return void setPose(h, { armL: [-0.9, 0, 0.5], foreL: [-1.2, 0, 0], armR: [-0.7, 0, -0.4], foreR: [-1.1, 0, 0], chest: [-0.12, 0, 0] });
    const w = t * 5.5;
    const air = t > BEATS.drop;
    setPose(h, {
      // in the air on the roof: folded round the blow; over the river: reaching down past the lens
      spine: air ? [-0.2, 0, 0.1] : [0.35, 0, 0], chest: air ? [-0.25, 0.15, 0] : [0.35, 0, 0],
      head: air ? [-0.75, 0.1, 0] : [0.25, 0, 0], neck: air ? [-0.35, 0, 0] : [0.1, 0, 0],
      armL: [-2.2 + Math.sin(w) * 0.25, 0, 0.9 + Math.sin(w * 0.7) * 0.2], armR: [-2.0 + Math.sin(w + 2) * 0.3, 0, -1.2 + Math.sin(w * 0.8) * 0.2],
      foreL: [-0.35 + Math.sin(w * 0.9) * 0.2, 0, 0], foreR: [-0.55, 0, 0],
      thighL: [-0.6 + Math.sin(w * 0.8) * 0.3, 0, 0.3], thighR: [0.3 + Math.sin(w * 0.8 + 2) * 0.3, 0, -0.25], shinL: [1.0, 0, 0], shinR: [0.7 + Math.sin(w) * 0.2, 0, 0],
      tailL: [1.3 + Math.sin(w * 2.1) * 0.25, 0, 0.35], tailR: [1.2 + Math.sin(w * 2.3 + 1) * 0.25, 0, -0.35], tailL2: [0.5 + Math.sin(w * 2.4) * 0.4, 0, 0], tailR2: [0.5 + Math.sin(w * 2.7) * 0.4, 0, 0],
    }, k);
  }

  /** From the river: over and over, past the lens, while the engine goes on without them. */
  private falling(s: number): void {
    const g = this.g;
    const pl = g.player;
    const river = this.spaces.get('river')!;
    if (!this.fell) {
      this.fell = true;
      g.train.jump(SPAN.s);
      g.train.hold('story', RUN * 0.62);
      g.train.speed = RUN * 0.62;
      this.bess.root.visible = false;
    }
    // (the roof of the tender is 15 m over the water; half the speed of life until the last of it)
    const y = 8.4 - 3.2 * s - 0.25 * s * s;
    const d = 12 - 4.9 * s;
    _v.set(d * 0.86, y, -d * 0.38);
    river.updateWorldMatrix(true, false);
    river.localToWorld(_v);
    pl.placeUnchecked(_v.x, _v.y, _v.z);
    // face down, head to the lens, one hand out to it
    pl.yaw = river.rotation.y - 1.2;
    pl.human.root.rotation.set(1.75 + 0.25 * s, pl.yaw, 0.5 - 0.35 * s, 'YXZ');
    feel(pl.human, { ...MOODS.startled, jaw: 0.75 });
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
      if (this.t < BEATS.drop) {
        g.sound.cue('hit_heavy', g.player.pos);
        g.cam.shake(0.8);
        this.tender.localToWorld(_v.set(-0.15, 3.98, 0.2));
        g.vfx.clang(_v, UP);
        g.vfx.burst(_v, { n: 34, speed: [1.5, 6], dir: UP, cone: 1.7, life: [0.35, 0.9], size: [0.05, 0.11], color: [9, 4.4, 1.2], add: true, gravity: 7, drag: 1.2 });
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
    feel(pl.human, {}, [0, 0]);
    this.g.train.riding = null;
  }
}
