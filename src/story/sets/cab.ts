// The engine's cab as scenes see it: the boiler's face with its fire, the
// whistle cord, and whoever has hold of it. It stands inside the real cab of
// the real train and goes where that goes. (The real one is built to be seen
// from the roof of the next car.)
//
// Metres in the engine's own space: +z the way it runs, +x its left. The floor
// is at 1.55, the roof's inside at 3.5.
import * as THREE from 'three';
import { B } from '../../chars/skeleton';
import { castsDynamic } from '../../render/shadows';
import type { Actor } from '../actors';
import { SAM_ABOARD } from '../drifters';
import { Hand, type HandLook, type HandPose, type PoseName } from '../props/hand';
import { HANDS } from '../hands-ahead';
import { at, forge, painted, pipe, plate, rivets } from '../props/plate';
import { cloth, fire, glaze, metal } from '../props/stuff';
import { take } from '../props/kept';
import { Chain, cuff, rope } from '../props/things';
import { CORD } from './marks';
import type { SceneSet } from './set';

const DOOR = { x: -0.24, y: 2.78, r: 0.32, drop: 0.36, z: -1.13 } as const;

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _q = new THREE.Quaternion();

/** The boiler's face: riveted plate, the fire behind an arched door, brass, a glass. */
export function boiler(): { root: THREE.Group; fire: THREE.Mesh } {
  const root = new THREE.Group();
  const IRON = 0x241f1e;
  const BRASS = 0xb98a3c;
  const cy = 2.55;
  const p: THREE.BufferGeometry[] = [painted(plate(2.7, 1.95, 0.03, { x: DOOR.x, y: DOOR.y - cy, r: DOOR.r, drop: DOOR.drop }), IRON, 0.22, at(0, cy, DOOR.z))];
  const z = DOOR.z - 0.006;
  // rivets round the arch, along the seams
  for (let i = 0; i <= 14; i++) {
    const a = Math.PI * (i / 14);
    p.push(...rivets([DOOR.x + Math.cos(a) * (DOOR.r + 0.075), DOOR.y + Math.sin(a) * (DOOR.r + 0.075), z], [0, 0, 0], 1, 0.012, 0x3a3430, 0.5));
  }
  p.push(...rivets([DOOR.x - DOOR.r - 0.075, DOOR.y - DOOR.drop, z], [DOOR.x - DOOR.r - 0.075, DOOR.y - 0.06, z], 4, 0.012, 0x3a3430, 0.5));
  p.push(...rivets([DOOR.x + DOOR.r + 0.075, DOOR.y - DOOR.drop, z], [DOOR.x + DOOR.r + 0.075, DOOR.y - 0.06, z], 4, 0.012, 0x3a3430, 0.5));
  p.push(...rivets([-1.2, 3.36, z], [1.2, 3.36, z], 22, 0.013, 0x3a3430, 0.5));
  p.push(...rivets([-1.2, 1.78, z], [1.2, 1.78, z], 22, 0.013, 0x3a3430, 0.5));
  // the frame of the door, and the door swung back on its hinges
  const arch = new THREE.Shape();
  arch.absarc(0, 0, DOOR.r + 0.045, Math.PI, 0, true).lineTo(DOOR.r + 0.045, -DOOR.drop - 0.045).lineTo(-DOOR.r - 0.045, -DOOR.drop - 0.045).closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, DOOR.r, Math.PI, 0, true).lineTo(DOOR.r, -DOOR.drop).lineTo(-DOOR.r, -DOOR.drop).closePath();
  arch.holes.push(hole);
  p.push(painted(new THREE.ExtrudeGeometry(arch, { depth: 0.035, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 24 }), 0x3b332e, 0.55, at(DOOR.x, DOOR.y, z - 0.035)));
  // a shelf at the foot of it
  p.push(painted(new THREE.BoxGeometry(0.86, 0.04, 0.16), 0x3b332e, 0.5, at(DOOR.x, DOOR.y - DOOR.drop - 0.06, z - 0.07)));
  // pipes: up one side and across the top
  p.push(pipe([[0.42, 1.7, z - 0.05], [0.42, 2.7, z - 0.05], [0.42, 3.3, z - 0.06], [0.2, 3.42, z - 0.07], [-1.1, 3.42, z - 0.07]], 0.022, 0x9a5a34, 0.75));
  p.push(pipe([[-0.92, 1.7, z - 0.06], [-0.92, 3.1, z - 0.06], [-0.92, 3.5, z - 0.06]], 0.028, 0x332d2a, 0.5));
  for (const y of [2.1, 2.75, 3.2]) p.push(painted(new THREE.CylinderGeometry(0.036, 0.036, 0.05, 14), BRASS, 0.8, at(0.42, y, z - 0.05)));
  // the gauge: brass round a white face
  p.push(painted(new THREE.TorusGeometry(0.092, 0.016, 10, 30), BRASS, 0.85, at(0.2, 3.12, z - 0.09)));
  p.push(painted(new THREE.CylinderGeometry(0.095, 0.095, 0.07, 24), BRASS, 0.7, at(0.2, 3.12, z - 0.045, Math.PI / 2)));
  // the regulator's wheel
  p.push(painted(new THREE.TorusGeometry(0.1, 0.011, 8, 26), 0x7a2a20, 0.6, at(-0.78, 2.35, z - 0.12)));
  for (let i = 0; i < 3; i++) p.push(painted(new THREE.CylinderGeometry(0.007, 0.007, 0.2, 6), 0x7a2a20, 0.6, at(-0.78, 2.35, z - 0.12, 0, 0, (i * Math.PI) / 3)));
  p.push(painted(new THREE.CylinderGeometry(0.014, 0.014, 0.12, 8), BRASS, 0.8, at(-0.78, 2.35, z - 0.06, Math.PI / 2)));
  root.add(forge(metal(), p));
  const face = forge(glaze(), [painted(new THREE.CircleGeometry(0.084, 26), 0x8f8468, 0.4, at(0.2, 3.12, z - 0.084, 0, Math.PI)), painted(new THREE.PlaneGeometry(0.006, 0.075), 0x1a1210, 0.2, at(0.183, 3.14, z - 0.09, 0, Math.PI, 0.6))]);
  root.add(face);
  // the fire: a bed of it, set back in the throat, and the throat itself red with it
  const f = new THREE.Mesh(new THREE.PlaneGeometry(DOOR.r * 2.2, DOOR.r * 2.4), fire(1.7));
  f.position.set(DOOR.x, DOOR.y - 0.04, DOOR.z + 0.16);
  f.rotation.y = Math.PI;
  const throat = new THREE.Mesh(new THREE.CylinderGeometry(DOOR.r * 1.02, DOOR.r * 1.1, 0.17, 26, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.95, 0.2, 0.03), side: THREE.BackSide }));
  throat.rotation.x = Math.PI / 2;
  throat.position.set(DOOR.x, DOOR.y, DOOR.z + 0.08);
  root.add(f, throat);
  castsDynamic(root);
  return { root, fire: f };
}

