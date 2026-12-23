// The Deacon's ledger, open at the page Sam is on, to be read from a hand's
// breadth; and the bell that counted them, in the water. Metres.
//
// The page is written from the roster (roster.ts), in the order the book has
// them: a name, a lamp, what was paid. Under Sam's row, and no other, it says
// who sold him. That line is inked while it is looked at.
import * as THREE from 'three';
import { ROSTER, type Bought } from '../roster';
import { at, forge, painted } from './plate';
import { hide, metal, paper } from './stuff';

/** One leaf. */
const W = 0.222;
const H = 0.315;
const PX = 1024;
const PY = Math.round((PX * H) / W);
const TOP = 300;
const ROW = 88;
const INK = '#2a1a12';
const HAND = "'Snell Roundhand', 'Hoefler Text', Georgia, serif";
const PRINT = "Copperplate, Rockwell, 'Hoefler Text', Georgia, serif";

/** 'Samuel Reddick' as the book has it: 'Reddick, Sam'. */
const inBook = (name: string): string => {
  const [first, ...rest] = name.split(' ');
  return rest.length ? `${rest.join(' ')}, ${first === 'Samuel' ? 'Sam' : first}` : name;
};

function leaf(): { c: HTMLCanvasElement; x: CanvasRenderingContext2D; t: THREE.CanvasTexture } {
  const c = document.createElement('canvas');
  c.width = PX;
  c.height = PY;
  const x = c.getContext('2d')!;
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return { c, x, t };
}

/** Old laid paper: a warm ground, darker to its edges, foxed here and there. */
function ground(x: CanvasRenderingContext2D, seed: number): void {
  x.fillStyle = '#dcc796';
  x.fillRect(0, 0, PX, PY);
  const g = x.createRadialGradient(PX / 2, PY / 2, PX * 0.35, PX / 2, PY / 2, PX * 0.95);
  g.addColorStop(0, 'rgba(120,76,30,0)');
  g.addColorStop(1, 'rgba(96,56,22,0.42)');
  x.fillStyle = g;
  x.fillRect(0, 0, PX, PY);
  let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 46; i++) {
    x.fillStyle = `rgba(116,70,28,${(0.03 + r() * 0.07).toFixed(3)})`;
    x.beginPath();
    x.ellipse(r() * PX, r() * PY, 4 + r() * 26, 4 + r() * 20, r() * 3, 0, 7);
    x.fill();
  }
}

function rules(x: CanvasRenderingContext2D, n: number): void {
  x.strokeStyle = 'rgba(70,48,40,0.42)';
  x.lineWidth = 2;
  for (let i = 0; i <= n; i++) {
    x.beginPath();
    x.moveTo(64, TOP + i * ROW);
    x.lineTo(PX - 64, TOP + i * ROW);
    x.stroke();
  }
  x.strokeStyle = 'rgba(150,52,36,0.5)';
  for (const c of [628, 828]) {
    x.beginPath();
    x.moveTo(c, TOP - ROW);
    x.lineTo(c, TOP + n * ROW);
    x.stroke();
  }
}

export class Ledger {
  readonly root = new THREE.Group();
  /** Which row of the page Sam is on. */
  readonly sam: number;
  private readonly page = leaf();
  private readonly other = leaf();
  private readonly rows: Bought[];
  private readonly by: string;
  private inked = -1;

  constructor(soldBy: string) {
    this.by = soldBy;
    const i = ROSTER.findIndex((r) => r.lamp === 212);
    this.rows = ROSTER.slice(i - 5, i + 4);
    this.sam = 5;
    ground(this.other.x, 911);
    rules(this.other.x, 12);
    this.write(this.other.x, ROSTER.slice(i - 17, i - 5), -1);
    this.ink(0);

    // the boards, the block of leaves under each side, and the two leaves on top
    const board = (s: number) => painted(new THREE.BoxGeometry(W + 0.014, 0.005, H + 0.018), 0x3c2016, 0.4, at(s * (W / 2 + 0.006), -0.021, 0));
    this.root.add(forge(hide(), [board(-1), board(1), painted(new THREE.CylinderGeometry(0.012, 0.012, H + 0.018, 12, 1, false, 0, Math.PI), 0x34190f, 0.4, at(0, -0.018, 0, Math.PI / 2, 0, 0))]));
    for (const s of [-1, 1]) {
      const g = new THREE.BoxGeometry(W, 0.016, H, 18, 1, 1);
      this.swell(g, s, -0.009);
      this.root.add(forge(hide(), [painted(g, 0xc9b27e, 0)]));
      const p = new THREE.PlaneGeometry(W, H, 30, 1).rotateX(-Math.PI / 2);
      this.swell(p, s, 0.0006);
      const m = new THREE.Mesh(p, paper(s < 0 ? this.other.t : this.page.t));
      this.root.add(m);
    }
  }

