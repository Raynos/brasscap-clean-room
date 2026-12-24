// A person of V3: the game's own skeleton, a real head, three levels of detail. Everything that drives a Humanoid
// (HumanAnim, sockets, weapons) drives this as it is.
import * as THREE from 'three';
import { tier } from '../../base/tier';
import { retire } from '../../render/dispose';
import { B, BONES } from '../skeleton';
import { Rig } from '../rig';
import type { Humanoid } from '../humanoid';
import type { HumanLook } from '../humanoid';
import { castsDynamic } from '../../render/shadows';
import { buildWeapon } from '../weapons';
import { placeNow } from '../../render/places';
import { Face, slackAt, Soft } from './face';
import { changes, choice, joined, loadGear, sources, type GearFile, type Worn } from './gear';
import { prepareGrain } from './grain';
import { breather } from '../../world/round-normals';
import { closeUp, geometry, loadFolk, loadNear, type FolkFile } from './file';
import { lips } from './lips';
import { fleshMaterial, hairMaterial, handles, wearMaterial } from './mats';

export type Level = 'near' | 'mid' | 'far';
/** metres at which a person steps down a level; inside the first of them the face is alive */
export const STEPS = { near: 4.2, mid: 14 };

/** the near level is brought when somebody is this close, and let go when they have been further than `gone` for `after` seconds */
const BRING = { at: 5, gone: 6.5, after: 4 };
/** a face this close (or speaking) gets its picture at twice the size; one person at a time */
const CLOSE = 1.7;
let inCloseUp: Folk | null = null;

export interface FolkOpts { ride?: boolean; tier?: string; look?: HumanLook; tails?: boolean; seed?: number; /** who draws: asked whether the card reads ASTC */ renderer?: { hasFeature(name: string): boolean } }

const _v = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _eye = new THREE.Vector3();
const _fist = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _turn = new THREE.Quaternion();
const _size = new THREE.Vector3();
const _back = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);

/** Keeps what is carried by a handle upright under the fist, with a little swing, whatever the arm does. */
export class Hang {
  /** how far the weight trails the fist, metres on the ground */
  readonly lag = new THREE.Vector3();
  private readonly speed = new THREE.Vector3();
  private readonly last = new THREE.Vector3();
  private readonly inHand: THREE.Vector3;
  private readonly fromFist: THREE.Matrix4;
  private first = true;

  constructor(private readonly rig: Rig, private readonly bone: number, at: readonly number[]) {
    const rest = (i: number, out: THREE.Vector3): THREE.Vector3 => {
      for (out.set(0, 0, 0); i >= 0; i = BONES[i]!.parent) out.add(rig.rest[i]!);
      return out;
    };
    const fist = new THREE.Vector3().fromArray(at as number[]);
    this.inHand = fist.clone().sub(rest(B.handR, _v));
    const d = rest(bone, _v).sub(fist);
    this.fromFist = new THREE.Matrix4().makeTranslation(d.x, d.y, d.z);
  }

  /** after the skeleton's matrices are up to date */
  update(dt: number, root: THREE.Object3D, hidden = false): void {
    const b = this.rig.bones[this.bone]!;
    _fist.copy(this.inHand).applyMatrix4(this.rig.bones[B.handR]!.matrixWorld);
    // a weight on a short wire: it is left behind when the fist moves off, and swings back
    if (this.first || _fist.distanceToSquared(this.last) > 1) this.lag.set(0, 0, 0), this.speed.set(0, 0, 0);
    else {
      this.lag.add(_v.subVectors(this.last, _fist).setY(0));
      for (let left = Math.min(dt, 0.1); left > 1e-5; left -= 1 / 90) {
        const h = Math.min(left, 1 / 90);
        this.speed.addScaledVector(this.lag, -60 * h).multiplyScalar(Math.exp(-7 * h));
        this.lag.addScaledVector(this.speed, h);
      }
      this.lag.clampLength(0, 0.07);
    }
    this.first = false;
    this.last.copy(_fist);
    _v.set(-this.lag.x, 0.2, -this.lag.z).normalize();
    _q.setFromUnitVectors(UP, _v).multiply(root.getWorldQuaternion(_turn));
    _m.compose(_fist, _q, root.getWorldScale(_size)).multiply(this.fromFist);
    _m.premultiply(_back.copy(b.parent!.matrixWorld).invert());
    _m.decompose(b.position, b.quaternion, b.scale);
    // Only the carried prop uses this bone. The next update restores its scale.
    if (hidden) b.scale.setScalar(.0001);
    b.updateWorldMatrix(false, true);
  }
}

