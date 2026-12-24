// The gangs' page: V3's foes standing in the real game, for judging (tools/people/gang.py makes them).
//   ?foes=tin_cutthroat,tin_gunhand   who, side by side (or `tin-hand`: the whole gang)
//   &dist=4.5   metres from the camera      &turn=20   degrees they are turned from it     &fov=40
//   ?foes=town  the walkers of Main Street   ?foes=nine | coach | box0 | box1   the passengers   &many=12 &first=0
//   ?foes=heads  those with a head of their own for a close look (&first=0 &many=4 &dist=1.4 &at=1.6 &up=0 &say: mouths open, a blink)
//   &spot=x,z   stand somewhere else
//   &level=mid|far   hold one level         &clip=slash_1 &walk=1.4   as on the people page  &oldbody   the old bodies, to compare
// window.__people lets a script step time by hand, as the people page does (tools/look/folk.sh takes both).
import * as THREE from 'three';
import { Foe, GANG_OF, loadGang } from '../chars/folk/foe';
import { headed, WITH_HEADS } from '../chars/folk/heads';
import { bringTown, townBody } from '../chars/folk/town';
import { HumanAnim } from '../chars/humanAnim';
import { lookFor } from '../chars/looks';
import { TOWNSFOLK_LOOKS } from '../game/rpg/townlife-logic';
import { clothes, COACH, BOXES, HELP, WAITING } from '../story/passengers';
import { NINE } from '../story/sets/nine';
import { ENEMY_BY_ID } from '../game/data/enemies';
import { buildHumanoid, type Humanoid } from '../chars/humanoid';
import { HumanBody } from '../game/mobs/body';
import { SPOTS } from './people-spots';

const DEG = Math.PI / 180;

