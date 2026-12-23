// A person of V3: the game's own skeleton, a real head, three levels of detail. Everything that drives a Humanoid
// (HumanAnim, sockets, weapons) drives this as it is.
import * as THREE from 'three';
import { B, BONES } from '../skeleton';
import { Rig } from '../rig';
import type { Humanoid } from '../humanoid';
import type { HumanLook } from '../humanoid';
import { castsDynamic } from '../../render/shadows';
import { buildWeapon } from '../weapons';
import { Face, Soft } from './face';
import { geometry, loadFolk, type FolkFile } from './file';
import { fleshMaterial, hairMaterial, handles, wearMaterial } from './mats';

export type Level = 'near' | 'mid' | 'far';
/** metres at which a person steps down a level; inside the first of them the face is alive */
export const STEPS = { near: 4.2, mid: 14 };

export interface FolkOpts { tier?: string; look?: HumanLook; tails?: boolean; seed?: number }

const _v = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _eye = new THREE.Vector3();

export class Folk implements Humanoid {
  readonly root = new THREE.Group();
  readonly rig = new Rig(BONES);
  readonly mesh: THREE.SkinnedMesh;
  readonly material: THREE.ShaderMaterial;
  readonly sockets: Humanoid['sockets'];
  readonly look: HumanLook;
  readonly parts: Humanoid['parts'];
  readonly face: Face;
  level: Level = 'near';
  /** hold one level whatever the distance (the review page) */
  pin: Level | null = null;
  private levels: Record<Level, THREE.SkinnedMesh[]> = { near: [], mid: [], far: [] };
  private softs: Record<Level, Soft[]> = { near: [], mid: [], far: [] };
  readonly h: any;
  /** the revolver that waits in the holster: shown while the holster's bone says it is there */
  readonly iron = buildWeapon('revolvers').mesh;

  constructor(readonly file: FolkFile, o: FolkOpts = {}) {
    const { info } = file;
    this.look = o.look ?? ({ skin: 0x9a6a48, hair: 0, shirt: 0, pants: 0, boots: 0 } as HumanLook);
    this.parts = { tails: !!o.tails, skirt: false, scarf: false, cape: false, guns: 1, ...(info.parts ?? {}) };
    this.h = handles(info);
    const mats: Record<string, THREE.Material> = {
      flesh: fleshMaterial(file, this.h) as THREE.Material,
      hair: hairMaterial(file, this.h, o.tier) as THREE.Material,
      wear: wearMaterial(file, this.h) as THREE.Material,
    };
    mats.all = mats.wear!;
    this.root.add(this.rig.root);
    for (const name of Object.keys(info.pieces)) {
      const [level, piece] = name.split('.') as [Level, string];
      const geo = geometry(file, name);
      const mesh = new THREE.SkinnedMesh(geo, mats[piece]!);
      mesh.name = `${info.name}.${name}`;
      mesh.frustumCulled = false;
      mesh.visible = level === 'near';
      mesh.bind(this.rig.skeleton, _m.identity());
      this.root.add(mesh);
      this.levels[level].push(mesh);
      if (info.pieces[name]!.moves) this.softs[level].push(new Soft(file, info.pieces[name]!, geo));
    }
    this.mesh = this.levels.near[0]!;
    // the old bodies' blow and tint go by these names; the materials hold the same handles
    this.material = { uniforms: { uFlash: this.h.uFlash, uFlashCol: this.h.uFlashCol, uTint: this.h.uTint, uOpacity: this.h.uOpacity } } as unknown as THREE.ShaderMaterial;
    const socket = (bone: number, x: number, y: number, z: number, rx = 0) => {
      const s = new THREE.Object3D();
      s.position.set(x, y, z);
      s.rotation.set(rx, 0, 0);
      this.rig.bones[bone]!.add(s);
      return s;
    };
    this.sockets = {
      handR: socket(B.handR, 0.012, -0.085, 0.03, Math.PI / 2),
      handL: socket(B.handL, -0.012, -0.085, 0.03, Math.PI / 2),
      hip: socket(B.thighR, -0.126, 0.002, -0.023, Math.PI / 2), // (where game/body-draw.ts reaches for it)
      back: socket(B.chest, 0.01, -0.13, -0.245),
      head: socket(B.head, 0, 0.1, 0),
    };
    this.sockets.hip.add(this.iron);
    // (the barrel is a hand longer than the pouch)
    this.iron.scale.z = 0.78;
    this.face = new Face(info, o.seed ?? 1);
    this.face.update(0);
    castsDynamic(this.root);
  }

