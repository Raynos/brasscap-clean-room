// Reads a person that tools/people/person.py made: one file of meshes and moves, and the pictures that go with it.
// Metres, Y up, facing +Z, in the rest pose of the game's skeleton (src/chars/skeleton.ts).
import * as THREE from 'three';

type Kind = 'f32' | 'i16' | 'u16' | 'u32' | 'i8' | 'u8';
interface Run { at: number; n: number; size: number; kind: Kind; norm?: boolean; scale?: number }
export interface MoveRun { ids: Run; by: Run; turn: Run }
export interface PieceInfo {
  tris: number;
  points: number;
  index: Run;
  attributes: Record<string, Run>;
  moves?: Record<string, MoveRun>;
}
export interface FolkInfo {
  name: string;
  /** middles of the eyeballs (metres, rest pose), his left first, and their radius */
  eyes: [number, number, number][];
  radius: number;
  /** the lids' edges as curves over each ball, metres: y = a + b x + c x², upper then lower, left eye first */
  lids: [number, number, number][][];
  /** the middle of the line where the lips meet */
  mouth: [number, number, number];
  /** what stands between a light and the face: [x, y, z, rx, ry, rz], metres from the head joint */
  brim?: { y: number; z: number; rx: number; rz: number; dip: number };
  pieces: Record<string, PieceInfo>;
  /** plain planes instead of soft skin */
  planes?: boolean;
  look: { iris: [number, number, number]; ring: [number, number, number]; hairRoot: [number, number, number]; hairTip: [number, number, number]; grey: [number, number, number]; gloss?: number };
  /** how the face rests: the painted expression */
  rest: Record<string, number>;
  /** the name of a spoken line under public/people/voice */
  voice?: string;
  /** which hanging parts the skeleton should swing */
  parts?: { tails?: boolean; skirt?: boolean };
}
export interface FolkFile { info: FolkInfo; data: ArrayBuffer; color: THREE.Texture; detail: THREE.Texture; locks: THREE.Texture }

const KINDS = { f32: Float32Array, i16: Int16Array, u16: Uint16Array, u32: Uint32Array, i8: Int8Array, u8: Uint8Array } as const;

export function view(data: ArrayBuffer, r: Run): Float32Array | Int16Array | Uint16Array | Uint32Array | Int8Array | Uint8Array {
  return new KINDS[r.kind](data, r.at, r.n * r.size);
}

/** the numbers of a run as floats, with its scale taken in */
export function floats(data: ArrayBuffer, r: Run): Float32Array {
  const v = view(data, r);
  const k = r.scale ?? (r.norm ? { i8: 1 / 127, u8: 1 / 255, i16: 1 / 32767, u16: 1 / 65535, u32: 1, f32: 1 }[r.kind] : 1);
  const out = new Float32Array(v.length);
  for (let i = 0; i < v.length; i++) out[i] = v[i]! * k;
  return out;
}

/** a piece as geometry; `position` and `normal` are floats, since a face rewrites them */
export function geometry(file: FolkFile, name: string): THREE.BufferGeometry {
  const p = file.info.pieces[name];
  if (!p) throw new Error(`${file.info.name} has no piece called ${name}`);
  const g = new THREE.BufferGeometry();
  for (const [k, r] of Object.entries(p.attributes)) {
    if (k === 'position' || k === 'normal') {
      // (kept as four on disk, since a card reads small numbers by fours)
      const v = floats(file.data, r);
      const f = new Float32Array(r.n * 3);
      for (let i = 0; i < r.n; i++) for (let c = 0; c < 3; c++) f[i * 3 + c] = v[i * r.size + c]!;
      const at = new THREE.BufferAttribute(f, 3);
      if (p.moves) at.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(k, at);
    } else g.setAttribute(k, new THREE.BufferAttribute(view(file.data, r), r.size, !!r.norm));
  }
  g.setIndex(new THREE.BufferAttribute(view(file.data, p.index), 1));
  return g;
}

const textures = new THREE.TextureLoader();
const pictures = new Map<string, Promise<THREE.Texture>>();
function picture(url: string, colour: boolean): Promise<THREE.Texture> {
  let got = pictures.get(url);
  if (!got) {
    got = textures.loadAsync(url).then((t) => {
      t.flipY = false;
      t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = 4;
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      return t;
    });
    pictures.set(url, got);
  }
  return got;
}

/** `small`: the lines of the face and the hair at half size, as a phone takes them */
export async function loadFolk(id: string, small = false, base = '/people'): Promise<FolkFile> {
  const [raw, color, detail, locks] = await Promise.all([
    fetch(`${base}/${id}.bin`).then((r) => {
      if (!r.ok) throw new Error(`${base}/${id}.bin: ${r.status}`);
      return r.arrayBuffer();
    }),
    picture(`${base}/${id}-color.webp`, true),
    picture(`${base}/${id}-detail${small ? '-s' : ''}.webp`, false),
    picture(`${base}/locks${small ? '-s' : ''}.webp`, false),
  ]);
  const n = new DataView(raw).getUint32(0, true);
  const info = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n))) as FolkInfo;
  return { info, data: raw.slice(4 + n), color, detail, locks };
}
