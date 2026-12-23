// Ma Hobb's things: the rocker she sits in, her cigar, a length of slow match,
// and powder enough to move the mesa. Metres.
import * as THREE from 'three';
import { at, forge, painted, pipe } from './plate';
import { ember, glaze, hemp, hide, metal } from './stuff';

const WALNUT = 0x5a3320;

/** The rocker. Its origin is what Motion rocks: the middle of the seat, the seat's top at y 0, the floor 0.46 under it. */
export function rocker(): THREE.Mesh {
  const p: THREE.BufferGeometry[] = [];
  const turned = (a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, r: number) => p.push(pipe([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], b], r, WALNUT, 0.5));
  // the seat, dished at the front
  p.push(painted(new THREE.BoxGeometry(0.56, 0.035, 0.5, 6, 1, 6), WALNUT, 0.5, at(0, -0.018, 0)));
  p.push(painted(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 12), WALNUT, 0.5, at(0, -0.018, 0.25, 0, 0, Math.PI / 2)));
  for (const s of [-1, 1]) {
    // posts raked back, an arm rolled over at its end, two legs, and the runner they stand on
    turned([s * 0.25, -0.02, -0.22], [s * 0.27, 0.78, -0.4], 0.019);
    p.push(painted(new THREE.SphereGeometry(0.029, 14, 10), WALNUT, 0.55, at(s * 0.27, 0.8, -0.405)));
    p.push(pipe([[s * 0.265, 0.27, -0.29], [s * 0.3, 0.27, -0.05], [s * 0.31, 0.255, 0.2], [s * 0.31, 0.215, 0.255]], 0.021, WALNUT, 0.55));
    turned([s * 0.265, -0.02, 0.2], [s * 0.305, 0.25, 0.16], 0.014);
    turned([s * 0.24, -0.03, 0.2], [s * 0.275, -0.4, 0.24], 0.018);
    turned([s * 0.24, -0.03, -0.19], [s * 0.275, -0.4, -0.25], 0.018);
    p.push(pipe([[s * 0.275, -0.36, 0.52], [s * 0.275, -0.425, 0.28], [s * 0.275, -0.443, 0], [s * 0.275, -0.425, -0.28], [s * 0.275, -0.33, -0.66]], 0.02, WALNUT, 0.45));
  }
  turned([-0.26, -0.22, 0.22], [0.26, -0.22, 0.22], 0.011);
  turned([-0.26, -0.2, -0.22], [0.26, -0.2, -0.22], 0.011);
  // the back: a crest rail, a lower rail, spindles between
  p.push(pipe([[-0.27, 0.7, -0.385], [-0.12, 0.765, -0.405], [0, 0.785, -0.41], [0.12, 0.765, -0.405], [0.27, 0.7, -0.385]], 0.03, WALNUT, 0.55));
  turned([-0.255, 0.12, -0.255], [0.255, 0.12, -0.255], 0.014);
  for (let i = -3; i <= 3; i++) turned([i * 0.062, 0.12, -0.255], [i * 0.066, 0.745 - 0.012 * i * i * 0.6, -0.4], 0.0095);
  return forge(glaze(), p);
}

/** Lit: the grip at the origin, the coal of it 0.097 up. */
export function cigar(): { root: THREE.Group; tip: THREE.Mesh } {
  const root = new THREE.Group();
  root.add(forge(hide(), [painted(new THREE.CylinderGeometry(0.0082, 0.0075, 0.112, 14), 0x5a3a22, 0.2, at(0, 0.032, 0)), painted(new THREE.CylinderGeometry(0.0085, 0.0085, 0.012, 14), 0xb8862a, 0.6, at(0, 0.004, 0)), painted(new THREE.CylinderGeometry(0.0072, 0.0083, 0.01, 14), 0x8d8a86, 0, at(0, 0.09, 0))]));
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.0072, 12, 8), ember(0xff5a1c, 5));
  tip.position.y = 0.094;
  tip.scale.y = 0.6;
  root.add(tip);
  return { root, tip };
}

/** Slow match: a cord through these points. */
export const match = (pts: THREE.Vector3Tuple[]): THREE.Mesh => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.4), pts.length * 12, 0.0048, 8), hemp());

/** A keg of black powder, 0.72 high, standing on its origin: staves, four hoops, a bung in the head. */
export function keg(): { wood: THREE.BufferGeometry; iron: THREE.BufferGeometry[] } {
  const H = 0.72;
  const R = 0.25;
  const belly = (y: number): number => R * (1 + 0.17 * (1 - ((y / H) * 2 - 1) ** 2));
  const pts: THREE.Vector2[] = [new THREE.Vector2(0.001, 0.035), new THREE.Vector2(R - 0.02, 0.035), new THREE.Vector2(R - 0.018, 0)];
  for (let i = 0; i <= 10; i++) pts.push(new THREE.Vector2(belly((i / 10) * H), (i / 10) * H));
  pts.push(new THREE.Vector2(R - 0.018, H), new THREE.Vector2(R - 0.022, H - 0.03), new THREE.Vector2(0.001, H - 0.03));
  const g = new THREE.LatheGeometry(pts, 26);
  // (staves: every other one a shade off, and a groove where they meet)
  const wood = painted(g, 0x7a4a2a, 0.12);
  const c = wood.attributes.color!;
  const p = wood.attributes.position!;
  for (let i = 0; i < c.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const stave = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 13);
    const k = 0.8 + 0.34 * (((stave * 0.618) % 1));
    c.setXYZW(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k, 0.12);
  }
  const hoop = (y: number) => painted(new THREE.CylinderGeometry(belly(y + 0.02) + 0.005, belly(y - 0.02) + 0.005, 0.04, 26, 1, true), 0x4a4440, 0.55, at(0, y, 0));
  return { wood, iron: [hoop(0.07), hoop(0.22), hoop(0.5), hoop(0.65)] };
}

/** A row of kegs as two meshes. */
export function kegs(at0: readonly (readonly [x: number, y: number, z: number, turn: number])[]): THREE.Group {
  const g = new THREE.Group();
  const w: THREE.BufferGeometry[] = [];
  const m: THREE.BufferGeometry[] = [];
  for (const [x, y, z, r] of at0) {
    const k = keg();
    w.push(k.wood.applyMatrix4(at(x, y, z, 0, r)));
    for (const i of k.iron) m.push(i.applyMatrix4(at(x, y, z, 0, r)));
  }
  g.add(forge(glaze(), w), forge(metal(), m));
  return g;
}
