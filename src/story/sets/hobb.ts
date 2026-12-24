// 9. Ma Hobb (docs/v3/art/scenes/ma-hobb.jpg). A rocker, a cigar put to the end
// of a slow match; the spark going away from us along a row of kegs, with the
// river a long way under it; and Ma, on her feet, with Wen Li behind the bars at
// her back. A blow ends it.
//
// It is played on the Landing itself (world/places/houses.ts, buildLanding):
// the cage and the kegs are the world's. The rocker is the scene's own, because
// it rocks. The acting is Motion's (chars/acting.ts, hobb_fuse).
import * as THREE from 'three';
import { take } from '../props/kept';
import { MOODS } from '../../chars/folk/face';
import { lookFor } from '../../chars/looks';
import type { Mob } from '../../game/mobs/mob';
import { HOUSES } from '../../world/houses';
import type { Actor } from '../actors';
import { cigar, kegs, match, rocker } from '../props/powder';
import { portrait, vowels } from '../props/portrait';
import { Sparks } from '../props/sparks';
import { Steam } from '../props/steam';
import { ember } from '../props/stuff';
import { feel } from './pose';
import { HOBB } from './marks';
import { SceneSet } from './set';

const CLIP = 'hobb_fuse';
const LONG = 6;
const Y = HOUSES.wharf.y;
/** Her end of the wharf: the rock and the keg stack behind her, the river on her left hand. */
const CHAIR = { x: 80.9, z: 332.9, yaw: 0.5 } as const;
/** Before the cage's west bars. She faces up the yard, to whoever is coming. */
const BARS = { x: 85.78, z: 334.75, yaw: -Math.PI / 2 - 0.35 } as const;
// The west wall of the cage has a gap across its centre, between
// the two bars at +/- 0.19 m (buildLanding in world/places/houses).
const CAGE = { x: 87.5, z: 335.5, bar: 0.19 } as const;
/** The kegs of the second picture: down the wharf's river side from the last ladder to the derrick, and the match along them. */
const ROW = { x: 94.6, z0: 329.6, step: 1.7, n: 7 } as const;

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const ease = THREE.MathUtils.smoothstep;

/** Near enough to have come for her: on the wharf, or stepping down to it. */
export const onLanding = (p: { x: number; y: number; z: number }): boolean => {
  const w = HOUSES.wharf;
  return p.x > w.x0 - 3 && p.x < w.x1 + 2 && p.z > w.z0 - 9 && p.z < w.z1 + 1 && p.y < Y + 5 && p.y > Y - 1;
};

export class HobbSet extends SceneSet {
  private ma!: Actor;
  private wen!: Actor;
  private readonly barL = new THREE.Object3D();
  private readonly barR = new THREE.Object3D();
  private readonly foes: Mob[] = [];
  private chair!: THREE.Mesh;
  private smoke!: ReturnType<typeof cigar>;
  private inHand!: THREE.Mesh;
  private sparks!: Sparks;
  private steam!: Steam;
  private point!: THREE.Mesh;
  private run!: THREE.CatmullRomCurve3;
  private row!: THREE.Object3D;
  private lit: { l: ReturnType<SceneSet['lamp']>; k: number; shot: number }[] = [];
  private burnAt = 0;
  private wispAt = 0;
  private speak!: ReturnType<typeof portrait>;
  private coal!: ReturnType<SceneSet['lamp']>;

