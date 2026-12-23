// A bench for one thing at a time, in the game's own light but without the
// game: ?show=<name>&az=30&el=10&d=0.4&fov=34. Shot from all round by bench.mjs.
import * as THREE from 'three';
import { installBase, newGfx } from '../../src/base/gfx';
import { lights } from '../../src/render/lit';
import { SHOW } from './bench-things';

const q = new URLSearchParams(location.search);
await installBase(document.getElementById('c') as HTMLCanvasElement);
const gfx = newGfx();
const thing = await SHOW[q.get('show') ?? 'hand-fist']!();
gfx.scene.add(thing);
const n = (k: string, d: number) => Number(q.get(k) ?? d);
const at = new THREE.Vector3(...((q.get('at') ?? '0,0,0').split(',').map(Number) as [number, number, number]));
lights.add(new THREE.Vector3(0.5, -0.1, -0.5).add(at), 0xff8a3a, 3, { intensity: n('fire', 1), priority: 9 });
lights.add(new THREE.Vector3(-0.8, 0.6, 0.8).add(at), 0x9fb0ff, 4, { intensity: n('cool', 0.35), priority: 9 });
gfx.fx.exposure = n('exp', 1);
gfx.focus.at = n('focus', 0);
gfx.focus.open = n('open', 1);
let t = 0;
const pose = (az: number, el: number, d: number) => {
  const a = (az * Math.PI) / 180;
  const e = (el * Math.PI) / 180;
  gfx.camera.position.set(at.x + Math.sin(a) * Math.cos(e) * d, at.y + Math.sin(e) * d, at.z + Math.cos(a) * Math.cos(e) * d);
  gfx.camera.fov = n('fov', 34);
  gfx.camera.near = 0.02;
  gfx.camera.updateProjectionMatrix();
  gfx.camera.lookAt(at);
};
pose(n('az', 30), n('el', 10), n('d', 0.5));
(window as unknown as { bench: unknown }).bench = { pose, gfx, thing, frame: 0, fx: gfx.fx };
const loop = () => {
  t += 1 / 60;
  gfx.render(1 / 60, t);
  (window as unknown as { bench: { frame: number } }).bench.frame++;
  requestAnimationFrame(loop);
};
loop();