export class Folk implements Humanoid {
  readonly root = new THREE.Group();
  readonly rig: Rig;
  readonly mesh: THREE.SkinnedMesh;
  readonly material: THREE.ShaderMaterial;
  readonly sockets: Humanoid['sockets'];
  readonly look: HumanLook;
  readonly parts: Humanoid['parts'];
  readonly face: Face;
  level: Level = 'mid';
  /** hold one level whatever the distance (the review page) */
  pin: Level | null = null;
  private levels: Record<Level, THREE.SkinnedMesh[]> = { near: [], mid: [], far: [] };
  private softs: Record<Level, Soft[]> = { near: [], mid: [], far: [] };
  readonly h: any;
  private mats: Record<string, any>;
  private near: 'none' | 'coming' | 'here' = 'none';
  private away = 0;
  private big: [THREE.Texture, THREE.Texture] | null = null;
  private gone = false;
  private noBig = false;
  private pendingFace: ReturnType<typeof closeUp> | null = null;
  private shot?: 'street' | 'talk';
  private facing = 1;
  /** the revolver that waits in the holster: shown while the holster's bone says it is there */
  readonly iron = buildWeapon('revolvers').mesh;
  private readonly hang: Hang | null;
  private readonly ownCoat: Pick<Humanoid['parts'], 'tails' | 'skirt'>;
  /** whether the right fist is shut on it */
  private readonly holds: boolean;
  /** their name in the script: they move their mouth to what is said aloud in it (lips.ts) */
  who = '';
  private heard = lips.n;

  constructor(readonly file: FolkFile, o: FolkOpts = {}) {
    const { info } = file;
    const { hat } = info;
    this.rig = new Rig(hat ? BONES.map((b, i) => (i === B.hat ? { ...b, pos: [hat[0], hat[1] - 1.61, hat[2]] as [number, number, number] } : b)) : BONES);
    this.look = o.look ?? ({ skin: 0x9a6a48, hair: 0, shirt: 0, pants: 0, boots: 0 } as HumanLook);
    this.parts = { tails: !!o.tails, skirt: false, scarf: false, cape: false, guns: 1, ...(info.parts ?? {}) };
    this.ownCoat = { tails: this.parts.tails, skirt: this.parts.skirt };
    this.h = handles(info);
    this.mats = {
      flesh: fleshMaterial(file, this.h) as THREE.Material,
      hair: hairMaterial(file, this.h, o.tier) as THREE.Material,
      wear: wearMaterial(file, this.h) as THREE.Material,
      all: wearMaterial(file, this.h, { caster: true }) as THREE.Material,
    };
    this.root.add(this.rig.root);
    if (info.parts?.keg && this.look.pack !== 'keg') this.rig.bones[B.scarf]!.scale.setScalar(.0001);
    const held = info.parts?.hang;
    this.hang = held ? new Hang(this.rig, held.bone, held.at) : null;
    this.holds = !!held && !held.worn;
    this.build(file);
    // whoever asks which layers this body is on (a weapon taken in hand) is told: seen, and casting a shadow
    this.mesh = new THREE.SkinnedMesh(this.levels.mid[0]!.geometry, this.mats.flesh);
    castsDynamic(this.mesh);
    // the old bodies' blow and tint go by these names; the materials hold the same handles
    this.material = { uniforms: { uFlash: this.h.uFlash, uFlashCol: this.h.uFlashCol, uTint: this.h.uTint, uWet: this.h.uWet, uOpacity: this.h.uOpacity, uRole: this.h.uRole } } as unknown as THREE.ShaderMaterial;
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
    // one plain body casts the shadow, whichever is seen
    for (const m of this.levels.far) castsDynamic(m);
    this.show();
  }

