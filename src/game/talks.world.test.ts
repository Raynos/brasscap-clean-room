// Every talk in the game is a picture of the one who speaks: the whole face, with nothing before it, the drifter's own
// hat and coat least of all (four lines of Amos Clay were spoken from behind the drifter's braid). Everybody, at every
// place the story stands them, spoken to from eight sides, as near as one can stand and further off, on both screens.
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { checkSpot } from '../physics/open-ground';
import { Physics } from '../physics/physics';
import { hasBake, headlessWorld } from '../world/headless.node';
import { POIS, poi } from '../world/pois';
import { OnTheBench } from '../story/sets/bench';
import { buildWorld } from '../world/world';
import type { World } from '../world/world-view';
import { NPCS } from './data/npcs';
import { during, STAGE_PLACES, type Stage, type StagePlace } from './data/town-stages';
import { Director } from './director';
import { passes } from './director-logic';
import { built, clear, DrawnNear } from './drawn';
import { Player } from './player';
import { gazeYaw, neckTurn, npcSpot, SCRIPT_SPOTS, talkShot } from './rpg/logic';
import { ROOM_MARKS, WORK_SPOTS } from '../world/places/spots';
import { TELLERS } from '../story/door-talk';
import { rims } from './extras/trails';
import { clearRound } from './rpg/npcs';
import { roundFor } from './rpg/townlife-logic';

const DOWN = new THREE.Vector3(0, -1, 0);
const SCREENS = [['phone', 402 / 874], ['desk', 16 / 9]] as const;

/** The drifter as drawn, standing at the middle of the world and looking along z: one still mesh. */
function still(pl: Player): THREE.Mesh {
  const root = pl.human.root;
  root.position.set(0, 0, 0);
  root.rotation.y = 0;
  for (let i = 0; i < 30; i++) pl.anim.update(1 / 30);
  root.updateMatrixWorld(true);
  const at: number[] = [];
  const v = new THREE.Vector3();
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isMesh || !m.visible) return;
    if (m.isSkinnedMesh) m.skeleton.update();
    const idx = m.geometry.index;
    const n = idx ? idx.count : m.geometry.attributes.position!.count;
    for (let i = 0; i < n; i++) {
      m.getVertexPosition(idx ? idx.getX(i) : i, v).applyMatrix4(m.matrixWorld);
      at.push(v.x, v.y, v.z);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at), 3));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
}

/** A face is to the lens within this, radians: 35 degrees. For everybody, whoever they are and wherever they sit or stand. */
const FACED = (35 * Math.PI) / 180;
const turned = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** How far a head comes round on its shoulders when they who speak look `k * 0.05` to the side, by the real body: from
 * -1.1 to 1.1, the least and the most of eight seconds each (it nods, breathes and looks about). */
function necks(pl: Player): [number, number][] {
  const { human, anim } = pl;
  human.root.position.set(0, 0, 0);
  human.root.rotation.y = 0;
  const out: [number, number][] = [];
  for (let k = 0; k <= 44; k++) {
    anim.attend = -1.1 + k * 0.05;
    const seen: [number, number] = [Infinity, -Infinity];
    for (let i = 0; i < 160; i++) {
      anim.update(1 / 20);
      human.root.updateMatrixWorld(true);
      const m = human.sockets.head.matrixWorld.elements;
      const yaw = Math.atan2(m[8]!, m[10]!);
      seen[0] = Math.min(seen[0], yaw);
      seen[1] = Math.max(seen[1], yaw);
    }
    out.push(seen);
  }
  anim.attend = null;
  return out;
}

