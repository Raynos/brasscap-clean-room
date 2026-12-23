// The gangs of V3: one file for each gang (tools/people/gang.py), whose parts lie once on the card. A foe is a skeleton, a list of
// the triangles they wear, and their dyes: one draw for the body and one for its shadow, whatever they have on.
import * as THREE from 'three';
import { LAYER_SHADOW_MOVE } from '../../render/shadows';
import type { HumanLook, Humanoid } from '../humanoid';
import { Rig } from '../rig';
import { B, BONES } from '../skeleton';
import { floats, unpack, view, type PieceInfo } from './file';
import { foeMaterial } from './mats';

type Level = 'mid' | 'far';
/** metres past which a foe is the plain body */
export const FOE_STEP = 9;
/** the head's joint above the ground at rest */
const HEAD_Y = 1.61;

export interface FoeSpec {
  body: string;
  /** names of parts, the skin first */
  wears: string[];
  /** hex colours by the names of mats.ts DYES */
  dyes: Record<string, string>;
  parts?: Partial<Humanoid['parts']>;
  /** where the hat's bone sits, if they wear one that can come off */
  hat?: [number, number, number];
}
export interface GangInfo { name: string; gang: true; pieces: Record<string, PieceInfo>; foes: Record<string, FoeSpec> }

/** which gang's file holds whom (foe.test.ts holds this to the files). Whoever is not here keeps the V2 body. */
export const GANG_OF: Record<string, string> = Object.fromEntries(
  ['tin_cutthroat', 'tin_gunhand', 'tin_rifleman', 'tin_dynamiter', 'tin_bruiser', 'tin_rider', 'tin_shotgunner', 'tin_lookout', 'tin_sergeant'].map((id) => [id, 'tin-hand']),
);

const FEW = { position: 3, normal: 4, uv: 2, color: 4, stuff: 4, skinIndex: 4, skinWeight: 4 } as const;

/** every part of a gang at one level: its points in one set of buffers, and where each part's triangles look in them */
class Pool {
  readonly at: Record<string, THREE.BufferAttribute> = {};
  private readonly index = new Map<string, Uint16Array>();

  constructor(info: GangInfo, data: ArrayBuffer, level: Level) {
    const mine = Object.entries(info.pieces).filter(([k]) => k.startsWith(`${level}.`));
    const many = mine.reduce((n, [, p]) => n + p.points, 0);
    if (many > 65535) throw new Error(`${info.name} has ${many} points at ${level}: more than a short index reaches`);
    for (const [name, size] of Object.entries(FEW)) {
      const r = mine[0]![1].attributes[name]!;
      const all = name === 'position' ? new Float32Array(many * 3) : new (view(data, r).constructor as Uint8ArrayConstructor)(many * size);
      let from = 0;
      for (const [, p] of mine) {
        const run = p.attributes[name]!;
        if (name === 'position') {
          const v = floats(data, run);
          for (let i = 0; i < run.n; i++) for (let c = 0; c < 3; c++) all[(from + i) * 3 + c] = v[i * run.size + c]!;
        } else all.set(view(data, run), from * size);
        from += p.points;
      }
      this.at[name] = new THREE.BufferAttribute(all, size, !!r.norm && name !== 'position');
    }
    let from = 0;
    for (const [k, p] of mine) {
      this.index.set(k, Uint16Array.from(view(data, p.index), (i) => i + from));
      from += p.points;
    }
  }

  geometry(level: Level, foe: FoeSpec): THREE.BufferGeometry {
    // (a pair of spectacles is not there far off)
    const runs = foe.wears.flatMap((w) => this.index.get(`${level}.${foe.body}.${w}`) ?? []);
    const all = new Uint16Array(runs.reduce((n, r) => n + r.length, 0));
    let n = 0;
    for (const r of runs) {
      all.set(r, n);
      n += r.length;
    }
    const g = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(this.at)) g.setAttribute(k, a);
    g.setIndex(new THREE.BufferAttribute(all, 1));
    g.userData.kept = true; // (whoever clears a dead foe away leaves what the others wear: render/dispose.ts)
    return g;
  }
}

export class Gang {
  private readonly pools: Record<Level, Pool>;
  private readonly cut = new Map<string, Record<Level, THREE.BufferGeometry>>();

  constructor(readonly info: GangInfo, data: ArrayBuffer) {
    this.pools = { mid: new Pool(info, data, 'mid'), far: new Pool(info, data, 'far') };
  }

  /** what this foe wears, made the first time one is met */
  geometry(id: string): Record<Level, THREE.BufferGeometry> {
    let g = this.cut.get(id);
    if (!g) {
      const foe = this.info.foes[id]!;
      this.cut.set(id, (g = { mid: this.pools.mid.geometry('mid', foe), far: this.pools.far.geometry('far', foe) }));
    }
    return g;
  }

  /** bytes on the card, with every foe that has been met */
  memory(): number {
    const own = Object.values(this.pools).flatMap((p) => Object.values(p.at));
    const lists = [...this.cut.values()].flatMap((g) => [g.mid.index!, g.far.index!]);
    return [...own, ...lists].reduce((n, a) => n + (a.array as Uint8Array).byteLength, 0);
  }
}

const _eye = new THREE.Vector3();

export class Foe implements Humanoid {
  readonly root = new THREE.Group();
  readonly rig: Rig;
  readonly mesh: THREE.SkinnedMesh;
  readonly far: THREE.SkinnedMesh;
  readonly material: THREE.ShaderMaterial;
  readonly sockets: Humanoid['sockets'];
  readonly parts: Humanoid['parts'];
  level: Level = 'far';
  /** hold one level whatever the distance (the review page) */
  pin: Level | null = null;

