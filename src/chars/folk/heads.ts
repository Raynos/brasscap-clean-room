// A head of its own for somebody from the wardrobe who is close to the lens for once (the count: one face after the other says
// "Here"). Close by they have skin, wet eyes, lids and a jaw, made of what the named people are made of and with their programs;
// further off they are the wardrobe's body as it is, head and all. Made by tools/people/blend.py; about a quarter of a megabyte each.
import * as THREE from 'three';
import { disposeTree, retire } from '../../render/dispose';
import { castsDynamic } from '../../render/shadows';
import type { HumanLook } from '../humanoid';
import { B } from '../skeleton';
import { Face, showFace, slackAt, Soft } from './face';
import { closeUp, geometry, loadFolk, type FolkFile } from './file';
import { Foe, type FoeSpec, type Gang } from './foe';
import { prepareGrain } from './grain';
import { lips } from './lips';
import { fleshMaterial, hairMaterial, handles, wearMaterial } from './mats';
import { bringTown, dressed, TOWN, type TownWish } from './town';

/** Who has one: the name in the Deacon's book (story/roster.ts) to the files in public/people/heads. */
const HEADS: Readonly<Record<string, string>> = {
  'Nettie Boone': 'nettie-h',
  'Josiah Pell': 'pell-h',
  'Lupe Arriaga': 'lupe-h',
  'Ruth Ann Tully': 'tully-h',
  'Mateo Vega': 'mateo-h',
  'Clara Voss': 'clara-h',
  'Patrick Shea': 'patrick-h',
  'Annie Mackay': 'annie-h',
  'Will Sorley': 'will-h',
  'Big Otto Kranz': 'otto-h',
  'Bridget Noonan': 'bridget-h',
  'Kit Yarrow': 'kit-h',
  'Old Pete Lasker': 'pete-h',
  'Wilhelmina Fry': 'fry-h',
};
export const WITH_HEADS = Object.keys(HEADS);
export const headOf = (name: string): string | null => HEADS[name] ?? null;
const dir = `${import.meta.env?.BASE_URL ?? '/'}people/heads`;

/** Metres: from here in the head is their own, and from there out it is the wardrobe's again. */
export const HEAD_STEPS = { on: 3.6, off: 4.2 } as const;
/** From here the one face in the lens has its picture at twice the size. */
const CLOSE = 2.2;
/** what a head replaces of what the wardrobe has on them */
const OFF_HEAD = /^(head|rough face|smooth face|crop|fringe|short hair|whole hair|long hair|bun|beard|moustache|spectacles|headscarf|bowler|flat hat|outlaw hat|straw hat|sombrero|boater|lamp cap|rail cap)(@|$)/;

const _m = new THREE.Matrix4(), _e = new THREE.Vector3();
let inLens: Headed | null = null;

const ROUND = 16;
/** the cloth between a dress and its collar: so many parts round, and rows of points up */
const HEM = 32, RINGS = 5;
const about = (x: number, z: number) => ((Math.atan2(x, z + 0.01) / (2 * Math.PI) + 1) * ROUND) % ROUND;
/** a value kept for each part of the way round the neck, between two of them */
const round = (v: ArrayLike<number>, a: number) => {
  const b = (a - 0.5 + ROUND) % ROUND, i = Math.floor(b);
  return v[i]! + (v[(i + 1) % ROUND]! - v[i]!) * (b - i);
};
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Between the lens and a neck there is nothing to hide how wide a collar stands: it was cut for the wardrobe's own neck, and a stout
 * dress has a stout one. The clothes on points of their own (the wardrobe's are everybody's), and whatever stands round the neck
 * drawn in to this one. `dress`: it is a dress's standing collar, which goes in from its foot to its edge (a shirt's leaves lie on the
 * shirt, so only its fold does). `yoke`: what is then open between the dress and the collar is closed with cloth of the dress. */
