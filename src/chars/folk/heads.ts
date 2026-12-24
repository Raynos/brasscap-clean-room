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
  private readonly bare: THREE.BufferGeometry;
  private big: [THREE.Texture, THREE.Texture] | null = null;
  private asking = false;
  private gone = false;
  private heard = lips.n;

  constructor(gang: Gang, private readonly file: FolkFile, look: HumanLook, seed: number, spec: FoeSpec, tier?: string) {
    super(gang, TOWN, look, seed, spec);
    this.crowd = true;
    this.whole = this.mesh.geometry;
    this.bare = gang.geometry({ ...spec, wears: spec.wears.filter((w) => !OFF_HEAD.test(w)) }).mid;
    const { info } = file;
    this.h = handles(info);
    const made: Record<string, THREE.Material> = { flesh: fleshMaterial(file, this.h) as THREE.Material, hair: hairMaterial(file, this.h, tier) as THREE.Material };
    if (info.pieces['mid.wear']) made.wear = wearMaterial(file, this.h) as THREE.Material;
    this.mats = Object.values(made);
    for (const [name, p] of Object.entries(info.pieces)) {
      const geo = geometry(file, name);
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