  /** what they have on, and the file their finds are cut in, once something from it has been worn */
  private pick = choice({});
  private gear: GearFile | null = null;
  private asked = 0;
  private nearFile: FolkFile | null = null;

  /** A scene can pose the same person independently of the fighter behind it.
   * Share the downloaded files, never a moving mesh or a skeleton. */
  forStage(o: FolkOpts): Folk {
    const actor = new Folk(this.file, o);
    actor.who = this.who;
    actor.root.scale.setScalar(o.look?.height ?? 1);
    if (this.nearFile) {
      actor.nearFile = this.nearFile;
      actor.build(this.nearFile);
      actor.near = 'here';
      actor.show();
    }
    return actor;
  }

  /** the file that holds a level that is in */
  private held(level: Level): FolkFile | null {
    return level === 'near' ? this.nearFile : this.file;
  }

  /** Put these on: each an item's id or its look, or null for their own. What they wore stays on until the new is here. */
  async dress(worn: Worn): Promise<void> {
    // (somebody whose clothes do not come off has no wardrobe to send for)
    if (!changes(this.file, 'mid.wear')) return;
    const mine = ++this.asked, pick = choice(worn);
    if (pick.adds.length && !this.gear) this.gear = await loadGear(this.file.base);
    if (this.gone || mine !== this.asked) return;
    this.pick = pick;
    // Both fronts and the two tail chains must move with the knees even
    // when the starting outfit is a short jacket or blanket.
    const duster = pick.adds.some(({ part }) => part === 'duster');
    this.parts.skirt = duster || this.ownCoat.skirt;
    this.parts.tails = duster || this.ownCoat.tails;
    for (const level of ['near', 'mid', 'far'] as const) {
      const file = this.held(level);
      if (file) for (const m of this.levels[level]) {
        const base = m.name.slice(file.info.name.length + 1);
        if (!changes(file, base)) continue;
        const old = m.geometry;
        m.geometry = joined(sources(file, base, this.gear, pick));
        old.dispose();
      }
    }
  }

  /** Dress only a copy of this body (the character page's, made by SkeletonUtils.clone). What it gives back takes the clothes off
   *  again: call it when the page closes. The clothes of the body in the world are not touched. */
  dressPreview(copy: THREE.Object3D, worn: Worn): () => void {
    const own: THREE.BufferGeometry[] = [];
    let done = false;
    const pick = choice(worn);
    const put = () => {
      if (done) return;
      copy.traverse((o) => {
        const m = o as THREE.SkinnedMesh;
        const at = this.file.info.name.length + 1;
        if (!m.isSkinnedMesh || !m.name.startsWith(`${this.file.info.name}.`)) return;
        const base = m.name.slice(at), file = this.held(base.split('.')[0] as Level);
        if (!file || !changes(file, base)) return;
        m.geometry = joined(sources(file, base, this.gear, pick));
        own.push(m.geometry);
      });
    };
    if (!pick.adds.length || this.gear || !changes(this.file, 'mid.wear')) put();
    else loadGear(this.file.base).then((g) => {
      this.gear = g;
      put();
    }).catch((e: unknown) => console.warn(`${this.file.info.name} has no wardrobe; the page shows their own clothes`, e));
    return () => {
      done = true;
      for (const g of own) g.dispose();
    };
  }

  /** One piece to put on: its shape, and its soft face or hands. */
  private cut(file: FolkFile, name: string): { geo: THREE.BufferGeometry; soft: Soft | null } {
    const geo = changes(file, name) ? joined(sources(file, name, this.gear, this.pick)) : geometry(file, name);
    const p = file.info.pieces[name]!;
    return { geo, soft: p.moves ? new Soft(file, p, geo) : null };
  }

