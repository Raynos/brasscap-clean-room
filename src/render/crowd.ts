import * as THREE from 'three';

/**
 * Far bodies drawn as one (on a phone, base/tier.ts `crowdFrom`). Each body on the street was set up by itself: its
 * material, its picture of bones, its numbers, some 0.2 ms of a slow phone's frame. Here each has a place in one
 * skinned mesh: its far shape is copied there once, its dyes laid into the colours, and the skeleton of that mesh is
 * all their own bones, one body after the other. What changes with the body (the edge of light on it, a blow, a tint,
 * water) is a row of numbers for each place. A body that comes near, or fades, is drawn by itself again.
 *
 * render/bunch.ts asks for a body's place as it puts the picture's list together; the shadow maps do not use it.
 */

/** Places, and the corners and the triangles' ends each has room for. */
export const PLACES = 24;
const CORNERS = 3800;
const ENDS = 14000;
/** Numbers a place has: tint and blow, the edge's direction and water, its colour. */
export const ROW = 3;

interface Handles {
  uTint: { value: THREE.Color };
  uFlash: { value: number };
  uFlashCol: { value: THREE.Color };
  uWet: { value: number };
  uOpacity: { value: number };
  uKeyDir: { value: THREE.Vector3 };
  uKeyCol: { value: THREE.Color };
  [dye: `dye_${string}`]: { value: THREE.Vector3 };
}

/** What a far body's material says of itself, if it may stand in the crowd: its dyes, by the number its points name them with. */
export interface Crowded {
  crowd?: { dyes: readonly string[] };
  uniforms: unknown;
}

interface Place {
  o: THREE.SkinnedMesh | null;
  geo: THREE.BufferGeometry | null;
  mat: THREE.Material | null;
  /** The last picture it was drawn in. */
  used: number;
}

const LAYOUT: [name: string, size: number, Kind: Float32ArrayConstructor | Int8ArrayConstructor | Uint8ArrayConstructor | Int16ArrayConstructor | Uint16ArrayConstructor, whole: boolean][] = [
  ['position', 3, Float32Array, false],
  ['normal', 4, Int8Array, true],
  ['uv', 2, Int16Array, true],
  ['color', 4, Uint8Array, true],
  ['stuff', 4, Uint8Array, true],
  ['skinIndex', 4, Uint16Array, false],
  ['skinWeight', 4, Uint8Array, true],
];

/** Whether a shape is laid out as the crowd's is (every far body's is, by tools/people). */
function fits(g: THREE.BufferGeometry): boolean {
  if (!g.index) return false;
  return LAYOUT.every(([name, size, Kind, whole]) => {
    const a = g.attributes[name] as THREE.BufferAttribute | undefined;
    return !!a && a.itemSize === size && (name === 'skinIndex' || (a.array.constructor === Kind && a.normalized === whole));
  });
}

/** All the bones of those who stand in it. It is worked out from where each body's bones are now, and only for who is drawn. */
class Bones extends THREE.Skeleton {
  readonly of: (THREE.Skeleton | null)[] = [];
  drawn: number[] = [];
  constructor(readonly each: number) {
    super([], []);
    this.boneMatrices = new Float32Array(each * PLACES * 16);
  }
  override update(): void {
    const { boneMatrices: to, each } = this;
    for (const p of this.drawn) {
      const s = this.of[p];
      if (!s) continue;
      const n = Math.min(each, s.bones.length);
      for (let i = 0; i < n; i++) _m.multiplyMatrices(s.bones[i]!.matrixWorld, s.boneInverses[i]!).toArray(to!, (p * each + i) * 16);
    }
    if (this.boneTexture) this.boneTexture.needsUpdate = true;
  }
  override computeBoneTexture(): this {
    // (as three's own, but the room is the places' and not a count of bones it holds)
    const size = Math.max(4, Math.ceil(Math.sqrt(this.each * PLACES * 4) / 4) * 4);
    const all = new Float32Array(size * size * 4);
    all.set(this.boneMatrices!);
    this.boneMatrices = all;
    this.boneTexture = new THREE.DataTexture(all, size, size, THREE.RGBAFormat, THREE.FloatType);
    this.boneTexture.needsUpdate = true;
    return this;
  }
}
const _m = new THREE.Matrix4();

export class Crowd {
  readonly mesh: THREE.SkinnedMesh & { runs: number[]; members: THREE.Object3D[] };
  private readonly places: Place[] = Array.from({ length: PLACES }, () => ({ o: null, geo: null, mat: null, used: -1 }));
  private readonly byBody = new Map<THREE.Object3D, number>();
  private readonly bones: Bones;
  private picture = -1;
  private moved = false;

