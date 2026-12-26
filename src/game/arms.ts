// Guns look along +Z in their own space. The mirrored left grip has positive X.
import * as THREE from 'three';
import { positionGeometry, vec2 } from 'three/tsl';
import type { MeshStandardNodeMaterial } from 'three/webgpu';
import { fabric as weave, WEAVE } from '../chars/folk/grain';
import { MeshBuilder, mixCol, shade, type Col, type Ring } from '../chars/build';
import { B } from '../chars/skeleton';
import { floats, geometry, view, type FolkFile } from '../chars/folk/file';
import { makeLit } from '../render/lit';
import type { WeaponClass } from './defs';

type Hold = 'grip' | 'support' | 'feed' | 'crank';
/** Where the hollow of the closed fist is before it is turned to what it holds. */
const FIST = [0.012, -0.045, -0.012] as const;
type Point = [number, number, number];
const V = THREE.Vector3;
const up = new V(0, 1, 0);
const across = new V(1, 0, 0);
const smooth = THREE.MathUtils.smoothstep;

interface Cut {
  rest: THREE.Vector3[];
  closed: THREE.Vector3[];
  index: number[];
  uv: number[];
  color: Col[];
}

// Keep just the two little crops. The body continues to blink, change level and
// grip its own weapons without writing into these buffers (or vice versa).
function cut(file: FolkFile, side: number, cloth: boolean): Cut {
  const out: Cut = { rest: [], closed: [], index: [], uv: [], color: [] };
  // (the coat is a piece of its own, and what is left in `mid.wear` has no arms: looked for only there, the sleeve
  // was a bare lining, thin as a cane)
  for (const name of cloth ? Object.keys(file.info.pieces).filter((n) => n.startsWith('mid.wear')) : ['mid.flesh']) add(out, file, side, cloth, name);
  return cloth ? out : joinSkin(out);
}

function add(out: Cut, file: FolkFile, side: number, cloth: boolean, name: string): void {
  const geo = geometry(file, name);
  const { position, skinIndex, color, uv } = geo.attributes;
  const hand = side > 0 ? B.handL : B.handR;
  const fore = side > 0 ? B.foreL : B.foreR;
  const remap = new Int32Array(position.count).fill(-1);
  for (let i = 0; i < position.count; i++) {
    const bone = skinIndex.getX(i);
    if ((bone !== hand && bone !== fore) || position.getY(i) > 1.18) continue;
    const p = new V().fromBufferAttribute(position, i);
    remap[i] = out.rest.length;
    out.rest.push(p);
    out.closed.push(p.clone());
    if (cloth) out.color.push([color.getX(i), color.getY(i), color.getZ(i)]);
    else out.uv.push(uv.getX(i) * 2, uv.getY(i) * 2);
  }
  const ix = geo.index!;
  for (let i = 0; i < ix.count; i += 3) {
    const a = remap[ix.getX(i)], b = remap[ix.getX(i + 1)], c = remap[ix.getX(i + 2)];
    if (a >= 0 && b >= 0 && c >= 0) out.index.push(a, b, c);
  }
  const grip = file.info.pieces[name].moves?.[side > 0 ? 'gripL' : 'gripR'];
  if (grip) {
    const ids = view(file.data, grip.ids), by = floats(file.data, grip.by);
    const delta = new V();
    for (let i = 0; i < ids.length; i++) {
      const j = remap[ids[i]];
      if (j >= 0) out.closed[j].add(delta.fromArray(by, i * grip.by.size));
    }
  }
}

// The packed body splits vertices at shading seams. Grip deltas there
// differ by millimetres, enough to open cracks at the lens. Join in the
// relaxed pose and average the move before posing the fingers.
function joinSkin(src: Cut): Cut {
  const dst: Cut = { rest: [], closed: [], index: [], uv: [], color: [] };
  const ids = new Map<string, number>();
  const count: number[] = [];
  const remap = src.rest.map((v, i) => {
    const key = v.toArray().join(',');
    let j = ids.get(key);
    if (j === undefined) {
      j = dst.rest.length;
      ids.set(key, j);
      dst.rest.push(v);
      dst.closed.push(new V());
      dst.uv.push(src.uv[2 * i], src.uv[2 * i + 1]);
      count.push(0);
    }
    dst.closed[j].add(src.closed[i]);
    count[j]++;
    return j;
  });
  dst.closed.forEach((p, i) => p.divideScalar(count[i]));
  dst.index = src.index.map(i => remap[i]);
  return dst;
}