  /** `ready`: pieces cut already. */
  private build(file: FolkFile, ready?: Map<string, ReturnType<Folk['cut']>>): void {
    for (const name of Object.keys(file.info.pieces)) {
      const [level, piece, part] = name.split('.') as [Level, string, string?];
      if (part) continue; // (joined to the piece it is worn over)
      const { geo, soft } = ready?.get(name) ?? this.cut(file, name);
      const mesh = new THREE.SkinnedMesh(geo, this.mats[piece]!);
      mesh.name = `${file.info.name}.${name}`;
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      // (the far body casts for all: whoever marks the whole person as casting had flesh, hair and clothes cast as well)
      if (level !== 'far') mesh.userData.casts = false;
      mesh.bind(this.rig.skeleton, _m.identity());
      // (who has been taken out of the picture whole, the drifter with the lens at his eyes, stays out of it: the near level comes in late)
      if (this.unseen) mesh.layers.disable(0);
      this.root.add(mesh);
      this.levels[level].push(mesh);
      if (soft) this.softs[level].push(soft);
    }
  }

  /** The near level is cut a piece at a time, with frames let through between, and put on in one go. */
  private async bringNear(): Promise<void> {
    const breathe = breather(4);
    const f = await loadNear(this.file, breathe);
    const { pick, gear } = this;
    const ready = new Map<string, ReturnType<Folk['cut']>>();
    for (const name of Object.keys(f.info.pieces)) {
      if (this.gone) break;
      if (name.split('.').length > 2) continue;
      ready.set(name, this.cut(f, name));
      await breathe();
    }
    // (other clothes were put on meanwhile: cut again, in those)
    const same = pick === this.pick && gear === this.gear;
    if (this.gone || !same) for (const { geo } of ready.values()) geo.dispose();
    if (this.gone) return;
    this.nearFile = f;
    this.build(f, same ? ready : undefined);
    this.near = 'here';
    this.show();
  }

  /** Out of the picture whole: the camera (showHero) and game/bodies.ts take the root and all that is under it off its layer. */
  private get unseen(): boolean {
    return !this.root.layers.isEnabled(0);
  }

  /** the level that is seen; the far one stays in the shadow map whatever is seen */
  private show(): void {
    for (const l of ['near', 'mid'] as const) for (const m of this.levels[l]) m.visible = l === this.level;
    for (const m of this.levels.far) this.level === 'far' && !this.unseen ? m.layers.enable(0) : m.layers.disable(0);
  }

  /** One pair on loan. A conversation keeps it through pauses and replies.
   * In a scene the speaker takes precedence over a silent close-up. */
  private get priority(): number {
    return this.shot === 'talk' ? 3 : this.shot === 'street' ? 0 : this.face.line ? 2 : 1;
  }

