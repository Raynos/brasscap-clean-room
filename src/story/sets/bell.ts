// 5. The Bell (docs/v3/art/scenes/the-bell.jpg). The bell that counted them, in
// the water under the mission; the street, hearing nothing, and what it does
// about it; Ada, waiting for the next one; and what the bell was for, in a
// clerk's hand. Nobody speaks and nothing is played over it.
//
// The scene is `ledger`, the last of quest 5: the page is read at the altar,
// where the drifter is stood for it, and left. One who beat him at the bottom
// of the well is put back there: what he dropped lies at their feet.
import * as THREE from 'three';
import { take } from '../props/kept';
import { MOODS } from '../../chars/folk/face';
import { lookFor } from '../../chars/looks';
import { MISSION, OCULUS, room as rooms } from '../../world/mission';
import type { Actor } from '../actors';
import { bell, Ledger } from '../props/book';
import { Hand } from '../props/hand';
import { HANDS } from '../hands-ahead';
import { Pool, shaft } from '../props/pool';
import { feel, fingerOn } from './pose';
import { SceneSet } from './set';

/** Where it lies in the pool, from the middle of it, and which way its mouth has come round. (The well's own bucket hangs at 0.3, 0.2: the lens looks by it.) */
const LIES = { at: [-0.4, 0.1, -0.5], mouth: [0.74, 0.34, 0.58] } as const;
/** Three on Main Street, looking up; the lens goes by them northward. */
const STREET = { x: 223.6, z: 98, yaw: Math.PI } as const;
const THREE_OF_THEM: readonly { who: string; look: () => ReturnType<typeof lookFor>; x: number; z: number; yaw: number; clip: string }[] = [
  // (the wire's own man: he set the town's clock by it every noon)
  { who: 'wicks', look: () => lookFor('wicks'), x: 0.42, z: 2.1, yaw: Math.PI - 0.3, clip: 'hat_off_heart' },
  { who: 'mags', look: () => lookFor('mags'), x: -0.3, z: 3.2, yaw: Math.PI - 0.1, clip: '' },
  { who: 'doc', look: () => lookFor('doc'), x: -1.15, z: 4.8, yaw: Math.PI + 0.25, clip: 'hat_off_slow' },
];
/** Ada at the door of her office (the west side of the street: it faces east). */
const ADA = { x: 218.55, z: 62.1, yaw: Math.PI / 2 } as const;
/** The altar's top, and the book open at its edge; the reader has the nave behind them. */
const DESK = { x: 99.94, y: 337.549, z: 219.2, yaw: -Math.PI / 2 } as const;
const READS = { x: 99.16, y: 336.46, z: 219.2, yaw: Math.PI / 2 } as const;

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const ease = THREE.MathUtils.smoothstep;

/** The water under the bell, and the light down on it. */
export const bellPool = (): Pool => new Pool(2.27);
export const bellShaft = (): THREE.Mesh => shaft(0.85, 1.05, 5, [1.3, 0.95, 0.6]);

export class BellSet extends SceneSet {
  private pool!: Pool;
  private folk: { a: Actor; clip: string }[] = [];
  private ada!: Actor;
  private book!: Ledger;
  private hand!: Hand;
  private onPage!: { light: { intensity: number } }[];
  private onAda!: { light: { intensity: number } }[];
  private inWater!: { light: { intensity: number } }[];
  private candles!: (k: number) => void;
  /** Where they stood at the bottom of the well, if that is where it was won. */
  private below: { at: THREE.Vector3; yaw: number; cam: number } | null = null;
  private torches!: (k: number) => void;