// One subdivision of the posed palm rounds the knuckles. Share each
// edge between its faces, identically at both ends of the trigger move.
function soften(m: MeshBuilder, uv: number[]) {
  const n = m.count;
  const edges = new Map<number, number>();
  const adjacent = Array.from({ length: n }, () => [] as number[]);
  const edge = (a: number, b: number) => {
    const key = Math.min(a, b) * n + Math.max(a, b);
    let i = edges.get(key);
    if (i === undefined) {
      const half = (c: number) => (m.pos[a * 3 + c] + m.pos[b * 3 + c]) * 0.5;
      i = m.vert(half(0), half(1), half(2));
      edges.set(key, i);
      adjacent[a].push(b);
      adjacent[b].push(a);
      for (let c = 0; c < 2; c++) uv.push((uv[a * 2 + c] + uv[b * 2 + c]) * 0.5);
    }
    return i;
  };
  const ix = m.idx;
  m.idx = [];
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i], b = ix[i + 1], c = ix[i + 2];
    const ab = edge(a, b), bc = edge(b, c), ca = edge(c, a);
    m.tri(a, ab, ca).tri(b, bc, ab).tri(c, ca, bc).tri(ab, bc, ca);
  }
  const p = m.pos.slice(0, 3 * n);
  adjacent.forEach((list, i) => {
    for (let c = 0; c < 3; c++) {
      let avg = 0;
      for (const j of list) avg += p[j * 3 + c];
      m.pos[i * 3 + c] = p[i * 3 + c] * 0.82 + 0.18 * avg / list.length;
    }
  });
}

const cuts = new WeakMap<FolkFile, Map<number, { skin: Cut; coat?: Cut }>>();
function crop(file: FolkFile, side: number) {
  let arms = cuts.get(file);
  if (!arms) cuts.set(file, arms = new Map());
  let arm = arms.get(side);
  if (!arm) {
    const coat = cut(file, side, true);
    arms.set(side, arm = { skin: cut(file, side, false), coat: coat.index.length ? coat : undefined });
  }
  return arm;
}

const skinMaterials = new WeakMap<THREE.Texture, THREE.ShaderMaterial>();
let fabric: THREE.ShaderMaterial | undefined;
let leather: THREE.ShaderMaterial | undefined;

function coatMaterial() {
  if (fabric) return fabric;
  fabric = makeLit({ hand: true, smooth: true, wrap: 0.18, rim: 0.13, side: THREE.DoubleSide });
  // Only the live renderer supplies nodes. Use the body's shared canvas
  // stack, with the warp along the forearm so it follows the elbow.
  const mat = fabric as unknown as MeshStandardNodeMaterial;
  if (mat.colorNode) {
    const p = positionGeometry;
    const cloth = weave(vec2(p.x.sub(p.z.mul(0.7)), p.y).mul(18), WEAVE.canvas);
    mat.colorNode = mat.colorNode.mul(cloth.b.sub(0.56).mul(0.48).add(1));
  }
  return fabric;
}
function skinMaterial(map: THREE.Texture) {
  let mat = skinMaterials.get(map);
  if (!mat) {
    mat = makeLit({ hand: true, smooth: true, map, rim: 0.25, wrap: 0.3, side: THREE.DoubleSide });
    skinMaterials.set(map, mat);
  }
  return mat;
}

