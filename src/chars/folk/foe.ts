// The gangs of V3: one file for each gang (tools/people/gang.py), whose parts lie once on the card. A foe is a skeleton, a list of
// the triangles they wear, and their dyes: one draw for the body and one for its shadow, whatever they have on.
import * as THREE from 'three';
import { LAYER_SHADOW_MOVE } from '../../render/shadows';
import type { HumanLook, Humanoid } from '../humanoid';
import { Rig } from '../rig';
import { B, BONES } from '../skeleton';
import { breather } from '../../world/round-normals';
import { floats, unpack, view, type PieceInfo, type Run } from './file';
import type { WeaponModel } from '../weapons';
import { FOE_STEP, PATIENCE, share, type Rank, type Seat } from './foeRank';
import { changeUnseen } from './late';
import { foeMaterial } from './mats';

type Pooled = 'mid' | 'far';
/** whole, half, plain and plainest: the first two are cuts of one set of points, the last two of another */
export const LEVELS = ['least', 'far', 'half', 'mid'] as const;
export type Level = (typeof LEVELS)[number];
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
  /** the same body in fewer triangles, looking into the same points (squeeze.mjs) */
  half?: Run;
  least?: Run;
}
export interface GangInfo { early?: string[]; name: string; gang: true; pieces: Record<string, PieceInfo>; foes: Record<string, FoeSpec>; /** a wardrobe (town.ts): by body, where each hat sits */ kit?: Record<string, Record<string, [number, number, number]>> }

/** which gang's file holds whom (foe.test.ts holds this to the files). Whoever is not here keeps the V2 body. */
const GANGS: Record<string, string> = {
  'tin-hand': 'tin_cutthroat tin_gunhand tin_rifleman tin_dynamiter tin_bruiser tin_rider tin_shotgunner tin_lookout tin_sergeant tin_deadeye tin_sharpshooter tin_powderman tin_breacher tin_eagle_eye ironmonger roughrider_captain elite_three_finger_hale elite_one_eyed_ezra elite_lariat_lou elite_tin_marshal',
  outlaws: 'rustler rustler_gun grave_robber acolyte claim_jumper blast_sapper rustler_foreman rustler_pistolero body_snatcher bell_ringer claim_boss master_sapper elite_coyote_kate elite_whitlock_cain elite_whitlock_abel elite_sawbones_mccready elite_mule_kick_malone boss_hanged_judge boss_gentleman_ash',
  'crowes-own': 'tinplate_guard tinplate_marksman tinplate_captain tinplate_sniper elite_iron_voss boss_crowe',
};
export const GANG_OF: Record<string, string> = Object.fromEntries(Object.entries(GANGS).flatMap(([gang, who]) => who.split(' ').map((id) => [id, gang])));

const FEW = { position: 3, normal: 4, uv: 2, color: 4, stuff: 4, skinIndex: 4, skinWeight: 4 } as const;

/** where the whole body and the thinner one lie in a foe's list */
type Cuts = [[number, number], [number, number]];

const join = (runs: Uint16Array[]): Uint16Array => {
  const all = new Uint16Array(runs.reduce((n, r) => n + r.length, 0));
  let n = 0;
  for (const r of runs) {
    all.set(r, n);
    n += r.length;
  }
  return all;
};

/** One bun was made for every head, and stood clear of the narrower ones: how far forward it goes to sit in its own hair. */
function knotted(info: GangInfo, data: ArrayBuffer, key: string, v: ArrayLike<number>, run: Run): number {
  const p = info.pieces[key.replace('.bun@', '.whole hair@')];
  if (!p || info.early) return 0;
  const hair = p.attributes.position!, h = floats(data, hair);
  let low = 9, high = -9, front = -9, back = 9;
  for (let i = 0; i < run.n; i++) {
    const y = v[i * run.size + 1]!;
    low = Math.min(low, y);
    high = Math.max(high, y);
    front = Math.max(front, v[i * run.size + 2]!);
  }
  for (let i = 0; i < hair.n; i++) if (h[i * hair.size + 1]! > low && h[i * hair.size + 1]! < high) back = Math.min(back, h[i * hair.size + 2]!);
  return back < 9 ? Math.max(0, back + 0.02 - front) : 0;
}

