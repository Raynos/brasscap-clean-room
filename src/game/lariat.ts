// The lariat. One button: whirl, cast, and the loop goes for whatever is in
// the middle of the view. A post is practice. A man is dragged off his feet
// (or out of his saddle). A snag at the lip of a face is a way up it, and
// from the top the same rope is a way down.
import * as THREE from 'three';
import { changedPrefix } from '../render/stream';
import { bus } from '../core/events';
import { Rng } from '../core/noise';
import { input } from '../input';
import { GROUPS_PLATFORM, RAPIER } from '../physics/physics';
import { makeLit } from '../render/lit';
import { LARIAT_ANCHORS, LARIAT_POSTS, type LariatAnchor, type LariatPost } from '../world/lariat';
import { getSkill } from './data/skills';
import type { Game, System } from './game';
import { ROPE, choose, flyTime, haulEase, haulPoint, markSize, sag, type Candidate } from './lariat-logic';
import { RiderBody } from './mobs/body';
import type { Mob } from './mobs/mob';
import { playerHit } from './rules/combat';

type Phase = 'idle' | 'whirl' | 'fly' | 'hold' | 'haul' | 'vault' | 'step' | 'drop' | 'reel';

type Target =
  | { kind: 'none' }
  | { kind: 'post'; post: LariatPost; y: number }
  | { kind: 'mob'; mob: Mob }
  | { kind: 'anchor'; a: LariatAnchor; down: boolean };

/** Points along the rope, and round the loop. */
const K = 22;
const R = 16;
const ROPE_R = 0.021;
const LOOP_R = 0.026;
const RAWHIDE = new THREE.Color(0xc2a06a);
const RAWHIDE_D = new THREE.Color(0x8a6a40);

const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _t = new THREE.Vector3();
const _n1 = new THREE.Vector3();
const _n2 = new THREE.Vector3();
const _u = new THREE.Vector3();
const _w = new THREE.Vector3();
const _hand = new THREE.Vector3();
const _t3 = { x: 0, y: 0, z: 0 };
const _p3: [number, number, number] = [0, 0, 0];

/** A thin four-sided tube through `n` points (closed for the loop), rewritten every frame. */
export class Strand {
  readonly pts: THREE.Vector3[] = [];
  constructor(
    readonly n: number,
    readonly r: number,
    readonly first: number,
  ) {
    for (let i = 0; i < n; i++) this.pts.push(new THREE.Vector3());
  }

  indices(out: number[]): void {
    for (let i = 0; i + 1 < this.n; i++) {
      const a = this.first + i * 4;
      const b = a + 4;
      for (let k = 0; k < 4; k++) {
        const k1 = (k + 1) % 4;
        out.push(a + k, b + k, a + k1, a + k1, b + k, b + k1);
      }
    }
  }

  write(pos: Float32Array): void {
    const P = this.pts;
    for (let i = 0; i < this.n; i++) {
      const p0 = P[Math.max(0, i - 1)]!;
      const p1 = P[Math.min(this.n - 1, i + 1)]!;
      _t.subVectors(p1, p0);
      if (_t.lengthSq() < 1e-10) _t.set(0, 1, 0);
      _t.normalize();
      _n1.crossVectors(_t, Math.abs(_t.y) > 0.95 ? _w.set(1, 0, 0) : UP).normalize();
      _n2.crossVectors(_t, _n1);
      const p = P[i]!;
      const o = (this.first + i * 4) * 3;
      for (let k = 0; k < 4; k++) {
        const s1 = k === 0 ? 1 : k === 2 ? -1 : 0;
        const s2 = k === 1 ? 1 : k === 3 ? -1 : 0;
        pos[o + k * 3] = p.x + (_n1.x * s1 + _n2.x * s2) * this.r;
        pos[o + k * 3 + 1] = p.y + (_n1.y * s1 + _n2.y * s2) * this.r;
        pos[o + k * 3 + 2] = p.z + (_n1.z * s1 + _n2.z * s2) * this.r;
      }
    }
  }
}

function reticleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uA: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `precision highp float; varying vec2 vUv; uniform float uT; uniform float uA;
      void main(){
        float r = length(vUv);
        float ring = smoothstep(0.1, 0.0, abs(r - 0.78)) ;
        float ang = atan(vUv.y, vUv.x) + uT * 1.4;
        float dash = smoothstep(0.1, 0.35, abs(sin(ang * 3.0)));
        float a = ring * dash * uA * (0.75 + 0.25 * sin(uT * 5.0));
        gl_FragColor = vec4(vec3(1.9, 1.35, 0.5) * a, 0.0);
      }`,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
    transparent: true,
  });
}

export class Lariat implements System {
  phase: Phase = 'idle';
  private g: Game;
  private target: Target = { kind: 'none' };
  private t = 0;
  private dur = 0;
  private cd = 0;
  /** Game time the next hogtie is ready. */
  private tieAt = -1;
  /** Loop centre, its radius and the way its opening faces. */
  private tip = new THREE.Vector3();
  private loopR = 0.55;
  private loopN = new THREE.Vector3(0, 1, 0);
  private from = new THREE.Vector3();
  private aim = new THREE.Vector3();
  private slack = 1;
  private twang = 0;
  private spin = 0;
  /** Hauling: where it began, the point under the lip, how far along (m) and how long the way is. */
  private start: [number, number, number] = [0, 0, 0];
  private lip: [number, number, number] = [0, 0, 0];
  private len = 1;
  private s = 0;
  private v = 0;
  private floor: RAPIER.Collider;
  private mesh: THREE.Mesh;
  private pos: Float32Array;
  private rope = new Strand(K, ROPE_R, 0);
  private loop = new Strand(R + 1, LOOP_R, K * 4);
  private reticle: THREE.Mesh;
  private reticleMat = reticleMaterial();
  private pick: Target = { kind: 'none' };
  private pickT = 0;
  private hinted = false;
  private rng = new Rng(7117);
  private rand = { next: () => this.rng.next() };
  private postY = new Map<string, number>();

