// The points, the engine, the people, the cars they have left her and
// the last hand. Nothing aboard can send train:boarded on the player's behalf.
import { Group, MathUtils, Mesh, Vector3 } from 'three';
import { MeshBuilder } from '../../chars/build';
import { lookFor } from '../../chars/looks';
import { B } from '../../chars/skeleton';
import { makeLit } from '../../render/lit';
import { POINTS, setPoints } from '../../world/underhalt-points';
import type { Actor } from '../actors';
import type { Passengers, Platform } from '../boarding';
import { BOXES, clothes, HELP } from '../passengers';
import { Lantern } from '../props/lamp';
import { group } from '../props/passenger';
import type { P3 } from '../scene-def';
import { joined } from '../step';
import { arriving, DECK, DIRT, heading, RETURN, station } from '../underhalt';
import { ABOARD as M } from './marks';
import { handTo, lastWord, setPose } from './pose';
import { SceneSet } from './set';
import { MINE } from './wakes';

const ease = MathUtils.smoothstep;
const v = new Vector3(), pole = new Vector3();

export class AboardSet extends SceneSet {
  private riders!: Passengers;
  private sato!: Actor;
  private will!: Actor;
  private platform!: Platform;
  private readonly walking = new Group();
  private readonly swing = new Group();
  private readonly lampRear = new Lantern(1.35);
  private readonly warm: ReturnType<SceneSet['lamp']>[] = [];
  private coach!: Group;
  private plank!: Mesh;
  private grip?: Vector3;
  private dust = false;
  private steam = false;

  override place(space: string, p: P3, out: Vector3): Vector3 | null {
    return space === 'strip' ? station(p, out) : super.place(space, p, out);
  }

  enter(): void {
    const tr = this.g.train;
    tr.hold('boarding', 0);
    tr.scripted = tr.quiet = true;
    tr.speed = 0;
    this.after(() => this.st.boarding.release());
    ({ riders: this.riders, platform: this.platform } = this.st.boarding.take());
    this.noCrew();
    this.away('sam', 'wen', 'sato');
    const engine = this.car(0, 'engine').node;
    this.coach = this.car(4, 'coach').node;
    const rear = this.car(7, 'caboose').node;
    this.space('world', 0, 0, 0, 0);
    this.grade({ ...MINE, exposure: 1, sky: [0.21, 0.24, 0.32], ground: [0.11, 0.08, 0.084], dust: 0.12,
      warm: { in: this.coach, from: [0.68, 0.46, 0.55], color: [1.26, 0.73, 0.33] } });

    // The stand is nearer the lens than the signal. Only release the
    // grip when the weight is all the way down.
    this.after(lastWord(this.g.player, () => {
      if (this.t >= M.wheels) return;
      const k = 1 - ease(this.t, 0.78, 1.24);
      const h = this.g.player.human;
      setPose(h, { spine: [0.29, 0.06, -0.09], chest: [0.12, 0, -0.08], head: [0.24, -0.6, 0] }, k);
      if (this.grip) handTo(h, 'R', this.grip, pole.set(-1, -0.9, -0.3), k);
    }));
    this.sato = this.bring('sato', lookFor('sato'), 42, engine).at(1.24, 1.55, -2.07, 1.43);
    lastWord(this.sato, () => {
      const h = this.sato.human;
      setPose(h, { spine: [0.56, 0, 0], chest: [0.22, -0.16, 0.064], head: [-0.51, -0.57 + 0.77 * ease(this.t, 4.4, 8.2), 0] });
      for (const s of [-1, 1]) handTo(h, s > 0 ? 'L' : 'R',
        engine.localToWorld(v.set(1.575, 2.385, -2.07 - 0.205 * s)), pole.set(0.25 * s, -0.26, -1));
    });
    this.add(this.walking);
    // These are the ones hidden behind the door jamb in the last shot.
    const line = BOXES[1]!.slice(3, 9);
    this.walking.add(group(line, [-6.75, -6.16, -5.55, -4.82, -4.15, -3.43].map((a, i) =>
      ({ at: station([a, 2.67 + 0.25 * i + 0.27 * (i % 2), DECK]), yaw: heading(a) - 2.03, seat: 0 }))));

    // A board spans the gap for the hurt one. The original clip comes
    // down three steps. Keep the weight transfer and take out the rise.
    const boards = new MeshBuilder();
    for (let j = 0; j < 3; j++) boards.box(1.68, 1.17, 5.39 + j * 0.26, 0.94, 0.06, 0.25, [0x926544, 0x755638, 0x8a6544][j]);
    this.plank = this.add(new Mesh(boards.geometry(), makeLit()), this.coach);
    const hurt = HELP[1]!;
    this.will = this.bring('will', clothes(hurt), hurt.lamp, this.coach);
    lastWord(this.will, () => {
      const k = this.riders.pull, h = this.will.human;
      setPose(h, { chest: [0.29 - 0.19 * k, -0.11, -0.08], head: [-0.44 + 0.26 * k, -0.06, 0.19] });
      handTo(h, 'L', joined(this.coach, k, v), pole.set(0.65, -1, -0.4));
    });

    this.add(this.swing, rear).position.set(0.43, 3.31, 3.67);
    this.swing.add(this.lampRear.root);
    this.lampRear.root.position.y = -0.36 * 1.35;
    this.warm.push(
      this.lamp([2.31, 3.26, -1.23], 0xffb468, 3.45, { on: engine }),
      this.lamp([2.57, 3.82, 6.43], 0xffc77e, 5.8, { on: this.coach }),
      this.lamp([0.47, 3.23, 1.15], 0xffa448, 5.8, { on: this.coach }),
      this.lamp(Lantern.LIGHT, 0xffa43e, 4.1, { on: this.lampRear.root, flicker: 0.082 }),
    );
  }

