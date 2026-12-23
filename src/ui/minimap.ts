// The painted map: a parchment-and-ink relief of the zone built once from
// the height field, then cropped for the HUD minimap and panned/zoomed for
// the map panel. Drawing never allocates; only build() does.

import { hash2, noise2 } from '../core/noise';
import type { SaveData } from '../game/defs';
import { openFlag, siteByPoi } from '../game/extras/rail-sites';
import type { Waypoint } from '../game/quests/types';
import { POIS, type PoiKind } from '../world/pois';
import { icon } from './icons';
import { PIN_GLYPHS, type MapPin, type PinKind } from './mappins';

export const ZONE_M = 500;
/** Height samples per side (2 m apart). */
const GRID = 250;
/** Relief canvas size: 2 px per metre. */
const RES = 1000;
const PPM = RES / ZONE_M;
/** Parchment margin around the relief on the full-map sheet (px). */
const MARGIN = 84;
const SHEET = RES + MARGIN * 2;
/** Metres across the minimap. */
export const MINI_SPAN = 110;
const TAU = Math.PI * 2;

const INK = '#2a160d';
const CREAM = '#fff3d2';
const BRASS = '#d6a94e';
const GOLD = '#f4b93e';
const PARCH = '#e4cfa2';
const LABEL_FONT = "700 12px Copperplate, 'Copperplate Gothic Bold', Rockwell, Georgia, serif";
const LABEL_FONT_BIG = "700 14px Copperplate, 'Copperplate Gothic Bold', Rockwell, Georgia, serif";
const WP_FONT = "600 12px 'Avenir Next Condensed', 'Avenir Next', 'Segoe UI', system-ui, sans-serif";

export interface MapMark {
  id: string;
  name: string;
  kind: PoiKind;
  x: number;
  z: number;
  travel: boolean;
  /** Drawn with its name (discovered, known from the start, or a shop in a known town). Else a "?". */
  named: boolean;
  discovered: boolean;
  reopened?: string;
}

export interface MapPlayer {
  pos: { x: number; z: number };
  /** Facing: 0 = +z (south), forward = (sin yaw, cos yaw). */
  yaw: number;
}

export interface MapView {
  /** World point at the centre of the view (metres). */
  cx: number;
  cz: number;
  /** CSS px per metre. */
  scale: number;
  /** Device pixel ratio of the canvas backing store. */
  dpr: number;
  player: MapPlayer;
  pois: readonly MapMark[];
  waypoints: readonly Waypoint[];
  /** Quest givers, pastimes, finds and beaten foes, bottom first. */
  pins?: readonly MapPin[];
  selected?: string | null;
  /** Buttons over the view's top-right corner (CSS px), or its bottom-right one: labels keep out from under them. */
  corner?: { w: number; h: number; bottom?: boolean };
}

/** Map marks for every POI given the discovered list. Reuses `out`. */
export function buildMarks(discovered: readonly string[], out: MapMark[] = [], flags?: SaveData['flags']): MapMark[] {
  const seen = new Set(discovered);
  const named = new Set<string>();
  for (const p of POIS) if (seen.has(p.id) || p.known) named.add(p.id);
  out.length = 0;
  for (const p of POIS) {
    const d = seen.has(p.id);
    const n = named.has(p.id) || (p.kind === 'shop' && named.has(p.region));
    const site = siteByPoi.get(p.id);
    const reopened = site && flags?.[openFlag(site)] ? site.news : undefined;
    out.push({ id: p.id, name: p.name, kind: p.kind, x: p.x, z: p.z, travel: !!p.travel, named: n || !!reopened, discovered: d, reopened });
  }
  return out;
}

const KIND_GLYPH: Record<PoiKind, string> = {
  town: 'town',
  trailhead: 'flag',
  shop: 'coin',
  landmark: 'peak',
  camp: 'tent',
  dungeon: 'skull',
  mine: 'pick',
  vista: 'eye',
  ride: 'train',
  activity: 'aim',
  travel: 'horseshoe',
};

export function poiGlyph(m: { kind: PoiKind; travel: boolean }): string {
  return m.travel ? 'horseshoe' : KIND_GLYPH[m.kind];
}

/** Shops crowd the town; only show them zoomed in. */
function visibleAt(m: MapMark, scale: number): boolean {
  if (m.kind === 'shop') return m.named && scale >= 2.4;
  return true;
}

function glyphRadius(m: MapMark): number {
  if (m.kind === 'shop') return 8;
  if (m.kind === 'town') return 13;
  return m.travel ? 12 : 10.5;
}

// ---- pins

const QUEST_PIN: Partial<Record<PinKind, string>> = { offer: '!', handin: '?', low: '!' };
const MEDAL_RING: Record<string, string> = { gold: GOLD, silver: '#dfe4e8', bronze: '#d2905a' };
/** How far above its spot a quest pin's head sits, and the head's radius (px at k = 1). */
const PIN_RISE = 17;
const PIN_HEAD = 9.5;
/** Quest pins closer than this on screen share one (the best) pin. */
const PIN_CROWD = 17;

/** Finds crowd the trails and beaten foes the camps: only show them zoomed in. */
function pinVisible(p: MapPin, scale: number): boolean {
  return p.kind === 'find' ? scale >= 1.5 : p.kind === 'foe' ? scale >= 1.0 : true;
}

function pinRadius(p: MapPin): number {
  return p.kind === 'find' ? 7 : p.kind === 'foe' ? 8.5 : p.kind === 'activity' ? 10.5 : PIN_HEAD;
}

