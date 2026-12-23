// What is on Jim's table, and what is on the boards afterwards: a blue enamel
// coffee pot and its lid, a deputy's star, one silver dollar, a card, the
// coffee. Made to be seen from a hand's breadth; metres.
import * as THREE from 'three';
import { at, forge, painted } from './plate';
import { cloth, glaze, metal, paper } from './stuff';

/** Enamel so dark it is only blue where the light runs down it, and white specks in it (as Amos's own body carries one). */
const BLUE = 0x141b30;
const RIM = 0x14161e;
const BRASS = 0xc79a48;
const SILVER = 0xb9bcc2;

const lathe = (pts: [number, number][], c: number, g: number, n = 40) => painted(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n), c, g);
const tube = (pts: [number, number, number][], r: number, c: number, g: number, n = 28) =>
  painted(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, 10), c, g);

/** Stands on its foot at the origin, spout to +x, 0.2 m high. `lid` comes off. */
export function coffeePot(): { root: THREE.Group; lid: THREE.Mesh } {
  const root = new THREE.Group();
  const enamel = glaze();
  // outside, over the lip, and down the dark inside: seen when it lies on its side
  const body = lathe([[0.001, 0.002], [0.074, 0.002], [0.079, 0.008], [0.078, 0.02], [0.062, 0.15], [0.058, 0.17], [0.0605, 0.173], [0.0605, 0.177], [0.056, 0.176]], BLUE, 0.85, 48);
  const inside = lathe([[0.056, 0.176], [0.055, 0.165], [0.07, 0.02], [0.001, 0.016]], 0x15100d, 0.5, 40);
  const lip = painted(new THREE.TorusGeometry(0.0605, 0.0024, 8, 48), RIM, 0.8, at(0, 0.175, 0, Math.PI / 2));
  const foot = painted(new THREE.TorusGeometry(0.0785, 0.002, 8, 48), RIM, 0.8, at(0, 0.006, 0, Math.PI / 2));
  // the spout: wide where it leaves, narrow where it pours
  const curve = new THREE.CatmullRomCurve3([[0.062, 0.055, 0], [0.095, 0.08, 0], [0.108, 0.125, 0], [0.13, 0.158, 0]].map(([x, y, z]) => new THREE.Vector3(x!, y!, z!)));
  const sp = new THREE.TubeGeometry(curve, 24, 1, 14);
  const p = sp.attributes.position!;
  const n = sp.attributes.normal!;
  for (let i = 0; i < p.count; i++) {
    const k = Math.floor(i / 15) / 24;
    const r = 0.024 - 0.013 * k;
    const c = curve.getPointAt(k);
    p.setXYZ(i, c.x + n.getX(i) * r, c.y + n.getY(i) * r, c.z + n.getZ(i) * r);
  }
  const handle = tube([[-0.06, 0.155, 0], [-0.1, 0.16, 0], [-0.122, 0.125, 0], [-0.116, 0.08, 0], [-0.092, 0.05, 0], [-0.072, 0.045, 0]], 0.0062, RIM, 0.85);
  const specks: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4 + Math.sin(i * 12.9) * 0.9;
    const y = 0.018 + ((Math.abs(Math.sin(i * 78.2)) * 43.7) % 1) * 0.13;
    const r = 0.0785 - ((y - 0.02) / 0.13) * 0.0165;
    specks.push(painted(new THREE.IcosahedronGeometry(0.0008 + 0.0008 * ((i * 0.618) % 1), 0), 0xc9c6bd, 0.7, at(Math.cos(a) * r, y, Math.sin(a) * r)));
  }
  root.add(forge(enamel, [body, inside, lip, foot, painted(sp, BLUE, 0.85), handle, ...specks]));
  const lid = forge(enamel, [
    lathe([[0.001, 0.028], [0.02, 0.026], [0.045, 0.016], [0.06, 0.004], [0.062, 0.0], [0.056, -0.002], [0.05, -0.01], [0.048, -0.01], [0.001, -0.004]], BLUE, 0.85, 40),
    painted(new THREE.TorusGeometry(0.0612, 0.002, 8, 44), RIM, 0.8, at(0, 0.001, 0, Math.PI / 2)),
    painted(new THREE.SphereGeometry(0.0115, 18, 12), RIM, 0.9, at(0, 0.039, 0)),
  ]);
  lid.position.y = 0.178;
  root.add(lid);
  return { root, lid };
}

