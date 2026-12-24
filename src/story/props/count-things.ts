// What the count is made of: Amos's small book, a brass tag for each of the
// section crew, and the quarter that came down tails. Metres.
import * as THREE from 'three';
import { ROSTER } from '../roster';
import { at, forge, painted } from './plate';
import { hide, metal, paper } from './stuff';

/** One leaf of a pocket book. */
export const W = 0.118;
const H = 0.172;
const PX = 768;
const PY = Math.round((PX * H) / W);
const ROWS = 12;
const TOP = 130;
const ROW = (PY - TOP - 60) / ROWS;
const HAND = "'Snell Roundhand', 'Hoefler Text', Georgia, serif";

/** Open, its spine along +y and its pages facing -z (Motion's marks.book); the last line on the right-hand page, as she holds it, is the player's name. */
export class SmallBook {
  readonly root = new THREE.Group();
  private readonly leaves: THREE.CanvasTexture[] = [];

  constructor(you: string) {
    const names = [...ROSTER.filter((r) => !r.dead && r.lamp !== 212), ...ROSTER.filter((r) => r.dead), ROSTER.find((r) => r.lamp === 212)!].map((r) => r.name);
    const tail = names.slice(-(ROWS - 1));
    const left = this.leaf(names.slice(-(ROWS * 2 - 1), -(ROWS - 1)), 0);
    const right = this.leaf([...tail, you], 1);
    const board = (s: number) => painted(new THREE.BoxGeometry(W + 0.006, H + 0.01, 0.003), 0x3f2418, 0.35, at(s * (W / 2 + 0.003), 0, 0.009, 0, s * 0.16));
    this.root.add(forge(hide(), [board(-1), board(1), painted(new THREE.CylinderGeometry(0.008, 0.008, H + 0.01, 10), 0x37200f, 0.35, at(0, 0, 0.006))]));
    for (const s of [-1, 1]) {
      const block = painted(new THREE.BoxGeometry(W, H, 0.007), 0xcbb584, 0, at(s * W * 0.5, 0, 0.0035, 0, s * 0.16));
      this.root.add(forge(hide(), [block]));
      const p = new THREE.Mesh(new THREE.PlaneGeometry(W, H), paper(s > 0 ? left : right));
      // (seen from -z: what is on her left is at +x)
      p.position.set(s * W * 0.5, 0, -0.0006 - 0.0005);
      p.rotation.set(0, Math.PI + s * 0.16, 0);
      this.root.add(p);
    }
  }

  private leaf(rows: string[], page: number): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = PX;
    c.height = PY;
    const x = c.getContext('2d')!;
    x.fillStyle = '#dccb9f';
    x.fillRect(0, 0, PX, PY);
    const g = x.createRadialGradient(PX / 2, PY / 2, PX * 0.3, PX / 2, PY / 2, PX);
    g.addColorStop(0, 'rgba(120,76,30,0)');
    g.addColorStop(1, 'rgba(96,56,22,0.4)');
    x.fillStyle = g;
    x.fillRect(0, 0, PX, PY);
    x.strokeStyle = 'rgba(70,48,40,0.38)';
    x.lineWidth = 2;
    for (let i = 1; i <= ROWS; i++) {
      x.beginPath();
      x.moveTo(44, TOP + i * ROW);
      x.lineTo(PX - 44, TOP + i * ROW);
      x.stroke();
    }
    x.fillStyle = '#2a1a12';
    x.textBaseline = 'alphabetic';
    rows.forEach((n, i) => {
      x.font = `58px ${HAND}`;
      x.fillText(n, 60 + ((i * 29 + page * 11) % 12), TOP + (i + 1) * ROW - 16, PX - 120);
    });
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 8;
    this.leaves.push(t);
    return t;
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const t of this.leaves) t.dispose();
  }
}

/** A brass tag with a hole at one end and its number punched in it: it lies across the rail, flat side up. */
export function tag(i: number): THREE.Mesh {
  const s = new THREE.Shape();
  const [w, r] = [0.0295, 0.0125];
  s.absarc(w - r, 0, r, -Math.PI / 2, Math.PI / 2).absarc(-w + r, 0, r, Math.PI / 2, (Math.PI * 3) / 2).closePath();
  const hole = new THREE.Path();
  hole.absarc(-w + r, 0, 0.0036, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.0016, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0006, bevelSegments: 2, curveSegments: 14 });
  // along the clip's z, which is across the rail; and no two laid quite true
  g.rotateX(-Math.PI / 2).rotateY(Math.PI / 2 + 0.09 * Math.sin(i * 2.4));
  return forge(metal(), [painted(g, 0xb8893a, 0.8)]);
}

/** Two bits, in silver, its face to whoever holds it. */
export function twoBits(): THREE.Mesh {
  const g = new THREE.CylinderGeometry(0.0122, 0.0122, 0.0018, 40).rotateX(Math.PI / 2);
  const rim = new THREE.TorusGeometry(0.0118, 0.0008, 6, 40);
  // (a star in relief on either face: without it the coin is a white dot)
  const five = new THREE.Shape(Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 0.0032 : 0.0078;
    return new THREE.Vector2(Math.sin((i * Math.PI) / 5) * r, Math.cos((i * Math.PI) / 5) * r);
  }));
  const star = new THREE.ExtrudeGeometry(five, { depth: 0.0028, bevelEnabled: false }).translate(0, 0, -0.0014);
  return forge(metal(), [painted(g, 0x8d8a83, 0.85), painted(star, 0xe2dfd6, 0.9), painted(rim, 0xd8d5cc, 0.9), painted(new THREE.TorusGeometry(0.0118, 0.0008, 6, 40).translate(0, 0, -0.0009), 0xd8d5cc, 0.9)]);
}