  enter(): void {
    const g = this.g;
    // ---- the Cistern
    const c = rooms('cistern');
    // (the one the fight left there, combat's deacon-fall.ts, gives way to the picture's)
    const hinges = g.world.dresser.hinges, down = g.rpg.quests.past('mq05', 6);
    hinges.show('cistern-bell', false);
    this.after(() => hinges.show('cistern-bell', down));
    const pond = this.space('cistern', OCULUS.x, c.floorY + 0.43, OCULUS.z, 0);
    this.pool = take('pool', bellPool);
    this.add(this.pool.mesh, pond);
    const b = bell();
    const mouth = _v.set(...LIES.mouth).normalize();
    b.quaternion.setFromUnitVectors(_w.set(0, -1, 0), mouth);
    b.position.set(...LIES.at).addScaledVector(mouth, -0.42);
    this.add(b, pond);
    pond.updateWorldMatrix(true, false);
    pond.localToWorld(_v.set(LIES.at[0], LIES.at[1], LIES.at[2]));
    this.pool.thing.value.set(_v.x, _v.y, _v.z, 0.42);
    this.pool.hole.value.set(OCULUS.x, OCULUS.y0, OCULUS.z, OCULUS.r * 0.8);
    const light = take('shaft', bellShaft);
    light.position.y = 2.5;
    this.add(light, pond);
    this.inWater = [this.lamp([0.3, 2.3, 0.35], 0xffcf90, 3.4, { on: pond, intensity: 0 }), this.lamp([-1.7, 0.7, -1.5], 0xff9a48, 3, { on: pond, intensity: 0, flicker: 0.12 })];

    // ---- the street
    const y = g.physics.groundY(STREET.x, g.terrain.heightAt(STREET.x, STREET.z) + 2, STREET.z, 5);
    const street = this.space('street', STREET.x, y, STREET.z, STREET.yaw);
    for (const p of THREE_OF_THEM) {
      const a = this.bring(p.who, p.look(), 31 + this.folk.length, street);
      a.at(p.x, 0, p.z, p.yaw);
      this.folk.push({ a, clip: p.clip });
    }
    // ---- her porch
    const up = g.physics.groundY(ADA.x, g.terrain.heightAt(ADA.x, ADA.z) + 2, ADA.z, 5);
    const porch = this.space('office', ADA.x, up, ADA.z, ADA.yaw);
    this.away('larkin', 'wicks', 'mags', 'doc');
    this.noWalkers();
    // (the Cistern's torches and its cold well light are for walking in it; the picture has one light, from above)
    this.torches = this.worldLamps(new THREE.Vector3(OCULUS.x, c.floorY + 1, OCULUS.z), 12);
    this.ada = this.bring('larkin', lookFor('larkin'), 5, porch).at(0, 0, 0, 0);
    this.onAda = [this.lamp([0.9, 1.75, 1.1], 0xffb070, 3, { on: porch, intensity: 0 }), this.lamp([-0.9, 2.1, -0.3], 0xff8a4a, 2.4, { on: porch, intensity: 0 })];

    // ---- the page
    const desk = this.space('desk', DESK.x, DESK.y, DESK.z, DESK.yaw);
    this.book = new Ledger(this.st.name);
    this.add(this.book.root, desk);
    this.after(() => this.book.dispose());
    this.hand = new Hand(HANDS.ledger(g.state.getFlag('drifter')));
    this.add(this.hand.root, desk);
    this.onPage = [this.lamp([-0.5, 0.34, -0.3], 0xffb878, 2.0, { on: desk, intensity: 0 }), this.lamp([0.7, 0.5, -0.5], 0xff9a4c, 1.6, { on: desk, intensity: 0, flicker: 0.05 })];

    // (the altar's own candles would burn the page white at a hand's breadth)
    this.candles = this.worldLamps(new THREE.Vector3(DESK.x, DESK.y, DESK.z), 9);

    const pl = g.player;
    if (pl.pos.y < MISSION.top - 3 && Math.hypot(pl.pos.x - OCULUS.x, pl.pos.z - OCULUS.z) < 14) this.below = { at: pl.pos.clone(), yaw: pl.yaw, cam: g.cam.yaw };
    pl.teleport(READS.x, READS.y, READS.z, READS.yaw);
    pl.anim.stopAll();
    g.cam.yaw = READS.yaw;
    this.grade({ eye: 1, vignette: 1.05, warm: { in: desk, from: [-0.75, 0.5, 0.55], color: [2.3, 1.35, 0.6] }, cool: [0.3, 0.2, 0.34] });
  }

  override mark(name: string, out: THREE.Vector3): THREE.Vector3 | null {
    if (name === 'bell') return this.spaces.get('cistern')!.localToWorld(out.set(LIES.at[0], LIES.at[1], LIES.at[2]));
    if (name === 'page') return this.spaces.get('desk')!.localToWorld(this.book.on(0.5, 5.5, out));
    if (name === 'sold') return this.spaces.get('desk')!.localToWorld(this.book.on(0.4, 6.5, out));
    return null;
  }