  /** bring the near level when it is about to be wanted, and let it go when nobody has been by for a while */
  private keepNear(dt: number, far: number): void {
    const seen = this.root.visible;
    const want = seen && (this.pin === 'near' || (!this.pin && (far < BRING.at || this.shot === 'talk' || !!this.face.line)));
    if (want && this.near === 'none') {
      this.near = 'coming';
      this.bringNear().catch((e: unknown) => console.warn(`${this.file.info.name} stays at the middle level`, e));
    }
    this.away = want || (seen && far < BRING.gone) ? 0 : this.away + dt;
    if (this.near === 'here' && this.away > BRING.after) {
      for (const m of this.levels.near) {
        retire(m);
        m.geometry.dispose();
      }
      this.levels.near = [];
      this.softs.near = [];
      this.nearFile = null;
      this.near = 'none';
    }
    if (this.big) {
      // A slow frame while the pair uploads mustn't swallow the whole dissolve.
      const { focus } = this.h;
      focus.value = Math.min(1, focus.value + Math.min(dt, 0.05) / 0.4);
    }
    // At the start of a talk fetch the maps alongside the near mesh, before
    // the camera has settled or a voice starts. Walking past costs no maps.
    const priority = this.priority;
    const framed = this.near === 'here' && this.level === 'near' && (priority === 2 || (far < CLOSE && this.facing > 0.1));
    const close = seen && (this.shot === 'talk' || (priority > 0 && framed));
    if (close && !this.noBig && inCloseUp !== this && (!inCloseUp || priority > inCloseUp.priority)) {
      inCloseUp?.letGo();
      inCloseUp = this;
      const request = this.pendingFace = closeUp(this.file);
      request.then((p) => {
        if (this.pendingFace !== request || this.big || this.gone) return p.forEach((t) => t.dispose());
        this.big = p;
        this.h.face.value = p[0];
        this.h.lines.value = p[1];
        this.h.focus.value = 0;
      }).catch((e: unknown) => {
        if (this.pendingFace !== request) return;
        // (not asked for again by this one: the plain pictures do)
        this.noBig = true;
        if (inCloseUp === this) inCloseUp = null;
        console.warn(`${this.file.info.name} has no close-up pictures`, e);
      });
    } else if (inCloseUp === this && (!seen || !priority || (priority === 1 && (far > CLOSE * 1.4 || this.facing < -0.2)))) this.letGo();
  }

  private letGo(): void {
    this.pendingFace = null;
    if (inCloseUp === this) inCloseUp = null;
    if (!this.big) return;
    this.h.face.value = this.file.color;
    this.h.lines.value = this.file.detail;
    this.h.focus.value = 1;
    for (const t of this.big) t.dispose();
    this.big = null;
  }

  /** After the first picture, replace the rider's private mip chain once. */
  async finishLocks(): Promise<void> {
    const { file } = this;
    if (!file.fullLocks || this.gone) return;
    const first = file.locks;
    try {
      const full = await file.fullLocks();
      if (this.gone || file.locks !== first) return;
      file.locks = this.h.locks.value = full;
      file.fullLocks = undefined;
      if (this.nearFile) {
        this.nearFile.locks = full;
        this.nearFile.fullLocks = undefined;
      }
      first.dispose();
    } catch (error) { console.warn('Keeping smaller hair texture', error); }
  }

  /** for whoever takes this person out of the world */
  dispose(): void {
    this.gone = true;
    if (this.file.fullLocks) this.file.locks.dispose();
    retire(this.root);
    this.iron.geometry.dispose();
    this.rig.skeleton.dispose();
    this.letGo();
    for (const l of Object.values(this.levels)) for (const m of l) m.geometry.dispose();
    for (const m of Object.values(this.mats)) m.dispose();
  }

  /** bytes on the card that are this person's own: every level that is in, and the pictures (the hair's is shared by all) */
  memory(): { geometry: number; pictures: number } {
    const size = (t: THREE.Texture) => {
      const mips = (t as THREE.CompressedTexture).mipmaps as { data?: ArrayBufferView }[];
      const im = t.image as { width: number; height: number };
      return mips?.length ? mips.reduce((n, m) => n + (m.data?.byteLength ?? 0), 0) : (im.width * im.height * 4 * 4) / 3;
    };
    let geometry = 0;
    for (const l of Object.values(this.levels)) for (const { geometry: g } of l) for (const a of [g.index!, ...Object.values(g.attributes)]) geometry += (a.array as ArrayBufferView).byteLength;
    return { geometry, pictures: [this.file.color, this.file.detail, ...(this.big ?? [])].reduce((n, t) => n + size(t), 0) };
  }

  /** where the eyes are now, in the world */
  eyes(out: THREE.Vector3): THREE.Vector3 {
    const e = this.file.info.eyes;
    return out.set(0, e[0]![1] - 1.61, e[0]![2]).applyMatrix4(this.rig.bones[B.head]!.matrixWorld);
  }

