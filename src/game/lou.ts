// Lariat Lou's rope, for the eye and the ear: whirled over his head, thrown,
// and taut between his saddle and whoever it has found. (What it does is the
// `rope` attack in mobs/mob.ts; when he throws it, louFight in mobs/brains.ts.)
// Thrown the first time, he calls in one hand with a rope of his own, and from
// then on they work as two ropers do: whoever one of them has caught, the other
// rides down.
import * as THREE from 'three';
import { bus } from '../core/events';
import { makeLit } from '../render/lit';
import type { Game, System } from './game';
import { Strand } from './lariat';
import { sag } from './lariat-logic';
import { RiderBody } from './mobs/body';
import type { Mob } from './mobs/mob';
import { LOU_ROPE } from './mobs/shouts';

const LOU = 'elite_lariat_lou';
/** Points along the rope, and round the loop. */
const K = 18;
const R = 16;
/** Thicker than the drifter's own: it has to be seen coming from fifteen metres on a phone. */
const THICK = 0.034;
const WIDE = 0.75;
const RAWHIDE = new THREE.Color(0xd9b67a);

/** Whom he calls, how long he lies there first, and how far off they ride in from (metres from the drifter). */
export const HAND = { def: 'tin_rider', after: 2.2, off: 34 } as const;

const _tip = new THREE.Vector3();
const _hand = new THREE.Vector3();
const _end = new THREE.Vector3();

type Hold = 'whirl' | 'fly' | 'held' | null;

export class LouRope implements System {
  private ropes = new Map<number, Rope>();
  private hand: Mob | null = null;
  private downAt = -1;
  private told = false;

  constructor(private readonly g: Game) {}

  update(dt: number): void {
    const g = this.g;
    const lou = g.mobs.list.find((o) => o.def.id === LOU && !o.dead) ?? null;
    if (this.hand && (this.hand.dead || !g.mobs.list.includes(this.hand))) this.hand = null;
    if (lou) this.call(lou);
    for (const m of [lou, this.hand]) {
      if (!m) continue;
      let r = this.ropes.get(m === lou ? 0 : 1);
      if (!r) this.ropes.set(m === lou ? 0 : 1, (r = new Rope(g)));
      if (r.update(m, dt) !== 'held') continue;
      if (!this.told) {
        this.told = true;
        bus.emit('toast', { text: 'Roped! Roll to slip the loop.', kind: 'info' });
      }
      // (the other one comes at whoever is held: time enough to roll out of the one and past the other)
      const other = m === lou ? this.hand : lou;
      if (other && !other.afoot && !other.busy) other.mem.chargeAt = other.time;
    }
    if (!lou) this.ropes.get(0)?.away();
    if (!this.hand) this.ropes.get(1)?.away();
  }

  /** Off his horse for the first time: one shout, and somebody comes. Once in a fight. */
  private call(lou: Mob): void {
    if (!lou.afoot || !lou.aggro || lou.mem.hand === 1 || this.hand) {
      this.downAt = -1;
      return;
    }
    if (this.downAt < 0) this.downAt = lou.time;
    if (lou.time - this.downAt < HAND.after || lou.staggered) return;
    const g = this.g;
    const p = g.player.pos;
    // from beyond Lou by choice, else from wherever there is level ground to ride in over, and nothing between
    const to = Math.atan2(lou.wpos.x - p.x, lou.wpos.z - p.z);
    for (const off of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6, Math.PI]) {
      const x = p.x + Math.sin(to + off) * HAND.off;
      const z = p.z + Math.cos(to + off) * HAND.off;
      const y = g.physics.groundY(x, p.y + 3, z, 6);
      if (y === -Infinity || Math.abs(y - lou.wpos.y) > 1.5) continue;
      if (!g.physics.lineOfSight(_tip.set(x, y + 1.6, z), _hand.set(p.x, p.y + 1.6, p.z))) continue;
      const m = g.mobs.spawnAdd(lou, HAND.def, x, z);
      if (!m) return;
      m.mem.hand = lou.mem.hand = 1;
      m.transient = true;
      m.setAggro(true);
      this.hand = m;
      g.mobs.bark(lou, LOU_ROPE);
      g.sound.cue('lariat_throw', lou.wpos);
      return;
    }
  }
}

