// Reads a person that tools/people made: a file for the far and middle levels, one for talk, and the pictures.
// Metres, Y up, facing +Z, in the rest pose of the game's skeleton (src/chars/skeleton.ts).
import { steadily, steadyBytes } from '../../core/steady';
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

type Kind = 'f32' | 'i16' | 'u16' | 'u32' | 'i8' | 'u8';
export interface Run { at: number; n: number; size: number; kind: Kind; norm?: boolean; scale?: number }
export interface MoveRun { ids: Run; by: Run; turn: Run }
export interface PieceInfo {
  tris: number;
  points: number;
  index: Run;
  /** the same part in fewer triangles, for a wardrobe (squeeze.mjs) */
  fewer?: Run;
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
  /** the middle of the hat's band at rest, metres: where the bone `hat` sits, if anything rides on it */
  hat?: [number, number, number];
  /** the colour (as light, not as picture numbers) of scrollwork painted on their clothes, if there is any: grain.ts */
  braid?: [number, number, number];
  /** the colour of the sprigs on printed cotton */
  print?: [number, number, number];
  pieces: Record<string, PieceInfo>;
  /** plain planes instead of soft skin */
  planes?: boolean;
  look: { iris: [number, number, number]; ring: [number, number, number]; hairRoot: [number, number, number]; hairTip: [number, number, number]; grey: [number, number, number]; gloss?: number };
  /** how the face rests: the painted expression */
  rest: Record<string, number>;
  /** the name of a spoken line under public/people/voice */
  voice?: string;
  /** which hanging parts the skeleton should swing */
  parts?: {
    tails?: boolean;
    skirt?: boolean;
    /** A powder keg tied to the spare scarf joint during the fight. */
    keg?: boolean;
    guns?: 0 | 1 | 2;
    /** Centre of the work hammer's grip while it hangs at the belt. */
    hammer?: [number, number, number];
    /** a thing carried in the right hand (a coffee pot): the bone its points ride on, and where the fist holds it in the rest pose */
    hang?: { bone: number; at: [number, number, number]; /** it hangs from the wrist: the hand holds nothing */ worn?: boolean };
  };
}
export interface FolkFile { info: FolkInfo; data: ArrayBuffer; color: THREE.Texture; detail: THREE.Texture; locks: THREE.Texture; fullLocks?: () => Promise<THREE.Texture>; base: string; astc: boolean }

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

/** a piece as geometry; `position` is floats, since a face rewrites it; the rest goes to the card as small as it came */
export function geometry(file: FolkFile, name: string): THREE.BufferGeometry {
  const p = file.info.pieces[name];
  if (!p) throw new Error(`${file.info.name} has no piece called ${name}`);
  const g = new THREE.BufferGeometry();
  for (const [k, r] of Object.entries(p.attributes)) {
    if (k === 'position') {
      // (kept as four on disk, since a card reads small numbers by fours)
      const v = floats(file.data, r);
      const f = new Float32Array(r.n * 3);
      for (let i = 0; i < r.n; i++) for (let c = 0; c < 3; c++) f[i * 3 + c] = v[i * r.size + c]!;
      const at = new THREE.BufferAttribute(f, 3);
      if (p.moves) at.setUsage(THREE.StreamDrawUsage);
      g.setAttribute(k, at);
    } else {
      const at = new THREE.BufferAttribute(view(file.data, r), r.size, !!r.norm);
      if (k === 'normal' && p.moves) at.setUsage(THREE.StreamDrawUsage);
      g.setAttribute(k, at);
    }
  }
  g.setIndex(new THREE.BufferAttribute(view(file.data, p.index), 1));
  return g;
}

