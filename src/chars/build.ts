// A tiny low-poly modelling kit. Everything in the game that isn't rock is
// built in code with this: characters, creatures, guns, buildings, props.
//
// Geometry is non-indexed-friendly (faceted shading comes from the shader),
// colours are linear RGB with alpha = gloss, and every vertex can carry up to
// two bone influences for skinned meshes.
import * as THREE from 'three';

const _c = new THREE.Color();
/** sRGB hex -> linear [r, g, b]. */
export function rgb(hex: number): [number, number, number] {
  _c.setHex(hex, THREE.SRGBColorSpace);
  return [_c.r, _c.g, _c.b];
}

export type Col = number | [number, number, number];
const toRgb = (c: Col): [number, number, number] => (typeof c === 'number' ? rgb(c) : c);

/** Scale a colour's brightness (for trims, shading variation). */
export function shade(c: Col, k: number): [number, number, number] {
  const [r, g, b] = toRgb(c);
  return [r * k, g * k, b * k];
}
export function mixCol(a: Col, b: Col, t: number): [number, number, number] {
  const x = toRgb(a);
  const y = toRgb(b);
  return [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t];
}

/** Bone influence of a vertex: one bone, or a blend of two. */
export type Skin = number | [number, number, number]; // bone | [boneA, boneB, weightOfB]

export interface Ring {
  /** Centre of the ring. */
  p: [number, number, number];
  /** Half extents across (x) and along (z) before orientation. */
  rx: number;
  rz: number;
  col?: Col;
  gloss?: number;
  skin?: Skin;
  /** Twist of the ring about the loft axis, radians. */
  twist?: number;
}

export class MeshBuilder {
  pos: number[] = [];
  col: number[] = [];
  nrm: number[] = [];
  si: number[] = [];
  sw: number[] = [];
  idx: number[] = [];
  private m = new THREE.Matrix4();
  private stack: THREE.Matrix4[] = [];
  private v = new THREE.Vector3();
  /** Default skin / colour / gloss for subsequent primitives. */
  skin: Skin = 0;
  color: Col = 0xffffff;
  gloss = 0;
  /** When set, all vertices are offset by this much along the bone-space y (used to seat parts). */

  get count(): number {
    return this.pos.length / 3;
  }

  // ---- transform stack
  push(): this {
    this.stack.push(this.m.clone());
    return this;
  }
  pop(): this {
    this.m.copy(this.stack.pop()!);
    return this;
  }
  reset(): this {
    this.m.identity();
    return this;
  }
  translate(x: number, y: number, z: number): this {
    this.m.multiply(_m.makeTranslation(x, y, z));
    return this;
  }
  rotate(rx: number, ry: number, rz: number): this {
    this.m.multiply(_m.makeRotationFromEuler(_e.set(rx, ry, rz, 'YXZ')));
    return this;
  }
  scale(x: number, y = x, z = x): this {
    this.m.multiply(_m.makeScale(x, y, z));
    return this;
  }
  setMatrix(m: THREE.Matrix4): this {
    this.m.copy(m);
    return this;
  }

  /** Transform a point by the current matrix (for things placed beside the geometry: lights, signs, colliders). */
  xf(x: number, y: number, z: number, out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(x, y, z).applyMatrix4(this.m);
  }

  // ---- low level
  vert(x: number, y: number, z: number, col: Col = this.color, gloss = this.gloss, skin: Skin = this.skin): number {
    this.v.set(x, y, z).applyMatrix4(this.m);
    this.pos.push(this.v.x, this.v.y, this.v.z);
    const c = toRgb(col);
    this.col.push(c[0], c[1], c[2], gloss);
    if (typeof skin === 'number') {
      this.si.push(skin, 0, 0, 0);
      this.sw.push(1, 0, 0, 0);
    } else {
      this.si.push(skin[0], skin[1], 0, 0);
      this.sw.push(1 - skin[2], skin[2], 0, 0);
    }
    return this.pos.length / 3 - 1;
  }
  tri(a: number, b: number, c: number): this {
    this.idx.push(a, b, c);
    return this;
  }
  quadI(a: number, b: number, c: number, d: number): this {
    this.idx.push(a, b, c, a, c, d);
    return this;
  }

  // ---- primitives

