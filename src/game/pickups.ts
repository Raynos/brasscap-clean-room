// What a kill leaves behind: silver dollars that leap out and chase you, and
// a saddlebag of goods thrown clear of the body, marked in the colour of the
// best thing in it: a burst where it lands, then a turning mark on the ground
// and a small cut stone of light over it.
import * as THREE from 'three';
import { bus } from '../core/events';
import { MeshBuilder } from '../chars/build';
import { lights, makeLit } from '../render/lit';
import { RIVER_Y } from '../world/layout';
import { RARITY_COLOR, RARITY_RANK, getDef, getItem, itemName } from './data';
import { fullWord } from './data/counter';
import type { Rarity } from './defs';
import type { Game, System } from './game';
import { Facets } from './vfx';
import { borne } from './wade-logic';

const MAX_COINS = 96;
/** Seconds a bag is in the air between the body and where it lands. */
const TOSS = 0.42;
/** The most bags marked at once (the nearest are; the rest lie unmarked until one is taken). */
const MARKED = 10;

interface Coin {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  floor: number;
  t: number;
  value: number;
  live: boolean;
  spin: number;
}
interface Bag {
  group: THREE.Group;
  items: { id: string; count: number }[];
  t: number;
  live: boolean;
  warned: number;
  /** The mark's colour (the best thing in the bag), and how good that is, 0 common .. 4. */
  col: [number, number, number];
  rank: number;
  /** Where it was thrown from, against where it lies. */
  from: THREE.Vector3;
  landed: boolean;
  seed: number;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3(1, 1, 1);
const _v = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _d = new THREE.Vector3();
const _r = new THREE.Vector3();
const _col = new THREE.Color();
const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export class Pickups implements System {
  private coins: Coin[] = [];
  private coinMesh: THREE.InstancedMesh;
  private bags: Bag[] = [];
  private bagGeo: THREE.BufferGeometry;
  private bagMat: THREE.ShaderMaterial;
  private marks: Facets;
  private purse = 0;
  private purseT = 0;

  constructor(private game: Game) {
    const geo = new THREE.CylinderGeometry(0.075, 0.075, 0.018, 8);
    // gold, with a paler boss at the middle of each face and a dark milled edge. (At 2.2, 1.9, 1.3 all
    // over, the grade burned a coin to a white disc, and a white disc on its edge was a white stick.)
    const nrm = geo.attributes.normal!;
    const pos = geo.attributes.position!;
    const tone = new Float32Array(nrm.count * 3);
    for (let i = 0; i < nrm.count; i++) {
      const face = Math.abs(nrm.getY(i)) > 0.5;
      const boss = face && Math.hypot(pos.getX(i), pos.getZ(i)) < 0.01;
      tone.fill(boss ? 1.3 : face ? 0.82 : 0.36, i * 3, i * 3 + 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(tone, 3));
    this.coinMesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.75, 1.08, 0.3), vertexColors: true }), MAX_COINS);
    this.coinMesh.count = 0;
    this.coinMesh.frustumCulled = false;
    game.gfx.scene.add(this.coinMesh);
    for (let i = 0; i < MAX_COINS; i++) this.coins.push({ pos: new THREE.Vector3(), vel: new THREE.Vector3(), floor: 0, t: 0, value: 1, live: false, spin: 0 });
    // a small saddlebag
    const m = new MeshBuilder();
    m.box(0, 0.16, 0, 0.42, 0.3, 0.26, 0x6a4326, 0);
    m.box(0, 0.3, 0.02, 0.44, 0.1, 0.3, 0x52321c, 0);
    m.box(0, 0.2, 0.14, 0.06, 0.16, 0.02, 0xc9973a, 0.9);
    m.box(-0.14, 0.33, 0, 0.03, 0.12, 0.28, 0x3a2414, 0);
    m.box(0.14, 0.33, 0, 0.03, 0.12, 0.28, 0x3a2414, 0);
    this.bagGeo = m.geometry();
    this.bagMat = makeLit({ rim: 0.6 });
    // every bag's mark, cut from flat facets and drawn in one piece (vfx.ts `Facets`)
    this.marks = new Facets(game.gfx.scene, MARKED * 44, 19);
  }

  /** Where a bag with `item` in it lies, if one does. */
  lying(item: string): THREE.Vector3 | undefined {
    return this.bags.find((b) => b.live && b.items.some((i) => i.id === item))?.group.position;
  }

  /** What a thing dropped there comes to lie on. (Over the river's bed it floats: four metres down nobody could see it, or reach it from the top.) */
  private lies(x: number, y: number, z: number): number {
    const lie = this.game.physics.groundY(x, y + 1.5, z, 12);
    return lie < RIVER_Y && borne(lie, this.game.terrain.heightAt(x, z), RIVER_Y) > lie ? RIVER_Y - 0.12 : lie;
  }

  /** Scatter a kill's loot at a point. */
  drop(pos: THREE.Vector3, drops: { id: string; count: number }[]): void {
    const g = this.game;
    const floor = Math.max(this.lies(pos.x, pos.y, pos.z), pos.y - 6);
    const items: { id: string; count: number }[] = [];
    for (const d of drops) {
      if (d.id === '$') {
        // a handful of coins, each worth its share
        const n = Math.min(12, Math.max(1, Math.round(Math.sqrt(d.count) * 1.6)));
        let left = d.count;
        for (let i = 0; i < n; i++) {
          const c = this.coins.find((x) => !x.live);
          const v = i === n - 1 ? left : Math.max(1, Math.round(d.count / n));
          left -= v;
          if (!c || v <= 0) {
            this.game.state.addMoney(Math.max(0, v));
            continue;
          }
          c.live = true;
          c.t = 0;
          c.value = v;
          c.floor = (floor > -Infinity ? floor : pos.y) + 0.06;
          c.pos.set(pos.x, pos.y + 0.9, pos.z);
          const a = Math.random() * Math.PI * 2;
          const sp = 1.5 + Math.random() * 2.5;
          c.vel.set(Math.cos(a) * sp, 4 + Math.random() * 3, Math.sin(a) * sp);
          c.spin = Math.random() * 6;
        }
      } else if (getItem(d.id)?.kind === 'quest') {
        // a quest item goes straight into the bags (quests/boss-items.ts): a bag left lying would lose it with the boss
        const rest = g.state.giveItem(d.id, d.count);
        if (rest < d.count) bus.emit('toast', { text: itemName(d.id), kind: 'loot', color: RARITY_COLOR[getDef(d.id)?.rarity ?? 'common'] });
        if (rest > 0) items.push({ id: d.id, count: rest });
      } else items.push({ id: d.id, count: d.count });
    }
    if (!items.length) return;
    let best: Rarity = 'common';
    for (const it of items) {
      const def = getDef(it.id);
      if (def && RARITY_RANK[def.rarity] > RARITY_RANK[best]) best = def.rarity;
    }
    let bag = this.bags.find((b) => !b.live);
    if (!bag) {
      const group = new THREE.Group();
      group.add(new THREE.Mesh(this.bagGeo, this.bagMat));
      this.game.gfx.scene.add(group);
      bag = { group, items: [], t: 0, live: false, warned: 0, col: [1, 1, 1], rank: 0, from: new THREE.Vector3(), landed: false, seed: 0 };
      this.bags.push(bag);
    }
    bag.live = true;
    bag.t = 0;
    bag.warned = 0;
    bag.items = items;
    bag.landed = false;
    bag.seed = Math.random();
    bag.rank = RARITY_RANK[best];
    _col.set(RARITY_COLOR[best]);
    bag.col = [_col.r, _col.g, _col.b];
    // It is thrown clear of the body, to the side nearer the drifter: a bag left under a corpse was a
    // box with a man lying on it.
    const pl = g.player.pos;
    let dx = pl.x - pos.x;
    let dz = pl.z - pos.z;
    const d = Math.hypot(dx, dz);
    const turn = (bag.seed - 0.5) * 1.6;
    if (d > 0.01) {
      dx /= d;
      dz /= d;
    } else dx = 1;
    const reach = Math.min(0.9, Math.max(0, d - 0.9));
    const tx = pos.x + (dx * Math.cos(turn) - dz * Math.sin(turn)) * reach;
    const tz = pos.z + (dx * Math.sin(turn) + dz * Math.cos(turn)) * reach;
    const lie = this.lies(tx, pos.y, tz);
    const ok = lie > -Infinity && Math.abs(lie - (floor > -Infinity ? floor : pos.y)) < 1.2;
    bag.group.visible = true;
    bag.group.position.set(ok ? tx : pos.x, ok ? lie : floor > -Infinity ? floor : pos.y, ok ? tz : pos.z);
    bag.group.rotation.y = Math.random() * 6;
    bag.from.set(pos.x, pos.y + 0.8, pos.z);
  }

  /** The bag lands: a wink of light in its colour on whatever stands near, dust, a little glitter. */
  private land(b: Bag): void {
    const g = this.game;
    const at = b.group.position;
    _col.setRGB(b.col[0], b.col[1], b.col[2]);
    lights.add(_v.copy(at).setY(at.y + 0.5), _col.getHex(), 5 + b.rank, { ttl: 0.32, priority: 4, intensity: 1.4 + b.rank * 0.35 });
    g.vfx.dust(at, 0.7);
    g.vfx.glitter(_v.copy(at).setY(at.y + 0.2), 5 + b.rank * 3, [b.col[0] * 5, b.col[1] * 5, b.col[2] * 5]);
  }

  /**
   * What says a bag is there. It was a pillar of see-through light five metres high: a kill beside the
   * camera stood it across a quarter of a phone's screen, over the drifter and his controls. Now:
   * a ring of light that runs out along the ground where the bag lands, then a slow wheel of flat
   * wedges on the ground round it, a small cut stone turning over it, and (for anything better than
   * common) a hair of light above that. All of it stands under a man's height, and all of it thins to
   * nothing within two strides of the lens, so it can never lie over the drifter or his controls.
   */
  private drawMarks(): void {
    const g = this.game;
    const cam = g.gfx.camera;
    const eye = cam.position;
    const f = this.marks;
    f.begin();
    _r.setFromMatrixColumn(cam.matrixWorld, 0);
    let drawn = 0;
    for (const b of this.bags) {
      if (!b.live || !b.landed || drawn >= MARKED) continue;
      const at = b.group.position;
      const dist = at.distanceTo(eye);
      const near = sstep(1.1, 2.8, dist) * (1 - sstep(55, 75, dist));
      if (near <= 0.004) continue;
      drawn++;
      const t = b.t - TOSS;
      const [cr, cg, cb] = b.col;
      const k = 1 + b.rank * 0.1;
      const y = at.y + 0.02;
      // a point on the ground, `r` out from the bag at bearing `a`
      const on = (out: THREE.Vector3, a: number, r: number) => out.set(at.x + Math.cos(a) * r, y, at.z + Math.sin(a) * r);
      // ---- the landing: a broken ring of light runs out along the ground and is gone in a third of a second
      if (t < 0.34) {
        const u = t / 0.34;
        const e = 1 - (1 - u) * (1 - u);
        const r1 = (0.2 + 0.85 * e) * k;
        const r0 = r1 - (0.05 + 0.16 * (1 - u)) * k;
        const al = -(1 - u) * near;
        const hot: [number, number, number] = [cr * 2.6 + 0.5, cg * 2.6 + 0.5, cb * 2.6 + 0.5];
        const N = 9;
        for (let i = 0; i < N; i++) {
          const a0 = b.seed * 6 + (i / N) * 6.2832;
          const a1 = a0 + (0.5 / N) * 6.2832;
          // each shard a long thin kite, point first
          on(_a, a0, r0);
          on(_b, a1, r0 + (r1 - r0) * 0.5);
          on(_c, a0 + (0.25 / N) * 6.2832, r1 + 0.12 * k * (1 - u));
          f.tri(_a, _b, _c, hot, al * 0.4, al, al);
        }
      }
      const up = sstep(0, 0.35, t);
      // ---- the mark on the ground: a thin ring of dashes in the find's colour, slowly turning, and four
      // small darts inside it that point at the bag (fat wedges of soft light were paper on the sand)
      const pulse = 0.78 + 0.22 * Math.sin(b.t * 2.4 + b.seed * 6);
      const turn = b.t * 0.45 + b.seed * 6;
      const rr = (0.5 + 0.02 * Math.sin(b.t * 2.4)) * k;
      const wd = 0.022 + 0.004 * b.rank;
      const line: [number, number, number] = [cr * 0.95 + 0.05, cg * 0.95 + 0.05, cb * 0.95 + 0.05];
      const lal = 0.9 * pulse * up * near;
      const N = 8;
      for (let i = 0; i < N; i++) {
        const a0 = turn + (i / N) * 6.2832;
        const a1 = a0 + (0.62 / N) * 6.2832;
        on(_a, a0, rr - wd);
        on(_b, a0, rr + wd);
        on(_c, a1, rr + wd);
        on(_d, a1, rr - wd);
        f.tri(_a, _b, _c, line, lal);
        f.tri(_a, _c, _d, line, lal);
      }
      const glow: [number, number, number] = [cr * 1.6 + 0.25, cg * 1.6 + 0.25, cb * 1.6 + 0.25];
      for (let i = 0; i < 4; i++) {
        const a0 = -turn * 0.6 + (i / 4) * 6.2832;
        on(_a, a0, rr * 0.5);
        on(_b, a0 - 0.13, rr * 0.82);
        on(_c, a0 + 0.13, rr * 0.82);
        f.tri(_a, _b, _c, glow, -0.75 * pulse * up * near, -0.2 * up * near, -0.2 * up * near);
      }
      // ---- the stone over it: eight flat faces in four tones, turning, as high as a man's belt
      const gy = at.y + 0.86 + 0.05 * Math.sin(b.t * 2.1 + b.seed * 9);
      const gr = (0.07 + 0.012 * b.rank) * up;
      const gh = gr * 1.7;
      const spin = b.t * 1.7 + b.seed * 6;
      const gal = 0.95 * near;
      for (let i = 0; i < 4; i++) {
        const a0 = spin + (i / 4) * 6.2832;
        const a1 = spin + ((i + 1) / 4) * 6.2832;
        _a.set(at.x + Math.cos(a0) * gr, gy, at.z + Math.sin(a0) * gr);
        _b.set(at.x + Math.cos(a1) * gr, gy, at.z + Math.sin(a1) * gr);
        _c.set(at.x, gy + gh, at.z);
        _d.set(at.x, gy - gh, at.z);
        // each face takes the light by which way it has turned, so the stone reads as cut and not as a paper kite
        const lit = 0.62 + 0.38 * Math.sin(a0 + 2);
        const tone = 0.55 + 0.75 * Math.max(0, lit);
        f.tri(_a, _b, _c, [cr * tone * 1.25 + 0.12, cg * tone * 1.25 + 0.12, cb * tone * 1.25 + 0.12], gal);
        f.tri(_b, _a, _d, [cr * tone * 0.7, cg * tone * 0.7, cb * tone * 0.7], gal);
      }
      // ---- and for the better finds a hair of light above the stone, never a pillar
      if (b.rank > 0) {
        const h = (0.5 + 0.22 * b.rank) * up;
        const hw = 0.022 + 0.004 * b.rank;
        _a.set(at.x, gy + gh, at.z).addScaledVector(_r, hw);
        _b.set(at.x, gy + gh, at.z).addScaledVector(_r, -hw);
        _c.set(at.x, gy + gh + h, at.z);
        const hal = -0.6 * pulse * near;
        f.tri(_a, _b, _c, [cr * 2 + 0.3, cg * 2 + 0.3, cb * 2 + 0.3], hal, hal, 0);
      }
    }
    f.end();
  }

  update(dt: number): void {
    const g = this.game;
    const pl = g.player;
    g.player.center(_v);
    let n = 0;
    for (const c of this.coins) {
      if (!c.live) continue;
      c.t += dt;
      const dx = _v.x - c.pos.x;
      const dy = _v.y - c.pos.y;
      const dz = _v.z - c.pos.z;
      const d = Math.hypot(dx, dy, dz);
      if (c.t > 0.55 && d < 7 && !g.state.dead) {
        // home in, faster the longer it has been chasing
        const sp = 7 + c.t * 14;
        c.vel.set((dx / d) * sp, (dy / d) * sp, (dz / d) * sp);
        if (d < 0.55) {
          c.live = false;
          g.state.addMoney(c.value);
          this.purse += c.value;
          this.purseT = 0.35;
          g.vfx.glitter(c.pos, 3);
          bus.emit('sfx', { name: 'coin' });
          continue;
        }
      } else {
        c.vel.y -= 22 * dt;
        if (c.pos.y <= c.floor && c.vel.y < 0) {
          c.pos.y = c.floor;
          c.vel.y *= -0.35;
          c.vel.x *= 0.6;
          c.vel.z *= 0.6;
        }
        if (c.t > 40) c.live = false;
      }
      c.pos.addScaledVector(c.vel, dt);
      c.spin += dt * 9;
      _e.set(c.spin, c.spin * 0.6, 0.5);
      _m.compose(c.pos, _q.setFromEuler(_e), _s);
      this.coinMesh.setMatrixAt(n++, _m);
    }
    this.coinMesh.count = n;
    this.coinMesh.instanceMatrix.needsUpdate = true;
    if (this.purse > 0) {
      this.purseT -= dt;
      if (this.purseT <= 0) {
        g.hud.number(_v.setY(_v.y + 0.9), `+$${this.purse}`, 'xp');
        this.purse = 0;
      }
    }

    for (const b of this.bags) {
      if (!b.live) continue;
      b.t += dt;
      // thrown from the body: up and over, small at first, turning, and it squashes where it lands
      const sack = b.group.children[0]!;
      const u = Math.min(1, b.t / TOSS);
      if (u < 1) {
        b.group.worldToLocal(_v.copy(b.from));
        sack.position.copy(_v).multiplyScalar(1 - u);
        sack.position.y += Math.sin(u * Math.PI) * 0.7;
        sack.scale.setScalar(0.35 + 0.65 * u);
        sack.rotation.x = (1 - u) * 5;
      } else {
        if (!b.landed) {
          b.landed = true;
          this.land(b);
        }
        const s = Math.min(1, (b.t - TOSS) / 0.22);
        const sq = 1 - 0.3 * Math.sin(s * Math.PI) * (1 - s);
        sack.position.set(0, 0, 0);
        sack.rotation.x = 0;
        sack.scale.set(2 - sq, sq, 2 - sq);
      }
      b.warned -= dt;
      const d = Math.hypot(pl.pos.x - b.group.position.x, pl.pos.z - b.group.position.z);
      if (d < 1.7 && Math.abs(pl.pos.y - b.group.position.y) < 2.5 && b.t > TOSS + 0.1 && !g.state.dead) {
        const left: { id: string; count: number }[] = [];
        for (const it of b.items) {
          // the quest log may have handed a lost quest item back already: never a second one
          if (getItem(it.id)?.kind === 'quest' && g.state.inv.count(it.id) >= it.count) continue;
          const rest = g.state.giveItem(it.id, it.count);
          const got = it.count - rest;
          if (got > 0) {
            const def = getDef(it.id);
            bus.emit('toast', { text: `${itemName(it.id)}${got > 1 ? ` ×${got}` : ''}`, kind: 'loot', color: RARITY_COLOR[def?.rarity ?? 'common'] });
          }
          if (rest > 0) left.push({ id: it.id, count: rest });
        }
        if (left.length) {
          b.items = left;
          if (b.warned <= 0) {
            b.warned = 4;
            bus.emit('toast', { text: fullWord(g.state), kind: 'warn' });
          }
        } else {
          b.live = false;
          b.group.visible = false;
          g.vfx.glitter(b.group.position, 16);
          bus.emit('sfx', { name: 'pickup' });
        }
      }
      // a quest item (the Deacon's ledger, Wen Li's spectacles, Crowe's switch key) is the only one there
      // will ever be: its boss does not come back, so its bag waits for as long as the session lasts
      if (b.t > 180 && !b.items.some((it) => getItem(it.id)?.kind === 'quest')) {
        b.live = false;
        b.group.visible = false;
      }
    }
    this.drawMarks();
  }
}
