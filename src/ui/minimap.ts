// The painted map: a parchment-and-ink relief of the zone built once from
// the height field, then cropped for the HUD minimap and panned/zoomed for
// the map panel. The full sheet and routes load only on opening the map.

import { hash2, noise2 } from '../core/noise';
import type { SaveData } from '../game/defs';
import { openFlag, siteByPoi } from '../game/extras/rail-sites';
import type { Waypoint } from '../game/quests/types';
import { trackPath } from '../world/layout';
import { POIS, type PoiKind } from '../world/pois';
import { doors, fitScale, hasCut, inkGround, northScale, level, localLevel, placeLevel, sameFloor, seeTrain, Survey, trail, workings, type Layer } from './map/survey';
import type { Route } from './map/route';
import { placeNames, type Box, type Name } from './map/names';
import { icon } from './icons';
import { stamp } from './stamp';
import { PIN_GLYPHS, type MapPin, type PinKind } from './mappins';

export const ZONE_M = 500;
/** Height samples per side (2 m apart). */
const GRID = 250;
/** Relief canvas size: 2 px per metre. */
const RES = 1000;
const PPM = RES / ZONE_M;
/** Metres across the minimap. */
export const MINI_SPAN = 110;

/** When the rider stands almost on the goal, pin the diamond just beyond
 * the arrow on the same bearing. Keep the slip clear of both silhouettes. */
export function goalSlip(x: number, y: number, px: number, py: number, w: number, h: number, width: number) {
  const dx = x - px, dy = y - py;
  const d = Math.hypot(dx, dy);
  if (d < 30 && px >= 0 && py >= 0 && px <= w && py <= h) {
    x = px + (d ? 30 * dx / d : 0);
    y = py + (d ? 30 * dy / d : -30);
    // At the sheet edge keep the pin in the margin, still tied to its foot.
    if (x < 11 || x > w - 11 || y < 11 || y > h - 11) {
      x = Math.max(11, Math.min(w - 11, x));
      y = py + (py < h / 2 ? 30 : -30);
    }
  }
  const left = Math.max(8, Math.min(w - width - 8, x - width / 2));
  const near = px > left - 18 && px < left + width + 18 && Math.abs(py - y) < 64;
  const below = Math.max(y + 16, near ? py + 20 : 0);
  const above = Math.min(y - 43, near ? py - 47 : h);
  const top = below > h - 31 || (near && py > y && above >= 4 && below > y + 16) ? above : below;
  return { x, y, left, top, width };
}
const TAU = Math.PI * 2;

const INK = '#2a160d';
const CREAM = '#fff3d2';
const BRASS = '#d6a94e';
const GOLD = '#f4b93e';
const LABEL_FONT = "700 15px Georgia, 'Copperplate Gothic Bold', Rockwell, Georgia, serif";
const LABEL_FONT_BIG = "700 17px Georgia, 'Copperplate Gothic Bold', Rockwell, Georgia, serif";
const WP_FONT = "600 15px 'Avenir Next Condensed', 'Avenir Next', 'Segoe UI', system-ui, sans-serif";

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
  pos: { x: number; y?: number; z: number };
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
  locomotive?: MapPlayer;
  layer?: Layer;
  route?: Route | null;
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

/** The line, every four metres: names keep off it where they have the choice. */
let railPoints: [number, number][] | undefined;
function railway(): [number, number][] {
  if (railPoints) return railPoints;
  const rail = trackPath();
  railPoints = [];
  for (let d = 0; d < rail.length; d += 4) {
    const [x, , z] = rail.at(d);
    railPoints.push([x, z]);
  }
  return railPoints;
}

