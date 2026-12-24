// The Mission of the Brass Bell, the parts of it that move: the padres' door
// in the gate hall (black iron on old timber, and Brother Ignacio's key the
// only way through it), and the bell that tolls over the west mesa for as long
// as the Deacon is alive to have it rung.
import * as THREE from 'three';
import { MeshBuilder, shade, type Col } from '../chars/build';
import { bus } from '../core/events';
import type { RAPIER } from '../physics/physics';
import { castsDynamic } from '../render/shadows';
import { MISSION } from '../world/mission';
import { MISSION_TOP } from '../world/place-data';
import type { Game, System } from './game';
import { rideMaterial } from './rides';
import { aheadFlag } from './quests/questlog';
import { MISSION_DOOR, missionDoorBar } from './ride-solids';

export { MISSION_DOOR };
/** The niche over the arch (world/places/won.ts). */
const GATE_BELL = { x: 126.9, y: MISSION.gateY + 7.2, z: 238 };
const OPEN_FLAG = 'mission:gate_open';
const SILENCED = 'script:mission:bell_silenced';

const OAK: Col = 0x3d2a1e;
const IRON: Col = 0x242120;

export class Mission implements System {
  /** The bell is down (deacon-fall.ts): nothing tolls from the tower. */
  bellDown = false;
  /** 0 shut, 1 thrown back against the walls. */
  swing = 0;
  private g: Game;
  private leaves: THREE.Group[] = [];
  private bar: RAPIER.Collider;
  private isOpen = false;
  private tollT = 4;
  private ringT = 9;
  private anchor = { x: MISSION_DOOR.x + 0.9, y: MISSION_DOOR.y + 1.2, z: MISSION_DOOR.z };
  private bell = { x: MISSION_TOP.tower.x, y: MISSION.top + 15.5, z: MISSION_TOP.tower.z };

  constructor(g: Game) {
    this.g = g;
    const D = MISSION_DOOR;
    // one leaf, hinged on local x = 0, hanging toward +x; the east face is local +z
    const m = new MeshBuilder();
    const w = D.half;
    const h = D.height;
    for (let i = 0; i < 5; i++) m.box((i + 0.5) * (w / 5), h / 2, 0, w / 5 - 0.012, h, 0.11, shade(OAK, 0.86 + 0.07 * ((i * 7) % 4)), 0);
    for (const y of [0.32, h * 0.5, h - 0.34]) {
      m.box(w / 2, y, 0, w, 0.13, 0.16, IRON, 0.4);
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) m.blob((i + 0.5) * (w / 5), y, s * 0.085, 0.03, 0.03, 0.02, 4, 2, 0x55504c, 0.5);
    }
    m.rod([0.05, 0.4, 0.07], [w - 0.06, h * 0.5 - 0.1, 0.07], 0.022, 0.022, 4, IRON, 0.4);
    // the ring and the lock plate, at the meeting edge
    m.box(w - 0.2, 1.25, 0.075, 0.22, 0.34, 0.04, IRON, 0.5);
    m.blob(w - 0.2, 1.2, 0.1, 0.022, 0.035, 0.012, 4, 2, 0x0c0a0a, 0);
    for (let i = 0; i < 8; i++) {
      const a0 = (i / 8) * Math.PI * 2;
      const a1 = ((i + 1) / 8) * Math.PI * 2;
      m.rod([w - 0.42 + Math.cos(a0) * 0.1, 1.42 + Math.sin(a0) * 0.1, 0.09], [w - 0.42 + Math.cos(a1) * 0.1, 1.42 + Math.sin(a1) * 0.1, 0.09], 0.014, 0.014, 4, 0x6a5a40, 0.6);
    }
    const geo = m.geometry();
    for (const side of [-1, 1]) {
      const leaf = new THREE.Group();
      const mesh = new THREE.Mesh(geo, rideMaterial());
      mesh.frustumCulled = false;
      // the door faces east (out toward the gate); the leaves meet in the middle
      mesh.rotation.y = Math.PI / 2;
      if (side > 0) mesh.scale.x = -1;
      leaf.add(mesh);
      leaf.position.set(D.x, D.y, D.z - side * D.half);
      leaf.userData.side = side;
      castsDynamic(leaf);
      g.gfx.scene.add(leaf);
      this.leaves.push(leaf);
    }
    this.bar = missionDoorBar(g.physics.world);

