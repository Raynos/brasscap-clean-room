// A fight without a browser: the real drifter, hands, camera and foes on a flat
// floor (or in the built world), with the glass, the sparks and the sound
// stubbed. For tests: every number in docs/V3-MASTER-PLAN.md section 4 that is
// about fighting is counted here, through the same input the buttons use.
import * as THREE from 'three';
import { input } from '../input';
import { Physics, RAPIER } from '../physics/physics';
import './mobs/wild-all';
import type { Combat } from './combat';
import type { Game } from './game';
import type { Mob } from './mobs/mob';
import type { Mobs } from './mobs/mobs';
import type { CameraRig } from './camera';
import type { Player } from './player';
import type { PlayerState } from './rules';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

/** (Call it before `headlessWorld`, whose own stub is only good for textures, if both are wanted.) */
export function stubBrowser(): Any {
  const g = globalThis as Any;
  g.location ??= { search: '', href: 'http://localhost/', hash: '', reload() {} };
  g.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
  g.addEventListener ??= () => {};
  g.innerWidth ??= 402;
  g.innerHeight ??= 874;
  const ctx: Any = new Proxy({} as Any, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'getImageData' || k === 'createImageData')
        return (a: number, b: number, c?: number, d?: number) => {
          const w = Math.max(1, (c ?? a) | 0);
          const h = Math.max(1, (d ?? b) | 0);
          return { data: new Uint8ClampedArray(w * h * 4), width: w, height: h };
        };
      if (k === 'measureText') return () => ({ width: 10 });
      if (/^create.*Gradient$|^createPattern$/.test(String(k))) return () => ({ addColorStop() {} });
      return () => {};
    },
    set: (t, k, v) => ((t[k] = v), true),
  });
  const el: Any = new Proxy(function () {}, {
    get: (_t, k) => {
      if (k === 'getContext') return () => ctx;
      if (k === 'width' || k === 'height' || k === 'offsetWidth' || k === 'offsetHeight' || k === 'clientWidth') return 10;
      if (k === 'classList') return { toggle() {}, add() {}, remove() {}, contains: () => false };
      if (k === 'style') return { setProperty() {}, removeProperty() {} };
      if (k === 'toDataURL' || k === Symbol.toPrimitive) return () => '';
      if (k === 'dataset') return {};
      return () => el;
    },
    set: () => true,
    apply: () => el,
  });
  g.document ??= { createElement: () => el, body: el, getElementById: () => null, addEventListener() {} };
  return el;
}

export interface Blow {
  t: number;
  /** Who dealt it, and with what. */
  who: string;
  kind: string;
  /** Seconds since anything first gave it away. */
  warning: number;
}

export interface Arena {
  g: Any;
  game: Game;
  physics: Physics;
  player: Player;
  mobs: Mobs;
  combat: Combat;
  cam: CameraRig;
  state: PlayerState;
  /** What the glass said: numbers and words over heads. */
  said: { text: string; cls: string }[];
  /** Real seconds since the start. */
  real: number;
  foe(id: string, x: number, z: number, o?: { level?: number; idle?: boolean; hp?: number }): Mob;
  /** Run for `seconds` of real time as Game.frame does; `each` is called before every step. */
  run(seconds: number, each?: (t: number) => void): void;
  tap(a: string): void;
  clear(): void;
}

const noop = (): void => {};
export const DT = 1 / 60;

