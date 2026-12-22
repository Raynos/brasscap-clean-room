// The faces, outside the game: one person in one light. Drag to turn. ?who=zhen, ?light=noon, ?face=smile, ?turn=30 pick
// what is shown; ?play uses the game's smaller size, ?far the one for a figure seen whole, ?body the game's body (body.ts), ?bare leaves hair and clothes off, ?still hides the buttons.
import * as THREE from 'three/webgpu';
import { FACES, LOOKS, Person } from '../../src/faces/person';
import { dress, mesa } from './mesa';
import { Lights, RIGS } from '../../src/faces/light';

mesa();
const ask = new URLSearchParams(location.search), say = document.querySelector<HTMLElement>('#say')!, canvas = document.querySelector<HTMLCanvasElement>('#gl')!;
if (ask.has('still')) document.body.classList.add('still');
const pick = <T extends object>(from: T, key: string, or: keyof T): keyof T => { const v = ask.get(key); return v && v in from ? v as keyof T : or; };

async function open(): Promise<void> {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: !ask.has('game') });
  renderer.toneMapping = THREE.AgXToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  await renderer.init();
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(17, 1, .05, 10), lights = new Lights(renderer, scene, ask.has('play') ? 1024 : 2048);
  const now = { who: pick(LOOKS, 'who', 'ren-tao') as string, light: 'lamp' as keyof typeof RIGS, face: pick(FACES, 'face', 'rest') as string };
  now.light = pick(RIGS, 'light', LOOKS[now.who].light);
  const person = await Person.load(now.who, { size: ask.has('far') && !ask.get('far') ? 'far' : ask.has('play') ? 'play' : 'close', worn:true, bare: ask.has('bare'), clay: ask.has('clay') });
  const light = (k: keyof typeof RIGS): void => { lights.set(RIGS[k]); person.eyes.glint.value.set(RIGS[k].glint); };
  await dress(person,ask.has('far')); scene.add(person.group); light(now.light); person.set(FACES[now.face]);
  let turn = Number(ask.get('turn') ?? 0) * Math.PI / 180, nod = Number(ask.get('nod') ?? 0) * Math.PI / 180, far = Number(ask.get('far') || 1.55), roll = 0, frames = 0;
  let look = 0, before = 0; const aim = { x: 0, y: -.052, fov: 17 };
  const size = (): void => { renderer.setPixelRatio(Number(ask.get('ratio') ?? Math.min(devicePixelRatio, 2))); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; };
  size(); addEventListener('resize', size);
  const place = (): void => { person.group.rotation.set(nod, turn, 0); person.chestCloth.rotation.y=-.52*turn; camera.fov = aim.fov * (camera.aspect < .6 ? .6 / camera.aspect : 1); camera.position.set(aim.x, aim.y, far); camera.rotation.set(0, 0, -roll); camera.updateProjectionMatrix(); };
  // ?game: smoothed as the game smooths, over several frames, to see what moving hair does there
  const dark = null;
  const draw = (t: number): void => { const dt = Math.min(.1, (t - before) / 1000); before = t; if (!ask.has('still')) { person.turn(look, 0); person.step(dt); } place(); if (dark) dark.render(); else renderer.render(scene, camera); frames++; };
  renderer.setAnimationLoop(draw);
  const settle = async (n = 3): Promise<void> => { const to = frames + n; while (frames < to) await new Promise((r) => setTimeout(r, 10)); };

  let held: number | null = null;
  canvas.addEventListener('pointerdown', (e) => { held = e.pointerId; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (held === e.pointerId) { turn += e.movementX * .006; nod = Math.max(-.5, Math.min(.5, nod + e.movementY * .004)); } });
  for (const over of ['pointerup', 'pointercancel']) canvas.addEventListener(over, () => { held = null; });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); far = Math.max(.5, Math.min(3.5, far * Math.exp(e.deltaY * .001))); }, { passive: false });

  const go = (key: string, value: string): void => { ask.set(key, value); location.search = ask.toString(); };
  const button = (text: string, on: boolean, press: () => void): void => { const b = document.createElement('button'); b.textContent = text; b.ariaPressed = String(on); b.onclick = press; say.append(b); };
  const buttons = (): void => {
    say.replaceChildren();
    for (const [who, name] of [['ren-tao', 'Ren Tao'], ['zhen', 'Zhen'], ['porter', 'Porter'], ['tea-seller', 'Tea seller'], ['roofer', 'Roofer']]) button(name, who === now.who, () => go('who', who));
    for (const k of Object.keys(RIGS) as (keyof typeof RIGS)[]) button(k, k === now.light, () => { now.light = k; ask.set('light', k); light(k); buttons(); });
    for (const k of Object.keys(FACES)) button(k, k === now.face, () => { now.face = k; ask.set('face', k); person.set(FACES[k]); buttons(); });
  };
  buttons();
  addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') look = 1; else if (e.key === 'ArrowRight') look = -1; else if (e.key === 'ArrowUp') look = 0; });
  Object.assign(window, { __faces: {
    person, scene, camera, renderer, lights, settle, aim, triangles: person.triangles,
    /** for the picture-taker: one call sets everything, then waits until it has been drawn */
    show: async (o: { light?: keyof typeof RIGS; face?: string; moves?: Record<string, number>; turn?: number; nod?: number; roll?: number; far?: number; look?: [number, number]; x?: number; y?: number; fov?: number; head?: [number, number]; after?: number; /** turn the head from one side to the other in so many frames, and stop the picture in the middle of it */ spin?: [number, number, number] }) => {
      if (o.light) light(o.light); if (o.face) person.set(FACES[o.face]); if (o.moves) person.set(o.moves);
      if (o.turn !== undefined) turn = o.turn * Math.PI / 180; if (o.nod !== undefined) nod = o.nod * Math.PI / 180; if (o.roll !== undefined) roll = o.roll * Math.PI / 180; if (o.far) far = o.far;
      if (o.head) { person.turn(o.head[0] * Math.PI / 180, o.head[1] * Math.PI / 180); if (o.after === undefined) person.settle(); else for (let i = 0; i < o.after * 60; i++) person.step(1 / 60); }
      if (o.look) person.eyes.look(...o.look); aim.x = o.x ?? aim.x; aim.y = o.y ?? aim.y; aim.fov = o.fov ?? aim.fov; await settle(4);
      if (o.spin) { const [a, b, n] = o.spin; for (let i = 0; i <= n; i++) { person.turn((a + (b - a) * i / n) * Math.PI / 180, 0); person.step(1 / 60); await settle(1); } renderer.setAnimationLoop(null); }
    } } });
  await settle(4); document.body.dataset.ready = 'yes';
}
open().catch((e:Error)=>{ console.error(e); document.body.dataset.fail=e.message; });