    g.rpg.interact.add({
      id: 'mission_gate',
      pos: this.anchor,
      radius: 2.8,
      label: 'Unlock the door',
      icon: 'interact',
      kind: 'quest',
      priority: 0.8,
      enabled: () => !this.isOpen,
      use: () => this.tryOpen(),
    });

    // (killed before the last of his flock, he is dead all the same after a reload; once Ada has heard, a day's run has him back)
    const slain = (): boolean => !g.state.getFlag(SILENCED) && !!g.state.getFlag(aheadFlag('mq05', 5));
    g.mobs.barred = (s) => !!s.camp?.startsWith('mission.') && (this.fallen() || (s.def === 'boss_deacon' && slain()));

    this.isOpen = !!g.state.getFlag(OPEN_FLAG) || new URLSearchParams(location.search).has('unlock');
    if (this.isOpen) this.swing = 1;
    this.bar.setEnabled(!this.isOpen);
    this.pose();
  }

  /** He is down, and Ada has not heard: from there on the flag has them gone, or a day's run has them back. */
  private fallen(): boolean {
    return !this.g.state.getFlag(SILENCED) && this.g.rpg.quests.past('mq05', 6);
  }

  /**
   * His flock lose the man they served: they break off and run, and nobody
   * takes their place. (Three of them kept at the drifter over his body, and
   * the page of his book waited for them.) Not before the quest has its eight.
   */
  private rout(): void {
    if (!this.fallen()) return;
    for (const m of this.g.mobs.list) if (m.camp?.startsWith('mission.')) this.g.mobs.dismiss(m, true);
  }

  private wanted(): boolean {
    const q = this.g.rpg.quests;
    return q.list('active').some((v) => {
      const o = q.def(v.id)?.objectives[v.current];
      return o?.type === 'interact' && o.id === 'mission_gate';
    });
  }

  private tryOpen(): void {
    const g = this.g;
    if (!g.state.hasItem('mission_key')) {
      bus.emit('toast', { text: 'Locked. Black iron, and a keyhole as long as your hand.', kind: 'warn' });
      g.sound.cue('creak', this.anchor);
      return;
    }
    this.isOpen = true;
    g.state.setFlag(OPEN_FLAG, 1);
    this.bar.setEnabled(false);
    bus.emit('interact', { id: 'mission_gate', kind: 'quest' });
    bus.emit('sfx', { name: 'door', pos: this.anchor });
    g.sound.cue('creak', this.anchor);
    g.cam.shake(0.12);
  }

  private pose(): void {
    // ease out, with a little bounce off the wall
    const u = this.swing;
    const e = 1 - (1 - u) * (1 - u);
    const a = e * 1.75 + Math.sin(u * Math.PI) * 0.08;
    for (const leaf of this.leaves) leaf.rotation.y = (leaf.userData.side as number) * a;
  }

  update(dt: number): void {
    const g = this.g;
    const p = g.player.pos;
    if (this.isOpen && this.swing < 1) {
      this.swing = Math.min(1, this.swing + dt / 1.5);
      this.pose();
    }
    // a save that opened the door before the quest asked for it still gets its credit
    if (this.isOpen && Math.abs(p.x - MISSION_DOOR.x) < 6 && Math.abs(p.z - MISSION_DOOR.z) < 6 && this.wanted()) bus.emit('interact', { id: 'mission_gate', kind: 'quest' });

    this.rout();

    // won: somebody rings the small one over the gate, now and then
    if ((g.world?.dresser.stages.mission ?? 1) >= 2) {
      this.ringT -= dt;
      if (this.ringT <= 0) {
        this.ringT = 38 + Math.random() * 30;
        if (Math.hypot(p.x - GATE_BELL.x, p.z - GATE_BELL.z) < 125 && !g.mobs.inCombat) g.sound.cue('gate_bell', GATE_BELL);
      }
    }

    // the bell: it carries to Boot Hill and no further
    // (it falls silent with him, not when Ada hears of it)
    if (this.bellDown || g.state.getFlag(SILENCED) || g.rpg.quests.past('mq05', 6)) return;
    const d = Math.hypot(p.x - this.bell.x, p.z - this.bell.z);
    if (d > 150) {
      this.tollT = 2;
      return;
    }
    this.tollT -= dt;
    if (this.tollT <= 0) {
      this.tollT = 11 + (d < 40 ? 0 : 6);
      g.sound.cue('bell_toll', this.bell);
    }
  }
}