/** Shops crowd the town; only show them zoomed in. */
function visibleAt(m: MapMark, scale: number): boolean {
  if (m.kind === 'shop') return m.named && scale >= 2.4;
  if (scale < 1.5 && !hasCut(m.id) && !m.named && !m.travel && !siteByPoi.has(m.id) && m.kind !== 'dungeon' && m.kind !== 'ride') return false;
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
  return p.kind === 'activity' ? scale >= 1.25 : p.kind === 'find' ? scale >= 1.5 : p.kind === 'foe' ? scale >= 1.0 : true;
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
  readonly survey = new Survey();
  private heights?: Float32Array;
  private wash?: HTMLCanvasElement;
  private washed?: Layer;
  private glyphs = new Map<string, Glyph>();
  private vignette: CanvasGradient | null = null;
  private vignetteSize = 0;
  /** What no name may lie on, and the names put down, this draw (the tests read them). */
  readonly solid: Box[] = [];
  readonly named: { id: string; x: number; y: number; w: number }[] = [];
  private readonly widths = new Map<string, number>();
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
    inkGround(this.relief, this.terrain);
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
    this.heights = hg;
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
        // Ochre wash and pen strokes on steep faces. Let the ink run out
        // at the edge instead of printing a hard square on the paper.
        const incline = Math.hypot(hr - hl, hd - hu);
        const hatch = incline > 1 && (px + py * .45 + h * .1) % 6 < 1.6 ? 34 : 0;
        d[o] = 124 + .59 * r + m - hatch;
        d[o + 1] = 76 + .73 * g + m - hatch;
        d[o + 2] = 40 + .79 * b + m - hatch;
        const edge = Math.min(px, py, RES - px, RES - py);
        d[o + 3] = Math.max(0, edge + M[i]! * 35 - 6) * 5;
      }
    }
    ctx.putImageData(img, 0, 0);
    return cv;
  }

  // A light wash over the other elevations retains the neighbouring contours.
  private washLayer(c: CanvasRenderingContext2D, layer: Layer, x: number, y: number, s: number): void {
    if (layer === 'All' || layer === 'Below') return;
    if (!this.wash || this.washed !== layer) {
      const cv = this.wash ??= document.createElement('canvas');
      cv.width = cv.height = GRID;
      const ctx = cv.getContext('2d')!;
      const image = ctx.createImageData(GRID, GRID);
      for (let i = 0; i < GRID * GRID; i++) {
        if (level(this.heights![i]!) === layer) continue;
        const j = i * 4;
        image.data[j] = 246;
        image.data[j + 1] = 224;
        image.data[j + 2] = 183;
        image.data[j + 3] = 199;
      }
      ctx.putImageData(image, 0, 0);
      this.washed = layer;
    }
    c.drawImage(this.wash, x, y, s * ZONE_M, s * ZONE_M);
  }

  private engine(c: CanvasRenderingContext2D, train: MapPlayer, ox: number, oy: number, s: number, r: number, ns = s): void {
    const x = ox + train.pos.x * s, y = oy + train.pos.z * ns;
    this.glyph(c, 'train', x, y, r, '#244843', CREAM, '#ffedba');
    c.save();
    c.translate(x, y);
    c.rotate(-train.yaw);
    c.fillStyle = '#244843';
    c.beginPath();
    c.moveTo(-r * .55, r); c.lineTo(r * .55, r); c.lineTo(0, r * 1.7);
    c.strokeStyle = CREAM;
    c.lineWidth = r * .24;
    c.stroke();
    c.fill();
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
    if (m.discovered) {
      c.beginPath();
      c.arc(x, y, r + 2.7, 0, TAU);
      c.strokeStyle = '#613423';
      c.lineWidth = 1.6;
      c.stroke();
    }
    if (!m.named && hasCut(m.id)) {
      c.font = 'bold italic 15px Georgia, serif';
      c.fillStyle = INK;
      c.strokeStyle = '#f8e3ba';
      c.lineWidth = 2.5;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.strokeText('?',x+12,y+6);
      c.fillText('?',x+12,y+6);
      return;
    }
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
  private questPin(c: CanvasRenderingContext2D, kind: PinKind, x: number, y: number, k: number, sel: boolean, mini = false): void {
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
    const px = Math.round(r * 1.55);
    const font = `700 ${px}px Copperplate, 'Copperplate Gothic Bold', Rockwell, Georgia, serif`;
    if (mini) {
      stamp(c, QUEST_PIN[kind] ?? '!', font, px, INK, x, cy + r * 0.08);
      return;
    }
    c.fillStyle = INK;
    c.font = font;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(QUEST_PIN[kind] ?? '!', x, cy + r * 0.08);
  }

  private pin(c: CanvasRenderingContext2D, p: MapPin, x: number, y: number, k: number, sel: boolean, mini = false): void {
    if (QUEST_PIN[p.kind]) {
      this.questPin(c, p.kind, x, y, k, sel, mini);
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
  drawMini(c: CanvasRenderingContext2D, size: number, player: MapPlayer, pois: readonly MapMark[], waypoints: readonly Waypoint[], pins?: readonly MapPin[], locomotive?: MapPlayer): void {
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
    const layer = localLevel(player.pos, this.terrain);
    const below = layer === 'Below';
    c.fillStyle = below ? '#392723' : '#c9ad7c';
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
    if (!below && sw > 0.5 && sh > 0.5 && dw > 0 && dh > 0) c.drawImage(relief, sx, sy, sw, sh, dx, dy, dw, dh);

    // POIs (named only), smaller than on the big map
    const gk = size / 190;
    if (below) workings(c, R - px*s, R - pz*s, s, player.pos.y);
    else if (layer === 'Rim') doors(c, R - px*s, R - pz*s, s, gk);
    const lim = R - 8 * gk;
    for (let i = 0; i < pois.length; i++) {
      const m = pois[i]!;
      if (!m.named || m.kind === 'shop') continue;
      const ox = (m.x - px) * s;
      const oz = (m.z - pz) * s;
      if (ox * ox + oz * oz > lim * lim) continue;
      const site = POIS[i]?.id === m.id ? POIS[i]! : m;
      if (below && 'y' in site && !sameFloor(player.pos.y,site.y)) continue;
      if (placeLevel(site, this.terrain) !== layer) continue;
      this.mark(c, m, R + ox, R + oz, 0.72 * gk);
    }

    // who has work or pay, and the pastimes (finds and old foes stay on the big map)
    if (pins) {
      for (let i = 0; i < pins.length; i++) {
        const p = pins[i]!;
        if (p.kind === 'find' || p.kind === 'foe') continue;
        if (below && !sameFloor(player.pos.y,p.y)) continue;
        const ox = (p.x - px) * s;
        const oz = (p.z - pz) * s;
        if (ox * ox + oz * oz > lim * lim || placeLevel(p, this.terrain) !== layer) continue;
        this.pin(c, p, R + ox, R + oz, 0.74 * gk, false, true);
      }
    }

    if (locomotive && seeTrain(layer,player.pos.y))
      this.engine(c, locomotive, R - px*s, R - pz*s, s, gk * 14);

    // quest waypoints: on the map if in range, else pinned to the rim with an arrow
    const rim = R - 11 * gk;
    for (let i = 0; i < waypoints.length; i++) {
      const w = waypoints[i]!;
      const ox = (w.x - px) * s;
      const oz = (w.z - pz) * s;
      const d = Math.sqrt(ox * ox + oz * oz);
      if (d <= rim) {
        // A bend a few steps away would disappear under the white arrow.
        const scale = d && !i ? Math.max(1, 22 * gk / d) : 1;
        this.diamond(c, R + ox * scale, R + oz * scale, (i === 0 ? 8 : 6.5) * gk);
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
    out.y = h / 2 + (z - view.cz) * northScale(view.scale,w,h);
  }

  /** Smallest scale that shows the whole sheet. */
  static fitScale(w: number, h: number): number {
    return fitScale(w,h);
  }

  drawFull(c: CanvasRenderingContext2D, w: number, h: number, view: MapView): void {
    this.build();
    const layer = view.layer ?? 'All';
    const s = view.scale;
    const ns = northScale(s,w,h);
    c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    c.fillStyle = '#160c09';
    c.fillRect(0, 0, w, h);
    const ox = w / 2 - view.cx * s;
    const oy = h / 2 - view.cz * ns;
    this.survey.draw(c, w, h, ox, oy, s, this.relief!, layer, this.terrain, view.pois);
    c.save();
    c.translate(0,oy);
    c.scale(1,ns/s);
    this.washLayer(c, layer, ox, 0, s);
    if (s >= 2.4 && layer !== 'Below') doors(c, ox, 0, s, 1);
    if (view.route && (layer === 'All' || view.selected || view.waypoints.length)) trail(c, view.route, ox, 0, s);
    c.restore();

    const pois = view.pois;
    const k = Math.max(0.85, Math.min(1.25, 0.8 + s * 0.12));
    const solid = this.solid;
    solid.length = 0;
    const round = (x: number, y: number, r: number) => solid.push({ x0: x - r, y0: y - r, x1: x + r, y1: y + r });
    // marks first (labels after, so glyphs never hide text)
    for (let i = 0; i < pois.length; i++) {
      const m = pois[i]!;
      if (!visibleAt(m, s) && !(view.layer && view.layer !== 'All' && m.kind !== 'shop')) continue;
      const x = ox + m.x * s;
      const y = oy + m.z * ns;
      if (x < -30 || y < -30 || x > w + 30 || y > h + 30) continue;
      if (m.id === view.selected) {
        c.strokeStyle = GOLD;
        c.lineWidth = 2.5;
        c.beginPath();
        c.arc(x, y, glyphRadius(m) * k + 6, 0, TAU);
        c.stroke();
      }
      this.mark(c, m, x, y, k);
      // (a disc's corners are empty: names may come that near)
      round(x, y, m.named || !hasCut(m.id) ? glyphRadius(m) * k * 0.9 + 1 : 6);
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
        const y = oy + p.z * ns;
        if (x < -30 || y < -30 || x > w + 30 || y > h + 30) continue;
        this.pin(c, p, x, y, k, p.id === view.selected);
        round(x, y, pinRadius(p) * k * 0.9 + 1);
      }
      // best first (the list ends with hand-ins), so a "?" beats a "!" in a crowd
      for (let i = pins.length - 1; i >= 0; i--) {
        const p = pins[i]!;
        if (!QUEST_PIN[p.kind]) continue;
        const x = ox + p.x * s;
        const y = oy + p.z * ns;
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
        round(x, y - PIN_RISE * k, PIN_HEAD * k);
      }
    }

    if (view.locomotive && (layer === 'All' || layer === 'Floor')) {
      this.engine(c, view.locomotive, ox, oy, s, 11, ns);
      round(ox + view.locomotive.pos.x * s, oy + view.locomotive.pos.z * ns, 12);
    }
    const wps = view.waypoints;
    const p = view.player;
    const px = ox + p.pos.x * s, py = oy + p.pos.z * ns;
    let slip: ReturnType<typeof goalSlip> | undefined;
    round(px, py, 15);
    c.font = WP_FONT;
    c.textAlign = 'center';
    c.textBaseline = 'top';
    for (let i = 0; i < wps.length; i++) {
      const wp = wps[i]!;
      const x = ox + wp.x * s;
      const y = oy + wp.z * ns;
      if (i || x < 0 || x > w || y < 0 || y > h) {
        this.diamond(c, x, y, i ? 9 : 11);
        round(x, y, 9);
        continue;
      }
      const pin = goalSlip(x, y, px, py, w, h, Math.min(w - 36, c.measureText(wp.label).width + 20));
      if (pin.x !== x || pin.y !== y) {
        c.beginPath(); c.moveTo(x,y); c.lineTo(pin.x,pin.y);
        c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke();
      }
      this.diamond(c, pin.x, pin.y, 11);
      round(pin.x, pin.y, 12);
      if (w <= h && !view.selected) {
        slip = pin;
        solid.push({ x0: pin.left - 5, y0: pin.top - 5, x1: pin.left + pin.width + 5, y1: pin.top + 32 });
      }
    }

    // the names, each where it lies on nothing (map/names.ts): the chosen place first, then where one can
    // ride to, then the ways in and out, then the rest; of two alike the nearer
    if (view.corner) {
      const { w: cw, h: ch, bottom } = view.corner;
      solid.push({ x0: w - cw, y0: bottom ? h - ch : 0, x1: w, y1: bottom ? h : ch });
      // (at a desk the line about the wheel and the mouse, on a phone the legend's button)
      solid.push(bottom ? { x0: 0, y0: h - 64, x1: 116, y1: h } : { x0: 0, y0: h - 45, x1: 312, y1: h });
    }
    const shown: MapMark[] = [], names: Name[] = [];
    for (const m of pois) {
      if (!m.named || !visibleAt(m, s)) continue;
      const rank = m.id === view.selected ? 0 : m.kind === 'town' ? 1 : m.travel ? 2 : m.kind === 'trailhead' || m.kind === 'dungeon' ? 3 : 4;
      if (rank === 4 && s < 1.25) continue;
      const x = ox + m.x * s;
      const y = oy + m.z * ns;
      if (x < -30 || y < -30 || x > w + 30 || y > h + 30) continue;
      shown.push(m);
      names.push({ x, y, r: glyphRadius(m) * k, w: this.width(c, m), rank, far: Math.hypot(x - px, y - py) });
    }
    const lines: number[] = [];
    if (layer === 'All' || layer === 'Floor') for (const [x, z] of railway()) lines.push(ox + x * s, oy + z * ns);
    if (view.route && (layer === 'All' || view.selected || view.waypoints.length)) for (const p of view.route.pts) lines.push(ox + p.x * s, oy + p.z * ns);
    this.named.length = 0;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    placeNames(names, solid, lines, w, h).forEach((at, i) => {
      if (!at) return;
      const m = shown[i]!;
      this.named.push({ id: m.id, x: at.x, y: at.y, w: names[i]!.w });
      c.font = m.kind === 'town' ? LABEL_FONT_BIG : LABEL_FONT;
      c.strokeStyle = '#ffebbe';
      c.lineWidth = 3.5;
      c.strokeText(m.name, at.x, at.y + 0.5);
      c.fillStyle = m.id === view.selected ? '#851e10' : INK;
      c.fillText(m.name, at.x, at.y + 0.5);
    });

    // Ink on a slip of laid paper, tied to its diamond.
    c.font = WP_FONT;
    c.textAlign = 'center';
    c.textBaseline = 'top';
    if (slip) {
      const {left, top:y, width:tw} = slip;
      c.beginPath();
      c.moveTo(left+5,y); c.lineTo(left+tw,y+1); c.lineTo(left+tw-3,y+14);
      c.lineTo(left+tw,y+27); c.lineTo(left,y+26); c.lineTo(left+3,y+10); c.closePath();
      c.fillStyle = '#ffebbb'; c.fill();
      c.strokeStyle = '#845b32'; c.lineWidth = 1; c.stroke();
      c.fillStyle = INK;
      c.fillText(wps[0]!.label,left+tw/2,y+5,tw-14);
    }

    this.arrow(c, px, py, Math.atan2(Math.sin(p.yaw)*s,Math.cos(p.yaw)*ns), 13, true);
  }

  /** A name's width in its own letters, measured once. */
  private width(c: CanvasRenderingContext2D, m: MapMark): number {
    let w = this.widths.get(m.name);
    if (w === undefined) {
      c.font = m.kind === 'town' ? LABEL_FONT_BIG : LABEL_FONT;
      this.widths.set(m.name, (w = c.measureText(m.name).width));
    }
    return w;
  }

  /** The place or pin under a tap at CSS px (sx, sy), or null. A pin wins a tie: it is drawn on top. */
  hitTest(sx: number, sy: number, w: number, h: number, view: MapView): MapMark | MapPin | null {
    const s = view.scale;
    const ns = northScale(s,w,h);
    const ox = w / 2 - view.cx * s;
    const oy = h / 2 - view.cz * ns;
    const k = Math.max(0.85, Math.min(1.25, 0.8 + s * 0.12));
    let best: MapMark | MapPin | null = null;
    let bestD = Infinity;
    for (const p of view.pins ?? []) {
      if (!pinVisible(p, s)) continue;
      const quest = !!QUEST_PIN[p.kind];
      const dx = ox + p.x * s - sx;
      const dy = oy + p.z * ns - (quest ? PIN_RISE * k : 0) - sy;
      const d = Math.hypot(dx, dy);
      const reach = quest ? 20 : Math.max(16, pinRadius(p) * k + 7);
      if (d < reach && d - 4 < bestD) {
        best = p;
        bestD = d - 4;
      }
    }
    for (const m of view.pois) {
      if (!visibleAt(m, s) && !(view.layer && view.layer !== 'All' && m.kind !== 'shop')) continue;
      const dx = ox + m.x * s - sx;
      const dy = oy + m.z * ns - sy;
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
