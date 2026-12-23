// Close work for the Mother Lode. The handle runs up Motion's pick mark.
// Crowe keeps his breastplate. Replace only the closed helmet for the glass.
import * as THREE from 'three';
import { at, forge, painted, pipe } from './plate';
import { flesh, glass, metal } from './stuff';

const BRASS = 0xb98a3c, IRON = 0x413b38;
const turn = Math.PI / 2;

export function pick(): THREE.Mesh {
  const p = [
    painted(new THREE.CylinderGeometry(0.025, 0.017, 1, 10), 0x865932, 0.12, at(0, 0.21, 0)),
    painted(new THREE.CylinderGeometry(0.039, 0.034, 0.09, 10), IRON, 0.54, at(0, 0.65, 0)),
  ];
  for (const s of [1, -1]) {
    const g = new THREE.CylinderGeometry(0.002, 0.047, 0.285, 6);
    g.scale(0.54, 1, 1);
    p.push(painted(g, 0x8c8884, 0.74, at(0, 0.618, s * 0.144, s * (turn + 0.22))));
  }
  return forge(metal(), p);
}

// The exposed strip of the face at the scale of a close-up. Measurements
// are in the head socket. Recess the eyes under projecting brows, with a
// rounded bridge and a sliver of cheek rising to each lower lid.
function behindGlass(): THREE.Mesh {
  const g = new THREE.PlaneGeometry(0.184, 0.063, 154, 60);
  const p = g.attributes.position;
  const tint = new THREE.Float32BufferAttribute(new Float32Array(p.count * 4), 4);
  const smooth = THREE.MathUtils.smoothstep;
  const bell = (x: number) => Math.exp(-x * x);
  const skin = new THREE.Color(0xd29a78), brow = new THREE.Color(0x3b261f);
  const white = new THREE.Color(0xdfceb8), iris = new THREE.Color(0x62482a), black = new THREE.Color(0x170f16);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i) + 0.026;
    const d = Math.abs(x), u = (d - 0.038) / 0.018;
    const v = y - 0.025 - 0.0015 * u + (x > 0 ? 0.0006 : 0);
    const browLine = 0.04 + 0.006 * Math.cos(u * 1.21 - 0.4) + 0.003 * u;
    const arch = bell((y - browLine) / 0.008) * bell(u / 1.8);
    const bridge = bell(x / (0.01 + 0.004 * (1 - smooth(y, 0, 0.046))));
    const socket = bell(u / 1.35) * bell(v / 0.014);
    const lid = Math.max(0, 1 - u * u);
    const upper = 0.0065 * lid, lower = -0.0052 * lid;
    const ball = lid * bell(v / 0.01);
    const fold = bell((v - lower + 0.004) / 0.002) * lid;
    const z = 0.121 - 4.5 * x * x + 0.019 * bridge + 0.008 * arch - 0.01 * socket
      + 0.009 * ball - 0.0016 * fold + 0.004 * bell((y - 0.011) / 0.007) * bell(u / 1.8);
    p.setXYZ(i, x, y, z);
    // Occlusion inside the helmet, the brow ridge and a crease by the nose.
    const rim = smooth(y, 0.023 + 0.004 * bridge, 0.049);
    const cheek = bell((d - 0.015) / 0.0038) * bell((y - 0.019) / 0.018);
    const light = (1 - 0.86 * rim) * (1 - 0.92 * smooth(d, 0.058, 0.084)) * (0.56 + 0.44 * smooth(y, 0.003, 0.016));
    c.copy(skin).multiplyScalar((1 - 0.49 * socket - 0.21 * fold - 0.26 * cheek) * (1 + 0.27 * bridge));
    c.lerp(brow, bell((y - browLine + 0.001) / 0.0036) * (1 - smooth(Math.abs(u), 0.75, 1.6)));
    if (lid && v > lower && v < upper) {
      const r = Math.hypot(u * 0.018 + (x > 0 ? 0.001 : -0.001), v - 0.0006);
      c.copy(white).lerp(black, 1 - smooth(r, 0.0066, 0.0076));
      c.lerp(iris, (1 - smooth(r, 0.0051, 0.006)) * smooth(r, 0.0026, 0.0035));
      c.multiplyScalar(0.44 + 0.56 * smooth(upper - v, 0, 0.005));
      if (Math.hypot(x - Math.sign(x) * 0.038 + 0.0024, v - 0.0022) < 0.0011) c.setRGB(2.2, 1.42, 0.86);
    } else if (lid) c.lerp(black, bell((v - upper - 0.0004) / 0.0013) * 0.9);
    tint.setXYZW(i, c.r * light, c.g * light, c.b * light, 0.28 + 0.46 * ball);
  }
  g.setAttribute('color', tint);
  g.computeVertexNormals();
  return new THREE.Mesh(g, flesh());
}

