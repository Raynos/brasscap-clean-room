// The people page: V3's heads and bodies standing in the real game, for judging.
//   ?people=larkin-h            who (a name under public/people; several with commas stand side by side)
//   &light=sun | lamp           the low sun on Main Street, or a lamp under a roof
//   &dist=talk | 14 | full | 2.4 how far the camera stands (metres, or a name)
//   &turn=20                    degrees the person is turned from the camera
//   &mood=wry &say=1            a feeling; the spoken line, again and again
//   &level=near|mid|far         hold one level of detail
//   &walk=1.4 &clip=bow         walking (metres a second), or a clip of today's game (&seat=1 in the saddle, &air=1 falling)
//   &idle=1                     shifting about as they do in the street (without it they hold still and look up)
//   &draw=1                     the revolver at the hip; drawn, held and put back, again and again (without it the gun is only worn)
//   &spot=x,z &from=degrees     stand somewhere else, seen from somewhere else
//   &fill=0                     without the game's own light on a speaker's face
// window.__people lets a script step time by hand (see tools/look/folk.sh).
import * as THREE from 'three';
import { HumanAnim } from '../chars/humanAnim';
import { MOODS, type Line } from '../chars/folk/face';
import { makeFolk, type Folk, type Level } from '../chars/folk/folk';
import { lights } from '../render/lit';
import { castsDynamic } from '../render/shadows';
import { buildWeapon } from '../chars/weapons';
import { B } from '../chars/skeleton';
import { BodyDraw } from '../game/body-draw';
import { BACK, DRAW } from '../game/hands-logic';
import { SPOTS } from './people-spots';
import { DRIFTERS } from '../story/drifters';

const OFF = new THREE.Vector3(0.3, 0.02, 0.05);
const DEG = Math.PI / 180;
/** seconds a drawn gun stays on its target */
const HOLD = 0.6;
const FAR: Record<string, number> = { talk: 0.95, full: 3.6 };

export interface PeoplePage {
  folks: Folk[];
  anims: HumanAnim[];
  /** stop the clock; `step` then moves everything on by dt and draws */
  frozen: boolean;
  step(dt: number): void;
  say(): void;
  ready: boolean;
}

