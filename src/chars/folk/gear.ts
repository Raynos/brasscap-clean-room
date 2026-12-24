// What a drifter has on. Their own hat, coat and boots lie in their file as pieces of their own; what they find lies in a second
// file cut for their body (tools/people/gear.py), fetched when something from it is first worn. Whatever is on is joined into one
// piece with the item's own colours laid in, so a change of clothes adds no draw and no material.
import * as THREE from 'three';
import { floats, unpack, view, type FolkFile, type PieceInfo } from './file';

/** what is worn in each place: the id of an item, or a look key (the item's `look`), or null for their own */
export interface Worn { hat?: string | null; coat?: string | null; boots?: string | null; charm?: string | null }
export interface GearFile { info: { name: string; pieces: Record<string, PieceInfo> }; data: ArrayBuffer }

/** The dyes by the numbers on the points (gang.py SLOTS). A drifter's shirt and trousers are their own; the second dye is their boots'. */
export const GEAR_DYES = ['shirt', 'boots', 'coat', 'hat', 'accent', 'tin'] as const;
type Dye = (typeof GEAR_DYES)[number];
export interface Outfit { parts: string[]; dyes: Partial<Record<Dye, string>> }

const hat = (part: string, felt: string, band: string): Outfit => ({ parts: [part], dyes: { hat: felt, accent: band } });
const coat = (parts: string, cloth: string, trim = '6e5a40', tin = '8b8f90'): Outfit => ({ parts: parts.split(' '), dyes: { coat: cloth, accent: trim, tin } });
const boots = (parts: string, leather: string, stitch = 'a0743c', tin = 'a9a79e'): Outfit => ({ parts: [parts.includes('tall') ? 'tucked' : 'legs', ...parts.split(' ')], dyes: { boots: leather, accent: stitch, tin } });
const OVER = 'trunk sleeves';

/** Every item, and every look for an item that is not here. What they set out in is their own (null). */
export const OUTFITS: Record<string, Outfit | null> = {
  hat_trail_stetson: null,
  hat_drummer_bowler: hat('bowler', '3f4a34', '23261c'),
  hat_riverboat: hat('flat', '2f2a2c', '6e2430'),
  hat_campaign: hat('stetson', '46506a', 'b0a070'),
  hat_vaquero: hat('sombrero', 'b98a50', '8a2f28'),
  hat_lamp_cap: hat('lampcap', '6a5a44', '3a2a1e'),
  hat_silverbelly: hat('stetson', 'd8cdb8', 'a9abae'),
  hat_cattle_baron: hat('stetson', '7a4a2a', 'c9973a'),
  hat_ash_flatbrim: hat('flat', '1c1b1e', '3a3a40'),
  hat_stetson: hat('stetson', '8a5a34', '3a2618'),
  hat_bowler: hat('bowler', '3f4a34', '23261c'),
  hat_gambler: hat('flat', '2f2a2c', '6e2430'),
  hat_cavalry: hat('stetson', '46506a', 'b0a070'),
  hat_sombrero: hat('sombrero', 'b98a50', '8a2f28'),
  hat_miner: hat('lampcap', '6a5a44', '3a2a1e'),

  coat_homespun_vest: null,
  coat_canvas_duster: coat('trunk duster', 'b8935c'),
  coat_serape: coat(`${OVER} poncho`, '9a3526', 'c9a25a'),
  coat_shell_jacket: coat('trunk jacket', '33466c', 'c9a23a'),
  coat_tin_cuirass: coat(`${OVER} plate`, '4a4038', '8a2f28', '8f9394'),
  coat_brocade_vest: coat(`${OVER} vest`, '6a2338', 'c9a23a'),
  coat_drover: coat('trunk duster', '5e4632'),
  coat_oilskin: coat('trunk duster', '9a7a2c'),
  coat_longrider: coat('trunk duster', '7a6a58'),
  coat_boiler_plate: coat(`${OVER} plate`, '2c2a2a', '8a2f28', '55585a'),
  coat_silver_serape: coat(`${OVER} poncho`, '6f7f86', 'c4cdd0'),
  // (made to measure: worn over the rest, game/data/wants.ts)
  coat_measured: coat('trunk duster', '6a1f26', '2a1c1c', 'c9a25a'),
  coat_vest: coat(`${OVER} vest`, '5a4a3a'),
  coat_duster: coat('trunk duster', 'b8935c'),
  coat_poncho: coat(`${OVER} poncho`, '9a3526', 'c9a25a'),
  coat_cavalry: coat('trunk jacket', '33466c', 'c9a23a'),
  coat_tinplate: coat(`${OVER} plate`, '4a4038', '8a2f28', '8f9394'),
  coat_miner: coat('trunk duster', '9a7a2c'),

  boots_cracked: null,
  boots_jinglebob: boots('boots spurs', '6a4028'),
  boots_stovepipe: boots('tall', '2e2420', '8a5a34'),
  boots_tracker: boots('boots', '806044'),
  boots_vaquera: boots('tall spurs', '7a3a24', 'c9a25a', 'c9cbd0'),
  boots_hobnail: boots('boots', '3a2e28'),
  boots_cattle_baron: boots('tall spurs', '8a5430', 'd8c08a', 'c9cbd0'),
  boots_gallows: boots('tall spurs', '1e1a1c', '6a2430'),
  boots_plain: boots('boots', '4e3626'),
  boots_spurs: boots('boots spurs', '6a4028'),
};

/** which of their own things go when a place is filled by something else */
const SHEDS = { hat: ['hat'], coat: ['front', 'coat'], boots: ['legs', 'boots'] } as const;
const PLACES = ['hat', 'coat', 'boots'] as const;