// The grip move closes all five fingers. Set the index along the side of
// the frame until the shot, or oppose it to the thumb for a single round.
function pose(cls: WeaponClass, hold: Hold, s: number) {
  const pistol = cls === 'revolvers';
  const plate = cls === 'crank';
  const triggerZ = pistol ? 0.04 : cls === 'lever' ? 0.13 : cls === 'coachgun' ? 0.09 : 0.105;
  const base = (p: THREE.Vector3) => {
    const v = new V(p.x - s * 0.173, p.z - 0.044, 0.841 - p.y);
    if (hold === 'support') return v.set(-v.z, -v.x + 0.014, v.y + 0.044);
    if (hold === 'feed') return plate ? v.set(v.y + 0.042, -s * v.x - 0.008, v.z) : v;
    // over the handle of a crank as over a handlebar: knuckles up and ahead, the thumb toward the gun
    if (hold === 'crank') return v.set(FIST[1] - v.y, v.x - s * FIST[0], v.z - FIST[2]);
    if (pistol) return v.set(v.x * 0.81, v.y * 0.8, v.z * 0.8).applyAxisAngle(across, 0.29).add(new V(0, -0.012, -0.012));
    return v.set(v.x, v.y + 0.018, v.z + triggerZ - 0.074);
  };
  const wrist = base(new V(0.202 * s, 0.901, 0));
  const elbow = hold === 'support' ? new V(0.405, -0.71, -0.06)
    : hold === 'feed' ? plate ? new V(-0.2, -0.33, -0.3) : new V(0.2 * s, -0.34, -0.22)
    : hold === 'crank' ? new V(0.33, -0.44, -0.35)
    : new V(s * (pistol ? 0.035 : 0.13), -0.4, -0.34);
  const axis = elbow.sub(wrist);
  const length = axis.length();
  const turn = new THREE.Quaternion().setFromUnitVectors(up, axis.normalize());
  function fit(p: THREE.Vector3, q: THREE.Vector3, pull: number) {
    const v = base(q);
    // The body's closed grip fits a thinner prop. Follow the cheeks of
    // the Navy stock with the three fingers below its guard, keeping the
    // cross section of each finger from the resting hand.
    if (pistol && hold === 'grip' && p.z <= 0.0065 && p.y < 0.852) {
      const little = p.z < -0.043, ring = p.z < -0.019;
      const t = THREE.MathUtils.clamp((0.844 - p.y) / (little ? 0.038 : ring ? 0.063 : 0.087), 0, 1);
      const angle = t * (little ? 2.75 : 3.28);
      const centre = 0.207 - (little ? 0.044 : ring ? 0.04 : 0.035) * t * t;
      const pad = THREE.MathUtils.clamp(p.x * s - centre, -0.008, 0.009);
      const finger = new V(s * (0.021 + pad) * Math.cos(angle), (p.z - 0.025) * 0.79, (0.024 + pad) * Math.sin(angle));
      finger.applyAxisAngle(across, 0.29).add(new V(0, -0.012, -0.012));
      v.lerp(finger, smooth(0.852 - p.y, 0, 0.025));
    }
    if (p.y > 0.88) {
      const arm = new V(p.x - s * 0.208, p.y - 0.901, p.z).applyQuaternion(turn).add(wrist);
      return v.lerp(arm, smooth(p.y, 0.88, 0.93));
    }
    if (hold === 'support' || hold === 'crank') return v;
    // Fold the body's clenched glove into the palm below the three
    // articulated fingertips. The cartridge must show through the pinch.
    if (hold === 'feed') {
      const reach = smooth(0.88 - p.y, 0, 0.06);
      if (plate) return v.lerp(new V(p.z * 0.85, -0.026 - (p.x * s - 0.185) * 0.5, -0.026 + (0.838 - p.y) * 0.3), reach);
      return v.lerp(new V(s * (0.019 + (p.x * s - 0.185) * 0.48),
        -0.05 + p.z * 0.35, -0.018 + (0.838 - p.y) * 0.35), reach);
    }
    // The index occupies the strip between the middle finger (up to
    // 7 mm) and the thumb web (34 mm). Keep both sides of it together.
    const thumb = p.z > 0.034 && s * p.x < 0.183 && p.y > 0.808;
    if (thumb && pistol && hold === 'grip') {
      // Seat the original web inside the rounded thenar pad. A second
      // raised silhouette beside the hammer would read as two thumbs.
      const reach = smooth(0.881 - p.y, 0, 0.055);
      return v.lerp(new V(-s * 0.018, -0.028 + reach * 0.066, -0.045 + 0.011 * reach), Math.min(1, reach * 2));
    }
    if (thumb) {
      const tip = new V((p.x - s * 0.15) * 1.14, (p.z - 0.05) * 1.1, 0.83 - p.y);
      tip.add(new V(-s * 0.01, pistol ? 0.048 : 0.042, pistol ? -0.038 : 0.022));
      v.lerp(tip, smooth(0.887 - p.y, 0, 0.056));
    } else if (p.z > 0.0065 && p.y < 0.833) {
      const tip = new V(p.x - s * 0.176, p.z - 0.017, 0.766 - p.y);
      tip.x += s * (0.033 - 0.029 * pull);
      tip.y += 0.002 - pull * (pistol ? 0.006 : 0.015);
      tip.z += triggerZ + (1 - pull) * 0.026;
      v.lerp(tip, smooth(0.833 - p.y, 0, 0.059));
    }
    return v;
  }
  return { wrist, turn, length, fit, triggerZ };
}

