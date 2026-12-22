// The real camera behind the real drifter, walked through camps: how much of the picture is within 1 m of the lens?
import './stub.ts';
import * as THREE from 'three';
const R = new URL('../../../src/', import.meta.url).pathname;
const { input } = await import(R + 'input/index.ts');
const { headlessWorld } = await import(R + 'world/headless.node.ts');
const { Physics } = await import(R + 'physics/physics.ts');
const { buildWorld } = await import(R + 'world/world.ts');
const { Player } = await import(R + 'game/player.ts');
const camMod: any = await import(R + 'game/camera.ts');
const CamCls = Object.values(camMod).find((v: any) => typeof v === 'function' && v.prototype?.baseFov) as any;
const w = await headlessWorld();
const warn = console.warn; console.warn = () => {};
const world: any = buildWorld({ heightAt: w.heightAt, setRoadMask() {}, skyAt: () => 1 } as any, await Physics.create(), () => {});
console.warn = warn;
const group: THREE.Object3D = world.group ?? world.root ?? world.scene ?? world;
group.updateMatrixWorld?.(true);
const ph = w.physics;
const DT = 1 / 60;
// triangles of everything built that is not a plant, near a place
function near(cx: number, cz: number, r: number): Float32Array {
  const out: number[] = [];
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const im = new THREE.Matrix4();
  group.traverse((o: any) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    if (/kind:(grass|sage|bunch|yucca|agave|reeds|stones|willow|cactus|cholla|ocotillo|tumble|juniper|mesquite|scrub|creosote)/.test(o.name) || o.material?.transparent) return;
    const pos = o.geometry.attributes.position, ix = o.geometry.index;
    const n = ix ? ix.count : pos.count;
    const count = o.isInstancedMesh ? o.count : 1;
    for (let c = 0; c < count; c++) {
      const M = o.isInstancedMesh ? (o.getMatrixAt(c, im), im.clone().premultiply(o.matrixWorld)) : o.matrixWorld;
      if (o.isInstancedMesh && Math.hypot(M.elements[12] - cx, M.elements[14] - cz) > r + 8) continue;
      for (let i = 0; i < n; i += 3) {
        const a = ix ? ix.getX(i) : i;
        v[0].fromBufferAttribute(pos, a).applyMatrix4(M);
        if (Math.abs(v[0].x - cx) > r || Math.abs(v[0].z - cz) > r) continue;
        v[1].fromBufferAttribute(pos, ix ? ix.getX(i + 1) : i + 1).applyMatrix4(M);
        v[2].fromBufferAttribute(pos, ix ? ix.getX(i + 2) : i + 2).applyMatrix4(M);
        for (const q of v) out.push(q.x, q.y, q.z);
      }
    }
  });
  return new Float32Array(out);
}
const PLACES: [string, number, number, number][] = [['basin_camp (tents)', 354, 276, 9], ["Rosa's camp", 330, 292, 9], ['Halt camps', 262, 272, 14], ['camp at 397,190', 397, 193, 10], ['camp at 126,372', 126, 372, 10], ['Brasscap main street', 228, 84, 14]];
for (const [asp, nm] of [[1440 / 900, 'desktop'], [402 / 874, 'phone portrait']] as const) for (const [name, cx, cz, rad] of PLACES) {
  const T = near(cx, cz, rad + 12);
  const cam3 = new THREE.PerspectiveCamera(60, asp, 0.05, 500);
  const pl = new Player(ph, new THREE.Scene());
  const cam = new CamCls(cam3, ph);
  let n = 0, big = 0, half = 0, inside = 0, minD = 9, hid = 0, worst = 0, back = 0;
  const near1: number[] = [];
  for (let leg = 0; leg < 16; leg++) {
    // straight legs through the place, sixteen headings
    const a = (leg * Math.PI) / 8 + 0.2, off = ((leg * 7) % 5 - 2) * rad * 0.22;
    const sx = cx - Math.sin(a) * rad + Math.cos(a) * off, sz = cz - Math.cos(a) * rad - Math.sin(a) * off;
    ph.ensureTerrain({ x: sx, y: 20, z: sz }); ph.ensureTerrain({ x: sx, y: w.heightAt(sx, sz), z: sz });
    const top = ph.groundY(sx, 26, sz, 20); const y = name.startsWith('Brasscap') || top < -1e6 ? w.heightAt(sx, sz) : Math.min(top, 40);
    if (!(y > -1e6)) continue;
    pl.teleport(sx, y + 0.1, sz, a, false); pl.vel.set(0, 0, 0); pl.mode = 'move';
    cam.yaw = a; cam.pitch = -0.12;
    for (let i = 0; i < 30; i++) { input.beginFrame(DT); pl.update(DT, a); ph.step(); cam.update(DT, pl); input.endFrame(); }
    input.inject.move(0, 1);
    for (let f = 0; f < Math.ceil((2 * rad) / 5.4 * 60); f++) {
      // the thumb looks slowly about as they run
      cam.yaw = a + Math.sin(f / 50) * 0.9;
      input.beginFrame(DT); pl.update(DT, cam.yaw); ph.step(); cam.update(DT, pl); input.endFrame();
      if (f % 10) continue;
      cam3.fov = cam.baseFov(); cam3.updateProjectionMatrix(); cam3.updateMatrixWorld(true);
      const e = cam3.position;
      // near triangles only
      const L: number[] = [];
      const lim = 1.0;
      for (let i = 0; i < T.length; i += 9) {
        const x0 = Math.min(T[i], T[i + 3], T[i + 6]), x1 = Math.max(T[i], T[i + 3], T[i + 6]); if (x0 > e.x + lim || x1 < e.x - lim) continue;
        const z0 = Math.min(T[i + 2], T[i + 5], T[i + 8]), z1 = Math.max(T[i + 2], T[i + 5], T[i + 8]); if (z0 > e.z + lim || z1 < e.z - lim) continue;
        const y0 = Math.min(T[i + 1], T[i + 4], T[i + 7]), y1 = Math.max(T[i + 1], T[i + 4], T[i + 7]); if (y0 > e.y + lim || y1 < e.y - lim) continue;
        L.push(i);
      }
      let hit = 0, tot = 0, dmin = 9;
      const ray = new THREE.Ray(e.clone(), new THREE.Vector3()); const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), H = new THREE.Vector3();
      for (let iy = 0; iy < 12; iy++) for (let ix = 0; ix < 12; ix++) {
        tot++;
        ray.direction.set(((ix + 0.5) / 12) * 2 - 1, ((iy + 0.5) / 12) * 2 - 1, 0.5).unproject(cam3).sub(e).normalize();
        let d = 9;
        for (const i of L) { A.fromArray(T, i); B.fromArray(T, i + 3); C.fromArray(T, i + 6); if (ray.intersectTriangle(A, B, C, false, H)) d = Math.min(d, H.distanceTo(e)); }
        if (d < lim) hit++;
        dmin = Math.min(dmin, d);
      }
      // can the lens see the drifter's chest past what is built?
      const to = pl.pos.clone().setY(pl.pos.y + 1.1).sub(e); const D = to.length(); ray.direction.copy(to.normalize());
      let blocked = false;
      for (let i = 0; i < T.length && !blocked; i += 9) { if (Math.min(T[i], T[i + 3], T[i + 6]) > Math.max(e.x, pl.pos.x) || Math.max(T[i], T[i + 3], T[i + 6]) < Math.min(e.x, pl.pos.x) || Math.min(T[i + 2], T[i + 5], T[i + 8]) > Math.max(e.z, pl.pos.z) || Math.max(T[i + 2], T[i + 5], T[i + 8]) < Math.min(e.z, pl.pos.z)) continue; A.fromArray(T, i); B.fromArray(T, i + 3); C.fromArray(T, i + 6); const h = ray.intersectTriangle(A, B, C, false, H); if (h && H.distanceTo(e) < D - 0.35) blocked = true; }
      n++; if (hit / tot > 0.1) big++; if (hit / tot > 0.33) half++; if (dmin < 0.3) inside++; if (blocked) hid++; minD = Math.min(minD, dmin); worst = Math.max(worst, hit / tot);
      if (cam.curBoom < 1.2) back++;
    }
    input.inject.move(0, 0);
  }
  const pc = (v: number) => ((v / Math.max(1, n)) * 100).toFixed(0) + '%';
  console.log(`${nm} ${name}: ${n} frames, ${T.length / 9} tris; >10% of the picture nearer than 1 m ${pc(big)}, >33% ${pc(half)}, worst ${(worst * 100).toFixed(0)}%; a surface nearer than 0.3 m ${pc(inside)} (min ${minD.toFixed(2)}); drifter hidden ${pc(hid)}; arm under 1.2 m ${pc(back)}`);
}
process.exit(0);