  constructor(readonly gang: Gang, readonly id: string, readonly look: HumanLook, seed = 1) {
    const spec = gang.info.foes[id]!;
    const { hat } = spec;
    this.rig = new Rig(hat ? BONES.map((b, i) => (i === B.hat ? { ...b, pos: [hat[0], hat[1] - HEAD_Y, hat[2]] as [number, number, number] } : b)) : BONES);
    this.parts = { tails: false, skirt: false, scarf: false, cape: false, guns: 0, ...spec.parts };
    // no two of them have quite the same shirt, trousers or skin
    const dyes = { ...spec.dyes };
    const r = (k: number) => (Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453) % 1;
    for (const [k, [name, much]] of ([['shirt', 0.16], ['trousers', 0.14], ['skin', 0.12], ['coat', 0.08]] as const).entries()) {
      const c = new THREE.Color().setStyle(`#${dyes[name] ?? '808080'}`, THREE.SRGBColorSpace);
      dyes[name] = c.multiplyScalar(1 + r(k) * much).getHexString(THREE.SRGBColorSpace);
    }
    const g = gang.geometry(id);
    const mat = foeMaterial(dyes) as unknown as THREE.ShaderMaterial;
    // (the plain body is drawn in by a centimetre in the shadow map only; its own handles are the other's, so a blow shows on both)
    const plain = foeMaterial(dyes, true) as unknown as THREE.ShaderMaterial;
    plain.uniforms = mat.uniforms;
    this.material = mat;
    this.plain = plain;
    this.mesh = new THREE.SkinnedMesh(g.mid, mat);
    this.far = new THREE.SkinnedMesh(g.far, plain);
    this.root.add(this.rig.root);
    for (const m of [this.mesh, this.far]) {
      m.frustumCulled = false;
      m.receiveShadow = true;
      m.name = id;
      this.root.add(m);
      m.bind(this.rig.skeleton, new THREE.Matrix4());
      // whichever of the two is drawn sees where it is seen from; what it learns counts from the next picture
      m.onBeforeRender = (_r, _s, camera) => {
        if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) this.seen(camera);
      };
    }
    this.root.scale.setScalar(look.height ?? 1);
    const socket = (bone: number, x: number, y: number, z: number, rx = 0) => {
      const s = new THREE.Object3D();
      s.position.set(x, y, z);
      s.rotation.x = rx;
      this.rig.bones[bone]!.add(s);
      return s;
    };
    this.sockets = {
      handR: socket(B.handR, 0.012, -0.085, 0.03, Math.PI / 2),
      handL: socket(B.handL, -0.012, -0.085, 0.03, Math.PI / 2),
      hip: socket(B.thighR, -0.126, 0.002, -0.023, Math.PI / 2),
      back: socket(B.chest, 0.01, -0.13, -0.245),
      head: socket(B.head, 0, 0.1, 0),
    };
    this.show();
  }

  private readonly plain: THREE.ShaderMaterial;

  /** every material of this body, for whoever fades it or throws it away */
  get materials(): THREE.ShaderMaterial[] {
    return [this.material, this.plain];
  }

  private seen(camera: THREE.Camera): void {
    const e = this.rig.bones[B.chest]!.matrixWorld.elements;
    const c = camera.matrixWorld.elements;
    const d = _eye.set(e[12]! - c[12]!, e[13]! - c[13]!, e[14]! - c[14]!).length();
    // (a little slack, so nobody flickers at the line)
    this.level = this.pin ?? (d < FOE_STEP * (this.level === 'mid' ? 1.08 : 1) ? 'mid' : 'far');
    this.show();
  }

  /** The far body is always there to cast the shadow, and is seen only when the other is not. Somebody hidden whole (game/bodies.ts
   *  takes everything of theirs off the picture's layer) stays so. */
  private show(): void {
    const near = this.level === 'mid';
    this.mesh.visible = near;
    this.mesh.layers.disable(LAYER_SHADOW_MOVE);
    this.far.layers.enable(LAYER_SHADOW_MOVE);
    if (!near && this.mesh.layers.isEnabled(0)) this.far.layers.enable(0);
    else this.far.layers.disable(0);
  }

  cost(level: Level = this.level): { tris: number; draws: number } {
    return { tris: (level === 'mid' ? this.mesh : this.far).geometry.index!.count / 3, draws: 1 };
  }
}

const here = new Map<string, Gang>();
const coming = new Map<string, Promise<Gang>>();

/** a gang from its file; asked for twice it is the same one */
export function loadGang(name: string, dir = `${import.meta.env?.BASE_URL ?? '/'}people`): Promise<Gang> {
  let p = coming.get(name);
  if (!p) {
    p = fetch(`${dir}/${name}.gang`).then(async (r) => {
      if (!r.ok) throw new Error(`${name}: ${r.status}`);
      const { info, data } = await unpack(await r.arrayBuffer());
      const g = new Gang(info as unknown as GangInfo, data);
      here.set(name, g);
      return g;
    });
    coming.set(name, p);
  }
  return p;
}

/** Before the first fight. Until a gang is in, and for whoever is in none, the V2 bodies stand in. */
export function bringGangs(): void {
  for (const n of new Set(Object.values(GANG_OF))) loadGang(n).catch((e: unknown) => console.warn(`the ${n} gang could not be loaded; the old bodies stand in`, e));
}

/** this enemy's V3 body, if they have one and it is here */
export function foeFor(id: string, look: HumanLook, seed: number): Foe | null {
  const gang = here.get(GANG_OF[id] ?? '');
  return gang?.info.foes[id] ? new Foe(gang, id, look, seed) : null;
}