  /** There is something for them to say, or they are saying it. */
  get speaks(): boolean {
    return this.heard !== lips.n || this.face.line !== null;
  }
  private faceIn = 0;

  /** after the skeleton is posed: choose the level, move the face, tell the materials where the head is */
  update(dt: number, camera: THREE.Camera, lookAt: THREE.Vector3 | null = null, shot?: 'street' | 'talk'): void {
    this.shot = shot;
    // A hidden speaker still ages out even a late delivery. Skip the entire pose.
    if (!this.root.visible) {
      if (this.near !== 'none' || inCloseUp === this) this.keepNear(dt, Infinity);
      return;
    }
    const head = this.rig.bones[B.head]!;
    placeNow(this.root);
    const carrying = this.holds && !this.root.userData.drawing;
    this.hang?.update(dt, this.root, this.holds && (!carrying || this.sockets.handR.userData.gripCurl !== undefined));
    if (this.heard !== lips.n) {
      this.heard = lips.n;
      if (lips.who === this.who && lips.line) this.face.say(lips.line);
      else this.face.line = null;
    }
    this.iron.visible = this.parts.guns > 0 && this.rig.bones[B.gunR]!.scale.x > 0.5;
    // a hand hangs half curled, and shuts on what it is given
    const q = 1 - Math.exp(-dt * 40);
    const curl = .28 + .54 * (this.root.userData.runningGrip ?? 0);
    for (let i = 0; i < 2; i++) {
      const s = i ? this.sockets.handR : this.sockets.handL;
      const target = s.userData.gripCurl ?? (s.userData.hammer ? .60 : s.children.length || (i && carrying) ? 1 : curl);
      this.face.grip[i] += (target - this.face.grip[i]!) * (dt ? q : 1);
    }
    _m.copy(head.matrixWorld).invert();
    this.h.toHead.value.copy(_m);
    // (a hat that has left the head throws no shade on the face)
    this.h.hatOn.value = 1 - THREE.MathUtils.smoothstep(this.rig.bones[B.hat]!.position.distanceTo(this.rig.rest[B.hat]!), 0.01, 0.1);
    const far = this.eyes(_eye).distanceTo(camera.position);
    const was = this.level;
    // (a little slack, so nobody flickers at the line)
    const k = (l: number, inside: boolean) => l * (inside ? 1.08 : 1);
    // how much of the face the camera sees: 1 full on, -1 the back of the head
    this.facing = _v.copy(camera.position).applyMatrix4(_m).normalize().z;
    this.keepNear(dt, far);
    const should = this.pin ?? (far < k(STEPS.near, was === 'near') || (this.face.line && far < STEPS.mid) ? 'near' : far < k(STEPS.mid, was !== 'far') ? 'mid' : 'far');
    this.level = should === 'near' && this.near !== 'here' ? 'mid' : should;
    // (whoever puts them back in the picture puts back all there is of them, the far body too)
    if (this.level !== was || dt === 0 || !!this.levels.far[0]?.layers.isEnabled(0) !== (this.level === 'far' && !this.unseen)) this.show();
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
    const slack = this.pin ? 1 : slackAt(far, (camera as THREE.PerspectiveCamera).fov ?? 60);
    // (a head's points are written afresh for it: past six metres twenty times a second is as good as every frame, on a phone five)
    if (far > 6 && !this.pin && dt > 0 && this.level === was) {
      this.faceIn -= dt;
      if (this.faceIn > 0) return;
      this.faceIn = Math.max(0, this.faceIn + (this.speaks ? 0.05 : tier.faceEvery));
    }
    for (const s of this.softs[this.level]) s.set(f.w, f.yaw, f.pitch, slack, !this.pin && dt > 0 && this.facing < -0.5);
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
  const [file] = await Promise.all([loadFolk(id, !!o.renderer?.hasFeature('texture-compression-astc'), undefined, o.ride), prepareGrain()]);
  return new Folk(file, o);
}
