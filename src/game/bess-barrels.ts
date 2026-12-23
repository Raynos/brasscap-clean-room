// The barrels Bess rolls down a car's roof at whoever comes along it: jumped,
// stepped round or shot. They belong to the car, and go over its end.
// (When she rolls them: trainfight.ts.)
import * as THREE from 'three';
import { MeshBuilder } from '../chars/build';
import { bus } from '../core/events';
import { makeLit } from '../render/lit';
import type { Gong } from './combat';
import type { Game } from './game';
import type { Mob, MobFrame } from './mobs/mob';

export const BARREL = {
  /** Metres a second, and seconds she holds it over her head first: from four metres off that is over a second's notice. */
  speed: 4.4,
  heave: 0.55,
  /** Half its length across the roof, and its radius. */
  half: 0.5,
  r: 0.34,
  mult: 0.6,
  most: 5,
} as const;

/** Does a barrel at (x, z) on a deck catch feet at (px, pz), `up` metres over that deck? */
export function barrelHits(x: number, z: number, px: number, pz: number, up: number): boolean {
  return Math.abs(px - x) < BARREL.half + 0.25 && Math.abs(pz - z) < BARREL.r + 0.3 && up < BARREL.r * 2 - 0.1 && up > -0.8;
}

/** This near and coming, metres, the one button on a phone is a jump (over a second's notice). */
export const JUMP_IT = 5.5;
export function toJump(b: { x: number; z: number; way: 1 | -1 }, px: number, pz: number): boolean {
  const ahead = (pz - b.z) * b.way;
  return ahead > -0.2 && ahead < JUMP_IT && Math.abs(px - b.x) < BARREL.half + 0.6;
}

interface Barrel {
  f: MobFrame;
  owner: Mob;
  x: number;
  y: number;
  z: number;
  way: 1 | -1;
  t: number;
  vy: number;
  spin: number;
  live: boolean;
  gong: Gong;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const X = new THREE.Vector3(1, 0, 0);
const ONE = new THREE.Vector3(1, 1, 1);

function cask(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const { r, half } = BARREL;
  m.cyl(0, -half, -half * 0.45, 0, r * 0.84, r * 0.97, 10, 0x7c4f2a, 0.15);
  m.cyl(0, -half * 0.45, half * 0.45, 0, r * 0.97, r * 0.97, 10, 0x8a5a30, 0.15);
  m.cyl(0, half * 0.45, half, 0, r * 0.97, r * 0.84, 10, 0x7c4f2a, 0.15);
  for (const y of [-0.8, -0.42, 0.42, 0.8]) m.cyl(0, y * half - 0.03, y * half + 0.03, 0, r * (Math.abs(y) > 0.5 ? 0.92 : 1.01), r * (Math.abs(y) > 0.5 ? 0.92 : 1.01), 10, 0x2c2826, 0.5);
  // (it lies along the roof's width and rolls along its length)
  return m.geometry().rotateZ(Math.PI / 2);
}

export class Barrels {
  private list: Barrel[] = [];
  private mesh: THREE.InstancedMesh | null = null;

  constructor(private readonly g: Game) {}

  get rolling(): number {
    return this.list.length;
  }

  /** Is one coming at somebody standing at `p` (world)? */
  coming(p: THREE.Vector3): boolean {
    return this.list.some((b) => {
      if (!b.live || b.vy < 0) return false;
      b.f.node.worldToLocal(_v.copy(p));
      return Math.abs(_v.y - b.f.y) < 2.5 && toJump(b, _v.x, _v.z);
    });
  }

  /** One more, from (x, z) of a deck toward its +z or -z. */
  roll(owner: Mob, f: MobFrame, x: number, z: number, way: 1 | -1): boolean {
    if (this.list.length >= BARREL.most) return false;
    const b: Barrel = { f, owner, x, y: f.y + BARREL.r, z, way, t: 0, vy: 0, spin: 0, live: true, gong: { pos: new THREE.Vector3(), radius: BARREL.r + 0.12, struck: () => this.burst(b) } };
    f.node.localToWorld(b.gong.pos.set(x, b.y, z));
    this.list.push(b);
    this.g.combat.gongs.set(b, b.gong);
    if (!this.mesh) {
      this.mesh = new THREE.InstancedMesh(cask(), makeLit({}), BARREL.most);
      this.mesh.name = 'bess barrels';
      this.mesh.frustumCulled = false;
      this.mesh.castShadow = true;
      this.g.gfx.scene.add(this.mesh);
    }
    return true;
  }

  private burst(b: Barrel): void {
    if (!b.live) return;
    b.live = false;
    this.g.combat.gongs.delete(b);
    this.g.vfx.burst(b.gong.pos, { n: 18, speed: [2, 6], dir: _v.set(0, 1, 0), cone: 1.2, life: [0.4, 0.9], size: [0.06, 0.18], color: [0.5, 0.32, 0.17], gravity: 15 });
    this.g.vfx.dust(b.gong.pos, 1.5);
    bus.emit('sfx', { name: 'hit_heavy', pos: { x: b.gong.pos.x, y: b.gong.pos.y, z: b.gong.pos.z }, vol: 0.7 });
  }

  update(dt: number): void {
    if (!this.list.length) {
      if (this.mesh) this.mesh.visible = false;
      return;
    }
    const g = this.g;
    for (const b of this.list) {
      if (!b.live) continue;
      b.t += dt;
      if (b.owner.dead) {
        this.burst(b);
        continue;
      }
      const go = b.t - BARREL.heave;
      if (go > 0) {
        b.z += b.way * BARREL.speed * dt;
        b.spin += (b.way * BARREL.speed * dt) / BARREL.r;
        if (b.z > b.f.maxZ + 0.6 || b.z < b.f.minZ - 0.6) {
          // over the end of the car
          b.vy -= 14 * dt;
          b.y += b.vy * dt;
          if (b.y < -1) {
            this.burst(b);
            continue;
          }
        }
      } else b.y = b.f.y + BARREL.r + 1.5 * Math.max(0, Math.sin((b.t / BARREL.heave) * Math.PI));
      b.f.node.localToWorld(b.gong.pos.set(b.x, b.y, b.z));
      if (go <= 0 || b.vy < 0 || g.state.dead) continue;
      b.f.node.worldToLocal(_v.copy(g.player.pos));
      if (!barrelHits(b.x, b.z, _v.x, _v.z, _v.y - b.f.y)) continue;
      g.mobs.hurtPlayer(b.owner, BARREL.mult, { knockback: 5, kind: 'blast' });
      this.burst(b);
    }
    this.list = this.list.filter((b) => b.live);
    const mesh = this.mesh!;
    mesh.visible = this.list.length > 0;
    mesh.count = this.list.length;
    this.list.forEach((b, i) => {
      _m.compose(_v.set(b.x, b.y, b.z), _q.setFromAxisAngle(X, b.spin), ONE);
      mesh.setMatrixAt(i, _m.premultiply(b.f.node.matrixWorld));
    });
    mesh.instanceMatrix.needsUpdate = true;
  }

  clear(): void {
    for (const b of this.list) this.g.combat.gongs.delete(b);
    this.list = [];
    if (this.mesh) this.mesh.visible = false;
  }
}