  override update(t: number, dt: number): void {
    const g = this.g, tr = g.train, h = g.world.dresser.hinges;
    const now = t + dt;
    const turning = ease(now, 0.14, 0.83);
    h.set(POINTS.lever, turning);
    h.set(POINTS.blades, ease(now, 0.39, 0.74));
    h.set(POINTS.signal, ease(now, M.throw, 1.07));
    if (now < 1.3) this.grip = h.hands(POINTS.lever)[0];

    const at = arriving(now, tr.underhaltA, tr.underhaltB);
    const speed = now < M.brake ? 2.4 * MathUtils.clamp(now - M.wheels, 0, 1)
      : 9 * Math.max(0, M.stop - now) / (M.stop - M.brake) ** 2;
    if (tr.s !== at) tr.jump(at);
    tr.hold('boarding', speed);
    tr.speed = speed;

    const before = now < M.brake, close = now >= M.hands && now < M.rear;
    const p = this.riders;
    this.sato.root.visible = this.platform.far.visible = before;
    this.platform.root.visible = now < M.hands;
    this.walking.visible = !before && now < M.hands;
    this.will.root.visible = this.plank.visible = close;
    this.swing.visible = now >= M.rear && now < M.wait;
    for (const mesh of p.inside) mesh.visible = !before;
    p.ashore(before ? this.platform.root : null);
    p.helping = close;
    // We cut away with Will's wrist against Sam's chest. See that same
    // hand open and come out again, this time for the player.
    p.pull = close ? ease(now, M.pull - 0.25, 12.75) : now >= M.rear ? 1 - ease(now, M.wait, M.wait + 0.68) : 0;
    if (this.walking.visible) {
      this.platform.carriers.approach(MathUtils.clamp((now - M.brake) / (M.hands - M.brake), 0, 1));
    }
    if (this.platform.root.visible) this.platform.carriers.update(dt);
    if (close) {
      if (this.will.anim.acting?.name !== 'step_helped') this.will.anim.play('step_helped');
      this.will.at(2.97 - 1.23 * p.pull, 1.14 - 0.38 * p.pull, 5.44, -1.34);
      this.will.anim.scrub('step_helped', 0.76 - 0.58 * p.pull);
      this.will.anim.update(0);
      const feet = this.will.human.rig.bones;
      const boots = Math.min(feet[B.footL]!.getWorldPosition(v).y, feet[B.footR]!.getWorldPosition(v).y);
      this.will.root.position.y += this.coach.getWorldPosition(v).y + 1.265 - boots;
      this.will.anim.update(0);
    }
    p.update(dt, now >= 9.7 && now < M.rear);
    this.hideDrifter(!before && now < M.wait);
    if (before || now >= M.wait) {
      const first = now < M.wait;
      const at = station(first ? [18.35, 3.68, DIRT] : RETURN, v);
      this.stand(this.spaces.get('world')!, [at.x, at.y, at.z], first ? heading(18.35) - 2.71 * ease(now, 0.79, 1.99) : -0.63);
    }

    this.warm[0]!.light.intensity = before ? 1.14 : 0;
    this.warm[1]!.light.intensity = before ? 0 : close ? 0.76 : 1.19;
    this.warm[2]!.light.intensity = before ? 0 : 1.62;
    this.warm[3]!.light.intensity = this.swing.visible ? 1.54 : 0;
    if (!this.steam && now > 1.04 && before) {
      this.steam = true;
      g.vfx.burst(station([11, 1.15, 0.65], v), { n: 20, speed: [0.5, 1.8], up: 0.78, spread: 0.28, life: [0.55, 1.42], size: [0.32, 0.83], color: [0.47, 0.48, 0.55], gravity: -0.35 });
    }
    if (this.swing.visible) {
      const s = Math.max(0, now - M.dust);
      this.swing.rotation.z = 0.59 * Math.sin(5.44 * s) * Math.exp(-0.42 * s);
      this.lampRear.update(g.gfx.camera.position);
      if (!this.dust && s > 0) {
        this.dust = true;
        g.cam.shake(0.15);
        for (let i = 0; i < 4; i++) g.vfx.burst(station([-21 - i * 1.72, 1.43, 4.16], v), {
          n: 20, spread: 1.19, speed: [0.2, 1.36], life: [0.82, 1.6], size: [0.027, 0.094], color: [0.68, 0.51, 0.34], gravity: 9.5,
        });
      }
    }
  }

  override leave(): void {
    const tr = this.g.train;
    try {
      tr.speed = 0;
      tr.jump(tr.underhaltB);
      setPoints(this.g.world.dresser.hinges, 1);
    } finally {
      tr.scripted = tr.quiet = false;
      tr.hold('boarding', null);
    }
  }
}