/** The whistle's. */
export const cord = (): THREE.Mesh => rope(1.35);

export class Cab {
  readonly firebox: THREE.Group;
  readonly node: THREE.Object3D;
  readonly cord: THREE.Mesh;
  /** What the fire throws back into the cab. */
  readonly fire: { intensity: number };
  sam:Actor | null = null;
  hand: Hand | null = null;
  private chain: Chain | null = null;
  private iron: THREE.Group | null = null;
  private pull = 0;

  constructor(
    private readonly set: SceneSet,
    space = 'cab',
  ) {
    this.node = set.car(0, space).node;
    const b = take('boiler', boiler);
    this.firebox = set.add(b.root, this.node);
    this.cord = take('cord', cord);
    this.cord.position.set(CORD.x, 3.62, CORD.z);
    set.add(this.cord, this.node);
    // the fire, thrown back into the cab; the lantern by the door; a little of the storm's own light
    // (it stands in the throat: the plate's own face is dark, and everything before the door is edged with it)
    this.fire = set.lamp([DOOR.x, DOOR.y - 0.08, DOOR.z + 0.05], 0xff7a26, 5.5, { on: this.node, intensity: 1.7, flicker: 0.1 }).light;
  }

  /** Sam at the cord: the body behind, and a hand made to be looked at in front of it. */
  bringSam(): Actor {
    const a = this.set.bring('sam', SAM_ABOARD, 212, this.node);
    this.sam = a;
    a.at(0.12, 1.55, CORD.z + 0.12, 0);
    // the band round the hair (the bodies' wardrobe has none)
    const band = new THREE.Group();
    band.add(forge(cloth(), [painted(new THREE.CylinderGeometry(0.114, 0.112, 0.034, 26, 2, true).scale(1, 1, 1.18), 0xb8862a, 0, at(0, 0.07, -0.012, -0.2)), painted(new THREE.SphereGeometry(0.024, 10, 8).scale(1.3, 0.9, 0.8), 0xc9962a, 0, at(0.012, 0.05, -0.148)), painted(new THREE.ConeGeometry(0.017, 0.085, 8), 0xc9962a, 0, at(0.03, 0.005, -0.15, 0.25, 0, 0.5)), painted(new THREE.ConeGeometry(0.015, 0.07, 8), 0xb98420, 0, at(-0.012, 0.008, -0.152, 0.25, 0, -0.4))]));
    a.human.sockets.head!.add(band);
    // (their own right arm is out of the picture: the hand on the cord is this one)
    a.anim.after = () => a.human.rig.bones[B.armR]!.scale.setScalar(0.001);
    this.takeCord(HANDS.hand(), true);
    return a;
  }