// Earlier bodies have no packed skin. Give their gloves separate jointed
// fingers in the same grip, with the colours of that drifter's clothes.
function glove(m: MeshBuilder, col: Col, s: number, hold: Hold, z: number, pull: number, wrist: THREE.Vector3, plate: boolean) {
  const support = hold === 'support', feed = hold === 'feed';
  const joint = (a: Point, b: Point, r: number) => {
    m.rod(a, b, r, r * 0.92, 7, col, 0.06);
    m.blob(...b, r, r, r, 7, 4, shade(col, 1.08), 0.08);
  };
  if (hold === 'crank' || (feed && plate)) {
    // round a handle, or under a rim with the thumb over it
    const heel: Point = plate && feed ? [0.002, -0.03, -0.036] : [0, 0.012, -0.045];
    m.blob(...heel, 0.038, 0.02, 0.036, 9, 6, col, 0.05);
    m.rod(heel, wrist.toArray(), 0.036, 0.032, 9, col, 0.05);
    for (let i = 0; i < 4; i++) {
      const x = 0.032 - i * 0.021;
      const at: Point[] = feed ? [[x, -0.024, -0.01], [x, -0.0215, 0.025], [x, -0.0195, 0.05]] : [[x, 0.023, -0.012], [x, 0.013, 0.022], [x, -0.019, 0.012]];
      joint(at[0]!, at[1]!, 0.0105);
      joint(at[1]!, at[2]!, 0.0098);
    }
    const knuckle: Point = feed ? [0.042, 0.006, 0] : [-0.035, -0.02, -0.018];
    joint(heel, knuckle, 0.015);
    joint(knuckle, feed ? [0.022, 0.0285, 0.05] : [-0.028, -0.02, 0.018], 0.0115);
    return;
  }
  const palm: Point = support ? [0.032, -0.016, 0] : [s * 0.024, -0.037, z - 0.066];
  m.blob(...palm, 0.025, 0.042, 0.046, 9, 6, col, 0.05);
  m.rod(palm, wrist.toArray(), 0.036, 0.032, 9, col, 0.05);
  for (let i = 0; i < 4; i++) {
    const y = -0.012 - i * 0.021;
    const r = 0.011 - i * 0.0007;
    const a: Point = support ? [0.03, -0.021, y + 0.04] : [s * 0.027, y, z - 0.048];
    const b: Point = support ? [-0.026, -0.017, a[2]] : [s * 0.021, y, z - 0.011];
    const c: Point = support ? [-0.032, 0.02, a[2]] : i ? [-s * 0.022, y, z - 0.016]
      : feed ? [s * 0.016, 0.004, 0.043] : [s * (0.03 - 0.026 * pull), -0.008, z + 0.026 * (1 - pull)];
    joint(a, b, r);
    joint(b, c, r);
  }
  joint(palm, support ? [0.032, 0.036, 0.04] : feed ? [-s * 0.016, 0.004, 0.043] : [-s * 0.012, 0.05, z - 0.071], 0.015);
}