  constructor(g: Game) {
    this.g = g;
    this.floor = g.physics.world.createCollider(RAPIER.ColliderDesc.cuboid(0.3, 0.05, 0.3).setTranslation(0, -420, 0).setCollisionGroups(GROUPS_PLATFORM));
    this.floor.setEnabled(false);

    // the rope and its loop: one mesh, rewritten while it is out
    const verts = (K + R + 1) * 4;
    this.pos = new Float32Array(verts * 3);
    const col = new Float32Array(verts * 4);
    for (let i = 0; i < K + R + 1; i++) {
      // the braid: a darker turn every few hands
      const c = i >= K ? RAWHIDE : i % 3 === 0 ? RAWHIDE_D : RAWHIDE;
      for (let k = 0; k < 4; k++) {
        const o = (i * 4 + k) * 4;
        const sh = k % 2 ? 0.86 : 1;
        col[o] = c.r * sh;
        col[o + 1] = c.g * sh;
        col[o + 2] = c.b * sh;
        col[o + 3] = 0;
      }
    }
    const idx: number[] = [];
    this.rope.indices(idx);
    this.loop.indices(idx);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.StreamDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
    geo.setIndex(idx);
    this.mesh = new THREE.Mesh(geo, makeLit({ rim: 0.5, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    g.gfx.scene.add(this.mesh);

    // where the loop will land, while there is something to land it on
    this.reticle = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.reticleMat);
    this.reticle.frustumCulled = false;
    this.reticle.visible = false;
    this.reticle.renderOrder = 20;
    g.gfx.scene.add(this.reticle);

    for (const a of LARIAT_ANCHORS) {
      g.rpg.interact.add({
        id: `lariat:${a.id}:foot`,
        pos: { x: a.foot[0], y: a.foot[1] + 0.9, z: a.foot[2] },
        radius: 4.5,
        label: 'Throw the lariat',
        icon: 'lariat',
        kind: 'ride',
        priority: 0.8,
        enabled: () => this.ready() && !this.saddled,
        use: () => this.cast({ kind: 'anchor', a, down: false }),
      });
      g.rpg.interact.add({
        id: `lariat:${a.id}:top`,
        pos: { x: a.top[0], y: a.top[1] + 0.9, z: a.top[2] },
        radius: 2.6,
        label: 'Rope down',
        icon: 'lariat',
        kind: 'ride',
        priority: 0.8,
        enabled: () => this.ready() && !this.saddled,
        use: () => this.cast({ kind: 'anchor', a, down: true }),
      });
    }
  }

  /** In the mare's saddle (not at a train's throttle, nor on a rope). */
  private get saddled(): boolean {
    return this.g.player.mode === 'ride' && !!this.g.horse?.mounted;
  }

  /** Rope in hand, hands free. */
  private ready(): boolean {
    const g = this.g;
    return this.phase === 'idle' && this.cd <= 0 && !!g.state.weapon('tool') && (g.player.mode === 'move' || this.saddled) && !g.state.dead;
  }

  private reach(): number {
    return this.g.state.weapon('tool')?.reach ?? 20;
  }

  private postTop(p: LariatPost, out: THREE.Vector3): THREE.Vector3 {
    let y = this.postY.get(p.id);
    if (y === undefined) {
      const gy = this.g.physics.groundY(p.x + 0.6, 60, p.z + 0.6, 80);
      if (gy === -Infinity) return out.set(p.x, this.g.player.pos.y + p.h, p.z);
      y = gy;
      this.postY.set(p.id, y);
    }
    return out.set(p.x, y + p.h, p.z);
  }

  /** What the loop would go for from here. */
  private choose(): Target {
    const g = this.g;
    const pl = g.player;
    const p = pl.pos;
    const facing = g.cam.yaw;
    const reach = this.reach();
    // a snag: stand at its foot and look up at it, or stand by it on top
    for (const a of this.saddled ? [] : LARIAT_ANCHORS) {
      if (Math.hypot(a.top[0] - p.x, a.top[2] - p.z) < ROPE.topReach && Math.abs(a.top[1] - p.y) < 2.5) return { kind: 'anchor', a, down: true };
      const df = Math.hypot(a.foot[0] - p.x, a.foot[2] - p.z);
      if (df < ROPE.footReach && Math.abs(a.foot[1] - p.y) < 5 && Math.hypot(a.hook[0] - p.x, a.hook[1] - p.y, a.hook[2] - p.z) < reach + 8) {
        const c = choose([{ what: a, dist: Math.hypot(a.hook[0] - p.x, a.hook[2] - p.z), heading: Math.atan2(a.hook[0] - p.x, a.hook[2] - p.z) }], facing, 60, 1.4);
        if (c) return { kind: 'anchor', a, down: false };
      }
    }
    const list: Candidate<Target>[] = [];
    for (const post of LARIAT_POSTS) {
      const d = Math.hypot(post.x - p.x, post.z - p.z);
      if (d > reach || d < 1.2) continue;
      this.postTop(post, _a);
      if (Math.abs(_a.y - p.y) > 6) continue;
      list.push({ what: { kind: 'post', post, y: _a.y }, dist: d, heading: Math.atan2(post.x - p.x, post.z - p.z) });
    }
    pl.center(_b).setY(p.y + 1.5);
    for (const m of g.mobs.list) {
      // (the Queen on the roofs: no ring over her open mouth until her teeth are in the wood)
      if (!m.targetable || (m.mem.bore === 1 && m.mem.open !== 1)) continue;
      const d = Math.hypot(m.wpos.x - p.x, m.wpos.z - p.z);
      if (d > reach || Math.abs(m.wpos.y - p.y) > 7) continue;
      list.push({ what: { kind: 'mob', mob: m }, dist: d, heading: Math.atan2(m.wpos.x - p.x, m.wpos.z - p.z) });
    }
    list.sort((x, y) => x.dist - y.dist);
    for (let tries = 0; tries < 3; tries++) {
      const c = choose(list, facing, reach, 0.75);
      if (!c) break;
      // nothing through a wall
      if (c.what.kind === 'mob' && !g.physics.clearShot(_b, c.what.mob.center(_c))) {
        list.splice(list.indexOf(c), 1);
        continue;
      }
      return c.what;
    }
    return { kind: 'none' };
  }

  private where(tg: Target, out: THREE.Vector3): THREE.Vector3 {
    const pl = this.g.player;
    switch (tg.kind) {
      case 'post':
        return out.set(tg.post.x, tg.y - 0.22, tg.post.z);
      case 'mob':
        return tg.mob.center(out).setY(tg.mob.wpos.y + tg.mob.height * (tg.mob.body instanceof RiderBody ? 0.78 : 0.62));
      case 'anchor':
        return out.set(tg.a.hook[0], tg.a.hook[1], tg.a.hook[2]);
      default: {
        const yaw = this.g.cam.yaw;
        return out.set(pl.pos.x + Math.sin(yaw) * ROPE.miss, pl.pos.y + 0.5, pl.pos.z + Math.cos(yaw) * ROPE.miss);
      }
    }
  }

  private hand(out: THREE.Vector3): THREE.Vector3 {
    return this.g.player.human.sockets.handR.getWorldPosition(out);
  }

  /** Whirl and throw at something. */
  cast(tg: Target): void {
    if (!this.ready()) return;
    const g = this.g;
    const pl = g.player;
    this.target = tg;
    this.t = 0;
    this.slack = 1;
    this.twang = 0;
    this.loopR = 0.55;
    this.where(tg, this.aim);
    pl.yaw = Math.atan2(this.aim.x - pl.pos.x, this.aim.z - pl.pos.z);
    if (tg.kind === 'anchor' && tg.down) {
      // the loop goes over the snag by hand; then over the edge
      this.tip.copy(this.aim);
      this.loopN.set(0, 1, 0);
      this.loopR = 0.16;
      this.slack = 0.3;
      this.beginStep(tg.a);
      g.sound.cue('lariat_snap', pl.pos, 0.7);
    } else {
      this.phase = 'whirl';
      pl.anim.play('lasso_spin');
      g.sound.cue('lariat_throw', pl.pos);
    }
    this.mesh.visible = true;
    this.reticle.visible = false;
    if (!this.hinted) this.hinted = true;
  }

  private beginFly(): void {
    const pl = this.g.player;
    this.phase = 'fly';
    this.t = 0;
    this.from.copy(this.tip);
    this.where(this.target, this.aim);
    this.dur = flyTime(this.from.distanceTo(this.aim));
    pl.anim.stop('lasso_spin');
    pl.anim.play('throw', { speed: 1.7 });
  }

  private caught(): void {
    const g = this.g;
    const pl = g.player;
    const tg = this.target;
    this.t = 0;
    if (tg.kind === 'none') {
      this.beginReel();
      return;
    }
    this.phase = 'hold';
    this.twang = 1;
    this.slack = 0;
    g.sound.cue('lariat_snap', this.tip);
    g.cam.shake(0.14);
    if (tg.kind === 'post') {
      this.dur = 0.5;
      g.vfx.dust(_a.copy(this.aim), 0.5);
      bus.emit('script', { key: 'lariat:post' });
    } else if (tg.kind === 'anchor') {
      this.dur = 0.2;
      g.vfx.dust(_a.copy(this.aim), 0.6);
    } else {
      this.dur = 0.75;
      this.snare(tg.mob);
    }
    void pl;
  }

  /** The loop closes on a man. */
  private snare(m: Mob): void {
    const g = this.g;
    const pl = g.player;
    const w = g.state.weapon('tool');
    if (!w || m.dead) return;
    _n1.set(pl.pos.x - m.wpos.x, 0, pl.pos.z - m.wpos.z);
    const d = _n1.length();
    _n1.normalize();
    const big = !!m.def.boss || !!m.def.elite || m.def.scale > 1.6;
    const rider = m.body instanceof RiderBody;
    const hit = playerHit({ weapon: w, level: g.state.level, targetLevel: m.level, power: g.state.power, rng: this.rand });
    g.hitstop(0.06);
    // the tie: four seconds on the ground, when he has the wind for it (the card's cooldown and cost)
    const hog = w.skills.includes('lariat_hogtie') ? getSkill('lariat_hogtie') : undefined;
    let tie = 0;
    if (hog && !big && g.time >= this.tieAt && g.state.spendStamina(hog.cost)) {
      this.tieAt = g.time + hog.cooldown;
      tie = hog.params.holdSeconds!;
    }
    if (rider && m.def.id === 'elite_lariat_lou' && !m.afoot) {
      // too much man to be done with by a fall, but he comes off like any other
      g.mobs.damage(m, Math.max(1, hit.damage), { dir: _n1.clone(), kind: 'melee' });
      if (m.dead) return;
      m.unseat();
      bus.emit('script', { key: 'lariat:unhorse' });
      bus.emit('toast', { text: 'Unhorsed!', kind: 'info' });
      g.cam.shake(0.3);
      return;
    }
    if (rider && !big) {
      // out of the saddle: the fall does the rest
      const tough = !!m.def.rareOf;
      (m.body as RiderBody).unhorse(!tough);
      bus.emit('script', { key: 'lariat:unhorse' });
      bus.emit('toast', { text: tough ? 'Dragged half out of the saddle!' : 'Unhorsed!', kind: 'info' });
      g.cam.shake(0.3);
      g.mobs.damage(m, tough ? Math.ceil(m.maxHp * 0.45) : m.hp + 1, { dir: _n1.clone(), stagger: 1, staggerMult: 3, kind: 'melee', pierceArmor: 1 });
      if (!m.dead) m.roped(_n1.x, _n1.z, ROPE.pull * 0.6, tie || ROPE.down + 0.8, !!tie);
      return;
    }
    g.mobs.damage(m, Math.max(1, hit.damage), { dir: _n1.clone(), stagger: w.stagger ?? 0.7, staggerMult: big ? 0.5 : 3, kind: 'melee' });
    if (m.dead) return;
    if (big) {
      // too much man to move: it checks him, no more
      m.roped(_n1.x, _n1.z, 2, 0.5);
      return;
    }
    // dragged to arm's length and left on his back
    const pull = Math.min(ROPE.pull, Math.max(0, d - 2.2) * 5.2);
    m.roped(_n1.x, _n1.z, pull, tie || ROPE.down, !!tie);
    if (tie) g.hud.number(m.center(_c).setY(m.wpos.y + m.height + 0.3), 'TIED', 'crit');
  }

  private beginHaul(a: LariatAnchor): void {
    const g = this.g;
    const pl = g.player;
    this.phase = 'haul';
    this.s = 0;
    this.v = 0;
    this.start = [pl.pos.x, pl.pos.y, pl.pos.z];
    // under the lip, a boot's length out from the face
    const ox = a.foot[0] - a.hook[0];
    const oz = a.foot[2] - a.hook[2];
    const ol = Math.hypot(ox, oz) || 1;
    this.lip = [a.hook[0] + (ox / ol) * 0.75, a.hook[1] - 1.75, a.hook[2] + (oz / ol) * 0.75];
    this.len = Math.hypot(this.lip[0] - this.start[0], this.lip[1] - this.start[1], this.lip[2] - this.start[2]) * 1.06;
    pl.mode = 'ride';
    pl.vel.set(0, 0, 0);
    this.floor.setEnabled(true);
    g.sound.cue('creak', pl.pos);
    g.vfx.dust(_a.copy(pl.pos), 1.2);
  }

  private beginStep(a: LariatAnchor): void {
    const pl = this.g.player;
    this.phase = 'step';
    this.t = 0;
    this.from.copy(pl.pos);
    const ox = a.foot[0] - a.hook[0];
    const oz = a.foot[2] - a.hook[2];
    const ol = Math.hypot(ox, oz) || 1;
    this.lip = [a.hook[0] + (ox / ol) * 0.75, a.hook[1] - 1.75, a.hook[2] + (oz / ol) * 0.75];
    this.start = [a.foot[0], a.foot[1], a.foot[2]];
    this.len = Math.hypot(this.lip[0] - this.start[0], this.lip[1] - this.start[1], this.lip[2] - this.start[2]) * 1.06;
    this.s = this.len;
    this.v = 0;
    pl.mode = 'ride';
    pl.vel.set(0, 0, 0);
    this.floor.setEnabled(true);
  }

  private beginReel(): void {
    this.phase = 'reel';
    this.t = 0;
    this.dur = 0.22;
    this.from.copy(this.tip);
    this.cd = ROPE.cooldown;
  }

  /** Let go of everything (death, a fast travel, a cutscene). */
  private drop(): void {
    const pl = this.g.player;
    this.floor.setEnabled(false);
    pl.anim.stop('climb');
    pl.anim.stop('lasso_spin');
    if (pl.mode === 'ride' && (this.phase === 'haul' || this.phase === 'vault' || this.phase === 'step' || this.phase === 'drop')) pl.mode = 'move';
    this.phase = 'idle';
    this.mesh.visible = false;
  }

  private put(x: number, y: number, z: number, yaw: number): void {
    const pl = this.g.player;
    _t3.x = x;
    _t3.y = y - 0.05;
    _t3.z = z;
    this.floor.setTranslation(_t3);
    pl.carry(x, y, z, 0);
    pl.yaw = yaw;
    pl.vel.set(0, 0, 0);
    pl.impulse.set(0, 0, 0);
    pl.lunge = 0;
    pl.platformVel.set(0, 0, 0);
    pl.human.root.position.copy(pl.pos);
    pl.human.root.rotation.y = pl.yaw;
  }

  pre(dt: number): void {
    const g = this.g;
    const pl = g.player;
    if (this.cd > 0) {
      this.cd -= dt;
      g.hud.cooldown('lariat', Math.max(0, this.cd / ROPE.cooldown), Math.max(0, this.cd));
    }
    if (this.phase === 'idle') {
      if (input.pressed('lariat') && this.ready()) this.cast(this.choose());
      return;
    }
    const riding = this.phase === 'haul' || this.phase === 'vault' || this.phase === 'step' || this.phase === 'drop';
    if (g.state.dead || (riding && pl.mode !== 'ride') || (!riding && pl.mode !== 'move' && pl.mode !== 'roll' && !this.saddled)) {
      this.drop();
      return;
    }
    this.t += dt;
    const tg = this.target;

    switch (this.phase) {
      case 'whirl':
        if (this.t >= ROPE.whirl) this.beginFly();
        break;
      case 'fly': {
        // a man moves; the loop leads him
        if (tg.kind === 'mob') this.where(tg, this.aim);
        if (this.t >= this.dur) {
          this.tip.copy(this.aim);
          this.caught();
        }
        break;
      }
      case 'hold':
        if (tg.kind === 'mob') {
          if (tg.mob.dead && this.t > 0.3) this.beginReel();
          else this.where(tg, this.tip);
        }
        if (this.phase === 'hold' && this.t >= this.dur) {
          if (tg.kind === 'anchor') this.beginHaul(tg.a);
          else this.beginReel();
        }
        break;
      case 'haul': {
        if (tg.kind !== 'anchor') break;
        this.v = Math.min(ROPE.haul, this.v + 60 * dt);
        this.s += this.v * dt;
        const u = Math.min(1, this.s / this.len);
        haulPoint(this.start, this.lip, haulEase(u), _p3);
        const yaw = Math.atan2(tg.a.hook[0] - _p3[0], tg.a.hook[2] - _p3[2]);
        this.put(_p3[0], _p3[1], _p3[2], yaw);
        if (u >= 1) {
          this.phase = 'vault';
          this.t = 0;
          this.from.set(_p3[0], _p3[1], _p3[2]);
        }
        break;
      }
      case 'vault': {
        if (tg.kind !== 'anchor') break;
        const u = Math.min(1, this.t / 0.34);
        const e = u * u * (3 - 2 * u);
        const a = tg.a;
        _a.set(a.top[0], a.top[1], a.top[2]);
        _b.lerpVectors(this.from, _a, e);
        _b.y = this.from.y + (a.top[1] - this.from.y) * Math.min(1, u * 1.5) + Math.sin(u * Math.PI) * 0.45;
        this.put(_b.x, _b.y, _b.z, pl.yaw);
        if (u >= 1) {
          this.floor.setEnabled(false);
          pl.anim.stop('climb');
          pl.mode = 'move';
          g.vfx.dust(_a, 1);
          g.sound.cue('land', pl.pos);
          bus.emit('script', { key: 'lariat:anchor' });
          this.beginReel();
        }
        break;
      }
      case 'step': {
        // off the top: back out over the edge onto the rope
        if (tg.kind !== 'anchor') break;
        const u = Math.min(1, this.t / 0.4);
        const e = u * u * (3 - 2 * u);
        _a.set(this.lip[0], this.lip[1], this.lip[2]);
        _b.lerpVectors(this.from, _a, e);
        _b.y = this.from.y + (this.lip[1] - this.from.y) * e * e + Math.sin(u * Math.PI) * 0.25;
        this.put(_b.x, _b.y, _b.z, Math.atan2(tg.a.hook[0] - this.lip[0], tg.a.hook[2] - this.lip[2]));
        if (u >= 1) {
          this.phase = 'drop';
          this.v = 0;
          g.sound.cue('creak', pl.pos);
        }
        break;
      }
      case 'drop': {
        if (tg.kind !== 'anchor') break;
        // run the rope through the hands, brake for the ground
        const brake = Math.sqrt(2 * 30 * Math.max(0, this.s - 0.4)) + 1.5;
        this.v = Math.min(ROPE.drop, this.v + 26 * dt, brake);
        this.s -= this.v * dt;
        const u = Math.max(0, this.s / this.len);
        haulPoint(this.start, this.lip, u, _p3);
        const yaw = Math.atan2(tg.a.hook[0] - _p3[0], tg.a.hook[2] - _p3[2]);
        this.put(_p3[0], _p3[1], _p3[2], yaw);
        if (u <= 0.001) {
          this.floor.setEnabled(false);
          pl.anim.stop('climb');
          pl.mode = 'move';
          g.vfx.dust(_a.copy(pl.pos), 1.5);
          g.cam.shake(0.18);
          g.sound.cue('land', pl.pos);
          this.beginReel();
        }
        break;
      }
      case 'reel':
        if (this.t >= this.dur) {
          this.phase = 'idle';
          this.mesh.visible = false;
        }
        break;
    }
  }

  update(dt: number): void {
    const g = this.g;
    const pl = g.player;
    this.reticleMat.uniforms.uT!.value += dt;

    if (this.phase === 'idle') {
      this.aimMark(dt);
      return;
    }
    this.reticle.visible = false;
    this.hand(_hand);
    this.spin += dt * 15;
    const tg = this.target;

    // ---- where the loop is, how wide, which way it faces
    switch (this.phase) {
      case 'whirl': {
        const u = Math.min(1, this.t / ROPE.whirl);
        this.tip.set(_hand.x, _hand.y + 0.3 + 0.25 * u, _hand.z);
        this.loopN.set(Math.sin(this.spin) * 0.25, 1, Math.cos(this.spin) * 0.25).normalize();
        this.loopR = 0.35 + 0.3 * u;
        this.slack = 0.2;
        break;
      }
      case 'fly': {
        const u = Math.min(1, this.t / this.dur);
        const d = this.from.distanceTo(this.aim);
        this.tip.lerpVectors(this.from, this.aim, u);
        this.tip.y += Math.sin(u * Math.PI) * d * 0.07;
        _a.subVectors(this.aim, this.from).normalize();
        // flat over the head, opening toward what it is going for as it drops on it
        this.loopN.set(_a.x * 0.5, 1 - 0.4 * Math.sin(u * Math.PI), _a.z * 0.5).normalize();
        this.loopR = 0.62;
        this.slack = 1 - 0.55 * u;
        break;
      }
      case 'hold': {
        if (tg.kind !== 'mob') this.tip.copy(this.aim);
        this.loopN.lerp(UP, Math.min(1, dt * 14)).normalize();
        const r = tg.kind === 'mob' ? tg.mob.radius * 0.75 : tg.kind === 'post' ? 0.2 : 0.16;
        this.loopR += (r - this.loopR) * Math.min(1, dt * 26);
        this.slack = 0;
        break;
      }
      case 'haul':
      case 'vault':
      case 'step':
      case 'drop':
        this.tip.copy(this.aim);
        this.loopR = 0.16;
        this.slack = this.phase === 'vault' ? 0.5 : 0;
        break;
      case 'reel': {
        const u = Math.min(1, this.t / this.dur);
        this.tip.lerpVectors(this.from, _hand, u * u);
        this.loopR = Math.max(0.05, 0.3 * (1 - u));
        this.slack = 0.8;
        break;
      }
    }
    this.twang = Math.max(0, this.twang - dt * 3.2);

    // ---- on the rope: hand over hand going up, sitting back on it going down
    if (this.phase === 'haul' || this.phase === 'drop' || this.phase === 'step') {
      const a = pl.anim;
      a.speed = 0;
      a.grounded = true;
      if (!a.isPlaying('climb')) a.play('climb');
      a.scrub('climb', this.phase === 'drop' ? 0.25 : ((this.s / 1.3) % 1 + 1) % 1);
      a.crouch = this.phase === 'drop' ? 0.3 : 0;
    }

    this.draw();
  }

  /** A ring on whatever a throw from here would catch. */
  private aimMark(dt: number): void {
    const g = this.g;
    this.pickT -= dt;
    const can = this.ready();
    if (this.pickT <= 0) {
      this.pickT = 0.12;
      this.pick = can ? this.choose() : { kind: 'none' };
      if (this.pick.kind === 'anchor' && this.pick.down) this.pick = { kind: 'none' };
    }
    const tg = this.pick;
    const u = this.reticleMat.uniforms.uA!;
    // (on a foe it is a word in passing, not a gate in front of him)
    const most = tg.kind === 'mob' ? 0.45 : 1;
    const show = can && tg.kind !== 'none' && !(tg.kind === 'mob' && tg.mob.dead);
    u.value += ((show ? most : 0) - u.value) * Math.min(1, dt * 10);
    if (!show) {
      if (u.value < 0.02) this.reticle.visible = false;
      return;
    }
    this.where(tg, _a);
    this.reticle.visible = true;
    this.reticle.position.copy(_a);
    this.reticle.quaternion.copy(g.gfx.camera.quaternion);
    const d = g.gfx.camera.position.distanceTo(_a);
    const cam = g.gfx.camera;
    const across = 2 * Math.tan((cam.getEffectiveFOV() * Math.PI) / 360) * cam.aspect * d;
    this.reticle.scale.setScalar(markSize(tg.kind, d, across));
    if (!this.hinted && tg.kind !== 'mob') {
      this.hinted = true;
      bus.emit('toast', { text: tg.kind === 'anchor' ? 'Lariat: throw a loop over the snag to haul yourself up.' : 'Lariat: face the post and throw.', kind: 'info' });
    }
  }

  private draw(): void {
    // the loop: a ring round `tip`, opening along `loopN`
    const n = this.loopN;
    _u.crossVectors(n, Math.abs(n.y) > 0.95 ? _w.set(1, 0, 0) : UP).normalize();
    _w.crossVectors(n, _u).normalize();
    const L = this.loop.pts;
    const spinning = this.phase === 'whirl' || this.phase === 'fly';
    for (let i = 0; i <= R; i++) {
      const a = (i / R) * Math.PI * 2 + (spinning ? this.spin : 0);
      L[i]!.copy(this.tip).addScaledVector(_u, Math.cos(a) * this.loopR).addScaledVector(_w, Math.sin(a) * this.loopR);
    }
    // the honda: where the rope meets the loop, on the side nearest the hand
    _a.subVectors(_hand, this.tip);
    _a.addScaledVector(n, -_a.dot(n));
    if (_a.lengthSq() < 1e-6) _a.copy(_u);
    _a.normalize().multiplyScalar(this.loopR).add(this.tip);
    if (spinning) _a.copy(L[0]!);
    // the rope: hand to honda, hanging by its slack, humming after the snap
    const P = this.rope.pts;
    const dist = _hand.distanceTo(_a);
    _b.subVectors(_a, _hand).normalize();
    _c.crossVectors(_b, UP);
    if (_c.lengthSq() < 1e-6) _c.set(1, 0, 0);
    _c.normalize();
    const hum = this.twang * 0.09 * Math.sin(this.t * 46);
    for (let i = 0; i < K; i++) {
      const u = i / (K - 1);
      const p = P[i]!.lerpVectors(_hand, _a, u);
      p.y -= sag(u, dist, this.slack);
      p.addScaledVector(_c, Math.sin(u * Math.PI * 2) * hum + (this.phase === 'fly' ? Math.sin(u * 9 + this.spin) * 0.05 * (1 - u) : 0));
    }
    this.rope.write(this.pos);
    this.loop.write(this.pos);
    const g = this.mesh.geometry;
    const positions = g.getAttribute('position') as THREE.BufferAttribute;
    changedPrefix(positions, positions.count);
  }
}