export function hugging(cloth: THREE.BufferGeometry, flesh: THREE.BufferGeometry, dress = false, yoke = dress): THREE.BufferGeometry {
  const list = cloth.index!.array.slice(cloth.userData.cuts[0][0], cloth.userData.cuts[0][0] + cloth.userData.cuts[0][1]);
  const old = [...new Set(list)], to = new Map(old.map((o, i) => [o, i])), more = yoke ? HEM * RINGS : 0;
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(cloth.attributes)) {
    const all = a.array as Float32Array, own = new (all.constructor as Float32ArrayConstructor)((old.length + more) * a.itemSize);
    old.forEach((o, i) => { for (let c = 0; c < a.itemSize; c++) own[i * a.itemSize + c] = all[o * a.itemSize + c]!; });
    g.setAttribute(k, new THREE.BufferAttribute(own, a.itemSize, a.normalized));
  }
  const I = new Uint16Array(list.length + (yoke ? HEM * (RINGS - 1) * 6 : 0));
  list.forEach((o, i) => { I[i] = to.get(o)!; });
  g.setIndex(new THREE.BufferAttribute(I, 1));
  g.userData.cuts = [[0, I.length], [0, I.length]];
  // what hangs together: a collar is a piece that lies wholly about the neck
  const P = g.attributes.position!, count = old.length, up = Int32Array.from({ length: count }, (_, i) => i), at = new Map<string, number>();
  const root = (i: number) => {
    while (up[i] !== i) i = up[i] = up[up[i]!]!;
    return i;
  };
  for (let i = 0; i < count; i++) {
    const key = `${Math.round(P.getX(i) * 1e4)} ${Math.round(P.getY(i) * 1e4)} ${Math.round(P.getZ(i) * 1e4)}`;
    if (at.has(key)) up[root(i)] = root(at.get(key)!);
    else at.set(key, i);
  }
  for (let i = 0; i < list.length; i += 3) {
    up[root(I[i + 1]!)] = root(I[i]!);
    up[root(I[i + 2]!)] = root(I[i]!);
  }
  const low = new Float32Array(count).fill(9), high = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const r = root(i);
    low[r] = Math.min(low[r]!, P.getY(i));
    high[r] = Math.max(high[r]!, P.getY(i));
  }
  const gone = new Set<number>();
  if (dress) {
    // (the strips that carried the collar's foot out onto the dress are pieces by themselves, and would hang in the air now)
    const left = new Float32Array(count).fill(9), right = new Float32Array(count).fill(-9);
    for (let i = 0; i < count; i++) {
      const r = root(i);
      left[r] = Math.min(left[r]!, P.getX(i));
      right[r] = Math.max(right[r]!, P.getX(i));
    }
    for (let i = 0; i < list.length; i += 3) {
      const r = root(I[i]!);
      if (low[r]! < 1.44 || high[r]! > 1.54 || right[r]! - left[r]! < 0.05) continue;
      gone.add(r);
      I[i + 1] = I[i + 2] = I[i]!;
    }
  }
  const about_ = (i: number) => low[root(i)]! > 1.4 && high[root(i)]! > 1.54;
  const collar = Array.from({ length: count }, (_, i) => i).filter(about_);
  // how far out the collar's edge stands, and the neck in it
  const stands = new Float32Array(ROUND).fill(9), neck = new Float32Array(ROUND);
  for (const i of collar) {
    const x = P.getX(i), z = P.getZ(i), k = Math.floor(about(x, z));
    if (P.getY(i) > 1.538) stands[k] = Math.min(stands[k]!, Math.hypot(x, z + 0.01));
  }
  const F = flesh.attributes.position!;
  for (let i = 0; i < F.count; i++) {
    const x = F.getX(i), z = F.getZ(i), r = Math.hypot(x, z + 0.01), k = Math.floor(about(x, z));
    if (F.getY(i) > 1.55 && F.getY(i) < 1.575 && r < 0.08) neck[k] = Math.max(neck[k]!, r);
  }
  const reach = Array.from(stands, (s, k) => (s < 9 && neck[k]! ? Math.max(0, s - Math.max(neck[k]!, (neck[(k + 1) % ROUND]! + neck[(k + ROUND - 1) % ROUND]!) / 2) - 0.004) : 0));
  const edge = Array.from(stands, (s, k) => (s < 9 ? s : stands[(k + 1) % ROUND]!));
  const eased = reach.map((v, k) => (v * 2 + reach[(k + 1) % ROUND]! + reach[(k + ROUND - 1) % ROUND]!) / 4);
  for (const i of collar) {
    const x = P.getX(i), z = P.getZ(i) + 0.01, r = Math.hypot(x, z);
    const foot = 1.514 + 0.009 * (1 - z / r);
    const a = about(x, z - 0.01), y = P.getY(i);
    const in_ = round(eased, a);
    // (a standing collar's foot was laid out on the dress: here it goes straight down behind the dress's edge)
    const to_ = dress ? Math.min(r - in_, y < foot + 0.005 ? round(edge, a) - in_ + 0.002 : 9) : r - in_ * smooth(foot, foot + 0.03, y);
    P.setX(i, (x * to_) / r);
    P.setZ(i, (z * to_) / r - 0.01);
  }
  if (!yoke) return g;
  // the dress's own edge, all the way round
  const rim = new Int32Array(HEM).fill(-1);
  const far = (i: number) => Math.hypot(P.getX(i), P.getZ(i) + 0.01);
  for (let i = 0; i < count; i++) {
    if (P.getY(i) < 1.475 || about_(i) || gone.has(root(i)) || far(i) > 0.13) continue;
    const k = Math.floor((about(P.getX(i), P.getZ(i)) / ROUND) * HEM) % HEM;
    if (rim[k]! < 0 || far(i) < far(rim[k]!)) rim[k] = i;
  }
  const next = (k: number, d: number) => {
    for (let n = 1; n < HEM; n++) if (rim[(k + d * n + HEM * n) % HEM]! >= 0) return rim[(k + d * n + HEM * n) % HEM]!;
    return 0;
  };
  const has = Array.from(rim, (i, k) => (i >= 0 ? i : next(k, 1)));
  // (evened out: it was cut to be hidden, and goes up and down like a saw)
  const even = (of: (i: number) => number) => has.map((_, k) => [-3, -2, -1, 0, 1, 2, 3].reduce((n, d) => n + of(has[(k + d + HEM) % HEM]!), 0) / 7);
  const wide = even(far), tall = even((i) => P.getY(i));
  const line: [number, number, number, number][] = [];
  for (let k = 0; k < HEM; k++) {
    const a = ((k + 0.5) / HEM) * 2 * Math.PI, ahead = 0.5 + 0.5 * Math.cos(a), i = has[k]!;
    const r0 = wide[k]! + 0.004 + 0.006 * (1 - ahead) - 0.006 * ahead ** 12, y0 = tall[k]! - 0.004;
    const r1 = round(neck, ((k + 0.5) / HEM) * ROUND) + 0.001, y1 = Math.min(1.544 + 0.02 * (1 - ahead), Math.max(1.538 + 0.012 * (1 - ahead), y0 + 0.016));
    line.push([r0, y0, r1, y1]);
    for (let j = 0; j < RINGS; j++) {
      const at_ = count + k * RINGS + j, t = Math.max(0, j - 1) / (RINGS - 2);
      // (its lowest row goes well down inside the dress, which may be cut to a point in front)
      const r = r0 + (r1 - r0) * t + (j ? 0 : -0.008 - 0.012 * ahead);
      for (const b of Object.values(g.attributes)) for (let c = 0; c < b.itemSize; c++) (b.array as Float32Array)[at_ * b.itemSize + c] = (b.array as Float32Array)[i * b.itemSize + c]!;
      P.setXYZ(at_, Math.sin(a) * r, y0 + (y1 - y0) * (t * 0.7 + t * t * 0.3) - (j ? 0 : 0.036 + 0.014 * ahead), Math.cos(a) * r - 0.01);
      if (j === RINGS - 1) continue;
      const o = list.length + (k * (RINGS - 1) + j) * 6, m = count + ((k + 1) % HEM) * RINGS + j;
      I.set([at_, m, at_ + 1, at_ + 1, m, m + 1], o);
    }
  }
  // and what of the dress's edge stands up over that cloth is pressed down onto it
  for (let i = 0; i < count; i++) {
    const r = far(i);
    if (P.getY(i) < 1.49 || r > 0.14 || about_(i) || gone.has(root(i))) continue;
    const [r0, y0, r1, y1] = line[Math.floor((about(P.getX(i), P.getZ(i)) / ROUND) * HEM) % HEM]!;
    if (r > r0 + 0.022) continue;
    P.setY(i, Math.min(P.getY(i), y0 + ((y1 - y0) * (r0 - r)) / (r0 - r1) + 0.002));
  }
  return g;
}