/** One silver dollar, flat, 0.038 m across: a milled edge, a raised rim, a ring of stars. */
export function dollar(): THREE.Mesh {
  const parts = [lathe([[0.001, 0], [0.018, 0], [0.019, 0.0005], [0.019, 0.0019], [0.0186, 0.0024], [0.0175, 0.0024], [0.0169, 0.0018], [0.001, 0.0018]], SILVER, 0.9, 72)];
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 2;
    parts.push(painted(new THREE.SphereGeometry(0.0007, 6, 5), SILVER, 0.9, at(Math.cos(a) * 0.0149, 0.0019, Math.sin(a) * 0.0149)));
  }
  // a head in profile, near enough: two low rounds
  parts.push(painted(new THREE.SphereGeometry(0.0068, 18, 10).scale(1, 0.16, 1.15), SILVER, 0.8, at(0.0008, 0.0018, -0.0014)));
  parts.push(painted(new THREE.SphereGeometry(0.0052, 16, 8).scale(0.9, 0.14, 0.8), SILVER, 0.8, at(-0.001, 0.0018, 0.0068)));
  return forge(metal({ scale: 2 }), parts);
}

/** A round table with a green cloth top; the cloth is at `h`. */
export function faroTable(r = 0.56, h = 0.76): THREE.Group {
  const g = new THREE.Group();
  g.add(forge(cloth(), [painted(new THREE.CylinderGeometry(r - 0.045, r - 0.045, 0.012, 56), 0x2c5a3e, 0, at(0, h - 0.006, 0))]));
  const wood = 0x4a2a1a;
  g.add(
    forge(glaze(), [
      lathe([[r - 0.05, h - 0.02], [r - 0.045, h + 0.004], [r - 0.03, h + 0.012], [r - 0.006, h + 0.006], [r, h - 0.012], [r - 0.012, h - 0.04], [r - 0.06, h - 0.046], [0.001, h - 0.046]], wood, 0.55, 56),
      lathe([[0.034, h - 0.046], [0.06, h - 0.09], [0.034, h - 0.16], [0.045, h - 0.34], [0.06, 0.2], [0.05, 0.1], [0.001, 0.1]], wood, 0.45, 20),
      ...[0, 1, 2].map((i) => {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        return tube([[Math.cos(a) * 0.03, 0.16, Math.sin(a) * 0.03], [Math.cos(a) * 0.16, 0.1, Math.sin(a) * 0.16], [Math.cos(a) * 0.32, 0.025, Math.sin(a) * 0.32]], 0.022, wood, 0.45, 12);
      }),
    ]),
  );
  return g;
}

/** A playing card, face up (+y), 0.063 by 0.088. `pip` in red, as many as say. */
export function card(count = 1, back = false): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 252;
  c.height = 352;
  const x = c.getContext('2d')!;
  x.fillStyle = '#eee3c8';
  x.fillRect(0, 0, 252, 352);
  if (back) {
    x.fillStyle = '#7a2426';
    x.fillRect(14, 14, 224, 324);
    x.strokeStyle = '#d9b98a';
    x.lineWidth = 2;
    for (let i = -20; i < 40; i++) {
      x.beginPath();
      x.moveTo(14, i * 18);
      x.lineTo(238, i * 18 + 224);
      x.moveTo(238, i * 18);
      x.lineTo(14, i * 18 + 224);
      x.stroke();
    }
    x.strokeRect(14, 14, 224, 324);
  } else {
    x.fillStyle = '#a8261e';
    const pip = (px: number, py: number, s: number) => {
      x.beginPath();
      x.moveTo(px, py - s);
      x.quadraticCurveTo(px + s * 0.3, py - s * 0.35, px + s * 0.72, py);
      x.quadraticCurveTo(px + s * 0.3, py + s * 0.35, px, py + s);
      x.quadraticCurveTo(px - s * 0.3, py + s * 0.35, px - s * 0.72, py);
      x.quadraticCurveTo(px - s * 0.3, py - s * 0.35, px, py - s);
      x.fill();
    };
    if (count === 1) pip(126, 176, 48);
    else for (let i = 0; i < count; i++) pip(i % 2 ? 176 : 76, 80 + Math.floor(i / 2) * 96, 30);
    pip(28, 66, 14);
    pip(224, 286, 14);
    x.font = 'bold 34px Georgia, serif';
    x.textAlign = 'center';
    x.fillText(count === 1 ? 'A' : String(count), 28, 44);
    x.save();
    x.translate(224, 308);
    x.rotate(Math.PI);
    x.fillText(count === 1 ? 'A' : String(count), 0, 0);
    x.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.063, 0.088).rotateX(-Math.PI / 2), paper(t, { rough: 0.6, white: 0.55 }));
  m.userData.done = () => t.dispose();
  return m;
}