  /** A leaf lies up out of the fold, over, and down to its edge. `s`: which side. */
  private lift(x: number): number {
    const k = Math.min(1, Math.abs(x) / W);
    return 0.0105 * Math.sin(Math.PI * Math.min(1, k * 1.15 + 0.02)) ** 0.6 * (1 - k * 0.35);
  }
  private swell(g: THREE.BufferGeometry, s: number, y: number): void {
    const p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + (s * W) / 2;
      p.setXYZ(i, x, p.getY(i) + y + this.lift(x), p.getZ(i));
    }
    g.computeVertexNormals();
  }

  private write(x: CanvasRenderingContext2D, rows: Bought[], mark: number): void {
    x.textBaseline = 'alphabetic';
    let y = TOP - 24;
    rows.forEach((r, i) => {
      // (Sam's row is followed by the line that is only his)
      y = TOP + (mark >= 0 && i > mark ? i + 1 : i) * ROW + ROW - 24;
      x.fillStyle = INK;
      x.textAlign = 'left';
      x.font = `${i === mark ? 'bold ' : ''}56px ${HAND}`;
      x.fillText(inBook(r.name), 74 + ((i * 37) % 9), y, 536);
      x.textAlign = 'center';
      x.font = `48px ${HAND}`;
      x.fillText(String(r.lamp), 728, y);
      x.textAlign = 'right';
      x.fillText(`$${r.owed}`, PX - 82, y);
    });
  }

  /** The line under Sam's name, 0..1 written. */
  ink(k: number): void {
    const q = Math.round(k * 60);
    if (q === this.inked) return;
    this.inked = q;
    const { x, t } = this.page;
    ground(x, 407);
    x.fillStyle = INK;
    x.textAlign = 'center';
    x.font = `44px ${PRINT}`;
    x.fillText('Received at the Mission', PX / 2, 96);
    x.fillText('for C. Crowe', PX / 2, 150);
    x.font = `30px ${PRINT}`;
    x.fillText('Name', 330, TOP - 26);
    x.fillText('Lamp', 728, TOP - 26);
    x.fillText('Paid', 906, TOP - 26);
    rules(x, 10);
    this.write(x, this.rows, this.sam);
    if (k > 0) {
      const y = TOP + (this.sam + 1) * ROW + ROW - 24;
      x.save();
      x.beginPath();
      x.rect(60, y - ROW, (PX - 120) * k, ROW * 1.4);
      x.clip();
      x.textAlign = 'left';
      x.font = `bold 40px ${PRINT}`;
      x.fillText('Sold by', 118, y);
      x.font = `bold 66px ${HAND}`;
      x.fillText(this.by, 330, y, 600);
      x.restore();
    }
    t.needsUpdate = true;
  }

  /** A place on Sam's page, in the book's own space: `u` 0..1 across it, `row` down it (5.5 is the middle of the sixth). */
  on(u: number, row: number, out: THREE.Vector3): THREE.Vector3 {
    const x = u * W;
    return out.set(x, 0.0006 + this.lift(x), -H / 2 + ((TOP + row * ROW) / PY) * H);
  }

  dispose(): void {
    this.page.t.dispose();
    this.other.t.dispose();
  }
}

/** The mission's bell, 0.9 m across the mouth, hung from its yoke at the origin and standing down -y; bronze gone green in the folds. */
export function bell(): THREE.Mesh {
  const BRONZE = 0x7c5a34;
  // (a lathe's outside is on the right of the way its line runs up: these are written from the crown down)
  const lathe = (pts: [number, number][], c: number, g: number, n = 56) => painted(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)).reverse(), n), c, g);
  const p = [
    lathe([[0.001, -0.06], [0.1, -0.065], [0.19, -0.09], [0.235, -0.14], [0.25, -0.22], [0.262, -0.36], [0.285, -0.5], [0.325, -0.62], [0.385, -0.73], [0.44, -0.8], [0.452, -0.825], [0.446, -0.842], [0.42, -0.835]], BRONZE, 0.72),
    lathe([[0.42, -0.835], [0.36, -0.74], [0.3, -0.62], [0.255, -0.48], [0.23, -0.34], [0.21, -0.2], [0.14, -0.12], [0.001, -0.1]], 0x2c2014, 0.3),
    ...[-0.17, -0.2, -0.6, -0.64, -0.775].map((y, i) => painted(new THREE.TorusGeometry([0.246, 0.249, 0.32, 0.336, 0.418][i]!, i > 3 ? 0.011 : 0.0065, 8, 56), BRONZE, 0.8, at(0, y, 0, Math.PI / 2))),
    // the crown it hung by, and what is left of the yoke
    ...[0, 1, 2].map((i) => painted(new THREE.TorusGeometry(0.075, 0.018, 9, 22, Math.PI), BRONZE, 0.6, at(0, -0.065, 0, 0, (i / 3) * Math.PI, 0))),
    painted(new THREE.BoxGeometry(0.46, 0.09, 0.1), 0x3a2a20, 0.1, at(0.05, 0.04, 0, 0, 0.1, 0.06)),
    painted(new THREE.BoxGeometry(0.05, 0.13, 0.13), 0x3f3a38, 0.5, at(-0.12, 0.03, 0, 0, 0.1, 0.06)),
    painted(new THREE.BoxGeometry(0.05, 0.13, 0.13), 0x3f3a38, 0.5, at(0.14, 0.05, 0, 0, 0.1, 0.06)),
    // the clapper
    painted(new THREE.CylinderGeometry(0.014, 0.018, 0.56, 10), 0x4a4440, 0.45, at(0.05, -0.42, 0.03, 0.05, 0, 0.12)),
    painted(new THREE.SphereGeometry(0.055, 18, 14), 0x4a4440, 0.45, at(0.085, -0.72, 0.045)),
  ];
  return forge(metal({ scale: 0.35 }), p);
}