  /** A hand for the cord: `ironed` with a cuff and the chain off it. */
  takeCord(look: HandLook, ironed = false): Hand {
    const h = new Hand(look);
    this.hand = h;
    this.set.add(h.root, this.node);
    if (ironed) {
      this.iron = cuff();
      this.iron.position.y = 0.047;
      this.iron.rotation.set(0.1, 0.35, 0.06);
      h.bones[1]!.add(this.iron);
      this.chain = new Chain(11);
      this.set.add(this.chain.root);
    }
    this.reach(0);
    return h;
  }

  /**
   * How far the hand has come to the cord and shut on it, 0..1; and how far it has pulled it down, metres.
   * It comes from below and to the left, the arm behind it.
   */
  reach(k: number, down = 0): void {
    const h = this.hand;
    if (!h) return;
    const near = THREE.MathUtils.smoothstep(k, 0, 0.62);
    const shut = THREE.MathUtils.smoothstep(k, 0.42, 1);
    this.pull = down;
    // palm to the fire, thumb up, fingers to the right of the picture
    h.root.rotation.set(0, 0, 0);
    _q.setFromRotationMatrix(BASIS);
    h.root.quaternion.copy(_q);
    const grip = _v.set(0.026, -0.103, 0).applyQuaternion(_q);
    h.root.position.set(CORD.x + (1 - near) * 0.17, CORD.y - down - (1 - near) * 0.16, CORD.z - (1 - near) * 0.05).sub(grip);
    h.wrist(0.1 - 0.1 * near, -0.62);
    h.pose('open', 'fist', shut);
    this.cord.position.y = 3.62 - down;
  }

  hold(pose: PoseName | HandPose): void {
    this.hand?.pose(pose);
  }

  update(dt: number): void {
    if (!this.chain || !this.iron) return;
    this.node.updateWorldMatrix(true, true);
    this.iron.localToWorld(_w.set(0.0495, -0.03, 0.004));
    this.chain.update(dt, _w);
    void this.pull;
  }

  /** A jerk through the chain. */
  jolt(): void {
    this.chain?.kick((Math.random() - 0.5) * 0.6, 0.4, (Math.random() - 0.5) * 0.6);
  }
}
const BASIS = new THREE.Matrix4().makeBasis(new THREE.Vector3(0.22, 0, 1).normalize(), new THREE.Vector3(1, 0, -0.22).normalize(), new THREE.Vector3(0, 1, 0));