/** Build one. `physics` and `heightAt`: the built world instead of a bare floor; `floor`: how high the bare one is (the river runs at 8.2, and a horse will not go into it), `at` the middle of it; `fps`: how long a frame is (60 a second). */
export async function arena(o: { level?: number; gear?: string[]; floor?: number; at?: { x: number; z: number }; physics?: Physics; heightAt?: (x: number, z: number) => number; fps?: number } = {}): Promise<Arena> {
  const DT = 1 / (o.fps ?? 60);
  const el = stubBrowser();
  await RAPIER.init();
  const physics = o.physics ?? (await Physics.create());
  if (!o.physics) {
    // a floor as the baked ground is, triangles (on one vast box the capsule sank through)
    const pos: number[] = [];
    const idx: number[] = [];
    const N = 25;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) pos.push((o.at?.x ?? 0) + (i - N / 2) * 12, o.floor ?? 0, (o.at?.z ?? 0) + (j - N / 2) * 12);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const k = j * (N + 1) + i;
        idx.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2);
      }
    physics.addTrimesh(new Float32Array(pos), new Uint32Array(idx));
  }
  physics.step();
  const [{ Player }, { Mobs }, { Combat }, { CameraRig }, rules] = await Promise.all([import('./player'), import('./mobs/mobs'), import('./combat'), import('./camera'), import('./rules')]);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 402 / 874, 0.1, 500);
  const soft: Any = new Proxy({} as Any, { get: (t, k) => (k in t ? t[k] : noop), set: (t, k, v) => ((t[k] = v), true) });
  const said: Arena['said'] = [];
  const state = new rules.PlayerState(rules.newGame());
  state.save.level = o.level ?? 10;
  for (const id of o.gear ?? []) {
    state.giveItem(id, 1);
    state.equip(id);
  }
  state.revive(1);
  const hud = new Proxy({ root: el, layoutKind: 'phone', number: (_p: unknown, text: string, cls: string) => said.push({ text, cls }) } as Any, { get: (t, k) => (k in t ? t[k] : noop) });
  const g: Any = {
    gfx: { scene, camera },
    physics,
    terrain: { heightAt: o.heightAt ?? (() => o.floor ?? 0) },
    vfx: soft,
    sound: soft,
    hud,
    state,
    time: 0,
    paused: false,
    slowmo: 1,
    slowmoHold: 0,
    freezeLeft: 0,
    realDt: DT,
    rpg: { daily: null, props: null, interact: { list: [] } },
    trainFight: null,
    train: null,
    horse: null,
    hitstop(s: number) {
      g.freezeLeft = Math.max(g.freezeLeft, s);
    },
    slow(k: number, s: number) {
      g.slowmo = Math.min(g.slowmo, k);
      g.slowmoHold = Math.max(g.slowmoHold, s);
    },
  };
  g.player = new Player(physics, scene);
  g.cam = new CameraRig(camera, physics);
  g.mobs = new Mobs(g);
  g.mobs.atPost = () => false;
  // (a bare floor is a room or a deck, whatever its height: the Sorrow runs over the built land only)
  if (!o.heightAt) g.mobs.bed = undefined;
  g.combat = new Combat(g);
  g.player.teleport(0, o.floor ?? 0, 0, 0);
  const A: Arena = {
    g,
    game: g,
    physics,
    player: g.player,
    mobs: g.mobs,
    combat: g.combat,
    cam: g.cam,
    state,
    said,
    real: 0,
    foe(id, x, z, f = {}) {
      const p = g.player.pos;
      const gy = physics.groundY(x, p.y + 6, z, 30);
      const m: Mob = g.mobs.spawn(id, x, gy > -Infinity ? gy : p.y, z, Math.atan2(p.x - x, p.z - z), { camp: 'arena', level: f.level ?? state.level, rare: false });
      if (f.idle) (m as Any).brain = { think: noop };
      else {
        m.setAggro(true);
        m.alerted = true;
      }
      if (f.hp) m.maxHp = m.hp = f.hp;
      return m;
    },
    run(seconds, each) {
      const t1 = A.real + seconds;
      while (A.real < t1 - 1e-9) {
        each?.(A.real);
        A.real += DT;
        input.beginFrame(DT);
        // (as Game.frame)
        let dt = g.paused ? 0 : DT;
        if (dt) {
          if (g.slowmoHold > 0) g.slowmoHold -= DT;
          else g.slowmo += (1 - g.slowmo) * Math.min(1, DT * 5);
          dt *= g.slowmo;
          if (g.freezeLeft > 0) {
            g.freezeLeft -= DT;
            dt *= 0.04;
          }
          g.time += dt;
          state.update(dt);
          g.cam.look(DT);
          g.player.update(dt, g.cam.yaw);
          g.combat.update(dt);
          g.mobs.update(dt);
          physics.step();
          g.cam.update(DT, g.player);
          camera.updateMatrixWorld();
          scene.updateMatrixWorld();
        }
        input.endFrame();
      }
    },
    tap: (a) => input.inject.tap(a as never),
    clear() {
      for (const m of [...g.mobs.list]) g.mobs.despawn(m);
      input.inject.move(0, 0);
      said.length = 0;
    },
  };
  return A;
}

/** Log every blow that reaches the drifter and how long it had been announced; the drifter does not die of it. */
export function watchBlows(a: Arena): Blow[] {
  const log: Blow[] = [];
  const mobs = a.mobs as Any;
  const g = a.g;
  // when each foe's attack under way began, and when each ground ring was painted
  const began = new Map<number, number>();
  const rings: { x: number; z: number; r: number; t: number }[] = [];
  const may = mobs.mayAttack?.bind(mobs);
  mobs.mayAttack = (m: Mob, at: unknown) => {
    const ok = may ? may(m, at) : true;
    if (ok) began.set(m.uid, g.time);
    return ok;
  };
  const warn = mobs.warn.bind(mobs);
  mobs.warn = (x: number, y: number, z: number, r: number, s: number, f: unknown, d: unknown) => {
    rings.push({ x, z, r, t: g.time });
    warn(x, y, z, r, s, f, d);
  };
  const p = a.player.pos;
  const ringed = () => Math.max(0, ...rings.filter((q) => g.time - q.t < 8 && Math.hypot(q.x - p.x, q.z - p.z) < q.r + 1).map((q) => g.time - q.t));
  let by: { who: string; uid: number; kind: string; began: number } | null = null;
  // a gob in the air belongs to the attack that spat it, not to whatever its owner has begun since (that read 0.00 s)
  const spat = new WeakMap<object, number>();
  const spit = mobs.spit.bind(mobs);
  mobs.spit = (m: Mob, ...r: Any[]) => {
    const was = new Set(mobs.spits.filter((s: Any) => s.live));
    spit(m, ...r);
    for (const s of mobs.spits) if (s.live && !was.has(s)) spat.set(s, began.get(m.uid) ?? g.time);
  };
  const hurt = mobs.hurtPlayer.bind(mobs);
  mobs.hurtPlayer = (m: Mob, mult: number, o: Any) => {
    // (of the gobs of its in the air, the one that is on the drifter now)
    let gob: Any = null;
    let near = 3;
    if (o?.kind === 'shot' || o?.kind === 'blast')
      for (const s of mobs.spits) {
        const d = s.owner === m && spat.has(s) ? Math.hypot(s.pos.x - p.x, s.pos.y - p.y - 1, s.pos.z - p.z) : 9;
        if (d < near) [near, gob] = [d, s];
      }
    by = { who: m.def.id, uid: m.uid, kind: o?.kind ?? 'melee', began: (gob && spat.get(gob)) ?? began.get(m.uid) ?? g.time };
    const r = hurt(m, mult, o);
    by = null;
    return r;
  };
  const dmg = a.state.damage.bind(a.state);
  a.state.damage = (n: number, src?: string) => {
    const from = by ? g.time - by.began : 0;
    log.push({ t: g.time, who: src ?? '?', kind: by?.kind ?? 'ground', warning: Math.max(from, ringed()) });
    void dmg;
    return n;
  };
  return log;
}