export async function people(): Promise<PeoplePage> {
  const q = new URLSearchParams(location.search);
  const g = (window as any).__bc.game;
  const spot = { ...SPOTS[q.get('light') === 'lamp' ? 'lamp' : 'sun']! };
  if (q.get('spot')) {
    const p = q.get('spot')!.split(',').map(Number);
    spot.x = p[0]!;
    spot.z = p[1]!;
    spot.y = p[2];
  }
  if (q.get('from')) spot.from = Number(q.get('from'));
  if (spot.y !== undefined) {
    const hit = g.physics.raycast(new THREE.Vector3(spot.x, spot.y, spot.z), new THREE.Vector3(0, -1, 0), 8);
    if (hit) spot.y = hit.point.y;
  }
  const at = q.get('dist') ?? 'talk';
  const dist = FAR[at] ?? Number(at);
  const tier = g.gfx.tier?.name ?? g.gfx.tierName ?? (q.get('tier') || 'desktop');
  const ids = q.get('people')!.split(',');
  const a = spot.from * DEG;
  // the camera stands along `from`; the person looks back at it
  const toCam = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
  const side = new THREE.Vector3(toCam.z, 0, -toCam.x);
  const folks: Folk[] = [];
  const anims: HumanAnim[] = [];
  const draws: { body: BodyDraw; gun: ReturnType<typeof buildWeapon> }[] = [];
  let clock = -0.5; // seconds into the draw
  const line: Record<string, Line> = {};
  for (const [i, id] of ids.entries()) {
    const f = await makeFolk(id, { tier, seed: i + 3, renderer: g.gfx.renderer });
    const off = (i - (ids.length - 1) / 2) * Number(q.get('gap') ?? 0.8);
    const x = spot.x + side.x * off;
    const z = spot.z + side.z * off;
    f.root.position.set(x, spot.y ?? g.terrain.heightAt(x, z), z);
    f.root.rotation.y = a + Number(q.get('turn') ?? 0) * DEG;
    f.pin = q.get('level') as Level | null;
    // (&worn=hat_vaquero,coat_serape,boots_vaquera: the ids of what they have on)
    if (q.get('worn')) await f.dress(Object.fromEntries(q.get('worn')!.split(',').map((id) => [id.split('_')[0]!, id])));
    Object.assign(f.face.mood, MOODS[q.get('mood') ?? 'plain'] ?? {});
    g.gfx.scene.add(f.root);
    const anim = new HumanAnim(f);
    anim.seed = i * 7.3;
    anim.speed = Number(q.get('walk') ?? 0);
    anim.still = !q.has('idle'); // (else they look at their hands, and no face is seen)
    const clip = q.get('clip');
    if (clip) anim.play(clip);
    if (DRIFTERS.some(d => d.body === id)) anim.loose = 1;
    if (q.has('seat')) anim.seated = 1;
    if (q.has('air')) {
      anim.grounded = false;
      anim.vy = -11;
    }
    if (q.has('draw')) {
      const gun = buildWeapon('revolvers');
      gun.mesh.userData.kept = true; // the same pistol is drawn again
      castsDynamic(gun.mesh);
      draws.push({ body: new BodyDraw(f, anim), gun });
    }
    folks.push(f);
    anims.push(anim);
    const voice = (f.file.info as { voice?: string }).voice;
    if (voice && !line[id]) line[id] = (await (await fetch(`${import.meta.env.BASE_URL}people/voice/${voice}.json`)).json()) as Line;
  }
  // the page's own lamp, for a place that has none
  if (q.get('lamp')) {
    const [lx, ly, lz, r] = q.get('lamp')!.split(',').map(Number);
    lights.add(new THREE.Vector3(spot.x + lx!, folks[0]!.root.position.y + ly!, spot.z + lz!), 0xffb468, r ?? 7, { intensity: 1.2 });
  }
  // the drifter waits out of sight behind the camera (the sun's shadows are kept sharpest about them)
  const behind = toCam.clone().multiplyScalar(Math.min(6, dist + 1.5));
  g.player.teleport(spot.x + behind.x, (spot.y ?? g.terrain.heightAt(spot.x, spot.z)) + 0.3, spot.z + behind.z, 0);
  const ui = document.getElementById('ui');
  if (ui) ui.style.display = 'none';
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const hand = q.has('hand'); // a script moves the clock
  const page: PeoplePage = {
    folks,
    anims,
    frozen: hand,
    ready: false,
    say: () => folks.forEach((f, i) => line[ids[i]!] && f.face.say(line[ids[i]!]!)),
    step(dt) {
      clock += dt;
      if (clock > (DRAW.end + BACK.end - BACK.from) / 60 + HOLD + 0.6) clock = -0.4;
      for (const { body, gun } of draws) {
        if (clock <= 0) continue;
        if (clock < DRAW.end / 60 + HOLD) body.at(gun, Math.min(DRAW.end, clock * 60));
        else if (body.state === 'hold') body.away(gun, () => gun.mesh.removeFromParent());
      }
      folks.forEach((f, i) => {
        const anim = anims[i]!;
        if (anim.speed) {
          const w = f.root.rotation.y;
          f.root.position.x += Math.sin(w) * anim.speed * dt;
          f.root.position.z += Math.cos(w) * anim.speed * dt;
          f.root.position.y = spot.y ?? g.terrain.heightAt(f.root.position.x, f.root.position.z);
        }
        anim.update(dt);
        f.root.updateMatrixWorld(true);
      });
      // the camera: at a talker's eye line, or far enough back for the whole of them
      const lead = folks[Math.floor((folks.length - 1) / 2)]!;
      if (folks.length % 2) lead.eyes(eye);
      else eye.set(spot.x, lead.eyes(eye).y, spot.z);
      const whole = dist > 2.2;
      const cam = g.gfx.camera;
      const fov = Number(q.get('fov') ?? (whole ? (dist > 8 ? 32 : 40) : 32));
      look.copy(eye);
      if (whole && dist < 8) look.y -= 0.78;
      else if (!whole) look.y -= 0.03;
      const cx = look.x + toCam.x * dist;
      const cz = look.z + toCam.z * dist;
      const cy = look.y + (whole ? 0.25 : 0.0) + Number(q.get('up') ?? 0);
      g.fly = [cx, cy, cz, Math.atan2(look.x - cx, look.z - cz) / DEG, Math.atan2(look.y - cy, Math.hypot(look.x - cx, look.z - cz)) / DEG, fov];
      cam.position.set(cx, cy, cz);
      g.player.human.root.visible = false;
      // (the hat held out to one side, to look at what is under it)
      if (q.get('hat') === 'off') for (const f of folks) f.rig.bones[B.hat]!.position.copy(f.rig.rest[B.hat]!).add(OFF);
      for (const f of folks) f.update(dt, cam, q.get('gaze') === '0' ? null : cam.position);
    },
  };
  if (q.get('say') && !hand) {
    const again = () => page.say();
    setInterval(again, 5200);
    again();
  }
  // a talk's close-up has the base's reflector on the face; the game would switch it off again each frame
  if (dist <= 2.2 && q.get('fill') !== '0') Object.defineProperty(g.gfx, 'portrait', { get: () => eye, set: () => undefined });
  g.systems.push({ update: (dt: number) => (page.frozen ? undefined : page.step(dt)) });
  page.step(0);
  page.ready = true;
  (window as any).__people = page;
  return page;
}

void people().catch((e) => {
  console.error(e);
  document.body.insertAdjacentHTML('beforeend', `<pre style="color:#f88;position:fixed;top:0;left:0;z-index:99">${String(e?.stack ?? e)}</pre>`);
});
