// 1b. The bank. The trestle and the train go on over the river behind them; a
// lantern on the ground is the same amber the cab was. "Chained" is said over
// the hand on the cord; and then the nine it was said of, on their one chain,
// long enough to be counted before Sato says the number.
import * as THREE from 'three';
import { take } from '../props/kept';
import { MOODS } from '../../chars/folk/face';
import { lookFor } from '../../chars/looks';
import type { Actor } from '../actors';
import { Lantern } from '../props/lamp';
import { Steam } from '../props/steam';
import { OnTheBench } from './bench';
import { Cab } from './cab';
import { STORM } from './hand';
import { CORD } from './marks';
import { coachRoom, floorShade, Nine } from './nine';
import { feel, fromChest, handTo, lastWord, setPose } from './pose';
import { Drying, soak } from '../wet';
import { SceneSet } from './set';

/** The drifter's seat on the bank: the lens looks past it, down the trestle. */
const SEAT = { x: 334.6, z: 169.4, yaw: -1.62 } as const;

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _d = new THREE.Vector3();
const ease = THREE.MathUtils.smoothstep;
/** Along the line: every car of it is in the bore (the mouth is at 527). */
const IN_THE_TUNNEL = 650;

/** Where the engine is when the coach is seen: it is on the trestle then, and stays on it to the end. */
const OVER = 131;

export class RiverSet extends SceneSet {
  private bank!: THREE.Group;
  private sato!: Actor;
  private lantern!: Lantern;
  private cab!: Cab;
  private steam!: Steam;
  private puffAt = 0;
  private onHand!: { light: { intensity: number } };
  private nine!: Nine;
  private shade!: THREE.Mesh;
  private inCoach: { l: { light: { intensity: number } }; k: number }[] = [];
  private dark = false;
  private near:{ light: { intensity: number } }[] = [];

  enter(): void {
    const g = this.g;
    const tr = g.train;
    const y = g.terrain.heightAt(SEAT.x, SEAT.z);
    this.bank = this.space('bank', SEAT.x, y, SEAT.z, SEAT.yaw);
    tr.hold('story', 4);
    tr.speed = 4;
    tr.jump(121);
    tr.quiet = true;
    // (and the crew keep off it: one of them has his post at the coach's end door, where the lens will be)
    tr.scripted = true;
    for (const m of g.mobs.list) if (m.frame && tr.vehicles.some((v) => v.node === m.frame!.node)) m.gone = true;
    this.after(() => (tr.quiet = tr.scripted = false));
    g.player.mode = 'ride';
    this.cab = new Cab(this);
    this.cab.bringSam();
    this.grade({ ...STORM, warm: { in: this.cab.node, from: [0.05, -0.12, 1], color: [2.6, 0.95, 0.24] } });

    this.sato = this.bring('sato_bank', lookFor('sato'), 31, this.bank);
    this.sato.at(0.98, 0, -0.62, -0.75);
    lastWord(this.sato, () => this.wring());
    this.after(lastWord(g.player, () => this.sit()));

    this.lantern = new Lantern(1.15);
    this.lantern.root.position.set(-0.98, 0.0, 0.42);
    this.add(this.lantern.root, this.bank);
    // the lantern: low and from one side, so the far cheek is the storm's; and its kick on the other two
    this.near = [
      this.lamp([-0.9, 0.62, 0.55], 0xff8a34, 4.6, { on: this.bank, intensity: 1.25, flicker: 0.07 }),
      this.lamp([0.6, 1.5, 1.15], 0xff9a4a, 3.4, { on: this.bank, intensity: 0.32 }),
    ];
    this.onHand = this.lamp([-0.7, 3.5, -2.35], 0xffa050, 2.8, { on: this.cab.node, intensity: 0 });
    // (the three at its windows were for the roofs)
    this.st.cast.off('coach0', 'coach1', 'coach2');
    const coach = this.car(4, 'coach');
    const room = coachRoom(coach.model)!;
    this.nine = new Nine(this, room, coach.node, 'bound');
    this.shade = this.add(floorShade(room), coach.node);
    // its four lamps, each a pool of its own; and one low over the aisle, that finds the chain
    this.inCoach = [
      ...room.lamps.map((l) => ({ l: this.lamp([l.position.x * 0.72, l.position.y - 0.42, l.position.z], 0xffa24a, 3.3, { on: coach.node, intensity: 0, flicker: 0.07 }), k: 1.05 })),
      { l: this.lamp([0, 2.35, 0.2], 0xffc080, 2.6, { on: coach.node, intensity: 0 }), k: 0.4 },
    ];
    this.steam = take('steam', () => new Steam());
    this.steam.look.lit.value.setRGB(1.15, 0.62, 0.36);
    this.steam.look.dark.value.setRGB(0.26, 0.13, 0.11);
    this.steam.look.torn.value = 0.5;
    this.add(this.steam.mesh);
  }

  override mark(name: string, out: THREE.Vector3): THREE.Vector3 | null {
    if (name === 'hand') return this.cab.node.localToWorld(out.set(CORD.x, CORD.y, CORD.z));
    if (name === 'face') return this.bank.localToWorld(out.set(0, 1.02, 0.1));
    if (name === 'sato') return this.bank.localToWorld(out.set(0.98, 0, -0.62));
    return null;
  }