/** every part of a gang at one level: its points in one set of buffers, and where each part's triangles look in them */
class Pool {
  readonly at: Record<string, THREE.BufferAttribute> = {};
  private readonly index = new Map<string, Uint16Array>();
  private readonly less = new Map<string, Uint16Array>();

  constructor(info: GangInfo, data: ArrayBuffer, level: Pooled) {
    this.fill(info, data, level);
  }

  /** Leave space for the other eight. The first fighter keeps the same
   * attributes and index lists while the unoccupied ranges fill in. */
  fill(info: GangInfo, data: ArrayBuffer, level: Pooled) {
    const mine = Object.entries(info.pieces).filter(([k]) => k.startsWith(`${level}.`));
    const add: { key: string; p: PieceInfo; from: number }[] = [];
    let many = 0;
    for (const [key, p] of mine) {
      if (!this.index.has(key) && (!info.early || info.early.includes(key))) add.push({ key, p, from: many });
      many += p.points;
    }
    if (many > 65535) throw new Error(`${info.name} has ${many} points at ${level}: more than a short index reaches`);
    for (const [name, size] of Object.entries(FEW)) {
      const r = mine[0]![1].attributes[name]!;
      const attr = this.at[name];
      const all = attr?.array ?? (name === 'position' ? new Float32Array(many * 3) : new (view(data, r).constructor as Uint8ArrayConstructor)(many * size));
      for (const { key, p, from } of add) {
        const run = p.attributes[name]!;
        if (name === 'position') {
          const v = floats(data, run);
          const back = key.includes('.bun@') ? knotted(info, data, key, v, run) : 0;
          for (let i = 0; i < run.n; i++) for (let c = 0; c < 3; c++) all[(from + i) * 3 + c] = v[i * run.size + c]! + (c === 2 ? back : 0);
        } else all.set(view(data, run), from * size);
      }
      if (!attr) this.at[name] = new THREE.BufferAttribute(all, size, !!r.norm && name !== 'position');
      else if (add.length) {
        const start = add[0]!.from;
        attr.addUpdateRange(start * size, (many - start) * size);
        attr.needsUpdate = true;
      }
    }
    for (const { key, p, from } of add) {
      this.index.set(key, Uint16Array.from(view(data, p.index), i => i + from));
      if (p.fewer) this.less.set(key, Uint16Array.from(view(data, p.fewer), i => i + from));
    }
  }

  /** one list for a foe: all their triangles, then the same body in fewer; a draw takes the one stretch or the other */
  geometry(level: Pooled, foe: FoeSpec, cut: ArrayLike<number>): THREE.BufferGeometry {
    // (a pair of spectacles is not there far off; in a wardrobe the man's hats fit everybody)
    const of = (from: Map<string, Uint16Array>) => foe.wears.flatMap((w) => from.get(`${level}.${foe.body}.${w}`) ?? from.get(`${level}.man.${w}`) ?? []);
    const runs = of(this.index);
    const fewer = cut.length ? cut : join(of(this.less));
    const whole = runs.reduce((n, r) => n + r.length, 0);
    const all = new Uint16Array(whole + fewer.length);
    all.set(fewer, whole);
    let n = 0;
    for (const r of runs) {
      all.set(r, n);
      n += r.length;
    }
    const g = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(this.at)) g.setAttribute(k, a);
    g.setIndex(new THREE.BufferAttribute(all, 1));
    g.setDrawRange(0, whole);
    g.userData.cuts = [[0, whole], fewer.length ? [whole, fewer.length] : [0, whole]] satisfies Cuts;
    g.userData.kept = true; // (whoever clears a dead foe away leaves what the others wear: render/dispose.ts)
    return g;
  }
}

export class Gang {
  private readonly pools: Record<Pooled, Pool>;
  private readonly cut = new Map<string, Record<Pooled, THREE.BufferGeometry>>();

  constructor(readonly info: GangInfo, private readonly data: ArrayBuffer, pools?: Record<Pooled, Pool>) {
    this.pools = pools ?? { mid: new Pool(info, data, 'mid'), far: new Pool(info, data, 'far') };
  }

