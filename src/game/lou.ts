// Lariat Lou's rope, for the eye and the ear: whirled over his head, thrown,
// and taut between his saddle and whoever it has found. (What it does is the
// `rope` attack in mobs/mob.ts; when he throws it, louFight in mobs/brains.ts.)
import * as THREE from 'three';
import { bus } from '../core/events';
import { makeLit } from '../render/lit';
import type { Game, System } from './game';
import { Strand } from './lariat';
import { sag } from './lariat-logic';
import { RiderBody } from './mobs/body';

const LOU = 'elite_lariat_lou';
/** Points along the rope, and round the loop. */
const K = 18;
const R = 16;
/** Thicker than the drifter's own: it has to be seen coming from fifteen metres on a phone. */
const THICK = 0.034;
const WIDE = 0.75;
const RAWHIDE = new THREE.Color(0xd9b67a);

const _tip = new THREE.Vector3();
const _hand = new THREE.Vector3();
const _end = new THREE.Vector3();

export class LouRope implements System {
  private mesh: THREE.Mesh | null = null;
  private pos = new Float32Array((K + R + 1) * 4 * 3);
  private rope = new Strand(K, THICK, 0);
  private loop = new Strand(R + 1, THICK, K * 4);
  private was: 'whirl' | 'fly' | 'held' | null = null;
  private spin = 0;
  private whoosh = 0;
  private told = false;

  constructor(private readonly g: Game) {}

  update(dt: number): void {
    const g = this.g;
    const m = g.mobs.list.find((o) => o.def.id === LOU && !o.dead);
    const now = m?.roping(_tip) ?? null;
    if (now !== this.was) this.turn(now);
    if (!m || !now || !(m.body instanceof RiderBody)) return;
    this.spin += dt * (now === 'whirl' ? 11 : 6);
    if (now === 'whirl' && (this.whoosh -= dt) <= 0) {
      this.whoosh = 0.5;
      g.sound.cue('lariat_throw', _tip, 0.5);
    }
    m.body.man.human.sockets.handR.getWorldPosition(_hand);
    this.draw(now);
  }

  private turn(now: 'whirl' | 'fly' | 'held' | null): void {
    const g = this.g;
    this.was = now;
    this.whoosh = 0;
    if (now) this.build();
    if (this.mesh) this.mesh.visible = !!now;
    if (now === 'fly') g.sound.cue('lariat_throw', _tip);
    if (now !== 'held') return;
    g.sound.cue('lariat_snap', _tip);
    g.cam.shake(0.25);
    if (this.told) return;
    this.told = true;
    bus.emit('toast', { text: 'Roped! Roll to slip the loop.', kind: 'info' });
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