  enter(): void {
    const g = this.g;
    // Ma's guard stands directly in front of the chair, between us and the fuse.
    for (const m of g.mobs.list) {
      if (m.dead || (m.def.id !== 'boss_ma_hobb' && Math.hypot(m.pos.x - CHAIR.x, m.pos.z - CHAIR.z) > 3.5)) continue;
      const was = m.body.root.visible;
      this.after(m.waitForEntrance());
      this.foes.push(m);
      this.after(() => { m.body.root.visible = was; });
    }
    this.away('wen');

    const deck = this.space('wharf', 0, Y, 0, 0);
    const seat = this.space('chair', CHAIR.x, Y, CHAIR.z, CHAIR.yaw);
    const bars = this.space('bars', BARS.x, Y, BARS.z, BARS.yaw);
    // (a keg on the back in her own sitting room is for the fight)
    this.ma = this.bring('hobb', {
      ...lookFor('boss_ma_hobb'), pack: undefined, smoke: false, age: 0.96, skin: 0xb77855,
      hair: 0xbab2aa, tinCol: 0x51343a, coatCol: 0x542236,
      face: { smile: 0.007, eyeSize: 1.14, browArch: 0.006, mouthW: 1.13, lid: 0.48, cheek: 0.005 },
    }, 23, deck, this.foes.find(m => m.def.id === 'boss_ma_hobb')?.body.speaker?.());
    this.speak = portrait(this.ma.human);
    this.ma.at(CHAIR.x, 0, CHAIR.z, CHAIR.yaw);
    this.chair = this.add(rocker(), seat);
    this.smoke = cigar();
    this.inHand = match([[0, 0.012, 0], [0.004, -0.03, 0.004], [0.03, -0.16, 0.02], [0.02, -0.42, 0.05], [0.09, -0.72, 0.12], [0.3, -0.815, 0.3], [0.9, -0.82, 0.55]]);
    this.after(() => {
      for (const o of [this.smoke.root, this.inHand]) {
        o.removeFromParent();
        o.traverse((c) => (c as THREE.Mesh).geometry?.dispose());
      }
    });
    this.sparks = take('sparks', () => new Sparks());
    this.add(this.sparks.mesh, deck);
    this.steam = take('steam', () => new Steam());
    this.steam.look.lit.value.setRGB(0.95, 0.7, 0.58);
    this.steam.look.dark.value.setRGB(0.3, 0.22, 0.27);
    this.steam.look.torn.value = 0.8;
    this.add(this.steam.mesh);

    // ---- the row, and the match laid along it from keg to keg
    const at: [number, number, number, number][] = [];
    const cord: THREE.Vector3Tuple[] = [[ROW.x - 1.15, 0.02, ROW.z0 - 1.9]];
    for (let i = 0; i < ROW.n; i++) {
      const x = ROW.x + 0.1 * Math.sin(i * 2.3);
      const z = ROW.z0 + i * ROW.step;
      at.push([x, 0, z, i * 1.7]);
      if (i % 3 === 1) at.push([x + 0.1, 0.72, z + 0.02, i]);
      cord.push([x - 0.5, 0.02, z - 0.7], [x - 0.36, 0.02, z]);
    }
    this.row = this.add(kegs(at), deck);
    this.add(match(cord), this.row);
    this.run = new THREE.CatmullRomCurve3(cord.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.4);
    this.point = this.add(new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), ember(0xffd28a, 9)), deck);

    // ---- Wen, in there
    this.wen = this.bring('wen', lookFor('wen'), 17, deck);
    this.wen.at(CAGE.x - 0.59, 0.08, CAGE.z + 0.16, BARS.yaw - 0.06);
    deck.add(this.barL, this.barR);
    this.barL.position.set(CAGE.x - 0.95, 1.42, CAGE.z + CAGE.bar);
    this.barR.position.set(CAGE.x - 0.95, 1.46, CAGE.z - CAGE.bar);

    const lamp = (s: number, on: THREE.Object3D, at0: [number, number, number], c: number, r: number, k: number, flicker = 0) => {
      const l = this.lamp(at0, c, r, { on, intensity: 0, flicker });
      this.lit.push({ l, k, shot: s });
      return l.light;
    };
    // the evening on one side of her face, the match on the other
    this.coal = this.lamp([0, 0, 0], 0xff6929, 0.51, { intensity: 0, flicker: 0.1 });
    lamp(0, seat, [1.15, 1.7, 0.47], 0xff9a58, 2.5, 0.5);
    lamp(0, seat, [-0.9, 1.9, -0.7], 0xff8a3c, 2.6, 0.9, 0.1);
    lamp(1, deck, [ROW.x - 0.6, 0.35, ROW.z0], 0xffb050, 2.4, 1.6, 0.4);
    lamp(2, bars, [1.1, 1.9, 0.65], 0xff9c5e, 3.1, 0.62);
    // Catch Wen under the brim, across the opening her hands frame.
    lamp(2, deck, [CAGE.x - 1.12, 1.61, CAGE.z - 0.17], 0xffd5a1, 1.36, 1.22).moves = true;
    this.grade({ eye: 1, exposure: 0.8, bloom: 0.18, vignette: 1.05 });
    this.update(0, 0);
  }

  override mark(name: string, out: THREE.Vector3): THREE.Vector3 | null {
    if (name === 'hobb') return this.ma.root.getWorldPosition(out);
    if (name === 'face') return this.ma.human.sockets.head.getWorldPosition(out);
    if (name === 'spark') return this.point.getWorldPosition(out);
    return null;
  }

  override update(t: number, dt: number): void {
    for (const m of this.foes) m.body.root.visible = false;
    const [, wharf, bars] = [0, 1, 2].map((i) => this.cut(i)) as [number, number, number];
    const shot = t + dt < wharf ? 0 : t + dt < bars ? 1 : 2;
    this.row.visible = shot === 1;
    this.chair.visible = shot === 0;
    // Wen is seen at a distance through the bars, behind Ma.
    if ('pin' in this.wen.human) this.wen.human.pin = 'mid';
    for (const { l, k, shot: s } of this.lit) l.light.intensity = s === shot ? k : 0;

    // ---- her
    if (shot < 2) this.ma.at(CHAIR.x, 0, CHAIR.z, CHAIR.yaw);
    else {
      // (the clip has walked her 0.38 m out of the chair by now)
      const f = 0.38;
      this.ma.at(BARS.x - Math.sin(BARS.yaw) * f, 0, BARS.z - Math.cos(BARS.yaw) * f, BARS.yaw);
    }
    if (t < bars && t + dt >= bars) this.ma.changeAtCut();
    this.ma.stage(CLIP, Math.min(0.999, t / LONG));
    const a = this.ma.anim;
    this.ma.root.visible = shot !== 1;
    this.wen.root.visible = shot === 2;
    // Rebind on a body swap, when the new hands and sockets arrive.
    this.wen.anim.grip('L', this.barL);
    this.wen.anim.grip('R', this.barR);
    feel(this.wen.human, MOODS.startled!, [-0.25, 0.05]);
    const marks = a.acting?.marks;
    if (marks?.rocker) {
      this.chair.position.copy(marks.rocker.position);
      this.chair.quaternion.copy(marks.rocker.quaternion);
    }
    if (marks?.cigar && this.smoke.root.parent !== marks.cigar) marks.cigar.add(this.smoke.root);
    if (marks?.fuse && this.inHand.parent !== marks.fuse) marks.fuse.add(this.inHand);
    this.smoke.root.visible = this.inHand.visible = shot === 0;
    const open = vowels(t, [3.38, 3.65, 3.88, 4.42, 4.57, 4.8, 5.02, 5.21, 5.5]);
    if ('face' in this.ma.human) a.acting!.mood.jaw = open * .47;
    else this.speak(open);
    this.smoke.tip.getWorldPosition(this.coal.at);
    this.coal.light.intensity = shot === 0 ? 0.047 + 0.11 * vowels(t, [HOBB.cigar, HOBB.fuse]) : 0;

    // ---- the cigar's own smoke, and the match when it takes
    this.wispAt -= dt;
    if (shot === 0 && this.wispAt <= 0) {
      this.wispAt = 0.09;
      this.smoke.tip.getWorldPosition(_v);
      this.steam.puff({ at: _v, vel: _w.set(0.12 + Math.random() * 0.05, 0.2, 0.03), size: 0.014, grow: 5, life: 1.7, alpha: 0.19, rise: 0.05, drag: 0.6, swell: 0.12 });
    }
    this.burnAt -= dt;
    if (shot === 0 && t >= HOBB.fuse && this.burnAt <= 0) {
      this.burnAt = 0.035;
      marks?.fuse?.getWorldPosition(_v);
      this.spaces.get('wharf')!.worldToLocal(_v);
      this.sparks.burst(4, _v, _w.set(0, 0.7, 0), 1.7, 0.4);
    }
    // ---- away along the kegs
    const k = ease(t, wharf - 0.6, bars + 0.4);
    this.run.getPointAt(Math.min(1, k), _v);
    this.point.position.copy(_v).setY(_v.y + 0.012);
    this.point.visible = shot === 1;
    if (shot === 1) {
      this.lit.find((x) => x.shot === 1)!.l.at.copy(_v).setY(0.3);
      if (this.burnAt <= 0) {
        this.burnAt = 0.03;
        this.sparks.burst(4, this.point.position, _w.set(0, 1.5, 0), 2.6, 0.5);
        this.spaces.get('wharf')!.localToWorld(_v);
        this.steam.puff({ at: _v, vel: _w.set(0, 0.35, 0), size: 0.07, grow: 7, life: 1.6, alpha: 0.4, rise: 0.12, drag: 0.8, swell: 0.1 });
      }
    }
    this.sparks.update(dt);
    this.steam.update(dt, this.g.gfx.camera.position);
  }

  override leave(): void {
    this.ma?.anim.stop(CLIP);
  }
}
