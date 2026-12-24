// A still group of townspeople at a distance (the Underhalt: forty and more): everybody posed once and laid into one body, so
// that they are one draw. It has a skeleton that does nothing, and with that the gangs' own program.
import * as THREE from 'three';
import { HumanAnim } from '../humanAnim';
import type { HumanLook } from '../humanoid';
import { B } from '../skeleton';
import { Foe, gangHere } from './foe';
import { clearHands } from './hands';
import { dyeOn, DYES, foeMaterial } from './mats';
import { dressed, TOWN } from './town';

export interface Stand {
  look: HumanLook;
  seed: number;
  at: THREE.Vector3;
  yaw: number;
  /** metres of the bench over the floor, if they sit */
  seat: number;
  /** how (chars/sitting.ts) */
  sit?: string;
  /** radians the head is turned, + to their left (left out: a little, this way and that) */
  turn?: number;
  /** this hand is up, open, at the height of the face */
  wave?: 'L' | 'R';
  /** for a lens that comes to 5 m: the wardrobe's nearer body, with eyes; three times the triangles */
  fine?: boolean;
}

/** One of them in the body they share: where they are, and which corners are theirs. */
interface Part { x: number; y: number; z: number; tall: number; from: number; many: number; gone: boolean }
/** Nobody of a still group is nearer to the lens than this, nor than this to the line from it to the drifter (m, sideways). */
export const VIEW = { near: 1.15, line: 0.5 } as const;
const _l = new THREE.Vector3(), _h = new THREE.Vector3();

/**
 * Whoever stands in front of the lens is left out while they do (a passenger's head was a third of the picture as the last fight
 * began: one body for all cannot fade them singly, as render/bodies does with people). `lens` null: everybody is there.
 */
export function clearView(mesh: THREE.Mesh, lens: THREE.Vector3 | null, him?: THREE.Vector3): void {
  const people = mesh.userData.people as Part[] | undefined;
  if (!people) return;
  const index = mesh.geometry.index!, whole = mesh.userData.whole as Uint16Array | Uint32Array;
  if (lens) {
    mesh.worldToLocal(_l.copy(lens));
    mesh.worldToLocal(_h.copy(him ?? lens));
  }
  const dx = _h.x - _l.x, dy = _h.y - _l.y, dz = _h.z - _l.z, dd = dx * dx + dz * dz;
  for (const p of people) {
    let gone = false;
    if (lens) {
      const k = dd > 1e-6 ? Math.max(0, Math.min(1, ((p.x - _l.x) * dx + (p.z - _l.z) * dz) / dd)) : 0;
      const over = (y: number) => y < p.y - 0.3 || y > p.y + p.tall + 0.4;
      // (once gone they come back a little later than they went)
      const more = p.gone ? 0.15 : 0;
      gone = (!over(_l.y) && Math.hypot(p.x - _l.x, p.z - _l.z) < VIEW.near + more)
        || (k < 1 && !over(_l.y + dy * k) && Math.hypot(p.x - _l.x - dx * k, p.z - _l.z - dz * k) < VIEW.line + more);
    }
    if (gone === p.gone) continue;
    p.gone = gone;
    if (gone) index.array.fill(0, p.from, p.from + p.many);
    else index.array.set(whole.subarray(p.from, p.from + p.many), p.from);
    index.needsUpdate = true;
  }
}

const SIZES = { normal: 4, uv: 2, color: 4, stuff: 4, skinIndex: 4, skinWeight: 4 } as const;
const _m = new THREE.Matrix4(), _b = new THREE.Matrix4();