/** The foot of the neck, when there is cloth over it all the way round: it only came through a thin dress. */
export function covered(flesh: THREE.BufferGeometry): THREE.BufferGeometry {
  const P = flesh.attributes.position!, I = flesh.index!.array;
  const hid = (i: number) => P.getY(i) < 1.505 || (P.getY(i) < 1.558 && Math.hypot(P.getX(i), P.getZ(i) + 0.01) > 0.076);
  const out: number[] = [];
  for (let i = 0; i < I.length; i += 3) if (!(hid(I[i]!) && hid(I[i + 1]!) && hid(I[i + 2]!))) out.push(I[i]!, I[i + 1]!, I[i + 2]!);
  return flesh.setIndex(new THREE.BufferAttribute(Uint16Array.from(out), 1));
}
const hasYoke = (spec: FoeSpec): boolean => spec.wears.some((w) => w === 'bodice' || w === 'collar');

export class Headed extends Foe {
  readonly face: Face;
  readonly h: any;
  /** their name in the script, for their mouth (lips.ts) */
  who = '';
  /** the head is in the picture */
  close = false;
  private readonly head: THREE.SkinnedMesh[] = [];
  private readonly softs: Soft[] = [];
  private readonly mats: THREE.Material[];
  private readonly whole: THREE.BufferGeometry;
  /** what they wear without that head, its collar drawn in to their own neck */
  private readonly bare: THREE.BufferGeometry;
  private big: [THREE.Texture, THREE.Texture] | null = null;
  private asking = false;
  private gone = false;
  private heard = lips.n;

