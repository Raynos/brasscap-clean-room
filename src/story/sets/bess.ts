// 8. Boiler Bess (docs/v3/art/scenes/boiler-bess.jpg). A shovel going into the
// fire, somebody getting up from her knee with a maul, and a grin that knows
// you. A blow ends it at once.
//
// The acting is Motion's (chars/acting.ts, bess_firebox) and carries the shovel
// and the maul. The cab is the close-up one of the first scene, in the real cab
// of the real train. It is one room and two marks in it: at the fire for the
// shovel, a step back from it for the rest, so that the lens has the fire at
// its back and her whole length in front of it.
import * as THREE from 'three';
import { lookFor } from '../../chars/looks';
import type { Mob } from '../../game/mobs/mob';
import type { Actor } from '../actors';
import { take } from '../props/kept';
import { at, forge, painted, rivets } from '../props/plate';
import { Sparks } from '../props/sparks';
import { metal } from '../props/stuff';
import { Cab } from './cab';
import { BESS } from './marks';
import { SceneSet } from './set';

const CLIP = 'bess_firebox';
const LONG = 5;
/** In the engine's own metres. */
const AT_FIRE = { x: -0.62, y: 1.55, z: -2.14, yaw: 0 } as const;
const RISES = { x: -0.12, y: 1.55, z: -3.02, yaw: 0.12 } as const;
/** The fire door's throat. */
const THROAT = [-0.24, 2.6, -1.2] as const;
/** The drifter, when it is over: at the back of the tender's coal, looking along it at her. */
export const COAL = { x: 0, y: 2.76, z: -2.5 } as const;

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();

export class BessSet extends SceneSet {
  private cab!: Cab;
  private her!: Actor;
  private foe: Mob | undefined;
  private shovel!: THREE.Group;
  private coal!: THREE.Mesh;
  private maul!: THREE.Mesh;
  private sparks!: Sparks;
  private struck1 = false;
  private threw = false;
  private onFace!: { light: { intensity: number } }[];

  enter(): void {
    const g = this.g;
    const { quiet, scripted } = g.train;
    this.after(() => Object.assign(g.train, { quiet, scripted }));
    g.train.quiet = g.train.scripted = true;
    this.cab = new Cab(this);
    this.cab.cord.visible = false;
    const node = this.cab.node;
    this.foe = g.mobs.list.find((m) => m.def.id === 'boss_bess' && !m.dead);
    if (this.foe) this.after(this.foe.waitForEntrance());
    this.after(() => this.foe && (this.foe.body.root.visible = true));
    this.her = this.bring('bess', lookFor('boss_bess'), 9, node);
    const tools = take('shovel', shovel);
    this.shovel = tools.root;
    this.coal = tools.coal;
    this.maul = take('maul', maul);
    this.after(() => {
      for (const o of [this.shovel, this.maul]) {
        o.removeFromParent();
        o.traverse((c) => (c as THREE.Mesh).geometry?.dispose());
      }
    });
    this.sparks = take('sparks', () => new Sparks());
    this.add(this.sparks.mesh, node);
    this.hideDrifter();
    // the fire on her from below as she gets up, and the evening behind her on one edge
    this.onFace = [
      this.lamp([-0.35, 2.5, -1.5], 0xff8230, 3.6, { on: node, intensity: 0, flicker: 0.12 }),
      this.lamp([0.95, 3.45, -3.5], 0xff8a6a, 2.4, { on: node, intensity: 0 }),
      this.lamp([-0.48, 3.21, -2.6], 0xa8c5f2, 1.21, { on: node, intensity: 0 }),
    ];
    this.grade({ eye: 1, vignette: 1.05, warm: { in: node, from: [-0.1, -0.35, 1], color: [2.6, 0.95, 0.24] } });
    this.update(0, 0);
  }

  override mark(name: string, out: THREE.Vector3): THREE.Vector3 | null {
    if (name === 'fire') return this.cab.node.localToWorld(out.set(...THROAT));
    if (name === 'bess') return this.her.root.getWorldPosition(out);
    return null;
  }

  override update(t: number, dt: number): void {
    if (this.foe) this.foe.body.root.visible = false;
    const up = t + dt >= this.cut(1);
    const m = up ? RISES : AT_FIRE;
    this.her.at(m.x, m.y, m.z, m.yaw);
    // Only the hand and shovel are in the first picture.
    if ('pin' in this.her.human) this.her.human.pin = up ? null : 'mid';
    const a = this.her.anim;
    // (`stage`, not `play`: somebody who is only playing a clip never changes into a body that comes late)
    this.her.stage(CLIP, Math.min(0.999, t / LONG));
    const marks = a.acting?.marks;
    if (marks?.shovel && this.shovel.parent !== marks.shovel) marks.shovel.add(this.shovel);
    if (marks?.maul && this.maul.parent !== marks.maul) marks.maul.add(this.maul);
    // (she has left it in the fire)
    this.shovel.visible = !up;
    // Roll the loaded blade towards us before the turn that spills it.
    this.shovel.rotation.y = 0.48 * (1 - THREE.MathUtils.smoothstep(t, 0.73, 1.08));
    this.maul.visible = up;
    this.cab.firebox.visible = !up;
    // (the fire is live on a phone too: at the cab's own strength it washes out the drawing of her face, and the
    // blade, which is a dark edge against it)
    this.cab.fire.intensity = up ? 0.45 : 0;
    this.grade({ warm: { in: this.cab.node, from: [-0.1, -0.35, 1], color: up ? [2.6, 0.95, 0.24] : [0.55, 0.2, 0.05] } });
    const close = THREE.MathUtils.smoothstep(t, 3.71, this.cut(2));
    this.onFace[0]!.light.intensity = up ? 0.6 - 0.21 * close : 0;
    this.onFace[1]!.light.intensity = up ? 1.3 - 0.76 * close : 0;
    this.onFace[2]!.light.intensity = 0.32 * close;

    // ---- the blade on the iron of the door, and the coal off it
    const off = THREE.MathUtils.smoothstep(t, 0.86, 1.16);
    this.coal.position.set(0, 0.36 * off, 0);
    this.coal.position.z = -0.1 * off * off;
    this.coal.visible = t < 1.14;
    if (!this.struck1 && t >= BESS.shovel) {
      this.struck1 = true;
      this.sparks.burst(26, _v.set(THROAT[0] + 0.02, THROAT[1] - 0.24, THROAT[2] - 0.04), _w.set(-0.5, 1.5, -1.5), 2.6, 0.6);
    }
    if (!this.threw && t >= BESS.coal) {
      this.threw = true;
      this.sparks.burst(40, _v.set(THROAT[0], THROAT[1] + 0.06, THROAT[2] + 0.1), _w.set(-0.1, 1.9, -1.2), 2.2, 1.1);
    }
    this.sparks.update(dt);
    this.cab.update(dt);
  }

