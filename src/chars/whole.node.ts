// Is somebody whole, as they are drawn: a head, two hands and two feet, each at its bone, and their soles on the ground?
// (For tests: everybody.test.ts asks it of everybody as they stand, story/row.test.ts of the row at the Halt.)
import { Matrix4, Vector3, type BufferGeometry } from 'three';
import { B, type Humanoid } from './humanoid';

/** Three corners of a triangle at rest, the same three as posed, and the bone each hangs on most. */
export interface Tri { rest: Vector3[]; now: Vector3[]; bone: number[] }

/** the middle of a head at rest, and where from it there must be something, a helm's front at the farthest (never quite along a seam) */
const MIDDLE = new Vector3(0, 1.7, 0.015);
const SIDES: [string, number, number, number, number][] = [
  ['face', 0.02, -0.25, 1, 0.24], ['chin', 0, -0.62, 0.78, 0.2], ['brow', 0, 0.45, 0.9, 0.3], ['left', 1, 0.03, 0.02, 0.3], ['right', -1, 0.03, 0.02, 0.3],
  ['crown', 0, 1, 0, 0.4], ['back', 0, 0, -1, 0.3], ['nape', 0, -0.5, -0.86, 0.3],
];
/** Which bone, how many triangles at the least, how long at the least, how far their middle from the bone at the most (metres). */
export const ENDS: [string, number, number, number, number][] = [
  ['head', B.head, 40, 0.15, 0.25], ['left hand', B.handL, 6, 0.06, 0.16], ['right hand', B.handR, 6, 0.06, 0.16], ['left foot', B.footL, 6, 0.12, 0.16], ['right foot', B.footR, 6, 0.12, 0.16],
];
const SOLE = 0.05;

const [e1, e2, h, s, q, d] = Array.from({ length: 6 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
/** does a ray from the middle of the head meet this triangle, no farther than `far`? */
function meets([a, b, c]: Vector3[], far: number): boolean {
  h.crossVectors(d, e2.subVectors(c!, a!));
  const det = e1.subVectors(b!, a!).dot(h);
  if (Math.abs(det) < 1e-12) return false;
  const u = s.subVectors(MIDDLE, a!).dot(h) / det;
  const v = d.dot(q.crossVectors(s, e1)) / det;
  const t = e2.dot(q) / det;
  return u >= 0 && v >= 0 && u + v <= 1 && t > 0.04 && t < far;
}

/** the triangles of some meshes, as they are drawn on this body now */
export function posed(body: Humanoid, drawn: [BufferGeometry, number, number][]): Tri[] {
  body.root.updateMatrixWorld(true);
  const sk = body.rig.skeleton;
  const M = sk.bones.map((b, i) => new Matrix4().multiplyMatrices(b.matrixWorld, sk.boneInverses[i]!));
  const v = new Vector3();
  return drawn.flatMap(([g, from, n]) => {
    const P = g.getAttribute('position'), I = g.getAttribute('skinIndex'), W = g.getAttribute('skinWeight');
    const known = new Map<number, [Vector3, Vector3, number]>();
    const corner = (i: number) => {
      const k = g.index ? g.index.getX(i) : i;
      let c = known.get(k);
      if (!c) {
        const rest = new Vector3(P.getX(k), P.getY(k), P.getZ(k)), now = new Vector3();
        let most = 0, bone = -1;
        for (let j = 0; j < 4; j++) {
          const w = W.getComponent(k, j), b = I.getComponent(k, j);
          if (w) now.addScaledVector(v.copy(rest).applyMatrix4(M[b]!), w);
          if (w > most) [most, bone] = [w, b];
        }
        known.set(k, (c = [rest, now, bone]));
      }
      return c;
    };
    return Array.from({ length: Math.floor(n / 3) }, (_, i): Tri => {
      const c = [corner(from + i * 3), corner(from + i * 3 + 1), corner(from + i * 3 + 2)];
      return { rest: c.map((x) => x[0]), now: c.map((x) => x[1]), bone: c.map((x) => x[2]) };
    });
  });
}

/** What is amiss with somebody: '' when they are whole. `ground`: how high it lies under them. */
export function amiss(body: Humanoid, tris: Tri[], ground = 0): string {
  const out: string[] = [];
  const near = tris.filter((t) => t.rest[0]!.y > 1.4);
  const gaps = SIDES.filter(([, x, y, z, far]) => (d.set(x, y, z).normalize(), !near.some((t) => meets(t.rest, far)))).map((k) => k[0]);
  if (gaps.length) out.push(`nothing at the ${gaps.join(', ')} of the head`);
  let low = Infinity;
  for (const [name, bone, least, long, off] of ENDS) {
    const lo = new Vector3().addScalar(Infinity), hi = new Vector3().addScalar(-Infinity), mine = tris.filter((t) => t.bone.filter((b) => b === bone).length > 1);
    for (const t of mine) for (const p of t.now) lo.min(p), hi.max(p);
    if (mine.length < least) out.push(`${mine.length ? `only ${mine.length} triangles of a` : 'no'} ${name}`);
    else {
      if (lo.distanceTo(hi) < long) out.push(`${name} shrunk to ${lo.distanceTo(hi).toFixed(3)}`);
      const away = lo.add(hi).multiplyScalar(0.5).distanceTo(body.rig.bones[bone]!.getWorldPosition(new Vector3()));
      if (away > off) out.push(`${name} ${away.toFixed(2)} from its bone`);
      if (name.endsWith('foot')) low = Math.min(low, ...mine.flatMap((t) => t.now.map((p) => p.y)));
    }
  }
  if (low < Infinity && Math.abs(low - ground) > SOLE) out.push(`soles ${(low - ground).toFixed(3)} over the ground`);
  return out.join('; ');
}

/** both levels of a body from a pool, whole and in fewer */
export const lists = (g: BufferGeometry): [BufferGeometry, number, number][] => (g.userData.cuts as [number, number][]).map(([from, n]) => [g, from, n]);