  /** The same, with frames let through between: the first gangs come while he plays. */
  static async bring(raw: ArrayBuffer): Promise<Gang> {
    const breathe = breather(4);
    const { info: any, data } = await unpack(raw, undefined, breathe);
    const info = any as unknown as GangInfo;
    const mid = new Pool(info, data, 'mid');
    await breathe();
    const far = new Pool(info, data, 'far');
    await breathe();
    return new Gang(info, data, { mid, far });
  }

  async complete(raw: ArrayBuffer): Promise<void> {
    const breathe = breather(4);
    const { info } = await unpack(raw, this.data, breathe);
    const rest = info as unknown as GangInfo;
    if (rest.name !== this.info.name || !rest.gang) throw Error('Unexpected gang');
    delete this.info.early;
    for (const level of ['mid', 'far'] as const) {
      this.pools[level].fill(this.info, this.data, level);
      await breathe();
    }
    Object.assign(this.info.foes, rest.foes);
  }

  /** what this foe wears, made the first time one is met */
  geometry(who: string | FoeSpec): Record<Pooled, THREE.BufferGeometry> {
    const foe = typeof who === 'string' ? this.info.foes[who]! : who;
    // (two who wear the same share one list, whatever their dyes)
    const id = `${foe.body} ${foe.wears.join()}`;
    let g = this.cut.get(id);
    if (!g) {
      const list = (r?: Run) => (r ? (view(this.data, r) as Uint16Array) : []);
      this.cut.set(id, (g = { mid: this.pools.mid.geometry('mid', foe, list(foe.half)), far: this.pools.far.geometry('far', foe, list(foe.least)) }));
    }
    return g;
  }

  /** triangles of a foe at each level, the plainest first */
  tris(foe: string | FoeSpec): [number, number, number, number] {
    const { mid, far } = this.geometry(foe);
    const n = (g: THREE.BufferGeometry, k: 0 | 1) => (g.userData.cuts as Cuts)[k][1] / 3;
    return [n(far, 1), n(far, 0), n(mid, 1), n(mid, 0)];
  }

  /** bytes on the card, with every foe that has been met */
  memory(): number {
    const own = Object.values(this.pools).flatMap((p) => Object.values(p.at));
    const lists = [...this.cut.values()].flatMap((g) => [g.mid.index!, g.far.index!]);
    return [...own, ...lists].reduce((n, a) => n + (a.array as Uint8Array).byteLength, 0);
  }
}

/** round anybody however he sits or stoops, in his own frame */
const ABOUT = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.35);