function sleeve(coat: Cut | undefined, cloth: Col, length: number, s: number, hold: Hold, turn: THREE.Quaternion) {
  const support = hold === 'support';
  const lift = support ? 0.033 : 0;
  const width = support ? 0.84 : hold === 'feed' ? 0.86 : 0.94;
  const m = new MeshBuilder();
  if (coat) {
    coat.rest.forEach((p, i) => {
      const x = p.x - s * 0.208;
      const r = Math.hypot(x, p.z);
      const dye = new THREE.Color().fromArray(coat.color[i] as Point).convertSRGBToLinear();
      const c = shade(mixCol([dye.r, dye.g, dye.b], cloth, 0.34), 0.45 + 0.52 * smooth(r, 0.043, 0.058));
      const t = (p.y - 0.951) / 0.216;
      const y = 0.056 + t * (0.216 + t * (length - 0.272));
      m.vert(x, y, p.z, c, 0.03);
    });
    m.idx.push(...coat.index);
  }
  const edge = mixCol(cloth, 0xeed8aa, 0.28);
  const welt = shade(cloth, 0.23);
  const rings: Ring[] = [];
  function ring(y: number, r: number, col: Col, twist = 0) {
    rings.push({ p: [0, y, 0], rx: r, rz: r * 1.06, col, twist });
  }
  // A close shirt beneath the turned coat plugs the cuff around the
  // wrist, including when the palm turns towards the eye on a reload.
  ring(-0.008, 0.026, 0x613e2c);
  ring(-0.004, 0.033, 0x865135);
  ring(0.006, 0.034, 0x633d2d);
  ring(0.008, 0.036, 0x3b2927);
  ring(0.009, 0.046, edge);
  ring(0.013, 0.049, edge);
  ring(0.018, 0.048, cloth);
  ring(0.022, 0.048, welt);
  ring(0.024, 0.049, cloth);
  ring(0.058, 0.053, edge);
  ring(0.062, 0.054, edge);
  ring(0.064, 0.049, welt);
  if (coat) {
    // The cropped sleeve is open at the elbow. Keep the lining inside it.
    ring(0.066, 0.032, welt);
    ring(length, 0.032, welt);
  } else {
    ring(0.074, 0.051, shade(cloth, 0.7), 0.08);
    ring(0.087, 0.058, cloth, 0.17);
    ring(0.099, 0.049, shade(cloth, 0.55), 0.26);
    ring(0.127, 0.055, cloth, 0.04);
    ring(0.14, 0.048, shade(cloth, 0.76), -0.07);
    ring(length * 0.73, 0.056, cloth);
    ring(length, 0.066, edge);
  }
  m.loft(rings, 12);
  // Cloth bunches against the stiff cuff and on the inside of the
  // bend. Cant consecutive folds in opposite directions across the arm.
  const crease = (y: number, pitch: number, cant: number, r: number) => {
    m.push().translate(0, y, 0).rotate(pitch, 0, cant);
    m.loft([
      { p: [0, -0.023, 0], rx: 0.041, rz: 0.041, col: welt },
      { p: [0, -0.011, 0], rx: r - 0.003, rz: r - 0.004, col: shade(cloth, 0.43) },
      { p: [0.002, 0, 0], rx: r, rz: r, col: shade(cloth, 0.9) },
      { p: [0, 0.007, 0], rx: r - 0.002, rz: r - 0.001, col: cloth },
      { p: [0, 0.019, 0], rx: 0.043, rz: 0.044, col: welt },
    ], 12, false, false);
    m.pop();
  };
  crease(0.094, 0.17, -0.23 * s, 0.063);
  crease(0.134, -0.21, 0.12 * s, 0.06);
  crease(0.235, 0.28, -0.32 * s, 0.065);
  crease(0.281, -0.24, 0.16 * s, 0.068);
  // Double stitched overlap and a brass shank button on the inside wrist.
  if (support) m.rotate(0, -Math.PI * 0.56, 0);
  m.rod([-s * 0.022, 0.014, 0.045], [-s * 0.022, 0.061, 0.05], 0.002, 0.002, 5, welt, 0);
  for (let i = 0; i < 6; i++) {
    const y = 0.016 + i * 0.007;
    m.rod([-s * 0.026, y, 0.041 + y * 0.1], [-s * 0.026, y + 0.004, 0.0414 + y * 0.1], 0.0009, 0.0009, 4, edge, 0);
  }
  m.blob(-s * 0.009, 0.04, 0.052, 0.009, 0.009, 0.004, 9, 4, 0x704326, 0.18);
  m.blob(-s * 0.009, 0.04, 0.055, 0.0065, 0.0065, 0.003, 9, 4, 0xd8a350, 0.56);
  const sky = up.clone().applyQuaternion(turn.clone().invert());
  for (let i = 0; i < m.count; i++) {
    const k = i * 3;
    const x = m.pos[k], z = m.pos[k + 2];
    const light = smooth(x * sky.x + z * sky.z, -0.028, 0.025);
    const tint = 0.38 + 0.62 * light;
    for (let c = 0; c < 3; c++) m.col[i * 4 + c] *= tint;
    m.pos[k] *= width;
    m.pos[k + 1] += lift;
    m.pos[k + 2] *= width;
  }
  return m.geometry({ normals: true });
}

