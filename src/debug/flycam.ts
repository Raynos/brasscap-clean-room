import * as THREE from 'three';
import { Gfx } from '../render/gfx';
import { createSky } from '../render/sky';
import { Terrain, createFarGround } from '../world/terrain';
import { APRON, ZONE } from '../world/layout';
import { B, buildHumanoid } from '../chars/humanoid';
import { riderPost } from '../game/horse-logic';
import { lookFor, lookForEnemy } from '../chars/looks';
import { getEnemy } from '../game/data/enemies';
import { HumanAnim, type Carry } from '../chars/humanAnim';
import { castsDynamic } from '../render/shadows';
import { buildWeapon, stowOnBack } from '../chars/weapons';
import type { WeaponClass } from '../game/defs';
import { buildCreature, type Creature, type CreatureAct } from '../chars/creatures';
import { STEED, Steed } from '../chars/steed';
import { forwardSeat } from '../chars/gait';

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

  // --- debug line-up: ?show=drifter,tin_bruiser (a look key, or an enemy id for its rank marks).
  // turn, speed, carry, weapon, anim, at, aim, guns and stow take one value for all or a list, one per body
  // ('-' = none); spin turns everybody on the spot, rad/s.
  const show = q.get('show');
  const lineup: { h: ReturnType<typeof buildHumanoid>; anim: HumanAnim; clip: string | null; at: number }[] = [];
  const per = (name: string, i: number, def: string): string => {
    const v = (q.get(name) ?? def).split(',');
    return v[i % v.length] ?? def;
  };
  const spin = Number(q.get('spin') ?? 0);
  if (show) {
    const keys = show.split(',');
    const yaw0 = (state.yaw * Math.PI) / 180;
    const f = new THREE.Vector3(Math.sin(yaw0), 0, Math.cos(yaw0));
    const r = new THREE.Vector3(f.z, 0, -f.x);
    const dist = Number(q.get('dist') ?? 4.2);
    keys.forEach((k, i) => {
      const foe = getEnemy(k);
      const h = buildHumanoid(foe ? lookForEnemy(foe) : lookFor(k), i + 1);
      const off = (i - (keys.length - 1) / 2) * Number(q.get('gap') ?? 0.85);
      const x = state.x + f.x * dist + r.x * off;
      const z = state.z + f.z * dist + r.z * off;
      h.root.position.set(x, terrain.heightAt(x, z), z);
      h.root.rotation.y = yaw0 + Math.PI + Number(per('turn', i, '0.5'));
      castsDynamic(h.root);
      gfx.scene.add(h.root);
      const anim = new HumanAnim(h);
      anim.speed = Number(per('speed', i, '0'));
      anim.carry = per('carry', i, 'none') as Carry;
      anim.aim = Number(per('aim', i, '0'));
      const guns = per('guns', i, '');
      if (guns) anim.gunsOut = Number(guns) as 0 | 1 | 2;
      const stow = per('stow', i, '-');
      if (stow !== '-') stowOnBack(h, stow as WeaponClass);
      if (q.get('air')) {
        anim.grounded = false;
        anim.vy = Number(q.get('air'));
      }
      const wk = per('weapon', i, '-');
      if (wk !== '-') {
        const wm = buildWeapon(wk as WeaponClass);
        h.sockets.handR.add(wm.mesh);
        anim.weapon = wm;
        anim.aimPitch = Number(q.get('pitch') ?? 0);
      }
      const clipName = per('anim', i, '-');
      const clip = clipName === '-' ? null : clipName;
      if (clip) anim.play(clip, { speed: 0.0001 });
      lineup.push({ h, anim, clip, at: Number(per('at', i, '0.5')) });
    });
    state.y = terrain.heightAt(state.x, state.z) + Number(q.get('eye') ?? 1.5);
  }

  // --- creature line-up: ?crit=coyote,cougar&cspeed=4&cact=bite&cat=0.4 (a creature key or an enemy id;
  // turn, alt, scale and cspeed take lists like the people above; scale=def is the enemy's own size).
  // cturn is a yaw rate, cair=1 puts them in the air. Horses also take cphase (pin the stride at 0..1, for
  // strips of a gait), clook=yaw:pitch, cbrake=0..1, and ride=drifter (a look key, in the saddle; the people
  // params carry, weapon, aim and pitch then dress and pose the rider).
  const crits: Creature[] = [];
  const riders: { steed: Steed; h: ReturnType<typeof buildHumanoid>; anim: HumanAnim }[] = [];
  const crit = q.get('crit');
  if (crit) {
    const ks = crit.split(',');
    const yaw0 = (state.yaw * Math.PI) / 180;
    const f = new THREE.Vector3(Math.sin(yaw0), 0, Math.cos(yaw0));
    const r = new THREE.Vector3(f.z, 0, -f.x);
    const dist = Number(q.get('dist') ?? 4.2);
    ks.forEach((k, i) => {
      const foe = getEnemy(k);
      const c = buildCreature(k, i + 1) ?? (foe ? buildCreature(foe.look, i + 1) : null);
      if (!c) return;
      const off = (i - (ks.length - 1) / 2) * Number(q.get('gap') ?? 1.6);
      const x = state.x + f.x * dist + r.x * off;
      const z = state.z + f.z * dist + r.z * off;
      c.root.position.set(x, terrain.heightAt(x, z) + Number(per('alt', i, '0')), z);
      c.root.rotation.y = yaw0 + Math.PI + Number(per('turn', i, '0.9'));
      const sc = per('scale', i, '1');
      c.root.scale.setScalar(sc === 'def' ? (foe?.scale ?? 1) : Number(sc));
      c.speed = Number(per('cspeed', i, '0'));
      c.turn = Number(per('cturn', i, '0'));
      c.airborne = per('cair', i, '0') === '1';
      c.sunk = 0;
      castsDynamic(c.root);
      gfx.scene.add(c.root);
      crits.push(c);
      if (c instanceof Steed) {
        const [ly, lp] = per('clook', i, '0:0').split(':').map(Number);
        c.lookYaw = ly ?? 0;
        c.lookPitch = lp ?? 0;
        c.brake = Number(per('cbrake', i, '0'));
        const who = per('ride', i, '-');
        if (who !== '-' && c.seat) {
          const h = buildHumanoid(lookFor(who), i + 1);
          const anim = new HumanAnim(h);
          anim.carry = per('carry', i, 'none') as Carry;
          anim.aim = Number(per('aim', i, '0'));
          anim.aimPitch = Number(q.get('pitch') ?? 0);
          const wk = per('weapon', i, '-');
          if (wk !== '-') {
            const wm = buildWeapon(wk as WeaponClass);
            h.sockets.handR.add(wm.mesh);
            anim.weapon = wm;
          }
          const stow = per('stow', i, '-');
          if (stow !== '-') stowOnBack(h, stow as WeaponClass);
          anim.seated = 1;
          anim.stirrup = new THREE.Vector3(...STEED.ankle);
          anim.play('ride', { exclusive: false });
          h.root.scale.setScalar(c.root.scale.x);
          castsDynamic(h.root);
          gfx.scene.add(h.root);
          riders.push({ steed: c, h, anim });
        }
      }
    });
    state.y = terrain.heightAt(state.x, state.z) + Number(q.get('eye') ?? 1.5);
  }
  const cact = q.get('cact') as CreatureAct | null;
  const cat = Number(q.get('cat') ?? 0.5);
  let cactT = 0;

  const dbg = { gfx, terrain, state, THREE, frames: 0, ms: 0, lineup, crits };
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
    for (const l of lineup) {
      if (spin) l.h.root.rotation.y += spin * dt;
      if (l.clip) l.anim.scrub(l.clip, l.at);
      l.anim.update(dt);
    }
    crits.forEach((c, i) => {
      if (cact && cactT === 0) c.act(cact, 0.5, 0.5);
      const ph = per('cphase', i, '-');
      if (ph !== '-' && c instanceof Steed) c.stride = Math.floor(c.stride) + Number(ph);
      // hold the one-shot at the asked-for moment
      c.update(cact && cactT + dt > cat ? 0.0001 : dt);
    });
    for (const rd of riders) {
      // as the game seats the drifter: hips on the seat, square to the horse, posting with her stride
      const { steed, h, anim } = rd;
      steed.root.updateMatrixWorld(true);
      steed.seat!.getWorldPosition(h.root.position);
      h.root.position.y -= STEED.seatDrop * steed.root.scale.x;
      h.root.rotation.y = steed.root.rotation.y;
      anim.post = riderPost(steed.speed, (steed.stride - 0.22) * Math.PI * 2);
      anim.forward = forwardSeat(steed.speed) * (1 - steed.sliding) - 0.7 * steed.sliding + 0.7 * steed.rearing;
      anim.reinGive = steed.reinGive;
      anim.reins = 1;
      anim.update(dt);
      steed.reinTo(h.rig.bones[B.handL]!, h.root, anim.reinHold);
    }
    if (cact) cactT += dt;
    if (q.get('cdead') && dbg.frames === 2) for (const c of crits) c.die();
    const t0 = performance.now();
    gfx.render(dt, now / 1000);
    dbg.ms = dbg.ms * 0.95 + (performance.now() - t0) * 0.05;
    dbg.frames++;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

export const ready = boot().catch((e) => {
  console.error(e);
  document.body.insertAdjacentHTML('beforeend', `<pre style="color:#f88;position:fixed;top:0;left:0;z-index:99">${String(e?.stack ?? e)}</pre>`);
});