/** metres off, a passer-by is no longer whole, no longer half, and then the plainest */
export const CROWD_STEPS = [4.5, 9, 17] as const;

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
  /** one of many who fight nobody: plainer sooner, for there is no purse to share, and not drawn where he cannot be seen */
  private many = false;
  get crowd(): boolean {
    return this.many;
  }
  set crowd(on: boolean) {
    this.many = on;
    for (const m of [this.mesh, this.far]) {
      m.frustumCulled = on;
      m.boundingSphere = on ? ABOUT : null;
    }
  }

  constructor(readonly gang: Gang, readonly id: string, readonly look: HumanLook, seed = 1, private readonly spec: FoeSpec = gang.info.foes[id]!) {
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
    const g = gang.geometry(spec);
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
        const eye = (camera as THREE.PerspectiveCamera).isPerspectiveCamera;
        if (eye) this.seen(camera);
        const cuts = m.geometry.userData.cuts as Cuts;
        m.geometry.setDrawRange(...cuts[this.level === (m === this.mesh ? 'half' : 'least') ? 1 : 0]);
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

  /** Alone (a review page, a portrait), a foe finds their level by the distance; in the game `rankFoes` gives it. */
  private seen(camera: THREE.Camera): void {
    if (this.ranked) return;
    const e = this.rig.bones[B.chest]!.matrixWorld.elements;
    const c = camera.matrixWorld.elements;
    this.metres = _eye.set(e[12]! - c[12]!, e[13]! - c[13]!, e[14]! - c[14]!).length();
    // (a little slack, so nobody flickers at the line)
    if (this.crowd && !this.pin) {
      const now = LEVELS.indexOf(this.level);
      this.level = LEVELS[3 - CROWD_STEPS.filter((m, i) => this.metres > m * (3 - i === now ? 1.08 : 1)).length]!;
    } else this.level = this.pin ?? (this.metres < FOE_STEP * (this.level === 'mid' ? 1.08 : 1) ? 'mid' : 'far');
    this.show();
  }

  private ranked = false;
  private metres = 0;
  /** nowhere in the picture: only the shadow is drawn */
  private away = false;
  private due = 0;
  private tris: number[] | null = null;
  readonly seat: Seat = { d: 0, fills: false, level: 1, cost: [0, 0, 0, 0], to: 1 };

  /** In the picture `d` metres off, or not (null). Says what each level would cost. */
  stands(d: number | null, fills: boolean): boolean {
    // (just come into the picture, or the lens has cut to somewhere else: no waiting)
    this.fresh = this.away || !this.ranked || (d !== null && Math.abs(d - this.metres) > 2);
    this.ranked = true;
    this.away = d === null;
    if (d === null) {
      this.level = 'far';
      this.show();
      return false;
    }
    this.metres = d;
    const s = this.seat;
    s.d = d;
    s.fills = fills;
    s.level = LEVELS.indexOf(this.level) as Rank;
    this.tris ??= this.gang.tris(this.spec);
    for (let i = 0; i < 4; i++) s.cost[i] = this.tris[i]! + this.gunCost(LEVELS[i]!);
    return true;
  }
  private fresh = false;

  /** What `share` gave: a plainer body at once, a better one when it has been due a while, so nobody flickers. */
  sits(dt: number): void {
    const { to, level, fills } = this.seat;
    this.due = to > level ? this.due + dt : 0;
    if (to < level || fills || this.fresh || this.due > PATIENCE) {
      this.level = LEVELS[to];
      this.due = 0;
    }
    if (this.pin) this.level = this.pin;
    this.show();
  }

  private gun: WeaponModel | null = null;
  /** The weapon is drawn as well as the hand that holds it, and as plainly as it can be in the shadow. */
  carries(gun: WeaponModel): void {
    this.gun = gun;
    const { mesh, near = 0, far = 0 } = gun;
    mesh.onBeforeRender = (_r, _s, camera, geo) => {
      const fine = (camera as THREE.PerspectiveCamera).isPerspectiveCamera && this.fine(this.level);
      geo.setDrawRange(fine ? 0 : near * 3, (fine ? near : far) * 3);
    };
    // (its own ball, with room for a lever or a cylinder that swings out)
    mesh.geometry.computeBoundingSphere();
    mesh.geometry.boundingSphere!.radius *= 1.3;
    mesh.frustumCulled = true;
  }
  private fine(level: Level): boolean {
    return (level === 'mid' && this.metres < 10) || (level === 'half' && this.metres < 6);
  }
  private gunCost(level: Level): number {
    return (this.fine(level) ? this.gun?.near : this.gun?.far) ?? 0;
  }

  /** The far body is always there to cast the shadow, and is seen only when the other is not. Somebody hidden whole (game/bodies.ts
   *  takes everything of theirs off the picture's layer) stays so. */
  private show(): void {
    const near = this.level === 'mid' || this.level === 'half';
    this.mesh.visible = near && !this.away;
    this.mesh.layers.disable(LAYER_SHADOW_MOVE);
    this.far.layers.enable(LAYER_SHADOW_MOVE);
    if (!near && !this.away && this.mesh.layers.isEnabled(0)) this.far.layers.enable(0);
    else this.far.layers.disable(0);
  }

  cost(level: Level = this.level): { tris: number; draws: number } {
    return { tris: this.gang.tris(this.spec)[LEVELS.indexOf(level)]!, draws: 1 };
  }
}

const _view = new THREE.Frustum();
const _m = new THREE.Matrix4();
const _ball = new THREE.Sphere();
const _seats: Seat[] = [];
const _foes: Foe[] = [];

interface Fighter { readonly wpos: THREE.Vector3; readonly height: number; readonly body: object }