// One curved reflection behind the brass lip. A lamp burns off to the
// left and two narrow seams of silver cross the far edge of the glass.
function reflection() {
  const g = new THREE.CylinderGeometry(0.152, 0.152, 0.052, 112, 16, true, -0.65, 1.3);
  const p = g.attributes.position;
  const tint = new THREE.Float32BufferAttribute(new Float32Array(p.count * 4), 4);
  const bell = (x: number) => Math.exp(-x * x);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 0.026;
    const a = Math.atan2(p.getX(i), p.getZ(i));
    const lamp = bell((a + 0.435 - 0.021 * y) / 0.045) * bell((y - 0.05) / 0.6);
    const u = a - 0.09 * y;
    const silver = (bell((u - 0.35) / 0.052) + 0.47 * bell((u - 0.45) / 0.013)) * (0.7 + 0.3 * y);
    const shade = THREE.MathUtils.smoothstep(y, 0.15, 0.99);
    tint.setXYZW(i, 0.02 + 2.9 * lamp + 0.47 * silver, 0.02 + 1.1 * lamp + 0.63 * silver,
      0.04 + 0.19 * lamp + 1.12 * silver, 0.05 + 0.33 * shade + 0.42 * lamp + 0.25 * silver);
  }
  g.setAttribute('color', tint);
  const shine = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
  shine.position.y = 0.026;
  shine.renderOrder = 1;
  return shine;
}

export function visor() {
  const mask = new THREE.Group();
  const pieces = [
    painted(new THREE.SphereGeometry(0.153, 32, 12, 0, Math.PI * 2, 0, turn), IRON, 0.54, at(0, 0.064, 0)),
    painted(new THREE.CylinderGeometry(0.153, 0.161, 0.022, 32), BRASS, 0.8, at(0, 0.061, 0)),
    painted(new THREE.CylinderGeometry(0.151, 0.114, 0.143, 32), IRON, 0.52, at(0, -0.075, 0)),
    painted(new THREE.CylinderGeometry(0.154, 0.152, 0.012, 32), BRASS, 0.77, at(0, -0.004, 0)),
    painted(new THREE.ConeGeometry(0.067, 0.186, 5), 0xb39454, 0.56, at(0, -0.068, 0.174, turn + 0.22)),
    painted(new THREE.CylinderGeometry(0.154, 0.154, 0.006, 40, 1, true, -0.75, 1.5), 0x19131a, 0.24, at(0, 0.049, 0)),
    painted(new THREE.CylinderGeometry(0.154, 0.154, 0.004, 40, 1, true, -0.75, 1.5), 0x19131a, 0.24, at(0, 0.003, 0)),
  ];
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.16;
    pieces.push(painted(new THREE.SphereGeometry(0.0046, 12, 7), 0xffcf75, 0.82, at(0.158 * Math.sin(a), 0.061, 0.158 * Math.cos(a))));
  }
  for (const s of [-1, 1]) {
    pieces.push(painted(new THREE.CylinderGeometry(0.053, 0.053, 0.064, 18), BRASS, 0.72, at(0.133 * s, 0.02, 0.009, 0, 0, turn)));
    pieces.push(painted(new THREE.BoxGeometry(0.036, 0.073, 0.057), IRON, 0.5, at(0.101 * s, 0.022, 0.098, 0, 0.73 * s)));
    for (let i = 0; i < 4; i++) pieces.push(painted(new THREE.BoxGeometry(0.005, 0.047, 0.015), 0x161212, 0.15, at(s * (0.057 + i * 0.009), -0.061, 0.127 - i * 0.005, -0.25, s * 0.57)));
  }
  const pane = new THREE.Mesh(new THREE.CylinderGeometry(0.151, 0.151, 0.061, 24, 1, true, -0.72, 1.44), glass(0x99b8ae, 0.74));
  pane.position.y = 0.026;
  const shine = reflection(), brow = behindGlass();
  mask.add(forge(metal(), pieces), pane, shine, brow);
  return { mask, shine, brow };
}

export function boiler(): THREE.Mesh {
  const p = [painted(new THREE.CylinderGeometry(0.173, 0.173, 0.16, 24), IRON, 0.67, at(0, 0, 0, turn))];
  for (const s of [-1, 1]) {
    p.push(pipe([[0.12 * s, -0.03, 0.04], [0.24 * s, 0.08, 0.009], [0.23 * s, 0.32, -0.18], [0.21 * s, 0.33, -0.48]], 0.033, BRASS, 0.71));
    p.push(painted(new THREE.CylinderGeometry(0.068, 0.095, 0.71, 16), IRON, 0.65, at(0.21 * s, 0.12, -0.46)));
    for (const y of [-0.16, 0.21, 0.43]) p.push(painted(new THREE.CylinderGeometry(0.092, 0.092, 0.036, 16), BRASS, 0.81, at(0.21 * s, y, -0.46)));
  }
  for (const r of [0.113, 0.166]) p.push(painted(new THREE.TorusGeometry(r, 0.011, 6, 26), BRASS, 0.72, at(0, 0, 0.08)));
  for (let i = 0; i < 5; i++) p.push(painted(new THREE.BoxGeometry(0.163, 0.012, 0.012), BRASS, 0.64, at(0, (i - 2) * 0.035, 0.08)));
  return forge(metal(), p);
}