/** One roper's rope. */
class Rope {
  private mesh: THREE.Mesh | null = null;
  private pos = new Float32Array((K + R + 1) * 4 * 3);
  private rope = new Strand(K, THICK, 0);
  private loop = new Strand(R + 1, THICK, K * 4);
  private was: Hold = null;
  private spin = 0;
  private whoosh = 0;

  constructor(private readonly g: Game) {}

  /** What it has just become, or null. */
  update(m: Mob, dt: number): Hold {
    const g = this.g;
    const now = m.roping(_tip);
    const turned = now !== this.was;
    if (turned) this.turn(now);
    if (!now || !(m.body instanceof RiderBody)) return null;
    this.spin += dt * (now === 'whirl' ? 11 : 6);
    if (now === 'whirl' && (this.whoosh -= dt) <= 0) {
      this.whoosh = 0.5;
      g.sound.cue('lariat_throw', _tip, 0.5);
    }
    m.body.man.human.sockets.handR.getWorldPosition(_hand);
    this.draw(now);
    return turned ? now : null;
  }

  away(): void {
    if (this.was) this.turn(null);
  }

  private turn(now: Hold): void {
    const g = this.g;
    this.was = now;
    this.whoosh = 0;
    if (now) this.build();
    if (this.mesh) this.mesh.visible = !!now;
    if (now === 'fly') g.sound.cue('lariat_throw', _tip);
    if (now !== 'held') return;
    g.sound.cue('lariat_snap', _tip);
    g.cam.shake(0.25);
  }

  private build(): void {
    if (this.mesh) return;
    const n = (K + R + 1) * 4;
    const col = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const sh = i % 2 ? 0.8 : 1;
      col.set([RAWHIDE.r * sh, RAWHIDE.g * sh, RAWHIDE.b * sh, 0], i * 4);
    }
    const idx: number[] = [];
    this.rope.indices(idx);
    this.loop.indices(idx);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
    geo.setIndex(idx);
    this.mesh = new THREE.Mesh(geo, makeLit({ rim: 0.5, side: THREE.DoubleSide }));
    this.mesh.name = "lou's rope";
    this.mesh.frustumCulled = false;
    this.g.gfx.scene.add(this.mesh);
  }

  private draw(now: 'whirl' | 'fly' | 'held'): void {
    // over his head it is a flat ring, wide of him; round the drifter it has closed up
    const wide = now === 'held' ? 0.4 : WIDE;
    const L = this.loop.pts;
    for (let i = 0; i <= R; i++) {
      const a = (i / R) * Math.PI * 2 + this.spin;
      L[i]!.set(_tip.x + Math.cos(a) * wide, _tip.y + (now === 'whirl' ? Math.sin(a + 0.7) * 0.12 : 0), _tip.z + Math.sin(a) * wide);
    }
    // the rope meets the loop on the side nearest his hand
    if (now === 'whirl') _end.copy(L[0]!);
    else {
      _end.subVectors(_hand, _tip).setY(0);
      if (_end.lengthSq() < 1e-6) _end.set(1, 0, 0);
      _end.normalize().multiplyScalar(wide).add(_tip);
    }
    const dist = _hand.distanceTo(_end);
    const slack = now === 'held' ? 0.12 : 1;
    for (let i = 0; i < K; i++) {
      const u = i / (K - 1);
      const p = this.rope.pts[i]!.lerpVectors(_hand, _end, u);
      p.y -= sag(u, dist, slack);
    }
    this.rope.write(this.pos);
    this.loop.write(this.pos);
    (this.mesh!.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }
}