export interface Choice { sheds: Set<string>; adds: { part: string; dyes: Outfit['dyes'] }[] }

/** what to take from each file for these clothes */
export function choice(worn: Worn): Choice {
  const sheds = new Set<string>(), adds: Choice['adds'] = [];
  for (const place of PLACES) {
    const o = OUTFITS[worn[place] ?? ''];
    if (!o) continue;
    for (const s of SHEDS[place]) sheds.add(s);
    for (const part of o.parts) adds.push({ part, dyes: o.dyes });
    if (place === 'coat' && !o.parts.includes('duster')) {
      // the bag was hung over a thick coat: over a thin one it is another piece, and under a poncho nobody sees it
      sheds.add('bag');
      if (!o.parts.includes('poncho')) adds.push({ part: 'bag', dyes: {} });
    }
  }
  return { sheds, adds };
}

/** whether these clothes need the second file */
export const needsGear = (worn: Worn): boolean => choice(worn).adds.length > 0;

/** as in the gangs' material: a point in a dye keeps how light its place is, up to this much lighter than the dye (gang.py ROOM) */
const ROOM = 1.6 ** (1 / 2.4);
const SIZES = { normal: 4, uv: 2, color: 4, stuff: 4, skinIndex: 4, skinWeight: 4 } as const;

/** parts that are only there to stand in for something of their own */
const INSTEAD: Record<string, string> = { trunk: 'front', legs: 'legs', tucked: 'legs' };

interface Source { piece: PieceInfo; data: ArrayBuffer; dyes?: Outfit['dyes'] }

/** whether something of this piece comes off */
export const changes = (file: FolkFile, base: string): boolean => Object.keys(file.info.pieces).some((k) => k.startsWith(`${base}.`));

/** what a level's worn piece is joined from */
export function sources(file: FolkFile, base: string, gear: GearFile | null, pick: Choice): Source[] {
  const level = base.split('.')[0];
  const own = file.info.pieces;
  const out: Source[] = [{ piece: own[base]!, data: file.data }];
  const less = gear ? pick.sheds : new Set<string>();
  for (const [k, piece] of Object.entries(own)) if (k.startsWith(`${base}.`) && !less.has(k.slice(base.length + 1))) out.push({ piece, data: file.data });
  if (gear) for (const { part, dyes } of pick.adds) {
    // (a shirt or trousers that never come off, as another drifter's may not, need no others over them)
    const same = INSTEAD[part];
    if (same && !own[`${base}.${same}`]) continue;
    const piece = gear.info.pieces[`${level}.${part}`];
    if (piece) out.push({ piece, data: gear.data, dyes });
  }
  return out;
}

/** one piece of many, with the dyes laid in */
export function joined(from: Source[]): THREE.BufferGeometry {
  const points = from.reduce((n, s) => n + s.piece.points, 0);
  const g = new THREE.BufferGeometry();
  const place = new Float32Array(points * 3);
  const index = new (points < 65536 ? Uint16Array : Uint32Array)(from.reduce((n, s) => n + s.piece.index.n, 0));
  const all = Object.fromEntries(Object.entries(SIZES).map(([k, size]) => {
    const first = view(from[0]!.data, from[0]!.piece.attributes[k]!);
    return [k, new (first.constructor as Uint8ArrayConstructor)(points * size)];
  })) as Record<keyof typeof SIZES, Uint8Array>;
  let at = 0, put = 0;
  for (const { piece, data, dyes } of from) {
    const v = floats(data, piece.attributes.position!), wide = piece.attributes.position!.size;
    for (let i = 0; i < piece.points; i++) for (let c = 0; c < 3; c++) place[(at + i) * 3 + c] = v[i * wide + c]!;
    for (const [k, size] of Object.entries(SIZES) as [keyof typeof SIZES, number][]) all[k].set(view(data, piece.attributes[k]!), at * size);
    if (dyes) {
      const rgb = GEAR_DYES.map((d) => [16, 8, 0].map((s) => Math.min(1, (((parseInt(dyes[d] ?? '808080', 16) >> s) & 255) / 255) * ROOM)));
      for (let i = at; i < at + piece.points; i++) {
        const tag = all.stuff[i * 4]!, dye = rgb[(tag >> 3) - 1];
        if (!dye) continue;
        all.stuff[i * 4] = tag & 7;
        for (let c = 0; c < 3; c++) all.color[i * 4 + c] = Math.round(all.color[i * 4 + c]! * dye[c]!);
      }
    }
    const t = view(data, piece.index);
    for (let i = 0; i < t.length; i++) index[put++] = t[i]! + at;
    at += piece.points;
  }
  g.setAttribute('position', new THREE.BufferAttribute(place, 3));
  for (const [k, size] of Object.entries(SIZES) as [keyof typeof SIZES, number][]) g.setAttribute(k, new THREE.BufferAttribute(all[k], size, !!from[0]!.piece.attributes[k]!.norm));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}

const coming = new Map<string, Promise<GearFile>>();

/** a drifter's wardrobe; asked for twice it is the same one, and after a failure it is asked for again */
export function loadGear(base: string): Promise<GearFile> {
  let p = coming.get(base);
  if (!p) {
    p = fetch(`${base}.gear`).then(async (r) => {
      if (!r.ok) throw new Error(`${base}.gear: ${r.status}`);
      const { info, data } = await unpack(await r.arrayBuffer());
      return { info, data };
    });
    coming.set(base, p);
    p.catch(() => coming.delete(base));
  }
  return p;
}