  /** `rows`: ROW numbers of four for each place, read by the material by the bone a point hangs on. `each`: the bones a body has. */
  constructor(material: THREE.Material, private readonly rows: THREE.Vector4[], each: number) {
    const g = new THREE.BufferGeometry();
    for (const [name, size, Kind, whole] of LAYOUT) g.setAttribute(name, new THREE.BufferAttribute(new Kind(PLACES * CORNERS * size), size, whole));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(PLACES * ENDS), 1));
    this.bones = new Bones(each);
    const mesh = new THREE.SkinnedMesh(g, material) as unknown as Crowd['mesh'];
    mesh.name = 'crowd';
    mesh.bind(this.bones, new THREE.Matrix4());
    mesh.matrixAutoUpdate = false;
    // (nothing of it is where the mesh is; each body was asked for by itself)
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.userData.kept = true;
    mesh.runs = [];
    mesh.members = [];
    this.mesh = mesh;
  }

  /** A new picture is being put together: nobody is in it yet. */
  begin(): void {
    this.picture++;
    this.moved = false;
    this.mesh.runs.length = 0;
    this.mesh.members.length = 0;
    this.bones.drawn.length = 0;
  }

  /** Put `o` in this picture, or say it has to be drawn by itself: it is no such body, it fades, or its place is not made yet. */
  add(o: THREE.SkinnedMesh, g: THREE.BufferGeometry, m: THREE.Material): boolean {
    const { crowd, uniforms } = m as unknown as Crowded;
    if (!crowd || !o.skeleton || o.skeleton.bones.length > this.bones.each) return false;
    const h = uniforms as Handles;
    if (h.uOpacity.value < 1) return false;
    let at = this.byBody.get(o);
    if (at === undefined || this.places[at]!.geo !== g || this.places[at]!.mat !== m) {
      // (one shape a picture is copied in: a street full of people is not all to be sent at once)
      if (this.moved || g.attributes.position === undefined || !fits(g)) return false;
      at = this.sit(o, g, m, at);
      if (at === undefined) return false;
      this.moved = true;
    }
    const p = this.places[at]!;
    p.used = this.picture;
    const { start, count } = g.drawRange;
    const n = Math.min(count, g.index!.count - start);
    if (n > 0) this.mesh.runs.push(at * ENDS + start, n, at * CORNERS, 0, 1);
    this.mesh.members.push(o);
    this.bones.of[at] = o.skeleton;
    this.bones.drawn.push(at);
    const [a, b, c] = [this.rows[at * ROW]!, this.rows[at * ROW + 1]!, this.rows[at * ROW + 2]!];
    a.set(h.uTint.value.r, h.uTint.value.g, h.uTint.value.b, h.uFlash.value);
    b.set(h.uKeyDir.value.x, h.uKeyDir.value.y, h.uKeyDir.value.z, h.uWet.value);
    c.set(h.uKeyCol.value.r, h.uKeyCol.value.g, h.uKeyCol.value.b, 0);
    return true;
  }

  /** Copy a body into a place: its own, an empty one, or that of whoever has been gone longest. */
  private sit(o: THREE.SkinnedMesh, g: THREE.BufferGeometry, m: THREE.Material, had?: number): number | undefined {
    const index = g.index!;
    if (index.count > ENDS) return;
    // (a wardrobe's shapes are all in one set of buffers: only the points this body has)
    const of = new Map<number, number>();
    const ends = new Uint16Array(index.count);
    for (let i = 0; i < index.count; i++) {
      const v = index.array[i]!;
      let n = of.get(v);
      if (n === undefined) of.set(v, (n = of.size));
      ends[i] = n;
    }
    if (of.size > CORNERS) return;
    let at = had;
    if (at === undefined) {
      at = 0;
      for (let i = 1; i < PLACES; i++) if (this.places[i]!.used < this.places[at]!.used) at = i;
      if (this.places[at]!.used >= this.picture - 1 && this.places[at]!.used >= 0) return; // (all are taken)
      const { o: old } = this.places[at]!;
      if (old) this.byBody.delete(old);
    }
    const to = this.mesh.geometry;
    const from = at * CORNERS;
    for (const [name, size] of LAYOUT) {
      const a = to.attributes[name] as THREE.BufferAttribute;
      const b = (g.attributes[name] as THREE.BufferAttribute).array;
      const add = name === 'skinIndex' ? at * this.bones.each : 0;
      for (const [v, n] of of) for (let k = 0; k < size; k++) a.array[(from + n) * size + k] = b[v * size + k]! + add;
      a.addUpdateRange(from * size, of.size * size);
      a.needsUpdate = true;
    }
    // the dyes laid in, and which one it was taken off the point: the crowd's program knows none
    const color = to.attributes.color!.array;
    const stuff = to.attributes.stuff!.array;
    const { dyes } = (m as unknown as Crowded).crowd!;
    const h = (m as unknown as Crowded).uniforms as Handles;
    if (dyes.length)
      for (let i = from * 4; i < (from + of.size) * 4; i += 4) {
        const dye = dyes[(stuff[i]! >> 3) - 1];
        stuff[i] = stuff[i]! & 7;
        if (!dye) continue;
        const { x, y, z } = h[`dye_${dye}`]!.value;
        color[i] = Math.min(255, color[i]! * x);
        color[i + 1] = Math.min(255, color[i + 1]! * y);
        color[i + 2] = Math.min(255, color[i + 2]! * z);
      }
    const list = to.index!;
    list.array.set(ends, at * ENDS);
    list.addUpdateRange(at * ENDS, ends.length + (ends.length & 1));
    list.needsUpdate = true;
    this.places[at] = { o, geo: g, mat: m, used: this.picture };
    this.byBody.set(o, at);
    return at;
  }
}