describe.skipIf(!hasBake())('every talk', () => {
  let neck: [number, number][];
  let world: World;
  let ph: Physics;
  let drawn: DrawnNear;
  let me: DrawnNear;
  let body: THREE.Mesh;
  let heightAt: (x: number, z: number) => number;
  const stage = (n: Stage): void => {
    for (const p of Object.keys(STAGE_PLACES) as StagePlace[]) world.stage(p, n, ph);
    drawn.recut();
    ph.step();
  };
  beforeAll(async () => {
    const h = await headlessWorld();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    world = buildWorld({ heightAt: h.heightAt, setRoadMask() {}, skyAt: () => 1 } as never, await Physics.create(), () => {});
    vi.restoreAllMocks();
    world.group.updateMatrixWorld(true);
    ph = h.physics;
    heightAt = h.heightAt;
    drawn = new DrawnNear();
    drawn.add(world.group, built);
    neck = necks(new Player(ph, new THREE.Scene()));
    body = still(new Player(ph, new THREE.Scene()));
    me = new DrawnNear();
    me.add(body, () => true, true);
  }, 900_000);

  interface Who { name: string; x: number; y: number; z: number; yaw?: number; low?: boolean; stages?: readonly Stage[] }
  /** Everybody who can be spoken with, wherever they come to stand. */
  function everybody(): Who[] {
    const out: Who[] = [];
    const add = (name: string, x: number, y: number, z: number) => {
      ph.ensureTerrain({ x, y, z });
      ph.step();
      const hit = ph.raycast(new THREE.Vector3(x, y + 2.4, z), DOWN, 9);
      if (hit) out.push({ name, x, y: hit.point.y, z });
    };
    for (const n of NPCS) {
      const s = npcSpot(n, n.poi, (id) => POIS.find((p) => p.id === id), NPCS.filter((o) => o.poi === n.poi).map((o) => o.id));
      if (!s) continue;
      const y = s.y ?? heightAt(s.x, s.z);
      ph.ensureTerrain({ x: s.x, y, z: s.z });
      ph.step();
      add(n.id, s.x, y, s.z);
      for (const [i, r] of clearRound(ph, roundFor(n.id, s), y).entries()) if (i) add(`${n.id} ${r.label}`, r.x, y, r.z);
    }
    for (const [name, s] of Object.entries(SCRIPT_SPOTS)) {
      if (name.endsWith('_inside') || name === 'wen_cage') continue;
      const p = poi(s.poi);
      add(name, p.x + s.dx, s.y ?? p.y ?? heightAt(p.x + s.dx, p.z + s.dz), p.z + s.dz);
    }
    // and Sato on the bench at the Halt, the first of them all
    const pos = new THREE.Vector3();
    const anim = { stopAll() {}, isPlaying: () => true, play() {}, stop() {}, seat: null };
    const him = { pos: new THREE.Vector3(), place: 'x', dist: 1, anim, homeYaw: 0, moveTo(x: number, y: number, z: number, yaw: number) { this.pos.set(x, y, z); this.homeYaw = yaw; } };
    ph.ensureTerrain({ x: 264, y: 22, z: 206 });
    ph.step();
    OnTheBench.sit({ physics: ph, state: { dead: false }, cam: { yaw: 0, pitch: 0 }, rpg: { panels: { isOpen: false } }, player: { pos, mode: 'move', anim, teleport: (x: number, y: number, z: number) => pos.set(x, y, z) } } as never, him as never);
    out.push({ name: 'sato on the bench', x: him.pos.x, y: him.pos.y, z: him.pos.z, yaw: him.homeYaw, low: true });
    // whoever keeps a room off Main Street, behind their counter, and who works in the old three
    for (const [room, t] of Object.entries(TELLERS)) {
      const stages = ([1, 2, 3, 4] as const).filter((n) => t.at[n].length > 0);
      for (const n of stages) {
        const m = ROOM_MARKS.find((k) => k.id === `${room}:keeper` && (!k.when || during(k.when, n)));
        if (m) out.push({ name: `keeper ${room}`, x: m.at.x, y: m.at.y, z: m.at.z, yaw: m.yaw, stages: [n] });
      }
    }
    for (const w of Object.values(WORK_SPOTS).flat()) if (/^(saloon-bar|sheriff-floor|guns-bench|store-stock|telegraph-bench)$/.test(w.id)) out.push({ name: w.id, x: w.position.x, y: w.position.y, z: w.position.z, yaw: w.facing });
    // and the two over their board of draughts, one on each rim
    for (const k of rims) {
      const yaw = Math.atan2(rims.find((o) => o !== k)!.x - k.x, rims.find((o) => o !== k)!.z - k.z);
      const p = new THREE.Vector3(-0.18, 0, -0.89).applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
      out.push({ name: k.name, x: k.x + p.x, y: heightAt(k.x + p.x, k.z + p.z), z: k.z + p.z, yaw });
    }
    return out;
  }

  /** The share of the face that is free in a talk of `w` with a drifter at `p`, and of the picture the drifter fills. */
  function look(w: Who, p: { x: number; y: number; z: number }, aspect: number) {
    const cam = new THREE.PerspectiveCamera(50, aspect, 0.05, 500);
    const d = new Director({ yaw: 0, pitch: 0 }, ph, cam);
    d.drawn = drawn;
    d.hero = p;
    const shot = talkShot({ pos: w, yaw: w.yaw, low: w.low }, p, { x: 0, y: 0, z: 0 });
    d.ask('talk', shot);
    const t0 = performance.now();
    let pose = d.setShot(1 / 60)!;
    const ms = performance.now() - t0;
    // (a picture that is not good is looked at again, and may be moved)
    for (let i = 0; i < 40 && !passes(d.seen); i++) pose = d.setShot(1 / 60)!;
    const eye = pose.from;
    const there = !pose.alone;
    body.position.set(p.x, p.y, p.z);
    body.rotation.y = Math.atan2(w.x - p.x, w.z - p.z);
    body.updateMatrixWorld(true);
    const dir = new Float32Array(3);
    const hit = new Float32Array(1);
    const v = new THREE.Vector3();
    /** 0 nothing, 1 the drifter, 2 what is built or the ground. */
    const meets = (far: number): number => {
      v.toArray(dir);
      if (there) {
        me.cast(eye, dir, 1, far, hit);
        if (!clear(hit[0]!, far)) return 1;
      }
      drawn.cast(eye, dir, 1, far, hit);
      if (!clear(hit[0]!, far)) return 2;
      const r = ph.raycast(eye, v, far);
      return r && ph.terrainHandles.has(r.collider.handle) ? 2 : 0;
    };
    const head = { x: w.x, y: w.y + (w.low ? 1.2 : 1.62), z: w.z };
    const [ax, az] = [eye.x - head.x, eye.z - head.z];
    const flat = Math.hypot(ax, az);
    const n = [0, 0, 0];
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++) {
        // (a face: 32 cm across, 40 cm from the chin to the hat)
        v.set(head.x - (az / flat) * i * 0.053 - eye.x, head.y + j * 0.066 - eye.y, head.z + (ax / flat) * i * 0.053 - eye.z);
        const far = v.length() - 0.24;
        v.normalize();
        n[meets(far)]!++;
      }
    // of the picture
    cam.position.copy(eye);
    cam.fov = pose.fov;
    cam.lookAt(pose.at);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    let mine = 0;
    let before = 0;
    for (let i = 0; i < 12; i++)
      for (let j = 0; j < 12; j++) {
        v.set(((i + 0.5) / 12) * 2 - 1, ((j + 0.5) / 12) * 2 - 1, 0.5).unproject(cam).sub(eye).normalize();
        const m = meets(1.3);
        if (m === 1) mine++;
        else if (m) before++;
      }
    // where their face is: whoever can turn has turned to the lens at the cut, the others bring round their head
    const lens = Math.atan2(eye.x - w.x, eye.z - w.z);
    const to = gazeYaw(w, p, d.talkEye, d.talkOut!);
    const stands = w.yaw ?? to;
    const off = Math.max(...neck[Math.round((neckTurn(stands, to) + 1.1) / 0.05)]!.map((n) => turned(stands + n, lens)));
    return { free: n[0]! / 49, me: n[1]! / 49, built: n[2]! / 49, mine: mine / 144, before: before / 144, turned: turned(Math.atan2(ax, az), shot.facing!), off, there, ms };
  }

  it('has the whole face of whoever speaks, wherever the drifter stands', () => {
    const bad: string[] = [];
    const all = { off: 0, talks: 0, there: 0, ms: 0, worst: 0, mine: 0, before: 0 };
    const people = everybody();
    expect(people.length).toBeGreaterThan(40);
    for (const n of [1, 2, 3, 4] as const) {
      stage(n);
      const who = (n === 1 ? people : people.filter((w) => Math.hypot(w.x - 228, w.z - 70) < 90)).filter((w) => !w.stages || w.stages.includes(n));
      for (const w of who) {
        if (process.env.TALKS_ONLY && !w.name.includes(process.env.TALKS_ONLY)) continue;
        ph.ensureTerrain(w);
        ph.step();
        for (let a = 0; a < 8; a++)
          for (const r of [0.62, 0.8, 1.1, 1.6, 2.6]) {
            const x = w.x + Math.sin((a * Math.PI) / 4) * r;
            const z = w.z + Math.cos((a * Math.PI) / 4) * r;
            const c = checkSpot({ physics: ph, heightAt }, x, w.y, z);
            if (!c.ok || Math.abs(c.y - w.y) > 2) continue;
            for (const [screen, aspect] of SCREENS) {
              const s = look(w, { x, y: c.y, z }, aspect);
              all.talks++;
              if (s.there) all.there++;
              all.ms += s.ms;
              all.worst = Math.max(all.worst, s.ms);
              all.mine = Math.max(all.mine, s.mine);
              all.before = Math.max(all.before, s.before);
              all.off = Math.max(all.off, s.off);
              if (s.off > FACED || s.free < 1 || s.mine > 0.4 || s.before > 0.25 || s.turned > 1.2) bad.push(`${w.name} (${w.x.toFixed(1)}, ${w.z.toFixed(1)}) stage ${n} ${screen}, from ${a * 45} at ${r} m, ${(c.y - w.y).toFixed(2)} up: free ${s.free.toFixed(2)} (drifter ${s.me.toFixed(2)}, built ${s.built.toFixed(2)}), of the picture drifter ${s.mine.toFixed(2)} built ${s.before.toFixed(2)}, turned ${s.turned.toFixed(2)}, the face ${((s.off * 180) / Math.PI).toFixed(0)} degrees off the lens`);
            }
          }
      }
    }
    stage(1);
    if (process.env.TALKS_OUT) require('node:fs').writeFileSync(process.env.TALKS_OUT, JSON.stringify(all) + `\n${bad.length} bad\n` + bad.join('\n'));
    expect(all.talks).toBeGreaterThan(1000);
    expect(bad).toEqual([]);
  }, 3_600_000);
});