  override update(t: number, dt: number): void {
    const pl = this.g.player;
    soak(pl.human, 1);
    soak(this.sato.human, 1);
    // on the ground, knees up; the feet of the body are the seat less the height of a hip
    this.stand(this.bank, [0, -0.8, 0], t < this.cut(1) ? 0.55 : 0.12);
    feel(pl.human, t < this.cut(2) ? MOODS.hard! : { ...MOODS.sad, browDownL: 0.3, browDownR: 0.3, press: 0.2 }, [t < this.cut(2) ? 0.3 : 0.16, 0.05]);
    const on = this.cut(3);
    this.cab.reach(ease(t, on - 0.1, on + 0.55), 0.05 * ease(t, on + 0.55, on + 0.72));
    this.cab.update(dt);
    this.cab.sam!.at(0.13, 1.55, CORD.z + 0.14, 0.1);
    this.near.forEach((l, i) => (l.light.intensity = t < on ? (i ? 0.32 : 1.25) : 0));
    const aboard = t >= this.cut(4);
    this.onHand.light.intensity = t < on || aboard ? 0 : 1.2;
    this.nine.update(t, t - this.cut(4));
    this.shade.visible = aboard;
    this.inCoach.forEach(({ l, k }) => (l.light.intensity = aboard ? k : 0));
    if (aboard && !this.dark) {
      // (night in there but for the lamps; and the car out over the water)
      this.dark = true;
      this.g.train.jump(OVER);
      this.grade({ sun: [0.12, 0.06, 0.04], sky: [0.13, 0.09, 0.14], ground: [0.09, 0.045, 0.04], dust: 0.4 });
    }
    this.lantern.update(this.g.gfx.camera.position);

    this.puffAt -= dt;
    if (this.puffAt <= 0) {
      this.puffAt = 0.3;
      const loco = this.g.train.loco;
      this.g.train.toWorld(loco, _v.set(...loco.model.stack!), _w);
      this.steam.puff({ at: _w, vel: _d.set(0, 3.6, 0), size: 0.9, grow: 4.6, life: 4, alpha: 0.75, rise: 0.4, drag: 1.1, white: 0.5 + Math.random() * 0.3 });
    }
    this.steam.wind.set(-1.6, 0.2, 0.6);
    this.steam.update(dt, this.g.gfx.camera.position);
  }

  /** Down, wet, getting breath back: forearms on the knees. */
  private sit(): void {
    const h = this.g.player.human;
    const t = this.t;
    const breath = Math.sin(t * 3.4) * 0.5 + 0.5;
    const up = ease(t, this.cut(2) - 0.35, this.cut(2) + 0.1); // the head comes up to say it
    setPose(h, {
      hips: [0, 0, 0], spine: [0.24 - 0.12 * up + breath * 0.03, 0, 0], chest: [0.2 - 0.12 * up + breath * 0.05, 0.05, 0], neck: [-0.05 - 0.12 * up, 0, 0], head: [0.2 - 0.44 * up, 0.1, 0.03],
      // (the hips are 0.18 off the ground: the knees come up to half a metre, and both soles are flat on it)
      thighL: [-2.35, 0, 0.16], shinL: [1.96, 0, 0], footL: [0.39, 0, 0], thighR: [-2.2, 0, -0.2], shinR: [1.56, 0, 0], footR: [0.64, 0, 0],
      armL: [-1.42, 0, 0.18], foreL: [-0.27, 0, -0.4], armR: [-1.36, 0, -0.18], foreR: [-0.32, 0, 0.4],
      tailL: [0.5, 0, 0.5], tailR: [0.5, 0, -0.5], tailL2: [0.2, 0, 0], tailR2: [0.2, 0, 0],
    });
  }

  /** Two hands at one sleeve's end, and a twist. */
  private wring(): void {
    const h = this.sato.human;
    const k = Math.sin(this.t * 2.3) * 0.03;
    // (the hands know what they are doing: he looks at the one on the ground)
    setPose(h, { spine: [0.08, 0, 0], chest: [0.1, -0.06, 0], neck: [0.1, -0.08, 0], head: [0.2, -0.16, 0.03] });
    feel(h, MOODS.warm!, [-0.1, -0.22]);
    handTo(h, 'R', fromChest(h, -0.07, -0.06 + k, 0.34, _v), _w.set(-0.7, -0.7, 0));
    handTo(h, 'L', fromChest(h, 0.06, -0.1 - k, 0.32, _v), _w.set(0.7, -0.7, 0));
  }

  override leave(): void {
    const pl = this.g.player;
    pl.mode = 'move';
    pl.human.root.rotation.set(0, pl.yaw, 0);
    feel(pl.human, {}, [0, 0]);
    // the platform, dry, and Sato with the rest of it
    this.st.page.black(1, 0);
    // (and the train gone on into the tunnel: most of a minute before it is round again)
    this.g.train.hold('story', null);
    this.g.train.jump(IN_THE_TUNNEL);
    this.st.beside('sato');
    // "Sit. Breathe."
    const sato = this.st.npcAt('sato');
    const bench = sato && OnTheBench.sit(this.g, sato);
    if (bench) this.st.goOn(bench);
    this.st.goOn(new Drying(() => [this.g.player.human, this.st.npcAt('sato')?.human]));
    this.st.later(0.25, () => this.st.page.black(0, 0.7));
  }
}