  override update(t: number): void {
    const [, street, ada, page, sold] = [0, 1, 2, 3, 4].map((i) => this.cut(i)) as [number, number, number, number, number];
    const lit = (ls: { light: { intensity: number } }[], on: boolean, ks: number[]) => ls.forEach((l, i) => (l.light.intensity = on ? ks[i]! : 0));
    lit(this.inWater, t < street, [0.7, 0.25]);
    lit(this.onAda, t >= ada && t < page, [1.0, 0.45]);
    lit(this.onPage, t >= page, [0.8, 0.1]);
    this.torches(t < street ? 0.28 : 1);
    this.candles(t >= page ? 0.06 : 1);
    // (what the bronze has to mirror is the light down the well; what the page's hand has, a low window. A white page a hand off is stopped down for)
    if (t < street) this.grade({ exposure: 0.6, warm: { in: this.spaces.get('cistern')!, from: [0.1, 1, 0.25], color: [0.75, 0.6, 0.4] } });
    else if (t < page) this.grade({ exposure: 1 });
    // (at the desk one lamp makes the picture, low across the page from the left: the day would lie flat on it)
    else this.grade({ exposure: 0.62, sun: [0, 0, 0], sky: [0.2, 0.15, 0.17], ground: [0.1, 0.06, 0.04], warm: { in: this.spaces.get('desk')!, from: [-0.75, 0.5, 0.2], color: [0.7, 0.45, 0.24] } });
    // the rings, nearly done
    this.pool.stir.value = 0.75 * Math.exp(-t * 0.55);
    // ---- they had set their clocks by it: up to where the sound would come from, and then the hats
    const s = t - street;
    for (const [i, { a, clip }] of this.folk.entries()) {
      a.root.visible = s >= -0.2 && t < ada;
      if (clip && s >= 0) {
        if (a.anim.acting?.name !== clip) a.anim.play(clip);
        a.anim.lookYaw = 0;
        // (as far as the hat on the chest: they look up still, nobody bows)
        a.anim.scrub(clip, (i ? Math.min(2.55, 1.35 + s * 1.1) : Math.min(2.31, 0.35 + s * 0.95)) / 4);
      } else {
        // (at the hat beside her first, and only then up)
        const after = ease(s, 0.5, 1.4);
        feel(a.human, MOODS.plain!, [0.25 * (1 - after), 0.3 * after]);
        a.anim.lookYaw = 0.5 * (1 - after);
        a.anim.lookPitch = 0.7 * after - 0.05;
        continue;
      }
      // up, to where it would come from (and against the clip's own bow)
      a.anim.lookPitch = 0.42 - 0.06 * i + 0.75 * ease(s, 1.0, 2.0);
    }
    // ---- Ada: waiting for the next, and it does not come
    this.ada.root.visible = t >= ada - 0.2 && t < page;
    const up = ease(t, ada + 0.3, ada + 1.2);
    feel(this.ada.human, { ...MOODS.hard, browUp: 0.25 * up }, [0.1, -0.05 + 0.3 * up]);
    this.ada.anim.lookPitch = -0.05 + 0.4 * up;
    // ---- the finger down the page, to him
    if (t >= page - 0.2) {
      const down = ease(t, page + 0.3, sold - 0.9);
      const row = 1.4 + 4.15 * down;
      this.point(0.3 + 0.12 * Math.sin(down * 9), row, 0.02 * (1 - ease(t, page, page + 0.5)) + 0.05 * ease(t, sold - 0.25, sold));
      this.hand.root.visible = t < sold;
      this.book.ink(ease(t, sold + 0.05, sold + 1.3));
    }
  }

  /** The tip of the first finger on a place of the page, `off` it. */
  private point(u: number, row: number, off: number): void {
    this.book.on(u, row, _w);
    _w.y += 0.006 + off;
    fingerOn(this.hand, _w, this.spaces.get('desk')!);
  }

  override leave(): void {
    const pl = this.g.player, b = this.below;
    if (b) pl.teleport(b.at.x, b.at.y, b.at.z, b.yaw);
    else pl.teleport(READS.x, READS.y, READS.z, READS.yaw);
    this.g.cam.yaw = b ? b.cam : READS.yaw;
  }
}