// At reading distance the packed hand has only two cross-sections per
// fingertip. Give its pads enough volume to meet the curved walnut cheek.
// The rings ride in the same grip frame and take the same strip of skin.
function closeGrip(m: MeshBuilder, uv: number[], s: number, hold: Hold, cls: WeaponClass) {
  const shell = cls === 'coachgun', plate = cls === 'crank';
  const feed = hold === 'feed';
  const first = m.count;
  const skin = m.color;
  const digit = (path: [number, number, number, number][], axis: THREE.Vector3) => {
    const points = path.map(([x,y,z]) => new V(x * s, y, z));
    m.grid(points.map((p, i) => {
      const tangent = new V().subVectors(points[Math.min(i + 1, points.length - 1)], points[Math.max(0, i - 1)]).normalize();
      const across = new V().crossVectors(axis, tangent).normalize();
      const vertical = new V().crossVectors(tangent, across);
      return Array.from({length: 8}, (_, j) => {
        const a = j * Math.PI / 4, r = path[i][3];
        const pt = p.clone().addScaledVector(across, r * Math.cos(a)).addScaledVector(vertical, r * Math.sin(a));
        return { p: pt.toArray() as Point, col: shade(skin, (i === 4 ? 0.78 : 1) * (0.95 + 0.18 * Math.sin(a))) };
      });
    }), true, false);
  };
  if (hold === 'crank') {
    // four fingers over the front of the handle and back under it, and the thumb round from below to meet them
    for (let i = 0; i < 4; i++) {
      const x = 0.031 - i * 0.0205, r = 0.0108 - 0.0007 * Math.abs(i - 1.4), k = 0.0135 + r * 0.8;
      const round = (deg: number, out = 1): [number, number] => [Math.sin(deg * Math.PI / 180) * k * out, Math.cos(deg * Math.PI / 180) * k * out];
      digit([[-18, 1.25], [18, 1.2], [58, 1.05], [98, 1], [140, 1], [182, 1], [214, 0.92]].map(([a, out], j) => {
        const [z, y] = round(a!, out);
        return [x, y, z, j === 6 ? 0.001 : r * (j > 4 ? 0.88 : 1)] as [number, number, number, number];
      }), across);
    }
    digit([[-0.018, -0.002, -0.052, 0.014], [-0.032, -0.012, -0.036, 0.0145], [-0.036, -0.021, -0.018, 0.0125],
      [-0.034, -0.0245, 0.002, 0.0115], [-0.03, -0.022, 0.016, 0.0105], [-0.027, -0.018, 0.024, 0.001]], up);
  } else if (feed && plate) {
    m.blob(0.002, -0.031, -0.036, 0.037, 0.0165, 0.034, 9, 5, skin, 0.04);
    m.blob(0.026, -0.024, -0.045, 0.02, 0.018, 0.026, 8, 5, skin, 0.04);
    for (let i = 0; i < 4; i++) {
      const x = 0.034 - i * 0.0215, r = 0.0106 - 0.0006 * Math.abs(i - 1), out = [0, 0.006, 0.003, -0.008][i]!;
      digit([[x * 0.92, -0.026, -0.034, r * 1.25], [x * 0.96, -0.025, -0.008, r * 1.15], [x, -0.0225, 0.02, r * 1.02],
        [x, -0.021, 0.036 + out, r], [x, -0.0195, 0.05 + out, r * 0.9], [x, -0.017, 0.058 + out, 0.001]], across);
    }
    digit([[0.03, -0.024, -0.046, 0.018], [0.04, -0.012, -0.024, 0.0185], [0.042, 0.006, 0, 0.0155],
      [0.036, 0.021, 0.02, 0.0125], [0.026, 0.0285, 0.041, 0.011], [0.019, 0.0285, 0.058, 0.0095], [0.015, 0.026, 0.066, 0.001]], across);
  } else if (feed) {
    const r = shell ? 0.02 : 0.016;
    // Thumb on the inside, two separated fingertips supporting the
    // case from below. Leave the nose and brass rim visible between.
    digit([[0.018,-0.043,-0.049,0.018],[-0.004,-0.031,-0.029,0.019],
      [-0.02,-0.015,-0.006,0.016],[-0.026,0.002,0.013,0.013],
      [-r-0.002,0.009,0.031,0.011],[-r,0.009,0.044,0.01],[-r,0.008,0.051,0.001]], up);
    digit([[0.031,-0.027,-0.027,0.015],[0.031,-0.014,0.003,0.014],
      [0.029,0.002,0.021,0.012],[r+0.004,0.006,0.034,0.01],
      [r,0.006,0.049,0.01],[r-0.001,0.006,0.056,0.001]], up);
    digit([[0.03,-0.043,-0.029,0.014],[0.033,-0.036,0.006,0.012],
      [0.03,-0.028,0.027,0.011],[0.021,-0.02,0.041,0.01],
      [0.006,-r+0.004,0.044,0.01],[-0.002,-r+0.004,0.042,0.007],
      [-0.007,-r+0.004,0.041,0.001]], up);
    m.blob(0.023*s,-0.045,-0.016,0.025,0.035,0.031,8,4,skin,0.04);
  } else {
    m.push().translate(0,-0.012,-0.012).rotate(0.29,0,0);
    m.blob(s * 0.008, -0.033, -0.031, 0.029, 0.04, 0.026, 9, 5, skin, 0.04);
    for (let i = 0; i < 3; i++) {
      const y = -0.022 - i * 0.019;
      const r = 0.0106 - 0.0006 * i;
      const offset = i === 2 ? 0.006 : 0;
      digit([
        [0.027,y,-0.019,r], [0.028,y,0.008,r], [0.021,y,0.024,r],
        [0.005,y,0.03+offset,r], [-0.012,y,0.029+offset,r*0.91],
        [-0.022,y,0.022+offset,r], [-0.021,y,0.009+offset,r],
        [-0.018,y+0.001,0.001+offset,r*0.91], [-0.014,y+0.002,-0.004+offset,r*0.6],
        [-0.011,y+0.002,-0.006+offset,0.0004],
      ], up);
    }
    m.pop();
    digit([[0.016,-0.043,-0.063,0.018],[-0.004,-0.031,-0.053,0.021],
      [-0.017,-0.014,-0.044,0.018],[-0.023,0.004,-0.035,0.014],
      [-0.022,0.02,-0.033,0.011],[-0.017,0.036,-0.034,0.011],
      [-0.012,0.048,-0.036,0.009],[-0.01,0.054,-0.037,0.001]], across);
  }
  for (let i = first; i < m.count; i++) uv.push(0.52 + 2 * m.pos[i * 3], 0.954 + m.pos[i * 3 + 1] * 0.12);
}