interface Glyph {
  paths: Path2D[];
  rules: CanvasFillRule[];
}

// Height colour ramp: canyon floor umber up to warm mesa tan and pale rims.
const RAMP: [number, number, number, number][] = [
  [0, 0x3a, 0x24, 0x19],
  [18, 0x4b, 0x2d, 0x1d],
  [60, 0x5e, 0x37, 0x23],
  [118, 0x7a, 0x4a, 0x2c],
  [128, 0x8f, 0x5d, 0x37],
  [200, 0xab, 0x78, 0x4b],
  [238, 0xc8, 0x9f, 0x6b],
  [256, 0xd9, 0xb7, 0x81],
  [320, 0xdf, 0xc0, 0x8b],
  [420, 0xe6, 0xcc, 0x9a],
  [520, 0xec, 0xd8, 0xaa],
];

function ramp(h: number, out: Float32Array): void {
  let i = 0;
  while (i < RAMP.length - 2 && RAMP[i + 1]![0] <= h) i++;
  const a = RAMP[i]!;
  const b = RAMP[i + 1]!;
  const t = Math.max(0, Math.min(1, (h - a[0]) / (b[0] - a[0])));
  out[0] = a[1] + (b[1] - a[1]) * t;
  out[1] = a[2] + (b[2] - a[2]) * t;
  out[2] = a[3] + (b[3] - a[3]) * t;
}

export class MapRenderer {
  private relief: HTMLCanvasElement | null = null;
  private sheet: HTMLCanvasElement | null = null;
  private glyphs = new Map<string, Glyph>();
  private vignette: CanvasGradient | null = null;
  private vignetteSize = 0;
  /** Label boxes placed this draw (x0, y0, x1, y1). */
  private boxes = new Float32Array(4 * 160);
  /** Quest pins kept this draw (x, y). */
  private kept = new Float32Array(2 * 48);

  constructor(private terrain: { heightAt(x: number, z: number): number }) {}

  get built(): boolean {
    return this.relief !== null;
  }

  /** Paint the relief and the sheet. Called lazily by the first draw. */
  build(): void {
    if (this.relief) return;
    const t0 = performance.now();
    this.relief = this.paintRelief();
    this.sheet = this.paintSheet(this.relief);
    for (const name of new Set([...Object.values(KIND_GLYPH), 'horseshoe', ...PIN_GLYPHS])) this.glyphs.set(name, parseGlyph(name));
    if (import.meta.env?.DEV) console.debug(`[map] built in ${(performance.now() - t0).toFixed(0)} ms`);
  }

  // ------------------------------------------------------------ build