/** Once a frame, when the camera is where it will be seen from: who of the gangs is drawn how well (foeRank.ts). */
export function rankFoes(mobs: Iterable<Fighter>, camera: THREE.PerspectiveCamera, dt: number): void {
  changeUnseen(camera);
  _seats.length = _foes.length = 0;
  let ready = false;
  for (const m of mobs) {
    const foe = (m.body as { human?: unknown }).human;
    if (!(foe instanceof Foe) || !foe.root.parent) continue;
    if (!ready) {
      ready = true;
      camera.updateMatrixWorld();
      _view.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
      _eye.setFromMatrixPosition(camera.matrixWorld);
    }
    // (a ball with an arm's length to spare: he is dressed before he is in the picture)
    _ball.center.copy(m.wpos).y += m.height / 2;
    _ball.radius = m.height * 0.75 + 0.4;
    const d = _ball.center.distanceTo(_eye);
    const fills = m.height > 1.5 * d * Math.tan((camera.fov * Math.PI) / 360);
    if (!foe.stands(_view.intersectsSphere(_ball) ? d : null, fills)) continue;
    _seats.push(foe.seat);
    _foes.push(foe);
  }
  if (!_seats.length) return;
  share(_seats);
  for (const f of _foes) f.sits(dt);
}

const here = new Map<string, Gang>();
const coming = new Map<string, Promise<Gang>>();

const people = `${import.meta.env?.BASE_URL ?? '/'}people`;

async function gangBytes(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw Error(`${url}: ${r.status}`);
  return r.arrayBuffer();
}

async function readGang(url: string) {
  const { info, data } = await unpack(await gangBytes(url));
  return new Gang(info as unknown as GangInfo, data);
}

const missing = (name: string, e: unknown) => console.warn(`the ${name} gang could not be loaded; the old bodies stand in`, e);

/** Before the first roof spawn. A failed split can still use the original file. */
export async function bringLookout(dir = people): Promise<void> {
  const name = GANG_OF.tin_cutthroat!;
  if (here.has(name)) return;
  try {
    const g = await readGang(`${dir}/${name}.ride.gang`);
    if (!g.info.foes.tin_cutthroat || !g.info.early) throw Error('No lookout in ride file');
    here.set(name, g);
  } catch {
    await loadGang(name, dir).catch(e => missing(name, e));
  }
}

async function finishGang(gang: Gang, base: string) {
  try {
    await gang.complete(await gangBytes(base + '.detail.gang'));
  } catch {
    await gang.complete(await gangBytes(base + '.gang'));
  }
  return gang;
}

/** a gang from its file; asked for twice it is the same one */
export function loadGang(name: string, dir = people): Promise<Gang> {
  let p = coming.get(name);
  if (!p) {
    const early = here.get(name);
    const base = `${dir}/${name}`;
    if (early?.info.early) {
      p = finishGang(early, base);
    } else {
      p = gangBytes(base + '.gang').then(Gang.bring).then(g => {
        here.set(name, g);
        return g;
      });
    }
    coming.set(name, p);
    // (asked for again, it is fetched again)
    p.catch(() => coming.delete(name));
  }
  return p;
}

/** Before the first fight, which is always the Tin Hand's; the others come after them and are not waited for. Until a gang is in, and for
 *  whoever is in none, the V2 bodies stand in. */
export async function bringGangs(): Promise<void> {
  const [first, ...rest] = Object.keys(GANGS);
  const bring = (n: string) => loadGang(n).then(() => {}, e => missing(n, e));
  await bring(first!);
  void (async () => { for (const n of rest) await bring(n); })();
}

/** a gang whose file is in */
export const gangHere = (name: string): Gang | undefined => here.get(name);

/** Check delivery without building a skeleton, materials or geometry. */
export function foeReady(id: string): boolean {
  return !!here.get(GANG_OF[id] ?? '')?.info.foes[id];
}

/** the same enemy without some of what they wear, for a scene that has its own; null if their gang is not here */
export function foeWithout(id: string, off: readonly string[], look: HumanLook, seed: number): Foe | null {
  const gang = here.get(GANG_OF[id] ?? ''), spec = gang?.info.foes[id];
  // (the ready lists of the plainer levels have it on)
  return spec ? new Foe(gang!, id, look, seed, { ...spec, wears: spec.wears.filter((w) => !off.includes(w)), half: undefined, least: undefined }) : null;
}

/** this enemy's V3 body, if they have one and it is here */
export function foeFor(id: string, look: HumanLook, seed: number): Foe | null {
  const gang = here.get(GANG_OF[id] ?? '');
  return gang?.info.foes[id] ? new Foe(gang, id, look, seed) : null;
}
