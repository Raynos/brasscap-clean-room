import './stub.ts';
import * as THREE from 'three';
const R = new URL('../../../src/', import.meta.url).pathname;
let bw: any;
for (const f of ['chars/weapons.ts', 'chars/weapon.ts', 'game/weapons.ts', 'chars/arms.ts']) { try { const m: any = await import(R + f); if (m.buildWeapon) { bw = m.buildWeapon; break; } } catch (e) { /* next */ } }
const VM: any = {
  revolvers: { hip: [0.3, -0.21, -0.62, 0.17, 0.3, -0.1], ads: [0.1, -0.15, -0.6, 0.03, 0.1, -0.14] },
  lever: { hip: [0.16, -0.19, -0.56, 0.02, 0.06, -0.05], ads: [0.085, -0.135, -0.5, 0.02, 0.07, -0.1] },
  coachgun: { hip: [0.16, -0.2, -0.56, 0.02, 0.07, -0.06], ads: [0.085, -0.135, -0.5, 0.02, 0.07, -0.1] },
  buffalo: { hip: [0.16, -0.19, -0.56, 0.02, 0.06, -0.05], ads: [0.085, -0.135, -0.5, 0.02, 0.07, -0.1] },
};
const screens = [['portrait 402x874', 402, 874, 76], ['landscape 874x402', 874, 402, 56], ['desktop 1440x900', 1440, 900, +(process.argv[2] ?? 60)]] as const;
for (const [n, W, H, fov] of screens) for (const cls of Object.keys(VM)) for (const st of ['hip', 'ads']) {
  const w = bw(cls);
  const p = VM[cls][st], hip = VM[cls].hip;
  const tanY = Math.tan((fov * Math.PI) / 360), asp = W / H;
  const halfW = tanY * asp * -hip[2], halfH = tanY * -hip[2];
  const x = st === 'hip' ? Math.min(hip[0], halfW * 0.62) : p[0], y = st === 'hip' ? -Math.min(-hip[1], halfH * 0.44) : p[1];
  const root = new THREE.Group(); root.scale.setScalar(0.22);
  const g = new THREE.Group(); g.position.set(x, y, p[2]); g.rotation.set(p[3], p[4], p[5]);
  const turn = new THREE.Group(); turn.rotation.y = Math.PI; turn.add(w.mesh); g.add(turn); root.add(g); root.updateMatrixWorld(true);
  const tip = w.tip.clone().applyMatrix4(w.mesh.matrixWorld);
  const back = w.tip.clone().add(new THREE.Vector3(0, 0, -0.2)).applyMatrix4(w.mesh.matrixWorld);
  const dir = tip.clone().sub(back).normalize();
  const px = (v: THREE.Vector3) => [(v.x / -v.z / (tanY * asp)) * W / 2, (v.y / -v.z / tanY) * H / 2];
  const t = px(tip), b = px(back);
  // where the barrel's own line, seen on the glass, passes the aim mark
  const dx = t[0] - b[0], dy = t[1] - b[1], L = Math.hypot(dx, dy) || 1;
  const miss = Math.abs(t[0] * dy - t[1] * dx) / L;
  const at = (m: number) => { const k = (m + tip.z) / -dir.z; const q = tip.clone().addScaledVector(dir, k); return q; };
  const q = at(10);
  console.log(`${n} ${cls} ${st}: barrel off the aim line ${(Math.acos(-dir.z) * 180 / Math.PI).toFixed(1)} deg; muzzle at ${t.map((v) => v.toFixed(0))} px; on the glass its line passes ${miss.toFixed(0)} px from the mark; 10 m out it points ${q.x.toFixed(1)} m sideways ${q.y.toFixed(1)} m up`);
}