export async function foes(): Promise<void> {
  const q = new URLSearchParams(location.search);
  const g = (window as any).__bc.game;
  const [sx, sz] = (q.get('spot') ?? '').split(',').map(Number);
  const spot = sz ? { x: sx!, z: sz, from: -22 } : SPOTS[q.get('light') === 'lamp' ? 'lamp' : 'sun']!;
  const asked = q.get('foes')!;
  const ids: string[] = Object.values(GANG_OF).includes(asked) ? Object.keys(GANG_OF).filter((k) => GANG_OF[k] === asked) : asked.split(',');
  if (!q.has('oldbody')) await Promise.all([...new Set(ids.map((k) => GANG_OF[k]))].filter((k) => !!k).map((k) => loadGang(k!)));
  const a = (q.has('from') ? Number(q.get('from')) : spot.from) * DEG;
  const toCam = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
  const side = new THREE.Vector3(toCam.z, 0, -toCam.x);
  const dist = Number(q.get('dist') ?? 4.5);
  const sets = { town: 0, nine: NINE, coach: COACH, box0: BOXES[0]!, box1: BOXES[1]!, heads: WITH_HEADS } as const;
  const crowd = asked in sets;
  if (crowd) {
    await bringTown(q.has('oldbody'));
    const first = Number(q.get('first') ?? 0);
    ids.length = 0;
    for (let i = 0; i < Number(q.get('many') ?? (asked === 'heads' ? WITH_HEADS.length : 9)); i++) ids.push(`${first + i}`);
  }
  const heads = asked === 'heads' ? await Promise.all(ids.map((k) => {
    const name = WITH_HEADS[Number(k)]!;
    return headed(name, clothes([...WAITING, ...HELP].find((p) => p.name === name)!), 60 + Number(k), {}, g.gfx.tier.name);
  })) : [];
  /** a passer-by with the same handles as somebody who fights */
  const passer = (k: number) => {
    const set = sets[asked as keyof typeof sets];
    const look = asked === 'heads' ? lookFor('townsman_a') : asked === 'nine' ? NINE[k % 9]!.look : set ? clothes(COACH.concat(BOXES[0]!, BOXES[1]!)[k]!) : lookFor(TOWNSFOLK_LOOKS[k % TOWNSFOLK_LOOKS.length]!);
    const human = asked === 'heads' ? heads[ids.indexOf(`${k}`)]! : q.has('oldbody') ? buildHumanoid(look, 401 + k * 23) : townBody(look, set ? 60 + k : 401 + k * 23, { vary: !set })!;
    const anim = new HumanAnim(human);
    anim.seed = k * 1.7;
    anim.loose = 1;
    return { human, anim, root: human.root, setMove: (v: number) => void (anim.speed = v), update: (dt: number) => {
      anim.update(dt);
      if (asked === 'heads' && q.has('say')) heads[ids.indexOf(`${k}`)]!.face.mood = k % 2 ? { blinkL: 1, blinkR: 1 } : { jaw: 0.6, browUp: 0.3 };
      (human as Humanoid).update?.(dt, g.gfx.camera);
    } };
  };
  const bodies = ids.map((id, i) => {
    const b = crowd ? passer(Number(id)) : new HumanBody(ENEMY_BY_ID.get(id)!, i + 3);
    const off = (i - (ids.length - 1) / 2) * Number(q.get('gap') ?? 1.15);
    const [x, z] = [spot.x + side.x * off, spot.z + side.z * off];
    b.root.position.set(x, spot.y ?? g.terrain.heightAt(x, z), z);
    b.root.rotation.y = a + Number(q.get('turn') ?? 0) * DEG;
    if (b.human instanceof Foe) b.human.pin = q.get('level') as 'mid' | 'far' | null;
    if (q.get('clip')) b.anim.play(q.get('clip')!);
    b.setMove(Number(q.get('walk') ?? 0), 0, 0);
    g.gfx.scene.add(b.root);
    return b;
  });
  if (q.has('still')) { // ?foes=nine&still : the Underhalt's still crowd behind them, some on a bench
    const { group } = await import('../story/props/passenger');
    const crowd = COACH.concat(BOXES[0]!).slice(0, 18);

    const mesh = group(crowd, crowd.map((_, i) => {
      const [across, back] = [((i % 6) - 2.5) * 0.95, 1.2 + 1.3 * Math.floor(i / 6)];
      const [x, z] = [spot.x + side.x * across - toCam.x * back, spot.z + side.z * across - toCam.z * back];
      return { at: new THREE.Vector3(x, g.terrain.heightAt(x, z), z), yaw: a + Math.sin(i * 3) * 0.6, seat: i < 6 ? 0.46 : 0 };
    }));
    g.gfx.scene.add(mesh);
    for (const b of bodies) b.root.visible = false;
  }
  const behind = toCam.clone().multiplyScalar(Math.min(6, dist + 1.5));
  g.player.teleport(spot.x + behind.x, (spot.y ?? g.terrain.heightAt(spot.x, spot.z)) + 0.3, spot.z + behind.z, 0);
  const ui = document.getElementById('ui');
  if (ui) ui.style.display = 'none';
  const page = {
    folks: bodies.map((b) => ({ level: b.human instanceof Foe ? b.human.level : 'v2', cost: () => (b.human instanceof Foe ? b.human.cost() : { tris: b.human.mesh.geometry.index!.count / 3, draws: 1 }) })),
    bodies,
    frozen: q.has('hand'),
    ready: false,
    step(dt: number) {
      for (const b of bodies) b.update(dt);
      const y = (spot.y ?? g.terrain.heightAt(spot.x, spot.z)) + Number(q.get('at') ?? 0.95);
      const [cx, cy, cz] = [spot.x + toCam.x * dist, y + Number(q.get('up') ?? 0.35), spot.z + toCam.z * dist];
      g.fly = [cx, cy, cz, Math.atan2(spot.x - cx, spot.z - cz) / DEG, Math.atan2(y - cy, dist) / DEG, Number(q.get('fov') ?? 40)];
      g.gfx.camera.position.set(cx, cy, cz);
      g.player.human.root.visible = false;
    },
  };
  g.systems.push({ update: (dt: number) => (page.frozen ? undefined : page.step(dt)) });
  page.step(0);
  page.ready = true;
  (window as any).__people = page;
}

void foes().catch((e) => {
  console.error(e);
  document.body.insertAdjacentHTML('beforeend', `<pre style="color:#f88;position:fixed;top:0;left:0;z-index:99">${String(e?.stack ?? e)}</pre>`);
});