  override leave(): void {
    this.her?.anim.stop(CLIP);
    const g = this.g;
    const tender = g.train.vehicles[1]!;
    this.stand(tender.node, [COAL.x, COAL.y, COAL.z], 0);
    g.cam.yaw = g.player.yaw;
  }
}

/** The grip is at the origin, the shaft along +y: the blade is from 0.62 to 0.9 up it. */
export function shovel(): { root: THREE.Group; coal: THREE.Mesh } {
  const root = new THREE.Group();
  const IRON = 0x4a443f;
  const ASH = 0x7a5534;
  // a dished blade, its edge worn bright
  const s = new THREE.Shape();
  s.moveTo(-0.085, 0).lineTo(-0.125, 0.05).lineTo(-0.128, 0.25).quadraticCurveTo(0, 0.33, 0.128, 0.25).lineTo(0.125, 0.05).lineTo(0.085, 0).closePath();
  const blade = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 1, curveSegments: 14 });
  const p = blade.attributes.position!;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 2.1 * p.getX(i) ** 2 + 0.03 * Math.max(0, 1 - p.getY(i) / 0.09) ** 2);
  blade.computeVertexNormals();
  root.add(
    forge(metal(), [
      painted(blade, IRON, 0.6, at(0, 0.62, 0)),
      painted(new THREE.CylinderGeometry(0.0135, 0.019, 0.17, 12), IRON, 0.6, at(0, 0.56, 0.012, 0.09)),
      painted(new THREE.CylinderGeometry(0.0155, 0.017, 0.62, 12), ASH, 0.12, at(0, 0.21, 0)),
      painted(new THREE.TorusGeometry(0.044, 0.011, 8, 20, Math.PI * 1.1), IRON, 0.5, at(0, -0.12, 0, 0, 0, Math.PI * 0.95)),
      ...rivets([-0.02, 0.655, 0.012], [0.02, 0.655, 0.012], 2, 0.006, 0x6a625a, 0.6),
    ]),
  );
  // what is on it
  const lumps: THREE.BufferGeometry[] = [];
  const r = (i: number): number => ((Math.sin(i * 127.1) * 43758.5) % 1 + 1) % 1;
  for (let i = 0; i < 12; i++) {
    const g = new THREE.IcosahedronGeometry(0.021 + 0.017 * r(i), 0);
    g.scale(1, 0.72 + 0.5 * r(i + 50), 0.8);
    lumps.push(painted(g, i % 4 ? 0x1c1a1e : 0x2a2628, 0.62, at((r(i + 9) - 0.5) * 0.19, 0.67 + 0.19 * r(i + 23), 0.032 + 0.05 * r(i + 31), r(i) * 6, r(i + 3) * 6, 0)));
  }
  const coal = forge(metal(), lumps);
  root.add(coal);
  return { root, coal };
}

/** A spike maul to break doors with: the head 0.57 up from the grip. */
export function maul(): THREE.Mesh {
  const IRON = 0x4d4a4a;
  const e = new THREE.Shape();
  // the head from its side: a waist, and two faces worn round
  e.moveTo(-0.15, -0.052).lineTo(-0.15, 0.052).lineTo(-0.132, 0.066).lineTo(-0.06, 0.056).lineTo(0.06, 0.056).lineTo(0.132, 0.066).lineTo(0.15, 0.052).lineTo(0.15, -0.052).lineTo(0.132, -0.066).lineTo(0.06, -0.056).lineTo(-0.06, -0.056).lineTo(-0.132, -0.066).closePath();
  const head = new THREE.ExtrudeGeometry(e, { depth: 0.1, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3 });
  head.translate(0, 0, -0.05);
  const BRASS = 0xb98a3c;
  return forge(metal(), [
    painted(head, IRON, 0.55, at(0, 0.57, 0)),
    painted(new THREE.CylinderGeometry(0.0185, 0.021, 0.84, 14), 0x6a4426, 0.16, at(0, 0.22, 0)),
    painted(new THREE.CylinderGeometry(0.026, 0.026, 0.03, 14), BRASS, 0.75, at(0, 0.49, 0)),
    painted(new THREE.CylinderGeometry(0.024, 0.024, 0.045, 14), BRASS, 0.75, at(0, -0.19, 0)),
    painted(new THREE.CylinderGeometry(0.024, 0.02, 0.014, 12), 0x8d857c, 0.7, at(0, 0.644, 0)),
  ]);
}