  constructor(gang: Gang, private readonly file: FolkFile, look: HumanLook, seed: number, spec: FoeSpec, tier?: string) {
    super(gang, TOWN, look, seed, spec);
    this.crowd = true;
    this.whole = this.mesh.geometry;
    const { info } = file;
    this.bare = hugging(gang.geometry({ ...spec, wears: spec.wears.filter((w) => !OFF_HEAD.test(w)) }).mid, geometry(file, 'mid.flesh'), spec.wears.includes('bodice'), hasYoke(spec));
    this.h = handles(info);
    const made: Record<string, THREE.Material> = { flesh: fleshMaterial(file, this.h) as THREE.Material, hair: hairMaterial(file, this.h, tier) as THREE.Material };
    if (info.pieces['mid.wear']) made.wear = wearMaterial(file, this.h) as THREE.Material;
    this.mats = Object.values(made);
    for (const [name, p] of Object.entries(info.pieces)) {
      const geo = geometry(file, name);
      if (name === 'mid.flesh' && hasYoke(spec)) covered(geo);
      const m = new THREE.SkinnedMesh(geo, made[name.split('.')[1]!]!);
      m.name = `${info.name}.${name}`;
      m.frustumCulled = false;
      m.receiveShadow = true;
      m.userData.casts = false; // (the wardrobe's plain body casts for all of them)
      m.visible = false;
      m.bind(this.rig.skeleton, new THREE.Matrix4());
      this.root.add(m);
      this.head.push(m);
      if (p.moves) this.softs.push(new Soft(file, p, geo));
    }
    this.face = new Face(info, seed);
    this.face.stays = 0.8; // (one after another they are told to feel the same: each does it with their own face)
    this.face.update(0);
  }

  private swap(close: boolean): void {
    this.close = close;
    this.mesh.geometry = close ? this.bare : this.whole;
    this.pin = close ? 'mid' : null;
    for (const m of this.head) m.visible = close;
  }