/** The upper arm out and forward, the forearm up. `side` 1 is their left. */
function raise(foe: Foe, side: 1 | -1): void {
  const { bones } = foe.rig;
  const [upper, fore, hand] = side > 0 ? [B.armL, B.foreL, B.handL] : [B.armR, B.foreR, B.handR];
  foe.root.updateMatrixWorld(true);
  const point = (from: number, to: number, x: number, y: number, z: number) => {
    const b = bones[from]!;
    b.getWorldPosition(_l);
    bones[to]!.getWorldPosition(_h).sub(_l).normalize();
    _q.setFromUnitVectors(_h, _l.set(x * side, y, z).normalize());
    b.getWorldQuaternion(_w).premultiply(_q);
    b.quaternion.copy(b.parent!.getWorldQuaternion(_q).invert().multiply(_w));
    b.updateMatrixWorld(true);
  };
  point(upper, fore, 0.62, -0.45, 0.62);
  point(fore, hand, 0.12, 0.97, 0.22);
}
const _q = new THREE.Quaternion(), _w = new THREE.Quaternion();

/** null until the wardrobe is here. `plain`: for a group nobody comes near */
export function stillGroup(people: readonly Stand[], plain = false): THREE.SkinnedMesh | null {
  const gang = gangHere(TOWN);
  if (!gang || !people.length) return null;
  const white = foeMaterial(Object.fromEntries(DYES.map((d) => [d, 'ffffff']))) as unknown as THREE.ShaderMaterial;
  const parts: { at: Record<string, THREE.BufferAttribute>; ids: number[]; index: number[]; P: Float32Array; N: Int8Array; C: Uint8Array; S: Uint8Array }[] = [];
  let points = 0, corners = 0;
  // one skeleton does for all of them, one after the other
  let foe: Foe | null = null;
  for (const [i, p] of people.entries()) {
    const spec = dressed(gang.info, p.look, p.seed, { sits: !!p.seat });
    foe ??= new Foe(gang, TOWN, p.look, p.seed, spec);
    const { skeleton } = foe.rig;
    const a = new HumanAnim(foe);
    foe.parts.skirt = !!spec.parts?.skirt;
    foe.root.position.set(0, 0, 0);
    foe.root.rotation.set(0, 0, 0);
    a.seed = p.seed * 1.7 + i;
    a.loose = 1;
    a.lookYaw = p.turn ?? 0.5 * Math.sin(p.seed * 2.3 + i);
    a.lookPitch = 0.12 * Math.sin(p.seed * 1.1);
    if (p.seat) {
      a.seat = { y: p.seat, z: 0 };
      a.play(p.sit ?? 'sit_straight', { exclusive: false, fadeIn: 0 });
    }
    for (let k = 0; k < 4; k++) a.update(0.3);
    if (p.wave) raise(foe, p.wave === 'L' ? 1 : -1);
    foe.root.position.copy(p.at);
    foe.root.rotation.y = p.yaw;
    foe.root.scale.setScalar(p.look.height ?? 1);
    if (!p.seat) clearHands(foe, gang.geometry(spec).mid);
    foe.root.updateMatrixWorld(true);
    const bones = skeleton.bones.map((b, k) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, skeleton.boneInverses[k]!).elements);

    const g = gang.geometry(spec)[p.fine ? 'mid' : 'far'];
    const [from, many] = (g.userData.cuts as [[number, number], [number, number]])[plain || p.fine ? 1 : 0];
    const list = g.index!.array.slice(from, from + many);
    const at = g.attributes as Record<string, THREE.BufferAttribute>;
    const place = new Map<number, number>();
    const index = Array.from(list, (v) => {
      let n = place.get(v);
      if (n === undefined) place.set(v, (n = place.size));
      return n;
    });
    const ids = [...place.keys()], n = ids.length;
    const P = new Float32Array(n * 3), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), S = new Uint8Array(n * 4);
    const pos = at.position!.array, nor = at.normal!.array, col = at.color!.array, stuff = at.stuff!.array, J = at.skinIndex!.array, W = at.skinWeight!.array;
    const dye = DYES.map((d) => dyeOn(spec.dyes[d]) as number[]);
    for (let k = 0; k < n; k++) {
      const v = ids[k]!;
      const e = _m.elements.fill(0);
      for (let j = 0; j < 4; j++) {
        const w = W[v * 4 + j]! / 255;
        if (w) for (let q = 0, b = bones[J[v * 4 + j]!]!; q < 16; q++) e[q]! += b[q]! * w;
      }
      const [x, y, z] = [pos[v * 3]!, pos[v * 3 + 1]!, pos[v * 3 + 2]!];
      const [nx, ny, nz] = [nor[v * 4]!, nor[v * 4 + 1]!, nor[v * 4 + 2]!];
      const o = [0, 1, 2].map((r) => e[r]! * nx + e[4 + r]! * ny + e[8 + r]! * nz);
      const l = 127 / (Math.hypot(o[0]!, o[1]!, o[2]!) || 1);
      for (let r = 0; r < 3; r++) {
        P[k * 3 + r] = e[r]! * x + e[4 + r]! * y + e[8 + r]! * z + e[12 + r]!;
        N[k * 4 + r] = Math.round(o[r]! * l);
      }
      const slot = stuff[v * 4]! >> 3;
      for (let r = 0; r < 4; r++) {
        C[k * 4 + r] = r < 3 && slot ? Math.min(255, col[v * 4 + r]! * dye[slot - 1]![r]!) : col[v * 4 + r]!;
        S[k * 4 + r] = r ? stuff[v * 4 + r]! : stuff[v * 4]! & 7;
      }
    }
    parts.push({ at, ids, index, P, N, C, S });
    points += n;
    corners += index.length;
  }
  const all = { position: new Float32Array(points * 3), normal: new Int8Array(points * 4), uv: new Int16Array(points * 2), color: new Uint8Array(points * 4), stuff: new Uint8Array(points * 4), skinIndex: new Uint8Array(points * 4), skinWeight: new Uint8Array(points * 4) };
  // (an even number of corners, or a changed list cannot be written to the card)
  const long = Math.ceil(corners / 6) * 6;
  const index = points > 65535 ? new Uint32Array(long) : new Uint16Array(long);
  const theirs: Part[] = [];
  let n = 0, c = 0;
  for (const [i, p] of parts.entries()) {
    const { at, seat, look } = people[i]!;
    theirs.push({ x: at.x, y: at.y, z: at.z, tall: (seat ? 1.4 : 1.85) * (look.height ?? 1), from: c, many: p.index.length, gone: false });
    all.position.set(p.P, n * 3);
    all.normal.set(p.N, n * 4);
    all.color.set(p.C, n * 4);
    all.stuff.set(p.S, n * 4);
    const uv = p.at.uv!.array;
    for (const [k, v] of p.ids.entries()) {
      all.uv[(n + k) * 2] = uv[v * 2]!;
      all.uv[(n + k) * 2 + 1] = uv[v * 2 + 1]!;
      all.skinWeight[(n + k) * 4] = 255;
    }
    for (const i of p.index) index[c++] = i + n;
    n += p.ids.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(all.position, 3));
  // (of the same kinds as a gang's own, or it is another program)
  for (const [k, size] of Object.entries(SIZES)) g.setAttribute(k, new THREE.BufferAttribute(all[k as keyof typeof all], size, parts[0]!.at[k]!.normalized));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeBoundingSphere();
  const mesh = new THREE.SkinnedMesh(g, white);
  // (detached: the one bone stands still at nothing, and they go where the coach goes)
  mesh.bindMode = THREE.DetachedBindMode;
  mesh.bind(new THREE.Skeleton([new THREE.Bone()], [new THREE.Matrix4()]), _b.identity());
  mesh.boundingSphere = g.boundingSphere!.clone();
  mesh.receiveShadow = true;
  mesh.userData.people = theirs;
  mesh.userData.whole = index.slice();
  for (const m of foe!.materials) m.dispose();
  return mesh;
}