export function buildArm(file: FolkFile | undefined, cloth: Col, skin: Col, cls: WeaponClass, hold: Hold, s: number) {
  const arm = file && crop(file, s);
  const { wrist, turn, length, fit, triggerZ } = pose(cls, hold, s);
  const uv: number[] = [];
  const shape = (pull: number) => {
    const m = new MeshBuilder();
    if (arm) {
      // The hand shader raises a map to 2.2. Compensate for the
      // courier atlas already being linearised from sRGB at sampling.
      m.color = [1.15, 6.3, 24.5];
      m.gloss = 0.04;
      arm.skin.rest.forEach((p, i) => {
        const v = fit(p, arm.skin.closed[i], pull);
        m.vert(v.x, v.y, v.z);
      });
      m.idx.push(...arm.skin.index);
      uv.length = 0;
      uv.push(...arm.skin.uv);
      soften(m, uv);
      if (hold === 'feed' || hold === 'crank' || (cls === 'revolvers' && hold === 'grip')) closeGrip(m, uv, s, hold, cls);
    } else glove(m, skin, s, hold, hold === 'feed' ? 0.04 : triggerZ, pull, wrist, cls === 'crank');
    return m;
  };
  const rest = shape(0);
  const geo = rest.geometry({ normals: true });
  if (arm) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const gloveMat = () => leather ??= makeLit({ hand: true, smooth: true, wrap: 0.26, rim: 0.2, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, file ? skinMaterial(file.color) : gloveMat());
  mesh.name = hold;
  const cuff = new THREE.Mesh(sleeve(arm?.coat, cloth, length, s, hold, turn), coatMaterial());
  cuff.position.copy(wrist);
  cuff.quaternion.copy(turn);
  cuff.name = 'sleeve';
  mesh.add(cuff);
  cuff.frustumCulled = mesh.frustumCulled = false;

  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const moving: number[] = [];
  if (hold === 'grip') {
    const fired = shape(1).pos;
    rest.pos.forEach((x, i) => { if (x !== fired[i]) moving.push(i, x, fired[i] - x); });
  }
  let previous = 0;
  function trigger(t: number) {
    if (previous === t) return;
    previous = t;
    for (let i = 0; i < moving.length; i += 3) pos.array[moving[i]] = moving[i + 1] + moving[i + 2] * t;
    pos.needsUpdate = true;
  }
  return Object.assign(mesh, { trigger });
}
