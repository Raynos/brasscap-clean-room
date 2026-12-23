// 2. The rim, on the way home. Amos has sat down on a box at the very edge, the
// pot beside, and there is nothing in front of the two of them but the canyon.
// The train goes over the river without its four notes. "Somebody you know,
// down there?" is said to the drifter's face, and answered to the canyon.
//
// `rim`: its origin is on the edge itself, z out over the drop, x to the left of
// who looks out (as every body has it).
import * as THREE from 'three';
import { MOODS } from '../../chars/folk/face';
import { lookFor } from '../../chars/looks';
import type { Actor } from '../actors';
import { at, forge, painted } from '../props/plate';
import { glaze } from '../props/stuff';
import { coffeePot } from '../props/table';
import { feel } from './pose';
import { SceneSet } from './set';

/** Where along the rim, and from where to look for its edge, going south (the wall falls away there: world/places/canyon.ts, ZR). */
const ALONG = 247.5;
const [FROM, TO] = [152, 172];
/** Back from the edge: Amos on the box, and the drifter standing by. */
const AMOS = { x: 0.62, z: -0.85, yaw: 0.1 } as const;
const YOU = { x: -0.5, z: -0.72, yaw: 0.06 } as const;
const BOX = 0.45;
/** Where the lens is that follows the train: out over the lip, so that there is nothing under it but air. */
const LIP = [0.2, 1.55, 0.6] as const;
/** How far past the Halt she is when they look: her engine on the trestle, the river under it. From here the wall hides nothing of that. */
const ON_THE_TRESTLE = 88;

const ease = THREE.MathUtils.smoothstep;

export class RimSet extends SceneSet {
  private amos!: Actor;
  private readonly was = { at: new THREE.Vector3(), yaw: 0 };
  private sent = false;
  private low!: ReturnType<SceneSet['lamp']>;

  enter(): void {
    const g = this.g;
    const pl = g.player;
    this.was.at.copy(pl.pos);
    this.was.yaw = pl.yaw;
    pl.mode = 'ride';
    const top = g.terrain.heightAt(ALONG, FROM);
    let z = FROM;
    while (z < TO && g.terrain.heightAt(ALONG, z + 0.5) > top - 1.6) z += 0.25;
    const rim = this.space('rim', ALONG, g.terrain.heightAt(ALONG, z - 0.9), z, 0);
    this.away('amos');

    this.amos = this.bring('amos', lookFor('amos'), 7, rim).at(AMOS.x, 0, AMOS.z, AMOS.yaw);
    const box = this.add(crate(), rim);
    box.position.set(AMOS.x, 0, AMOS.z - 0.04);
    box.rotation.y = 0.2;
    const pot = coffeePot();
    pot.root.position.set(AMOS.x + 0.46, 0.02, AMOS.z + 0.2);
    pot.root.rotation.y = -0.7;
    this.add(pot.root, rim);
    // the last sun is on their right; and the sky they look into gives the faces a little back
    this.low = this.lamp([-1.6, 1.9, 1.3], 0xffb27a, 4.2, { on: rim, intensity: 0.75 });
    this.lamp([1.7, 1.4, 1.5], 0xb99ae0, 4, { on: rim, intensity: 0.35 });
  }

  override update(t: number): void {
    const [, train, asks, says, home] = [0, 1, 2, 3, 4].map((i) => this.cut(i)) as [number, number, number, number, number];
    const pl = this.g.player;
    this.stand(this.spaces.get('rim')!, [YOU.x, 0, YOU.z], YOU.yaw);
    // (at the cut: until then she is only heard)
    if (t >= train - 0.05 && !this.sent) {
      this.sent = true;
      const tr = this.g.train;
      if (!tr.riding) tr.jump(tr.haltS + ON_THE_TRESTLE);
    }
    pl.anim.speed = 0;
    // the drifter: at the train until asked, then away from the asking, and then down
    const heard = ease(t, asks + 1.6, asks + 2.3);
    const down = ease(t, says + 0.3, says + 1.4);
    pl.anim.lookYaw = -0.1 - 0.25 * heard;
    pl.anim.lookPitch = (t < says ? -0.28 : -0.08) - 0.12 * down;
    this.low.light.intensity = t >= says && t < home ? 1.7 : 0.75;
    feel(pl.human, t < asks ? MOODS.plain! : { ...MOODS.sad!, press: 0.2 }, [0, -0.12]);
    // Amos: out at her, puzzled at what she did not say; then up at the face beside
    const up = ease(t, asks + 1.5, asks + 2.2);
    const a = this.amos;
    // (asked for again each frame: his own body comes a moment after the plain one)
    a.anim.seat = { y: BOX, z: 0 };
    if (!a.anim.isPlaying('sit')) a.anim.play('sit', { exclusive: false, fadeIn: 0 });
    a.anim.lookYaw = -0.15 - 0.85 * up;
    a.anim.lookPitch = -0.22 + 0.5 * up;
    feel(a.human, t < train ? MOODS.warm! : t < asks + 1.5 ? { browUp: 0.5, browOutL: 0.4 } : t < home ? { ...MOODS.sad!, frown: 0.1, lidsDown: 0 } : MOODS.warm!, [0, 0]);
  }

  override mark(name: string, out: THREE.Vector3): THREE.Vector3 | null {
    const rim = this.spaces.get('rim')!;
    if (name === 'lip') return rim.localToWorld(out.set(...LIP));
    return name === 'amos' ? rim.localToWorld(out.set(AMOS.x, -0.32, AMOS.z)) : null;
  }

  override leave(): void {
    const pl = this.g.player;
    pl.mode = 'move';
    pl.anim.lookYaw = pl.anim.lookPitch = 0;
    feel(pl.human, {}, [0, 0]);
    // back where they stood when Amos spoke to them: on the ground the game knows
    pl.placeUnchecked(this.was.at.x, this.was.at.y, this.was.at.z);
    pl.yaw = this.was.yaw;
    pl.human.root.rotation.set(0, pl.yaw, 0);
    this.g.cam.yaw = pl.yaw;
  }
}

/** A powder box, on its side: boards, a batten at each end. */
function crate(): THREE.Mesh {
  const p: THREE.BufferGeometry[] = [];
  const [w, h, d] = [0.56, BOX, 0.36];
  for (let i = 0; i < 3; i++) {
    const y = (i + 0.5) * (h / 3);
    for (const s of [-1, 1]) p.push(painted(new THREE.BoxGeometry(w, h / 3 - 0.008, 0.018), i % 2 ? 0x8a6844 : 0x7a5a39, 0.05, at(0, y, s * (d / 2 - 0.009))));
    for (const s of [-1, 1]) p.push(painted(new THREE.BoxGeometry(0.02, h / 3 - 0.008, d - 0.04), 0x6e5033, 0.05, at(s * (w / 2 - 0.012), y, 0)));
  }
  for (let i = 0; i < 3; i++) p.push(painted(new THREE.BoxGeometry(w, 0.018, d / 3 - 0.006), i === 1 ? 0x8a6844 : 0x7f5f3d, 0.05, at(0, h - 0.009, (i - 1) * (d / 3))));
  for (const s of [-1, 1]) p.push(painted(new THREE.BoxGeometry(0.05, h, 0.022), 0x5c422b, 0.05, at(s * (w / 2 - 0.05), h / 2, d / 2 + 0.008)));
  return forge(glaze(), p);
}