  /** where the eyes are now, in the world */
  eyes(out: THREE.Vector3): THREE.Vector3 {
    const e = this.file.info.eyes;
    return out.set(0, e[0]![1] - 1.61, e[0]![2]).applyMatrix4(this.rig.bones[B.head]!.matrixWorld);
  }

  /** after the skeleton is posed: choose the level, move the face, tell the materials where the head is */
  update(dt: number, camera: THREE.Camera, lookAt: THREE.Vector3 | null = null): void {
    const head = this.rig.bones[B.head]!;
    this.root.updateWorldMatrix(true, true);
    this.iron.visible = this.parts.guns > 0 && this.rig.bones[B.gunR]!.scale.x > 0.5;
    // a hand hangs half curled, and shuts on what it is given
    const q = 1 - Math.exp(-dt * 40);
    for (const [i, s] of [this.sockets.handL, this.sockets.handR].entries()) this.face.grip[i] = this.face.grip[i]! + ((s.children.length ? 1 : 0.28) - this.face.grip[i]!) * (dt ? q : 1);
    _m.copy(head.matrixWorld).invert();
    this.h.toHead.value.copy(_m);
    const far = this.eyes(_eye).distanceTo(camera.position);
    const was = this.level;
    // (a little slack, so nobody flickers at the line)
    const k = (l: number, inside: boolean) => l * (inside ? 1.08 : 1);
    this.level = this.pin ?? (far < k(STEPS.near, was === 'near') ? 'near' : far < k(STEPS.mid, was !== 'far') ? 'mid' : 'far');
    if (this.level !== was || dt === 0) for (const l of ['near', 'mid', 'far'] as const) for (const m of this.levels[l]) m.visible = l === this.level;
    if (this.level === 'far') return;
    const f = this.face;
    if (lookAt) {
      _v.copy(lookAt).applyMatrix4(_m);
      const e = this.file.info.eyes[0]!;
      _v.y -= e[1] - 1.61;
      _v.z -= e[2];
      f.lookYaw = Math.atan2(_v.x, Math.max(0.2, _v.z));
      f.lookPitch = Math.atan2(_v.y, Math.hypot(_v.x, _v.z));
    }
    f.update(dt);
    for (const s of this.softs[this.level]) s.set(f.w, f.yaw, f.pitch);
    const { h } = this;
    h.shut.value.set(f.w.blinkL ?? 0, f.w.blinkR ?? 0);
    const open = (s: number, up: boolean) => {
      const lid = this.file.info.lids[s]![up ? 0 : 1]![0]!;
      const low = this.file.info.lids[s]![1]![0]!;
      const b = (s ? f.w.blinkR : f.w.blinkL) ?? 0;
      return up ? lid + (low - lid) * b - (f.w.lidsDown ?? 0) * 0.003 - (f.w.squint ?? 0) * 0.0008 + (f.w.wide ?? 0) * 0.0015 : low + (f.w.squint ?? 0) * 0.0018;
    };
    h.lids.value.set(open(0, true), open(0, false), open(1, true), open(1, false));
    h.open.value = Math.min(1, Math.max(0, (f.w.jaw ?? 0) * (1 - 0.8 * (f.w.close ?? 0)) * 2.4 + (f.w.upperUp ?? 0) * 0.4 + (f.w.lowerDown ?? 0) * 0.4));
  }

  /** triangles and draws of the level on show */
  cost(level: Level = this.level): { tris: number; draws: number } {
    const g = this.levels[level];
    return { tris: g.reduce((n, m) => n + m.geometry.index!.count / 3, 0), draws: g.length };
  }
}

export async function makeFolk(id: string, o: FolkOpts = {}): Promise<Folk> {
  return new Folk(await loadFolk(id, o.tier === 'phone'), o);
}
