import * as THREE from 'three';
import { Gfx } from './render/gfx';
import { createSky } from './render/sky';
import { Terrain, createFarGround } from './world/terrain';
import { APRON, ZONE } from './world/layout';

async function boot() {
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const gfx = new Gfx(canvas);
  const terrain = new Terrain();
  await terrain.load();
  gfx.scene.add(terrain.group);
  gfx.scene.add(createFarGround(-APRON, ZONE + APRON));
  gfx.scene.add(createSky());

  // --- debug fly camera (replaced by the player rig once the game is in)
  const q = new URLSearchParams(location.search);
  const cam = (q.get('cam') ?? '236,256,40,200,-8').split(',').map(Number);
  const state = { x: cam[0]!, y: cam[1]!, z: cam[2]!, yaw: cam[3]!, pitch: cam[4]!, fov: Number(q.get('fov') ?? 60) };
  const keys = new Set<string>();
  addEventListener('keydown', (e) => keys.add(e.code));
  addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('pointermove', (e) => {
    if (e.buttons) {
      state.yaw -= e.movementX * 0.25;
      state.pitch = Math.max(-89, Math.min(89, state.pitch - e.movementY * 0.25));
    }
  });
  addEventListener('resize', () => gfx.resize());

  const dbg = { gfx, terrain, state, THREE, frames: 0, ms: 0 };
  (window as any).__bc = dbg;

  let last = performance.now();
  const fwd = new THREE.Vector3();
  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const yaw = (state.yaw * Math.PI) / 180;
    const pitch = (state.pitch * Math.PI) / 180;
    fwd.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const sp = (keys.has('ShiftLeft') ? 120 : 30) * dt;
    if (keys.has('KeyW')) { state.x += fwd.x * sp; state.y += fwd.y * sp; state.z += fwd.z * sp; }
    if (keys.has('KeyS')) { state.x -= fwd.x * sp; state.y -= fwd.y * sp; state.z -= fwd.z * sp; }
    if (keys.has('KeyA')) { state.x += fwd.z * sp; state.z -= fwd.x * sp; }
    if (keys.has('KeyD')) { state.x -= fwd.z * sp; state.z += fwd.x * sp; }
    gfx.camera.fov = state.fov;
    gfx.camera.updateProjectionMatrix();
    gfx.camera.position.set(state.x, state.y, state.z);
    gfx.camera.lookAt(state.x + fwd.x, state.y + fwd.y, state.z + fwd.z);
    gfx.shadowFocus.copy(gfx.camera.position).addScaledVector(fwd, 20);
    terrain.cull(gfx.camera.position);
    const t0 = performance.now();
    gfx.render(dt, now / 1000);
    dbg.ms = dbg.ms * 0.95 + (performance.now() - t0) * 0.05;
    dbg.frames++;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot().catch((e) => {
  console.error(e);
  document.body.insertAdjacentHTML('beforeend', `<pre style="color:#f88;position:fixed;top:0;left:0;z-index:99">${String(e?.stack ?? e)}</pre>`);
});
