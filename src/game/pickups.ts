// What a kill leaves behind: silver dollars that leap out and chase you, and
// a saddlebag of goods under a pillar of light the colour of the best thing
// in it.
import * as THREE from 'three';
import { bus } from '../core/events';
import { MeshBuilder } from '../chars/build';
import { makeLit } from '../render/lit';
import { RARITY_COLOR, RARITY_RANK, getDef, getItem, itemName } from './data';
import type { Rarity } from './defs';
import type { Game, System } from './game';

const MAX_COINS = 96;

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
  beam: THREE.Mesh;
  items: { id: string; count: number }[];
  t: number;
  live: boolean;
  warned: number;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3(1, 1, 1);
const _v = new THREE.Vector3();

export class Pickups implements System {
  private coins: Coin[] = [];
  private coinMesh: THREE.InstancedMesh;
  private bags: Bag[] = [];
  private bagGeo: THREE.BufferGeometry;
  private bagMat: THREE.ShaderMaterial;
  private purse = 0;
  private purseT = 0;

  constructor(private game: Game) {
    const geo = new THREE.CylinderGeometry(0.075, 0.075, 0.018, 8);
    this.coinMesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.9, 1.3) }), MAX_COINS);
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
  }

  /** Scatter a kill's loot at a point. */
  drop(pos: THREE.Vector3, drops: { id: string; count: number }[]): void {
    const g = this.game;
    const floor = Math.max(g.physics.groundY(pos.x, pos.y + 1.5, pos.z, 12), pos.y - 6);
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
      const mesh = new THREE.Mesh(this.bagGeo, this.bagMat);
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.22, 5, 8, 1, true),
        new THREE.ShaderMaterial({
          uniforms: { uCol: { value: new THREE.Color() }, uT: { value: 0 } },
          vertexShader: `varying float vY; void main(){ vY = position.y / 5.0 + 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: `precision highp float; varying float vY; uniform vec3 uCol; uniform float uT;
            void main(){ float a = pow(1.0 - vY, 1.6) * (0.55 + 0.2 * sin(uT * 3.0 + vY * 9.0)); gl_FragColor = vec4(uCol * a * 2.2, 0.0); }`,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneFactor,
          depthWrite: false,
          side: THREE.DoubleSide,
          transparent: true,
        }),
      );
      beam.position.y = 2.5;
      group.add(mesh, beam);
      this.game.gfx.scene.add(group);
      bag = { group, beam, items: [], t: 0, live: false, warned: 0 };
      this.bags.push(bag);
    }
    bag.live = true;
    bag.t = 0;
    bag.warned = 0;
    bag.items = items;
    bag.group.visible = true;
    bag.group.position.set(pos.x, floor > -Infinity ? floor : pos.y, pos.z);
    bag.group.rotation.y = Math.random() * 6;
    (bag.beam.material as THREE.ShaderMaterial).uniforms.uCol!.value.set(RARITY_COLOR[best]);
    bag.beam.scale.setScalar(best === 'common' ? 0.6 : 1 + RARITY_RANK[best] * 0.25);
    bag.beam.position.y = 2.5 * bag.beam.scale.y;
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
      (b.beam.material as THREE.ShaderMaterial).uniforms.uT!.value = b.t;
      b.group.children[0]!.position.y = Math.max(0, Math.sin(Math.min(1, b.t * 3) * Math.PI) * 0.5);
      b.warned -= dt;
      const d = Math.hypot(pl.pos.x - b.group.position.x, pl.pos.z - b.group.position.z);
      if (d < 1.7 && Math.abs(pl.pos.y - b.group.position.y) < 2.5 && b.t > 0.4 && !g.state.dead) {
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
            bus.emit('toast', { text: 'Saddlebags full', kind: 'warn' });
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
  }
}
