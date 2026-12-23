// The one page everything lettered in the world is printed on: shop boards, wanted posters,
// handbills, crate stencils, bottle labels, playing cards. It is set in the game's own type
// (letters.ts) on a canvas at boot, each piece at the size it is seen at, and drawn in one draw.
//
// What stands on a loose thing (a stencil on a crate) is shown while the thing is drawn close, so
// the page's list of triangles is made again with the field's (field.ts).
import * as THREE from 'three';
import { texture, uv } from 'three/tsl';
import type { MeshBuilder } from '../../chars/build';
import { makeLit } from '../../render/lit';
import type { SignStyle } from '../dress';
import { set, type Face } from './letters';
import { PRINTS, type Painter } from './bills';

type Ctx = CanvasRenderingContext2D;

/** Steady numbers out of a name, so a board wears the same way every time. */
export function rng(name: string): () => number {
  let s = 2166136261;
  for (let i = 0; i < name.length; i++) s = Math.imul(s ^ name.charCodeAt(i), 16777619);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Cell {
  w: number;
  h: number;
  x: number;
  y: number;
  paint: (c: Ctx, w: number, h: number) => void;
}

export interface Density {
  /** Points a metre: boards over a door, and paper held to the eye. */
  board: number;
  paper: number;
}
export const DENSE: Record<'phone' | 'desktop', Density> = { phone: { board: 120, paper: 480 }, desktop: { board: 190, paper: 760 } };

const SHOW = /bell|saloon|hotel|house|race|last drop|theat|mercantile|store|cider|dance/i;

/** A board as a sign painter left it, and as ten summers have. */
export function paintBoard(c: Ctx, W: number, H: number, text: string, st: SignStyle, tall: number): void {
  const r = rng(text + (st.bg ?? ''));
  const bg = st.bg ?? '#6b4a2c';
  const edge = st.border ?? '#e9d3a0';
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  // the boards it is made of: a tone each, a dark joint between
  const n = Math.max(1, Math.round(tall / 0.24));
  for (let i = 0; i < n; i++) {
    c.fillStyle = r() < 0.5 ? `rgba(0,0,0,${0.03 + r() * 0.09})` : `rgba(255,236,205,${0.02 + r() * 0.06})`;
    c.fillRect(0, (i * H) / n, W, H / n);
  }
  for (let k = 0; k < H * 1.1; k++) {
    const w = W * (0.05 + r() * 0.35);
    c.fillStyle = r() < 0.55 ? `rgba(0,0,0,${0.03 + r() * 0.07})` : `rgba(255,232,196,${0.02 + r() * 0.06})`;
    c.fillRect(r() * W - w / 2, r() * H, w, 0.6 + r() * 1.2);
  }
  // sun on the upper half, road dust on the lower
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(255,240,215,0.10)');
  g.addColorStop(0.5, 'rgba(255,240,215,0)');
  g.addColorStop(1, 'rgba(60,24,8,0.22)');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  // rules: a heavy one with its corners cut in, a fine one inside it
  const rule = (inset: number, w: number, cut: number) => {
    c.strokeStyle = edge;
    c.lineWidth = w;
    c.beginPath();
    const [a, b, e, f] = [inset, inset, W - inset, H - inset];
    c.moveTo(a + cut, b);
    c.lineTo(e - cut, b);
    c.quadraticCurveTo(e - cut, b + cut, e, b + cut);
    c.lineTo(e, f - cut);
    c.quadraticCurveTo(e - cut, f - cut, e - cut, f);
    c.lineTo(a + cut, f);
    c.quadraticCurveTo(a + cut, f - cut, a, f - cut);
    c.lineTo(a, b + cut);
    c.quadraticCurveTo(a + cut, b + cut, a + cut, b);
    c.closePath();
    c.stroke();
  };
  const u = Math.min(H, W * 0.4);
  if (st.border !== st.bg) {
    rule(u * 0.06, Math.max(1.5, u * 0.028), u * 0.11);
    if (H > 60) rule(u * 0.115, Math.max(0.8, u * 0.009), u * 0.085);
  }
  // the lettering: a dropped shade down to the right, then the letter, with a lit edge
  const face: Face = SHOW.test(text) ? 'tuscan' : 'slab';
  const ink = st.ink ?? '#f3e2b5';
  const dark = lum(ink) > lum(bg);
  const sub = st.sub;
  const lh = sub ? H * 0.42 : H * 0.5;
  const y = sub ? H * 0.2 : H * 0.25;
  const pad = u * 0.2;
  set(c, text, {
    x: W / 2,
    y,
    h: lh,
    max: W - pad * 2,
    face,
    ink,
    gap: 0.13,
    squeeze: 1.12,
    shade: { ink: dark ? 'rgba(14,6,4,0.8)' : 'rgba(255,244,220,0.45)', dx: lh * 0.075, dy: lh * 0.085, steps: Math.max(2, Math.round(lh * 0.07)) },
  });
  if (sub) {
    const w = set(c, sub, { x: W / 2, y: H * 0.72, h: H * 0.125, max: W - pad * 2.4, face: 'gothic', ink: edge, gap: 0.22 });
    // a rule running out each side of it
    c.fillStyle = edge;
    const gap = W / 2 - w / 2 - pad;
    if (gap > u * 0.16) for (const s of [-1, 1]) c.fillRect(s < 0 ? pad : W - pad - gap + u * 0.08, H * 0.775, gap - u * 0.08, Math.max(1, H * 0.014));
  }
  wear(c, W, H, r, 0.5 + r() * 0.5, n);
}

function lum(css: string): number {
  const v = parseInt(css.slice(1), 16);
  return ((v >> 16) & 255) * 0.3 + ((v >> 8) & 255) * 0.59 + (v & 255) * 0.11;
}

/** Paint gone from the edges, the joints and round the nails, bare grey wood under it. */
function wear(c: Ctx, W: number, H: number, r: () => number, much: number, joints: number): void {
  const chip = (x: number, y: number, s: number) => {
    c.fillStyle = r() < 0.5 ? '#8d7a62' : '#6f5c48';
    c.beginPath();
    const k = 5;
    for (let i = 0; i < k; i++) {
      const a = (i / k) * Math.PI * 2;
      const q = s * (0.5 + r() * 0.8);
      c.lineTo(x + Math.cos(a) * q * 2.6, y + Math.sin(a) * q * 0.8);
    }
    c.fill();
  };
  const m = Math.round((W + H) * 0.055 * much);
  for (let i = 0; i < m; i++) {
    const s = 0.7 + r() * r() * H * 0.028;
    const t = r();
    if (t < 0.35) chip(r() * W, r() < 0.5 ? r() * H * 0.05 : H - r() * H * 0.07, s * 1.4);
    else if (t < 0.55) chip(r() < 0.5 ? r() * H * 0.08 : W - r() * H * 0.08, r() * H, s * 1.3);
    else if (joints > 1 && t < 0.85) chip(r() * W, (Math.ceil(r() * (joints - 1)) * H) / joints + (r() - 0.5) * 2, s);
    else chip(r() * W, r() * H, s * 0.7);
  }
  for (let i = 1; i < joints; i++) {
    c.fillStyle = 'rgba(12,6,4,0.62)';
    c.fillRect(0, (i * H) / joints - 0.8, W, Math.max(1.2, H * 0.012));
    c.fillStyle = 'rgba(255,235,205,0.12)';
    c.fillRect(0, (i * H) / joints + Math.max(0.6, H * 0.008), W, 1);
  }
  // nails, and what has run down from them
  for (const x of [0.035, 0.965])
    for (let i = 0; i < joints; i++) {
      const nx = W * x;
      const ny = ((i + 0.5) * H) / joints;
      const g = c.createLinearGradient(0, ny, 0, ny + H * 0.2);
      g.addColorStop(0, 'rgba(96,40,16,0.55)');
      g.addColorStop(1, 'rgba(96,40,16,0)');
      c.fillStyle = g;
      c.fillRect(nx - H * 0.008, ny, H * 0.016, H * 0.2);
      c.fillStyle = '#241c18';
      c.beginPath();
      c.arc(nx, ny, Math.max(1, H * 0.014), 0, 7);
      c.fill();
    }
}

export class PrintPage {
  mesh: THREE.Mesh | null = null;
  private cells = new Map<string, Cell>();
  /** Four corners a print: where, and which cell. */
  private pos: number[] = [];
  private tone: number[] = [];
  private of: Cell[] = [];
  /** The prints fixed to the world come first, then those on things, each with the thing's number. */
  private loose: { q: number; owner: number }[] = [];
  private idx: THREE.BufferAttribute | null = null;
  private dense: Density = DENSE.desktop;
  /** (sizes are asked for before the tier is known in a test, so the density is set once, first) */
  setDensity(d: Density): void {
    this.dense = d;
  }
  get count(): number {
    return this.of.length;
  }

  private cell(key: string, w: number, h: number, paint: Cell['paint']): Cell {
    let c = this.cells.get(key);
    if (!c) this.cells.set(key, (c = { w: Math.max(8, Math.round(w)), h: Math.max(8, Math.round(h)), x: 0, y: 0, paint }));
    return c;
  }

  private quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, cell: Cell, tone: readonly [number, number, number], owner: number): void {
    const q = this.of.length;
    this.pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z);
    this.tone.push(...tone);
    this.of.push(cell);
    if (owner >= 0) this.loose.push({ q, owner });
  }

  /** A painted board facing local +z, centred at (cx, cy, cz) in the builder's frame. */
  board(m: MeshBuilder, text: string, cx: number, cy: number, cz: number, w: number, h: number, style: SignStyle = {}): void {
    const key = `${text}|${style.bg ?? ''}|${style.ink ?? ''}|${style.border ?? ''}|${style.sub ?? ''}|${(w / h).toFixed(1)}`;
    const k = Math.min(this.dense.board, (this.dense.board * 3.4) / w) * (w < 1 ? 2 : 1);
    const cell = this.cell(key, w * k, h * k, (c, W, H) => paintBoard(c, W, H, text, style, h));
    this.quad(m.xf(cx - w / 2, cy - h / 2, cz), m.xf(cx + w / 2, cy - h / 2, cz), m.xf(cx + w / 2, cy + h / 2, cz), m.xf(cx - w / 2, cy + h / 2, cz), cell, [0.8, 0.8, 0.8], -1);
  }

  /** A painted board in a frame of its own (a sign hung out over the walk), always shown: it is there to be read from afar. */
  hung(m: THREE.Matrix4, text: string, w: number, h: number, style: SignStyle): void {
    const key = `${text}|${style.bg ?? ''}|${style.ink ?? ''}|${style.border ?? ''}|${style.sub ?? ''}|${(w / h).toFixed(1)}`;
    const k = this.dense.board * 2;
    const cell = this.cell(key, w * k, h * k, (c, W, H) => paintBoard(c, W, H, text, style, h));
    const v = (x: number, y: number) => new THREE.Vector3(x, y, 0).applyMatrix4(m);
    this.quad(v(-w / 2, -h / 2), v(w / 2, -h / 2), v(w / 2, h / 2), v(-w / 2, h / 2), cell, [0.8, 0.8, 0.8], -1);
  }

  /** A print by name (bills.ts), `w` wide, facing +z in the frame `m`; `owner` is the thing it is on. */
  print(m: THREE.Matrix4, name: string, w: number, tone = 0.8, owner = -1, h?: number): void {
    const p: Painter | undefined = PRINTS[name];
    if (!p) throw new Error(`no print called ${name}`);
    const hh = h ?? w / p.shape;
    const k = this.dense.paper * (p.fine ?? 1);
    // (one cell a print however many sizes it is hung at: the size it was drawn for)
    const cell = this.cell(`print:${name}`, p.w * k, (p.w / p.shape) * k, (c, W, H) => p.paint(c, W, H, rng(name)));
    const v = (x: number, y: number) => new THREE.Vector3(x, y, 0).applyMatrix4(m);
    this.quad(v(-w / 2, -hh / 2), v(w / 2, -hh / 2), v(w / 2, hh / 2), v(-w / 2, hh / 2), cell, [tone, tone, tone], owner);
  }

  /** Lay the cells out in rows on a page `width` wide. Returns its height. */
  private lay(width: number): number {
    const PAD = 3;
    let x = PAD;
    let y = PAD;
    let row = 0;
    for (const c of [...this.cells.values()].sort((a, b) => b.h - a.h || b.w - a.w)) {
      c.w = Math.min(c.w, width - PAD * 2);
      if (x + c.w + PAD > width) {
        x = PAD;
        y += row + PAD;
        row = 0;
      }
      c.x = x;
      c.y = y;
      x += c.w + PAD;
      row = Math.max(row, c.h);
    }
    return y + row + PAD;
  }

  build(): THREE.Mesh | null {
    if (!this.of.length) return null;
    const area = [...this.cells.values()].reduce((s, c) => s + (c.w + 3) * (c.h + 3), 0);
    const W = area > 2.4e6 ? 2048 : 1024;
    let H = this.lay(W);
    // (a page has an end: what is lettered gets a little coarser until all of it is on)
    while (H > 4096) {
      for (const q of this.cells.values()) [q.w, q.h] = [Math.max(8, Math.floor(q.w * 0.95)), Math.max(8, Math.floor(q.h * 0.95))];
      H = this.lay(W);
    }
    H = Math.ceil(H / 4) * 4;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const c = canvas.getContext('2d')!;
    // (Node's stand-in canvas, world/headless.node.ts, draws nothing: there the page stays blank)
    if (typeof Path2D !== 'undefined') for (const q of this.cells.values()) {
      c.save();
      c.beginPath();
      c.rect(q.x, q.y, q.w, q.h);
      c.clip();
      c.translate(q.x, q.y);
      q.paint(c, q.w, q.h);
      c.restore();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.flipY = false;
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = 4;
    const n = this.of.length;
    const uvs = new Float32Array(n * 8);
    const col = new Float32Array(n * 16);
    this.of.forEach((q, i) => {
      const [u0, u1, v0, v1] = [(q.x + 0.5) / W, (q.x + q.w - 0.5) / W, (q.y + 0.5) / H, (q.y + q.h - 0.5) / H];
      uvs.set([u0, v1, u1, v1, u1, v0, u0, v0], i * 8);
      for (let k = 0; k < 4; k++) {
        col[i * 16 + k * 4] = this.tone[i * 3]!;
        col[i * 16 + k * 4 + 1] = this.tone[i * 3 + 1]!;
        col[i * 16 + k * 4 + 2] = this.tone[i * 3 + 2]!;
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 4));
    this.idx = new THREE.BufferAttribute(new Uint32Array(n * 6), 1);
    this.idx.setUsage(THREE.DynamicDrawUsage);
    g.setIndex(this.idx);
    const mat = makeLit({ map: tex, side: THREE.DoubleSide });
    // paper torn at its edge, a stencil's ink: what is not printed is not there
    (mat as unknown as { maskNode: unknown }).maskNode = texture(tex, uv()).a.greaterThan(0.5);
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = 'prints';
    mesh.userData.cost = 'prints';
    mesh.frustumCulled = false;
    this.mesh = mesh;
    this.show(() => false);
    return mesh;
  }

  /** Make the list again: everything fixed to the world, and what is on the things `near` says are close. */
  show(near: (owner: number) => boolean): void {
    if (!this.idx) return;
    const out = this.idx.array as Uint32Array;
    let n = 0;
    const put = (q: number) => {
      const b = q * 4;
      out[n++] = b;
      out[n++] = b + 1;
      out[n++] = b + 2;
      out[n++] = b;
      out[n++] = b + 2;
      out[n++] = b + 3;
    };
    let l = 0;
    for (let q = 0; q < this.of.length; q++) {
      const o = this.loose[l];
      if (o && o.q === q) {
        l++;
        if (near(o.owner)) put(q);
      } else put(q);
    }
    this.idx.addUpdateRange(0, n);
    this.idx.needsUpdate = true;
    this.mesh!.geometry.setDrawRange(0, n);
  }
}