  private paintRelief(): HTMLCanvasElement {
    const cell = ZONE_M / GRID;
    const hg = new Float32Array(GRID * GRID);
    const mg = new Float32Array(GRID * GRID);
    for (let iz = 0; iz < GRID; iz++) {
      for (let ix = 0; ix < GRID; ix++) {
        const h = this.terrain.heightAt((ix + 0.5) * cell, (iz + 0.5) * cell);
        hg[iz * GRID + ix] = Number.isFinite(h) ? h : 0;
        mg[iz * GRID + ix] = noise2(ix / 23, iz / 23) * 0.65 + noise2(ix / 7 + 31, iz / 7 - 9) * 0.35;
      }
    }
    // softened copy (two binomial passes) for shading and contours, so the
    // 2 m grid doesn't show as stair-steps on the cliffs
    const hs = hg.slice();
    const tmp = new Float32Array(GRID * GRID);
    for (let pass = 0; pass < 2; pass++) {
      for (let iz = 0; iz < GRID; iz++) {
        for (let ix = 0; ix < GRID; ix++) {
          const i = iz * GRID + ix;
          tmp[i] = (hs[ix > 0 ? i - 1 : i]! + 2 * hs[i]! + hs[ix < GRID - 1 ? i + 1 : i]!) / 4;
        }
      }
      for (let iz = 0; iz < GRID; iz++) {
        for (let ix = 0; ix < GRID; ix++) {
          const i = iz * GRID + ix;
          hs[i] = (tmp[iz > 0 ? i - GRID : i]! + 2 * tmp[i]! + tmp[iz < GRID - 1 ? i + GRID : i]!) / 4;
        }
      }
    }
    // hill-shade from the west-south-west, 38° up, on the grid
    const az = (22.5 * Math.PI) / 180;
    const el = (38 * Math.PI) / 180;
    const Lx = -Math.cos(az) * Math.cos(el);
    const Lz = Math.sin(az) * Math.cos(el);
    const Ly = Math.sin(el);
    const sg = new Float32Array(GRID * GRID);
    for (let iz = 0; iz < GRID; iz++) {
      for (let ix = 0; ix < GRID; ix++) {
        const i = iz * GRID + ix;
        const dx = (hs[ix < GRID - 1 ? i + 1 : i]! - hs[ix > 0 ? i - 1 : i]!) / (2 * cell);
        const dz = (hs[iz < GRID - 1 ? i + GRID : i]! - hs[iz > 0 ? i - GRID : i]!) / (2 * cell);
        const shade = (-dx * Lx + Ly - dz * Lz) / Math.sqrt(dx * dx + 1 + dz * dz);
        sg[i] = Math.max(0.42, Math.min(1.3, 1 + 0.95 * (shade - Ly)));
      }
    }

    // bilinear up to the paint resolution
    const K = RES / GRID;
    const H = new Float32Array(RES * RES);
    const HS = new Float32Array(RES * RES);
    const S = new Float32Array(RES * RES);
    const M = new Float32Array(RES * RES);
    const lerp2 = (g: Float32Array, i0: number, i1: number, tx: number, tz: number) =>
      (g[i0]! * (1 - tx) + g[i0 + 1]! * tx) * (1 - tz) + (g[i1]! * (1 - tx) + g[i1 + 1]! * tx) * tz;
    for (let py = 0; py < RES; py++) {
      const gz = Math.max(0, Math.min(GRID - 1.001, (py + 0.5) / K - 0.5));
      const z0 = Math.floor(gz);
      const tz = gz - z0;
      for (let px = 0; px < RES; px++) {
        const gx = Math.max(0, Math.min(GRID - 1.001, (px + 0.5) / K - 0.5));
        const x0 = Math.floor(gx);
        const tx = gx - x0;
        const i0 = z0 * GRID + x0;
        const i1 = i0 + GRID;
        const i = py * RES + px;
        H[i] = lerp2(hg, i0, i1, tx, tz);
        HS[i] = lerp2(hs, i0, i1, tx, tz);
        S[i] = lerp2(sg, i0, i1, tx, tz);
        M[i] = lerp2(mg, i0, i1, tx, tz);
      }
    }
    const col = new Float32Array(3);
    const cv = document.createElement('canvas');
    cv.width = RES;
    cv.height = RES;
    const ctx = cv.getContext('2d')!;
    const img = ctx.createImageData(RES, RES);
    const d = img.data;
    for (let py = 0; py < RES; py++) {
      for (let px = 0; px < RES; px++) {
        const i = py * RES + px;
        const h = H[i]!;
        const hl = H[px > 0 ? i - 1 : i]!;
        const hr = H[px < RES - 1 ? i + 1 : i]!;
        const hu = H[py > 0 ? i - RES : i]!;
        const hd = H[py < RES - 1 ? i + RES : i]!;
        const f = S[i]!;
        let r: number;
        let g: number;
        let b: number;
        if (h < 12) {
          // the Sorrow: pale blue-green, inked banks, engraved ripple hatching
          const bank = hl >= 12 || hr >= 12 || hu >= 12 || hd >= 12;
          if (bank) {
            r = 0x2f;
            g = 0x55;
            b = 0x50;
          } else {
            const w = (px + py * 0.35) % 7 < 1 ? 0.9 : 1;
            r = 0x8c * w;
            g = 0xb8 * w;
            b = 0xa8 * w;
          }
        } else {
          ramp(h, col);
          r = col[0]! * f;
          g = col[1]! * f;
          b = col[2]! * f;
          // strata contours every 20 m, index line every 100 m (on the softened field)
          const s0 = HS[i]!;
          const sr = HS[px < RES - 1 ? i + 1 : i]!;
          const sd = HS[py < RES - 1 ? i + RES : i]!;
          const band = Math.floor(s0 / 20);
          if (band !== Math.floor(sr / 20) || band !== Math.floor(sd / 20)) {
            const index = Math.floor(s0 / 100) !== Math.floor(sr / 100) || Math.floor(s0 / 100) !== Math.floor(sd / 100);
            const a = index ? 0.48 : 0.24;
            r = r * (1 - a) + 0x2a * a;
            g = g * (1 - a) + 0x16 * a;
            b = b * (1 - a) + 0x0d * a;
          }
        }
        // a little paper: blend toward parchment, mottle, grain
        r = r * 0.9 + 0xe8 * 0.1;
        g = g * 0.9 + 0xd4 * 0.1;
        b = b * 0.9 + 0xa8 * 0.1;
        const m = M[i]! * 9 + (hash2(px, py) - 0.5) * 7;
        const o = i * 4;
        d[o] = r + m;
        d[o + 1] = g + m * 0.92;
        d[o + 2] = b + m * 0.75;
        d[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return cv;
  }

  private paintSheet(relief: HTMLCanvasElement): HTMLCanvasElement {
    const cv = document.createElement('canvas');
    cv.width = SHEET;
    cv.height = SHEET;
    const c = cv.getContext('2d')!;
    // parchment with scorched edges
    c.fillStyle = PARCH;
    c.fillRect(0, 0, SHEET, SHEET);
    const burn = c.createRadialGradient(SHEET / 2, SHEET / 2, SHEET * 0.36, SHEET / 2, SHEET / 2, SHEET * 0.74);
    burn.addColorStop(0, 'rgba(120,70,30,0)');
    burn.addColorStop(0.75, 'rgba(120,70,30,0.28)');
    burn.addColorStop(1, 'rgba(60,30,12,0.85)');
    c.fillStyle = burn;
    c.fillRect(0, 0, SHEET, SHEET);
    for (let i = 0; i < 900; i++) {
      const x = hash2(i, 7) * SHEET;
      const y = hash2(i, 13) * SHEET;
      c.fillStyle = `rgba(90,55,25,${(0.04 + hash2(i, 3) * 0.08).toFixed(3)})`;
      c.beginPath();
      c.arc(x, y, 1 + hash2(i, 5) * 9, 0, TAU);
      c.fill();
    }

    // relief, with a soft inked shadow under it
    c.save();
    c.shadowColor = 'rgba(40,20,8,0.55)';
    c.shadowBlur = 10;
    c.fillStyle = INK;
    c.fillRect(MARGIN, MARGIN, RES, RES);
    c.restore();
    c.drawImage(relief, MARGIN, MARGIN);
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.strokeRect(MARGIN - 1, MARGIN - 1, RES + 2, RES + 2);

    // graticule ticks every 50 m
    c.lineWidth = 1.5;
    for (let m = 0; m <= ZONE_M; m += 50) {
      const p = MARGIN + m * PPM;
      const L = m % 100 === 0 ? 10 : 6;
      c.beginPath();
      c.moveTo(p, MARGIN - 2);
      c.lineTo(p, MARGIN - 2 - L);
      c.moveTo(p, MARGIN + RES + 2);
      c.lineTo(p, MARGIN + RES + 2 + L);
      c.moveTo(MARGIN - 2, p);
      c.lineTo(MARGIN - 2 - L, p);
      c.moveTo(MARGIN + RES + 2, p);
      c.lineTo(MARGIN + RES + 2 + L, p);
      c.stroke();
    }

    // brass double border
    const bg = c.createLinearGradient(0, 0, SHEET, SHEET);
    bg.addColorStop(0, '#8a6426');
    bg.addColorStop(0.3, '#f8e2a6');
    bg.addColorStop(0.5, '#b8862f');
    bg.addColorStop(0.72, '#f3d58c');
    bg.addColorStop(1, '#8a6426');
    c.strokeStyle = bg;
    c.lineWidth = 7;
    c.strokeRect(20, 20, SHEET - 40, SHEET - 40);
    c.strokeStyle = INK;
    c.lineWidth = 1;
    c.strokeRect(16, 16, SHEET - 32, SHEET - 32);
    c.strokeRect(24, 24, SHEET - 48, SHEET - 48);
    c.strokeStyle = bg;
    c.lineWidth = 2;
    c.strokeRect(34, 34, SHEET - 68, SHEET - 68);
    for (const [x, y] of [
      [34, 34],
      [SHEET - 34, 34],
      [34, SHEET - 34],
      [SHEET - 34, SHEET - 34],
    ] as const) {
      c.fillStyle = bg;
      c.beginPath();
      c.moveTo(x, y - 11);
      c.lineTo(x + 11, y);
      c.lineTo(x, y + 11);
      c.lineTo(x - 11, y);
      c.closePath();
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 1;
      c.stroke();
    }

    // title cartouche
    c.fillStyle = INK;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = "700 30px Copperplate, 'Copperplate Gothic Bold', Rockwell, Georgia, serif";
    trySpacing(c, '6px');
    c.fillText('BRASSCAP MESA', SHEET / 2, MARGIN / 2 + 6);
    c.font = "700 11px Copperplate, 'Copperplate Gothic Bold', Rockwell, Georgia, serif";
    trySpacing(c, '4px');
    const tw = 270;
    c.fillRect(SHEET / 2 - tw / 2 - 140, MARGIN / 2 + 6, 110, 1.5);
    c.fillRect(SHEET / 2 + tw / 2 + 30, MARGIN / 2 + 6, 110, 1.5);
    trySpacing(c, '0px');

    // scale bar, bottom right
    const sx = MARGIN + RES - 220;
    const sy = MARGIN + RES + 34;
    for (let k = 0; k < 4; k++) {
      c.fillStyle = k % 2 ? PARCH : INK;
      c.fillRect(sx + k * 50, sy, 50, 7);
    }
    c.strokeStyle = INK;
    c.lineWidth = 1.2;
    c.strokeRect(sx, sy, 200, 7);
    c.fillStyle = INK;
    c.font = "700 11px Copperplate, 'Copperplate Gothic Bold', Rockwell, Georgia, serif";
    c.fillText('0', sx, sy + 20);
    c.fillText('50', sx + 100, sy + 20);
    c.fillText('100 M', sx + 200, sy + 20);

    // compass rose, south-west corner
    this.paintRose(c, MARGIN + 78, MARGIN + RES - 78, 62);
    return cv;
  }

  private paintRose(c: CanvasRenderingContext2D, x: number, y: number, R: number): void {
    c.save();
    c.translate(x, y);
    c.fillStyle = 'rgba(232,212,168,0.86)';
    c.beginPath();
    c.arc(0, 0, R * 0.78, 0, TAU);
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 1.5;
    c.stroke();
    c.lineWidth = 0.8;
    c.beginPath();
    c.arc(0, 0, R * 0.7, 0, TAU);
    c.stroke();
    for (let k = 0; k < 72; k++) {
      const a = (k / 72) * TAU;
      const r0 = R * (k % 9 === 0 ? 0.62 : 0.66);
      c.beginPath();
      c.moveTo(Math.sin(a) * r0, -Math.cos(a) * r0);
      c.lineTo(Math.sin(a) * R * 0.7, -Math.cos(a) * R * 0.7);
      c.stroke();
    }
    const point = (a: number, len: number, w: number) => {
      const sa = Math.sin(a);
      const ca = Math.cos(a);
      const tip = [sa * len, -ca * len];
      const l = [Math.sin(a - Math.PI / 2) * w, -Math.cos(a - Math.PI / 2) * w];
      const r = [Math.sin(a + Math.PI / 2) * w, -Math.cos(a + Math.PI / 2) * w];
      c.fillStyle = INK;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(tip[0]!, tip[1]!);
      c.lineTo(l[0]!, l[1]!);
      c.closePath();
      c.fill();
      c.fillStyle = BRASS;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(tip[0]!, tip[1]!);
      c.lineTo(r[0]!, r[1]!);
      c.closePath();
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 0.8;
      c.stroke();
    };
    for (let k = 0; k < 4; k++) point((k + 0.5) * (Math.PI / 2), R * 0.46, R * 0.09);
    for (let k = 0; k < 4; k++) point(k * (Math.PI / 2), R * (k === 0 ? 0.98 : 0.8), R * 0.14);
    c.fillStyle = BRASS;
    c.beginPath();
    c.arc(0, 0, R * 0.07, 0, TAU);
    c.fill();
    c.stroke();
    c.fillStyle = INK;
    c.font = "700 17px Copperplate, 'Copperplate Gothic Bold', Rockwell, Georgia, serif";
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('N', 0, -R * 1.12);
    c.restore();
  }

  // ------------------------------------------------------------ shared marks

  private glyph(c: CanvasRenderingContext2D, name: string, x: number, y: number, r: number, disc: string, ink: string, ring: string): void {
    c.fillStyle = disc;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
    c.strokeStyle = ring;
    c.lineWidth = Math.max(1.2, r * 0.14);
    c.stroke();
    const g = this.glyphs.get(name);
    if (!g) return;
    const k = (r * 1.25) / 24;
    c.save();
    c.translate(x - 12 * k, y - 12 * k);
    c.scale(k, k);
    c.fillStyle = ink;
    for (let i = 0; i < g.paths.length; i++) c.fill(g.paths[i]!, g.rules[i]);
    c.restore();
  }

  private mark(c: CanvasRenderingContext2D, m: MapMark, x: number, y: number, k: number): void {
    const r = glyphRadius(m) * k;
    if (!m.named) {
      c.fillStyle = 'rgba(42,22,13,0.72)';
      c.beginPath();
      c.arc(x, y, r * 0.85, 0, TAU);
      c.fill();
      c.strokeStyle = 'rgba(214,169,78,0.6)';
      c.lineWidth = 1.2;
      c.stroke();
      c.fillStyle = 'rgba(246,232,203,0.85)';
      c.font = k < 1 ? "700 10px Copperplate, Georgia, serif" : "700 13px Copperplate, Georgia, serif";
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('?', x, y + 0.5);
      return;
    }
    if (m.travel) this.glyph(c, 'horseshoe', x, y, r, BRASS, INK, INK);
    else if (m.kind === 'dungeon') this.glyph(c, 'skull', x, y, r, '#7d1c14', CREAM, '#f0c9a0');
    else if (m.kind === 'shop') this.glyph(c, 'coin', x, y, r, '#3a2218', '#f8e2a6', BRASS);
    else this.glyph(c, KIND_GLYPH[m.kind], x, y, r, INK, CREAM, BRASS);
    if (m.reopened) this.glyph(c, 'flag', x + r * 0.84, y - r * 0.72, r * 0.76, '#16503c', CREAM, '#ffd879');
  }

  /**
   * A quest pin: a drop standing on its spot with "!" or "?" in the head, so
   * it rides above the place glyph instead of covering it.
   */
  private questPin(c: CanvasRenderingContext2D, kind: PinKind, x: number, y: number, k: number, sel: boolean): void {
    const r = PIN_HEAD * k;
    const cy = y - PIN_RISE * k;
    const low = kind === 'low';
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x - r * 0.35, cy + r * 1.25, x - r * 0.86, cy + r * 0.52);
    c.arc(x, cy, r, Math.PI - 0.55, 0.55, false);
    c.quadraticCurveTo(x + r * 0.35, cy + r * 1.25, x, y);
    c.closePath();
    c.fillStyle = low ? '#a79a88' : GOLD;
    c.strokeStyle = INK;
    c.lineWidth = sel ? 3 : 2;
    c.lineJoin = 'round';
    c.stroke();
    c.fill();
    if (sel) {
      c.strokeStyle = '#fff7dc';
      c.lineWidth = 1.2;
      c.stroke();
    }
    c.fillStyle = INK;
    c.font = `700 ${Math.round(r * 1.55)}px Copperplate, 'Copperplate Gothic Bold', Rockwell, Georgia, serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(QUEST_PIN[kind] ?? '!', x, cy + r * 0.08);
  }

  private pin(c: CanvasRenderingContext2D, p: MapPin, x: number, y: number, k: number, sel: boolean): void {
    if (QUEST_PIN[p.kind]) {
      this.questPin(c, p.kind, x, y, k, sel);
      return;
    }
    const r = pinRadius(p) * k;
    if (sel) {
      c.strokeStyle = GOLD;
      c.lineWidth = 2.5;
      c.beginPath();
      c.arc(x, y, r + 5, 0, TAU);
      c.stroke();
    }
    if (p.kind === 'find') this.glyph(c, p.glyph, x, y, r, 'rgba(228,207,162,0.92)', INK, 'rgba(42,22,13,0.75)');
    else if (p.kind === 'foe') this.glyph(c, p.glyph, x, y, r, '#4a1712', '#f0c9a0', '#b9795a');
    else {
      this.glyph(c, p.glyph, x, y, r, INK, CREAM, MEDAL_RING[p.medal] ?? BRASS);
      if (p.medal) {
        // the medal won: a second ring in its metal
        c.strokeStyle = MEDAL_RING[p.medal]!;
        c.lineWidth = 1.6;
        c.beginPath();
        c.arc(x, y, r + 2.6, 0, TAU);
        c.stroke();
      }
    }
  }

  private diamond(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
    c.fillStyle = GOLD;
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x, y - s);
    c.lineTo(x + s * 0.8, y);
    c.lineTo(x, y + s);
    c.lineTo(x - s * 0.8, y);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = '#fff7dc';
    c.beginPath();
    c.arc(x, y, s * 0.22, 0, TAU);
    c.fill();
  }

  private arrow(c: CanvasRenderingContext2D, x: number, y: number, yaw: number, s: number, cone: boolean): void {
    c.save();
    c.translate(x, y);
    c.rotate(Math.PI - yaw);
    if (cone) {
      c.fillStyle = 'rgba(255,243,210,0.16)';
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, s * 4.2, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5);
      c.closePath();
      c.fill();
    }
    c.fillStyle = CREAM;
    c.strokeStyle = INK;
    c.lineWidth = Math.max(1.5, s * 0.16);
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(0, -s);
    c.lineTo(s * 0.72, s * 0.78);
    c.lineTo(0, s * 0.38);
    c.lineTo(-s * 0.72, s * 0.78);
    c.closePath();
    c.stroke();
    c.fill();
    c.restore();
  }

  // ------------------------------------------------------------ minimap

  /**
   * North-up circular minimap centred on the player, MINI_SPAN metres across,
   * drawn into a square canvas `size` px wide. No allocations.
   */
  drawMini(c: CanvasRenderingContext2D, size: number, player: MapPlayer, pois: readonly MapMark[], waypoints: readonly Waypoint[], pins?: readonly MapPin[]): void {
    this.build();
    const relief = this.relief!;
    const R = size / 2;
    const s = size / MINI_SPAN;
    const px = player.pos.x;
    const pz = player.pos.z;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, size, size);
    c.save();
    c.beginPath();
    c.arc(R, R, R, 0, TAU);
    c.clip();
    c.fillStyle = '#c9ad7c';
    c.fillRect(0, 0, size, size);

    // crop the relief; clamp the source rect (Safari draws nothing past the edge)
    let sx = (px - MINI_SPAN / 2) * PPM;
    let sy = (pz - MINI_SPAN / 2) * PPM;
    let sw = MINI_SPAN * PPM;
    let sh = sw;
    let dx = 0;
    let dy = 0;
    let dw = size;
    let dh = size;
    const k = size / sw;
    if (sx < 0) {
      dx -= sx * k;
      dw += sx * k;
      sw += sx;
      sx = 0;
    }
    if (sy < 0) {
      dy -= sy * k;
      dh += sy * k;
      sh += sy;
      sy = 0;
    }
    if (sx + sw > RES) {
      const cut = sx + sw - RES;
      sw -= cut;
      dw -= cut * k;
    }
    if (sy + sh > RES) {
      const cut = sy + sh - RES;
      sh -= cut;
      dh -= cut * k;
    }
    c.imageSmoothingEnabled = true;
    if (sw > 0.5 && sh > 0.5 && dw > 0 && dh > 0) c.drawImage(relief, sx, sy, sw, sh, dx, dy, dw, dh);

    // POIs (named only), smaller than on the big map
    const gk = size / 190;
    const lim = R - 8 * gk;
    for (let i = 0; i < pois.length; i++) {
      const m = pois[i]!;
      if (!m.named || m.kind === 'shop') continue;
      const ox = (m.x - px) * s;
      const oz = (m.z - pz) * s;
      if (ox * ox + oz * oz > lim * lim) continue;
      this.mark(c, m, R + ox, R + oz, 0.72 * gk);
    }

    // who has work or pay, and the pastimes (finds and old foes stay on the big map)
    if (pins) {
      for (let i = 0; i < pins.length; i++) {
        const p = pins[i]!;
        if (p.kind === 'find' || p.kind === 'foe') continue;
        const ox = (p.x - px) * s;
        const oz = (p.z - pz) * s;
        if (ox * ox + oz * oz > lim * lim) continue;
        this.pin(c, p, R + ox, R + oz, 0.74 * gk, false);
      }
    }

    // quest waypoints: on the map if in range, else pinned to the rim with an arrow
    const rim = R - 11 * gk;
    for (let i = 0; i < waypoints.length; i++) {
      const w = waypoints[i]!;
      const ox = (w.x - px) * s;
      const oz = (w.z - pz) * s;
      const d = Math.sqrt(ox * ox + oz * oz);
      if (d <= rim) {
        this.diamond(c, R + ox, R + oz, (i === 0 ? 8 : 6.5) * gk);
      } else {
        const ux = ox / d;
        const uz = oz / d;
        const x = R + ux * rim;
        const y = R + uz * rim;
        this.diamond(c, x, y, (i === 0 ? 7.5 : 6) * gk);
        const a = R + ux * (rim + 8 * gk);
        const b = R + uz * (rim + 8 * gk);
        c.fillStyle = GOLD;
        c.strokeStyle = INK;
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(a + ux * 4 * gk, b + uz * 4 * gk);
        c.lineTo(a - uz * 4 * gk, b + ux * 4 * gk);
        c.lineTo(a + uz * 4 * gk, b - ux * 4 * gk);
        c.closePath();
        c.fill();
        c.stroke();
      }
    }

    // inner shade
    if (!this.vignette || this.vignetteSize !== size) {
      const v = c.createRadialGradient(R, R, R * 0.55, R, R, R);
      v.addColorStop(0, 'rgba(27,15,11,0)');
      v.addColorStop(1, 'rgba(27,15,11,0.55)');
      this.vignette = v;
      this.vignetteSize = size;
    }
    c.fillStyle = this.vignette;
    c.fillRect(0, 0, size, size);

    this.arrow(c, R, R, player.yaw, 11 * gk, true);

    // north tick
    c.fillStyle = BRASS;
    c.strokeStyle = INK;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(R, 3 * gk);
    c.lineTo(R + 6 * gk, 13 * gk);
    c.lineTo(R - 6 * gk, 13 * gk);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }

  // ------------------------------------------------------------ full map

  /** Screen position (CSS px) of a world point under `view`. */
  toScreen(view: MapView, w: number, h: number, x: number, z: number, out: { x: number; y: number }): void {
    out.x = w / 2 + (x - view.cx) * view.scale;
    out.y = h / 2 + (z - view.cz) * view.scale;
  }

  /** Smallest scale that shows the whole sheet. */
  static fitScale(w: number, h: number): number {
    return Math.min(w, h) / (ZONE_M + 24);
  }

  drawFull(c: CanvasRenderingContext2D, w: number, h: number, view: MapView): void {
    this.build();
    const sheet = this.sheet!;
    const s = view.scale;
    c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    c.fillStyle = '#160c09';
    c.fillRect(0, 0, w, h);
    const ox = w / 2 - view.cx * s;
    const oy = h / 2 - view.cz * s;
    const sm = (MARGIN / PPM) * s;
    const ss = (SHEET / PPM) * s;
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)';
    c.shadowBlur = 18;
    c.fillStyle = '#3a2218';
    c.fillRect(ox - sm, oy - sm, ss, ss);
    c.restore();
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    c.drawImage(sheet, ox - sm, oy - sm, ss, ss);

    const pois = view.pois;
    const k = Math.max(0.85, Math.min(1.25, 0.8 + s * 0.12));
    let nb = 0;
    // marks first (labels after, so glyphs never hide text)
    for (let i = 0; i < pois.length; i++) {
      const m = pois[i]!;
      if (!visibleAt(m, s)) continue;
      const x = ox + m.x * s;
      const y = oy + m.z * s;
      if (x < -30 || y < -30 || x > w + 30 || y > h + 30) continue;
      if (m.id === view.selected) {
        c.strokeStyle = GOLD;
        c.lineWidth = 2.5;
        c.beginPath();
        c.arc(x, y, glyphRadius(m) * k + 6, 0, TAU);
        c.stroke();
      }
      this.mark(c, m, x, y, k);
    }

    // pins: finds and foes under, then pastimes, then who has work. Quest
    // pins that crowd each other (Main Street, zoomed out) fold into the best one.
    const pins = view.pins;
    let nk = 0;
    if (pins) {
      for (let i = 0; i < pins.length; i++) {
        const p = pins[i]!;
        if (QUEST_PIN[p.kind] || !pinVisible(p, s)) continue;
        const x = ox + p.x * s;
        const y = oy + p.z * s;
        if (x < -30 || y < -30 || x > w + 30 || y > h + 30) continue;
        this.pin(c, p, x, y, k, p.id === view.selected);
      }
      // best first (the list ends with hand-ins), so a "?" beats a "!" in a crowd
      for (let i = pins.length - 1; i >= 0; i--) {
        const p = pins[i]!;
        if (!QUEST_PIN[p.kind]) continue;
        const x = ox + p.x * s;
        const y = oy + p.z * s;
        if (x < -30 || y < -10 || x > w + 30 || y > h + 50) continue;
        let crowded = false;
        if (p.id !== view.selected) {
          for (let b = 0; b < nk && !crowded; b++) {
            const dx = this.kept[b * 2]! - x;
            const dy = this.kept[b * 2 + 1]! - y;
            if (dx * dx + dy * dy < PIN_CROWD * PIN_CROWD) crowded = true;
          }
        }
        if (crowded) continue;
        if (nk < 48) {
          this.kept[nk * 2] = x;
          this.kept[nk * 2 + 1] = y;
          nk++;
        }
        this.questPin(c, p.kind, x, y, k, p.id === view.selected);
      }
    }

    // waypoints: a dotted line from the rider to the first, then the diamonds
    const wps = view.waypoints;
    if (wps.length) {
      const a = view.player.pos;
      const b = wps[0]!;
      c.save();
      c.setLineDash([2, 7]);
      c.lineCap = 'round';
      c.lineWidth = 2.4;
      c.strokeStyle = 'rgba(42,22,13,0.7)';
      c.beginPath();
      c.moveTo(ox + a.x * s, oy + a.z * s);
      c.lineTo(ox + b.x * s, oy + b.z * s);
      c.stroke();
      c.restore();
    }
    c.font = WP_FONT;
    c.textAlign = 'center';
    c.textBaseline = 'top';
    for (let i = 0; i < wps.length; i++) {
      const wp = wps[i]!;
      const x = ox + wp.x * s;
      const y = oy + wp.z * s;
      this.diamond(c, x, y, i === 0 ? 11 : 9);
    }

    // the tracked objectives' own labels come first: a place name gives way to them
    c.font = WP_FONT;
    for (let i = 0; i < wps.length && nb < 160; i++) {
      const wp = wps[i]!;
      const half = c.measureText(wp.label).width / 2 + 3;
      const x = ox + wp.x * s;
      const y = oy + wp.z * s + 13;
      const o = nb * 4;
      this.boxes[o] = x - half;
      this.boxes[o + 1] = y - 2;
      this.boxes[o + 2] = x + half;
      this.boxes[o + 3] = y + 16;
      nb++;
    }

    // labels, decluttered: selected and travel points first, then the rest
    const cw = view.corner ? w - view.corner.w : w;
    const ch = view.corner ? view.corner.h : 0;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < pois.length; i++) {
        const m = pois[i]!;
        if (!m.named || !visibleAt(m, s)) continue;
        const pri = m.id === view.selected ? 0 : m.travel || m.kind === 'town' ? 1 : 2;
        if (pri !== pass) continue;
        if (pass === 2 && s < 1.25 && m.kind !== 'trailhead' && m.kind !== 'dungeon') continue;
        const x = ox + m.x * s;
        const y = oy + m.z * s;
        if (x < -200 || y < -30 || x > w + 30 || y > h + 30) continue;
        const big = m.kind === 'town';
        c.font = big ? LABEL_FONT_BIG : LABEL_FONT;
        const tw = c.measureText(m.name).width;
        const r = glyphRadius(m) * k;
        let lx = x + r + 5;
        const edge = (view.corner?.bottom ? y > h - ch - 9 : y < ch + 9) ? cw : w;
        if (lx + tw > edge - 4 && x - r - 5 - tw > 4) lx = x - r - 5 - tw;
        const x0 = lx - 2;
        const y0 = y - 9;
        const x1 = lx + tw + 2;
        const y1 = y + 9;
        let hit = false;
        for (let b = 0; b < nb && !hit; b++) {
          const o = b * 4;
          const bx = this.boxes;
          if (x0 < bx[o + 2]! && x1 > bx[o]! && y0 < bx[o + 3]! && y1 > bx[o + 1]!) hit = true;
        }
        if (hit && pass > 0) continue;
        if (nb < 160) {
          const o = nb * 4;
          this.boxes[o] = x0;
          this.boxes[o + 1] = y0;
          this.boxes[o + 2] = x1;
          this.boxes[o + 3] = y1;
          nb++;
        }
        c.strokeStyle = 'rgba(27,15,11,0.92)';
        c.lineWidth = 3.5;
        c.strokeText(m.name, lx, y + 0.5);
        c.fillStyle = m.id === view.selected ? GOLD : m.travel ? '#f8e2a6' : CREAM;
        c.fillText(m.name, lx, y + 0.5);
      }
    }

    // waypoint labels under the diamonds
    c.font = WP_FONT;
    c.textAlign = 'center';
    c.textBaseline = 'top';
    for (let i = 0; i < wps.length; i++) {
      const wp = wps[i]!;
      const x = ox + wp.x * s;
      const y = oy + wp.z * s + 13;
      c.strokeStyle = 'rgba(27,15,11,0.92)';
      c.lineWidth = 3.5;
      c.strokeText(wp.label, x, y);
      c.fillStyle = GOLD;
      c.fillText(wp.label, x, y);
    }

    const p = view.player;
    this.arrow(c, ox + p.pos.x * s, oy + p.pos.z * s, p.yaw, 12, true);
  }

  /** The place or pin under a tap at CSS px (sx, sy), or null. A pin wins a tie: it is drawn on top. */
  hitTest(sx: number, sy: number, w: number, h: number, view: MapView): MapMark | MapPin | null {
    const s = view.scale;
    const ox = w / 2 - view.cx * s;
    const oy = h / 2 - view.cz * s;
    const k = Math.max(0.85, Math.min(1.25, 0.8 + s * 0.12));
    let best: MapMark | MapPin | null = null;
    let bestD = Infinity;
    for (const p of view.pins ?? []) {
      if (!pinVisible(p, s)) continue;
      const quest = !!QUEST_PIN[p.kind];
      const dx = ox + p.x * s - sx;
      const dy = oy + p.z * s - (quest ? PIN_RISE * k : 0) - sy;
      const d = Math.hypot(dx, dy);
      const reach = quest ? 20 : Math.max(16, pinRadius(p) * k + 7);
      if (d < reach && d - 4 < bestD) {
        best = p;
        bestD = d - 4;
      }
    }
    for (const m of view.pois) {
      if (!visibleAt(m, s)) continue;
      const dx = ox + m.x * s - sx;
      const dy = oy + m.z * s - sy;
      const d = Math.hypot(dx, dy);
      const reach = Math.max(22, glyphRadius(m) * k + 10);
      if (d < reach && d < bestD) {
        best = m;
        bestD = d;
      }
    }
    return best;
  }
}

function trySpacing(c: CanvasRenderingContext2D, v: string): void {
  const cc = c as CanvasRenderingContext2D & { letterSpacing?: string };
  if ('letterSpacing' in cc) cc.letterSpacing = v;
}

/** Turn an icon's SVG markup into Path2Ds (cut-out overlays are skipped). */
function parseGlyph(name: string): Glyph {
  const svg = icon(name);
  const paths: Path2D[] = [];
  const rules: CanvasFillRule[] = [];
  const re = /<(path|circle)([^>]*)\/>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(svg))) {
    const attrs = m[2]!;
    if (/fill="#000"/.test(attrs)) continue;
    let d = '';
    if (m[1] === 'path') d = /\sd="([^"]+)"/.exec(attrs)?.[1] ?? '';
    else {
      const cx = Number(/cx="([^"]+)"/.exec(attrs)?.[1] ?? 12);
      const cy = Number(/cy="([^"]+)"/.exec(attrs)?.[1] ?? 12);
      const r = Number(/\sr="([^"]+)"/.exec(attrs)?.[1] ?? 2);
      d = `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
    }
    if (!d) continue;
    paths.push(new Path2D(d));
    rules.push(/evenodd/.test(attrs) ? 'evenodd' : 'nonzero');
  }
  return { paths, rules };
}