/** undo gzip; the browser does it itself */
async function unzipped(raw: ArrayBuffer): Promise<ArrayBuffer> {
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

/** what tools/people/squeeze.mjs packed, as it was: what is known, and one block of numbers that the runs point into */
/** `breathe`: asked after each list; in play it lets a frame through (world/round-normals.ts `breather`) */
export async function unpack(raw: ArrayBuffer, into?: ArrayBuffer, breathe: () => Promise<void> | undefined = () => undefined): Promise<{ info: FolkInfo; data: ArrayBuffer }> {
  const [b] = await Promise.all([unzipped(raw), MeshoptDecoder.ready]);
  const n = new DataView(b).getUint32(0, true);
  const { packed, size, ...info } = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as FolkInfo & { packed: [number, number, number, 'v' | 'i' | 's', number][]; size: number };
  if (into && into.byteLength !== size) throw Error('Mismatched gang parts');
  const data = into ?? new ArrayBuffer(size);
  let from = 4 + n;
  for (const [at, count, stride, mode, bytes] of packed) {
    const source = new Uint8Array(b, from, bytes);
    const target = new Uint8Array(data, at, count * stride);
    if (mode === 'v') MeshoptDecoder.decodeVertexBuffer(target, count, stride, source);
    else if (mode === 'i') MeshoptDecoder.decodeIndexBuffer(target, count, stride, source);
    else MeshoptDecoder.decodeIndexSequence(target, count, stride, source);
    from += bytes;
    await breathe();
  }
  if (info.lids) info.lids = metres(info.lids);
  return { info, data };
}

/** The files made before the 24th of December 2026 have their lids' heights a thousand times too small: no lid is a hundredth of a
 * millimetre from the middle of the eye, and no lid's edge bends that sharply. */
const metres = (lids: FolkInfo['lids']): FolkInfo['lids'] =>
  lids.map((eye) => eye.map(([a, b, c]) => (Math.abs(c) > 1000 ? [a * 1000, b, c / 1000] : [a, b, c]) as [number, number, number]));

const got = steadyBytes;

/** the level for talk, brought only when somebody comes near (Folk.update) */
export async function loadNear(file: FolkFile, breathe?: () => Promise<void> | undefined): Promise<FolkFile> {
  const { info, data } = await unpack(await got(`${file.base}.near.bin`), undefined, breathe);
  return { ...file, info: { ...file.info, pieces: info.pieces }, data };
}

const setup = (t: THREE.Texture, colour: boolean) => {
  t.flipY = false;
  t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 4;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  return t;
};
/** VkFormat of the blocks we write, plain and sRGB (KTX 2.0) */
const ASTC: Record<number, THREE.CompressedPixelFormat> = { 165: THREE.RGBA_ASTC_6x6_Format, 166: THREE.RGBA_ASTC_6x6_Format, 171: THREE.RGBA_ASTC_8x8_Format, 172: THREE.RGBA_ASTC_8x8_Format };
/** a KTX2 file whose blocks go to the card as they are: a header, a list of levels, and the blocks. No transcoder. */
export function blocks(b: ArrayBuffer, colour: boolean, first = 0): THREE.CompressedTexture {
  const v = new DataView(b);
  const format = ASTC[v.getUint32(12, true)];
  if (v.getUint32(0) !== 0xab4b5458 || !format || v.getUint32(44, true)) throw new Error(`not a KTX2 of plain ASTC (format ${v.getUint32(12, true)})`);
  const w = v.getUint32(20, true), h = v.getUint32(24, true);
  const mips = Array.from({ length: v.getUint32(40, true) - first }, (_, j) => {
    const i = first + j;
    return {
      data: new Uint8Array(b, Number(v.getBigUint64(80 + i * 24, true)), Number(v.getBigUint64(88 + i * 24, true))),
      width: Math.max(1, w >> i), height: Math.max(1, h >> i),
    };
  });
  const t = new THREE.CompressedTexture(mips as unknown as THREE.CompressedTextureMipmap[], w >> first, h >> first, format);
  t.needsUpdate = true;
  return setup(t, colour) as THREE.CompressedTexture;
}

const textures = new THREE.TextureLoader();
const pictures = new Map<string, Promise<THREE.Texture>>();
async function fresh(url: string, colour: boolean, astc: boolean): Promise<THREE.Texture> {
  if (astc) return blocks(await unzipped(await got(`${url}.ktx2`)), colour);
  return setup(await steadily(() => textures.loadAsync(`${url}.webp`)), colour);
}
/** one copy of a picture, whoever asks */
function picture(url: string, colour: boolean, astc: boolean): Promise<THREE.Texture> {
  let p = pictures.get(url);
  if (!p) {
    pictures.set(url, (p = fresh(url, colour, astc)));
    // (not to be had now is not never: whoever asks next asks again)
    p.catch(() => pictures.delete(url));
  }
  return p;
}
/** Only the opening rider owns the small texture. Everyone shares the full one. */
export async function rideLocks(url: string): Promise<Pick<FolkFile, 'locks' | 'fullLocks'>> {
  if (!pictures.has(url)) {
    try {
      const low = await unzipped(await got(url + '.ride.bin'));
      const locks = blocks(low, false, 1);
      const restore = async () => {
        try {
          const high = await unzipped(await got(url + '.detail.bin'));
          const bytes = new Uint8Array(low.byteLength + high.byteLength);
          bytes.set(new Uint8Array(low));
          bytes.set(new Uint8Array(high), low.byteLength);
          return blocks(bytes.buffer, false);
        } catch { return fresh(url, false, true); }
      };
      return { locks, fullLocks: () => {
        if (!pictures.has(url)) pictures.set(url, restore());
        return pictures.get(url)!;
      } };
    } catch { /* Older deployment or broken prefix. Use the whole file. */ }
  }
  return { locks: await picture(url, false, true) };
}

/** the face at twice the size, for the one person in close-up; whoever asks frees it */
export async function closeUp(file: FolkFile): Promise<[THREE.Texture, THREE.Texture]> {
  const [color, detail] = await Promise.allSettled([
    fresh(`${file.base}-color-close`, true, file.astc),
    fresh(`${file.base}-detail-close`, false, file.astc),
  ]);
  if (color.status === 'fulfilled' && detail.status === 'fulfilled') return [color.value, detail.value];
  for (const t of [color, detail]) if (t.status === 'fulfilled') t.value.dispose();
  throw color.status === 'rejected' ? color.reason : (detail as PromiseRejectedResult).reason;
}

/** A person without the level for talk. `astc`: this card reads ASTC (every phone of the plan does); others get plain pictures. */
export async function loadFolk(id: string, astc = false, dir = `${import.meta.env?.BASE_URL ?? '/'}people`, ride = false, hairs = dir): Promise<FolkFile> {
  const base = `${dir}/${id}`;
  // (the whole ride waits for this one body: its two pictures come as WebP, 24 KB and not 263, and cost the card 2 MB more)
  const [{ info, data }, color, detail, hair] = await Promise.all([
    got(`${base}.bin`).then((raw) => unpack(raw)), picture(`${base}-color`, true, astc && !ride), picture(`${base}-detail`, false, astc && !ride),
    ride && astc ? rideLocks(`${hairs}/locks`) : picture(`${hairs}/locks`, false, astc).then(locks => ({ locks })),
  ]);
  return { info, data, color, detail, ...hair, base, astc };
}