  /** Axis-aligned box centred on (x, y, z) with full sizes (w, h, d). */
  box(x: number, y: number, z: number, w: number, h: number, d: number, col: Col = this.color, gloss = this.gloss, skin: Skin = this.skin): this {
    const hx = w / 2;
    const hy = h / 2;
    const hz = d / 2;
    const v: number[] = [];
    for (let i = 0; i < 8; i++) v.push(this.vert(x + (i & 1 ? hx : -hx), y + (i & 2 ? hy : -hy), z + (i & 4 ? hz : -hz), col, gloss, skin));
    this.quadI(v[0]!, v[2]!, v[3]!, v[1]!); // -z
    this.quadI(v[4]!, v[5]!, v[7]!, v[6]!); // +z
    this.quadI(v[0]!, v[4]!, v[6]!, v[2]!); // -x
    this.quadI(v[1]!, v[3]!, v[7]!, v[5]!); // +x
    this.quadI(v[2]!, v[6]!, v[7]!, v[3]!); // +y
    this.quadI(v[0]!, v[1]!, v[5]!, v[4]!); // -y
    return this;
  }

  /**
   * A box whose top face is scaled (taper) and shifted relative to its base:
   * the workhorse for limbs, boots, roofs, crates.
   */
  taper(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    topScaleX: number,
    topScaleZ = topScaleX,
    col: Col = this.color,
    gloss = this.gloss,
    skin: Skin = this.skin,
    shiftX = 0,
    shiftZ = 0,
  ): this {
    const v: number[] = [];
    for (let i = 0; i < 8; i++) {
      const top = (i & 2) !== 0;
      const sx = top ? topScaleX : 1;
      const sz = top ? topScaleZ : 1;
      v.push(
        this.vert(
          x + (i & 1 ? w / 2 : -w / 2) * sx + (top ? shiftX : 0),
          y + (top ? h / 2 : -h / 2),
          z + (i & 4 ? d / 2 : -d / 2) * sz + (top ? shiftZ : 0),
          col,
          gloss,
          skin,
        ),
      );
    }
    this.quadI(v[0]!, v[2]!, v[3]!, v[1]!);
    this.quadI(v[4]!, v[5]!, v[7]!, v[6]!);
    this.quadI(v[0]!, v[4]!, v[6]!, v[2]!);
    this.quadI(v[1]!, v[3]!, v[7]!, v[5]!);
    this.quadI(v[2]!, v[6]!, v[7]!, v[3]!);
    this.quadI(v[0]!, v[1]!, v[5]!, v[4]!);
    return this;
  }

  /**
   * Loft a skin through rings (each an n-gon in its local XZ plane, stacked
   * along whatever path the ring centres describe). Caps both ends.
   */
  loft(rings: Ring[], sides = 6, capStart = true, capEnd = true, phase = 0): this {
    const start = this.count;
    for (const r of rings) {
      for (let i = 0; i < sides; i++) {
        const a = ((i + phase) / sides) * Math.PI * 2 + (r.twist ?? 0);
        this.vert(r.p[0] + Math.cos(a) * r.rx, r.p[1], r.p[2] + Math.sin(a) * r.rz, r.col ?? this.color, r.gloss ?? this.gloss, r.skin ?? this.skin);
      }
    }
    for (let k = 0; k < rings.length - 1; k++) {
      for (let i = 0; i < sides; i++) {
        const a = start + k * sides + i;
        const b = start + k * sides + ((i + 1) % sides);
        const c = a + sides;
        const d = b + sides;
        this.idx.push(a, c, b, b, c, d);
      }
    }
    if (capStart) {
      const r = rings[0]!;
      const c = this.vert(r.p[0], r.p[1], r.p[2], r.col ?? this.color, r.gloss ?? this.gloss, r.skin ?? this.skin);
      for (let i = 0; i < sides; i++) this.idx.push(c, start + i, start + ((i + 1) % sides));
    }
    if (capEnd) {
      const k = rings.length - 1;
      const r = rings[k]!;
      const c = this.vert(r.p[0], r.p[1], r.p[2], r.col ?? this.color, r.gloss ?? this.gloss, r.skin ?? this.skin);
      for (let i = 0; i < sides; i++) this.idx.push(c, start + k * sides + ((i + 1) % sides), start + k * sides + i);
    }
    return this;
  }

  /** Cylinder / cone along +y from y0 to y1. */
  cyl(x: number, y0: number, y1: number, z: number, r0: number, r1: number, sides = 8, col: Col = this.color, gloss = this.gloss, skin: Skin = this.skin): this {
    return this.loft(
      [
        { p: [x, y0, z], rx: r0, rz: r0, col, gloss, skin },
        { p: [x, y1, z], rx: r1, rz: r1, col, gloss, skin },
      ],
      sides,
    );
  }