  update(dt: number, camera: THREE.Camera): void {
    if (!this.root.visible) return this.letGo();
    const joint = this.rig.bones[B.head]!;
    this.root.updateWorldMatrix(true, false);
    joint.updateWorldMatrix(true, false);
    _e.fromArray(this.file.info.eyes[0]!).setX(0).y -= 1.61;
    const far = _e.applyMatrix4(joint.matrixWorld).distanceTo(camera.position);
    const close = far < (this.close ? HEAD_STEPS.off : HEAD_STEPS.on);
    if (close !== this.close) this.swap(close);
    if (this.heard !== lips.n) {
      this.heard = lips.n;
      this.face.line = null;
      if (this.who && lips.who === this.who && lips.line) this.face.say(lips.line);
    }
    // (the face goes on when it is not seen: a blink half done is not waiting when the lens comes back)
    this.face.update(dt);
    if (!close) return this.letGo();
    _m.copy(joint.matrixWorld).invert();
    (this.h.toHead.value as THREE.Matrix4).copy(_m);
    showFace(this.face, this.file.info, this.h, this.softs, slackAt(far, (camera as THREE.PerspectiveCamera).fov ?? 60));
    if (this.big) this.h.focus.value = Math.min(1, this.h.focus.value + Math.min(dt, 0.05) / 0.2);
    if (far < CLOSE && inLens !== this && _e.copy(camera.position).applyMatrix4(_m).normalize().z > 0.1) this.sharpen();
  }

  /** The larger pictures, for one of them at a time. */
  private sharpen(): void {
    inLens?.letGo();
    inLens = this;
    if (this.asking) return;
    this.asking = true;
    closeUp(this.file).then((p) => {
      this.asking = false;
      if (this.gone || inLens !== this) return p.forEach((t) => t.dispose());
      this.big = p;
      [this.h.face.value, this.h.lines.value] = p;
      this.h.focus.value = 0;
    }, () => {}); // (asked for once: the smaller ones do)
  }

  private letGo(): void {
    if (inLens === this) inLens = null;
    if (!this.big) return;
    this.h.face.value = this.file.color;
    this.h.lines.value = this.file.detail;
    this.h.focus.value = 1;
    for (const t of this.big) t.dispose();
    this.big = null;
  }

  dispose(): void {
    this.gone = true;
    this.letGo();
    for (const m of this.head) {
      retire(m);
      m.removeFromParent();
      m.geometry.dispose();
    }
    for (const m of this.mats) m.dispose();
    this.mesh.geometry = this.whole;
    this.bare.dispose();
    disposeTree(this.root, this.materials);
  }
}

/** Their body with a head of their own; null if they have none, or it cannot be had: then the wardrobe's does. */
export async function headed(name: string, look: HumanLook, seed: number, wish: TownWish, tier?: string): Promise<Headed | null> {
  const id = headOf(name);
  if (!id) return null;
  try {
    // (plain pictures on every card: the card's own kind is ten times the download)
    const [gang, file] = await Promise.all([bringTown(), loadHead(id), prepareGrain()]);
    if (!gang) return null;
    const h = new Headed(gang, file, look, seed, dressed(gang.info, look, seed, wish), tier);
    h.who = name;
    castsDynamic(h.root);
    return h;
  } catch (e) {
    console.warn(`${name} keeps the wardrobe's head`, e);
    return null;
  }
}

const loadHead = async (id: string): Promise<FolkFile> => {
  const locks = `${import.meta.env?.BASE_URL ?? '/'}people`;
  return loadFolk(id, false, dir, false, locks);
};

/** Everything of theirs into the browser's own store, one after the other, long before it is wanted. */
export async function headsAhead(names: readonly string[] = WITH_HEADS): Promise<void> {
  for (const n of names) {
    const id = headOf(n);
    if (!id) continue;
    for (const f of ['.bin', '-color.webp', '-detail.webp', '-color-close.webp', '-detail-close.webp']) {
      try {
        await (await fetch(`${dir}/${id}${f}`)).arrayBuffer();
      } catch {
        return; // (no line just now; they are asked for again when they are wanted)
      }
    }
  }
}