  /** Cylinder between two arbitrary points. */
  rod(a: [number, number, number], b: [number, number, number], r0: number, r1 = r0, sides = 6, col: Col = this.color, gloss = this.gloss, skin: Skin = this.skin): this {
    const d = _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = d.length();
    if (len < 1e-6) return this;
    this.push();
    this.m.multiply(_m.makeTranslation(a[0], a[1], a[2]));
    _q.setFromUnitVectors(_up, d.multiplyScalar(1 / len));
    this.m.multiply(_m.makeRotationFromQuaternion(_q));
    this.cyl(0, 0, len, 0, r0, r1, sides, col, gloss, skin);
    return this.pop();
  }

  /** Low-poly sphere-ish blob (an n-gon lofted through a few rings). */
  blob(x: number, y: number, z: number, rx: number, ry: number, rz: number, sides = 6, stacks = 3, col: Col = this.color, gloss = this.gloss, skin: Skin = this.skin): this {
    const rings: Ring[] = [];
    for (let k = 0; k <= stacks; k++) {
      const t = k / stacks;
      const a = (t - 0.5) * Math.PI;
      const c = Math.max(0.12, Math.cos(a));
      rings.push({ p: [x, y + Math.sin(a) * ry, z], rx: rx * c, rz: rz * c, col, gloss, skin });
    }
    return this.loft(rings, sides, true, true, 0.5);
  }

  /** A flat polygon fan (two-sided if `both`). Points are in order. */
  poly(pts: [number, number, number][], col: Col = this.color, gloss = this.gloss, skin: Skin = this.skin, both = false): this {
    const ids = pts.map((p) => this.vert(p[0], p[1], p[2], col, gloss, skin));
    for (let i = 1; i < ids.length - 1; i++) this.idx.push(ids[0]!, ids[i]!, ids[i + 1]!);
    if (both) for (let i = 1; i < ids.length - 1; i++) this.idx.push(ids[0]!, ids[i + 1]!, ids[i]!);
    return this;
  }

  /**
   * A sheet through rows of points (cloth, brims, sails). Every row must have
   * the same length. `closed` joins the last column back to the first;
   * `both` emits back faces too so thin cloth is visible from inside.
   */
  grid(rows: { p: [number, number, number]; col?: Col; gloss?: number; skin?: Skin }[][], closed = false, both = true): this {
    const start = this.count;
    const n = rows[0]!.length;
    for (const row of rows) for (const v of row) this.vert(v.p[0], v.p[1], v.p[2], v.col ?? this.color, v.gloss ?? this.gloss, v.skin ?? this.skin);
    const cols = closed ? n : n - 1;
    for (let k = 0; k < rows.length - 1; k++) {
      for (let i = 0; i < cols; i++) {
        const a = start + k * n + i;
        const b = start + k * n + ((i + 1) % n);
        const c = a + n;
        const d = b + n;
        this.idx.push(a, c, b, b, c, d);
        if (both) this.idx.push(a, b, c, b, d, c);
      }
    }
    return this;
  }

  /** Append another builder's geometry through the current transform. */
  merge(o: MeshBuilder, skin?: Skin): this {
    const base = this.count;
    for (let i = 0; i < o.count; i++) {
      this.v.set(o.pos[i * 3]!, o.pos[i * 3 + 1]!, o.pos[i * 3 + 2]!).applyMatrix4(this.m);
      this.pos.push(this.v.x, this.v.y, this.v.z);
      this.col.push(o.col[i * 4]!, o.col[i * 4 + 1]!, o.col[i * 4 + 2]!, o.col[i * 4 + 3]!);
      if (skin === undefined) {
        this.si.push(o.si[i * 4]!, o.si[i * 4 + 1]!, 0, 0);
        this.sw.push(o.sw[i * 4]!, o.sw[i * 4 + 1]!, 0, 0);
      } else if (typeof skin === 'number') {
        this.si.push(skin, 0, 0, 0);
        this.sw.push(1, 0, 0, 0);
      } else {
        this.si.push(skin[0], skin[1], 0, 0);
        this.sw.push(1 - skin[2], skin[2], 0, 0);
      }
    }
    for (const i of o.idx) this.idx.push(base + i);
    return this;
  }

  // ---- output

  /**
   * Build the geometry. Faceted shading needs unshared vertices only when a
   * `normal` attribute is wanted (smooth materials); the default lit material
   * derives face normals in the shader, so shared vertices are fine.
   */
  geometry(opts: { skinned?: boolean; normals?: boolean } = {}): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.col), 4));
    if (opts.skinned) {
      g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(this.si), 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(this.sw), 4));
    }
    g.setIndex(this.count > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.idx), 1) : new THREE.BufferAttribute(new Uint16Array(this.idx), 1));
    if (opts.normals) g.computeVertexNormals();
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

const _m = new THREE.Matrix4();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);
