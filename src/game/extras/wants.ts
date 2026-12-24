// What the player's money has put in the world (data/wants.ts): a cup on Mags's bar, a coat on Odalys's form, a bell on the
// mare, a piano that plays. All that stands in one place is one mesh, built again when something in it is bought, so twenty
// things cost a draw for each place and nothing for each thing. None of it is in the baked town.
import * as THREE from 'three';
import { MeshBuilder } from '../../chars/build';
import { bus } from '../../core/events';
import type { Game } from '../game';
import { hasWant, getWant, rungs, saving, shown } from '../data/wants';
import { brassPlate, cupOnBar, longCoat, mareBell } from './want-shapes';

/** The saloon and the store stand on this side of Main Street, their fronts to the west (world/places/brasscap.ts). */
const EAST_X = 238.6;
const WEST = -Math.PI / 2;
const FLOOR = 0.34;
/** In the saloon's frame (world/places/rooms.ts): the bar's face and top, and the back wall the piano is against. */
const BAR = { x: 2.18, z: -6.5, top: FLOOR + 1.09 };

interface Place {
  x: number;
  z: number;
  yaw: number;
  /** Drawn within this many metres. */
  far: number;
  /** What it looks like now, as a key: built again when that changes. */
  state(g: Game): string;
  build(m: MeshBuilder, g: Game): void;
}

const PLACES: Place[] = [
  {
    x: EAST_X, z: 75.2, yaw: WEST, far: 46,
    state: ({ state }) => `${hasWant(state, 'cup')}${hasWant(state, 'piano')}`,
    build(m, { state }) {
      if (hasWant(state, 'cup')) {
        m.push().translate(BAR.x + 0.15, BAR.top, BAR.z - 0.35);
        cupOnBar(m);
        m.pop();
      }
      if (hasWant(state, 'piano')) {
        m.push().translate(-3, FLOOR, -11.0);
        brassPlate(m);
        m.pop();
      }
    },
  },
  {
    x: EAST_X, z: 98, yaw: WEST, far: 50,
    state: ({ state }) => `${shown(state, getWant('longcoat')!) && !hasWant(state, 'longcoat')}`,
    build(m, { state }) {
      if (!shown(state, getWant('longcoat')!) || hasWant(state, 'longcoat')) return;
      m.push().translate(-4.7, FLOOR, -1.5).rotate(0, 0.25, 0);
      longCoat(m);
      m.pop();
    },
  },
];

/** Seconds the piano's roll lasts, and the least between two of its own accord. */
const ROLL = 11;
const REST = 75;

const CUP_WORDS = [
  'Your cup, your coffee. Mind the chip.',
  'Nobody touched it. I looked at them.',
  'That one is on the house. The cup was not.',
  'You drink it standing up. My mother did that.',
];

export class Wants {
  private readonly made = new Map<Place, { key: string; mesh: THREE.Mesh | null; at: THREE.Vector3 }>();
  private bell: THREE.Mesh | null = null;
  private readonly v = new THREE.Vector3();
  private readonly pianoAt = this.spot(EAST_X, 75.2, WEST, -3, 0.9, -9.6);
  private playing = 0;
  private quiet = 12;
  private word = 0;
  private look = 0;

  constructor(private readonly g: Game) {
    const it = g.rpg.interact;
    it.add({
      id: 'want:cup', pos: this.spot(EAST_X, 75.2, WEST, BAR.x - 0.55, FLOOR, BAR.z - 0.35), radius: 1.1, label: 'Your cup', icon: 'mug', priority: 0.1,
      enabled: () => hasWant(g.state, 'cup'),
      use: () => {
        g.sound.cue('glasses', g.player.pos, 0.5);
        g.rpg.panels.openAside('Mags', [CUP_WORDS[this.word++ % CUP_WORDS.length]!]);
      },
    });
    it.add({
      id: 'want:piano', pos: this.pianoAt, radius: 1.7, label: 'Start the piano', icon: 'star',
      enabled: () => hasWant(g.state, 'piano') && this.playing <= 0,
      use: () => this.play(),
    });
    bus.on('money:changed', ({ delta, total }) => this.paid(delta, total));
  }

  /** A place in the frame of something that stands at (x, z). */
  private spot(x: number, z: number, yaw: number, lx: number, ly: number, lz: number): THREE.Vector3 {
    const s = Math.sin(yaw), c = Math.cos(yaw);
    return new THREE.Vector3(x + lx * c + lz * s, this.g.terrain.heightAt(x, z) + ly, z - lx * s + lz * c);
  }

  /** A word, once, when what is being saved for comes within the purse. */
  private paid(delta: number, total: number): void {
    const want = saving(this.g.state);
    if (!want || delta <= 0 || total < want.price || total - delta >= want.price) return;
    bus.emit('toast', { text: `You can pay for it now. ${want.name}: ${want.at}.`, kind: 'quest', key: 'want-saving' });
  }

  private play(): void {
    this.playing = ROLL;
    this.quiet = REST;
    this.g.sound.cue('piano_roll', this.pianoAt, 1);
  }

  /** What a keeper has of this for a talk (world/places' rooms with somebody at a desk): nothing yet. */
  offers(_room: 'bank' | 'hotel' | 'saloon'): { label: string; choose(): void }[] {
    return [];
  }

  update(dt: number): void {
    const g = this.g;
    this.playing = Math.max(0, this.playing - dt);
    this.quiet -= dt;
    this.ring();
    // (four times a second is soon enough to see something come up or go out of sight)
    if ((this.look -= dt) > 0) return;
    this.look = 0.25;
    for (const p of PLACES) this.stand(p);
    // it plays by itself now and then, for whoever is near the doors and not in a fight
    if (this.quiet <= 0 && hasWant(g.state, 'piano') && g.mobs.inCombat <= 0 && !g.story?.director.scene && g.player.pos.distanceToSquared(this.pianoAt) < 26 ** 2) this.play();
  }

  private stand(p: Place): void {
    const g = this.g;
    let was = this.made.get(p);
    if (!was) this.made.set(p, (was = { key: '', mesh: null, at: this.spot(p.x, p.z, p.yaw, 0, 0, 0) }));
    const near = was.at.distanceToSquared(g.player.pos) < p.far ** 2;
    if (was.mesh) was.mesh.visible = near;
    const key = p.state(g);
    if (!near || key === was.key) return;
    was.key = key;
    was.mesh?.removeFromParent();
    was.mesh?.geometry.dispose();
    was.mesh = null;
    const m = new MeshBuilder();
    p.build(m, g);
    if (!m.idx.length) return;
    was.mesh = new THREE.Mesh(m.geometry(), g.world.dresser.propMat);
    was.mesh.name = 'bought';
    was.mesh.position.copy(was.at);
    was.mesh.rotation.y = p.yaw;
    was.mesh.castShadow = false;
    was.mesh.receiveShadow = true;
    g.gfx.scene.add(was.mesh);
  }

  /** The bell hangs from her breast strap, swings with her chest, and is heard when a forefoot comes down. */
  private ring(): void {
    const g = this.g;
    const mare = g.horse;
    if (!mare.present || !hasWant(g.state, 'bell')) {
      if (this.bell) this.bell.visible = false;
      return;
    }
    if (!this.bell) {
      const chest = mare.body.rig.bones.find((b) => b.name === 'chest');
      if (!chest) return;
      const m = new MeshBuilder();
      mareBell(m);
      this.bell = new THREE.Mesh(m.geometry(), g.world.dresser.propMat);
      this.bell.name = 'mare-bell';
      // (the ring of the strap is at 1.113 up, 0.827 forward; the chest bone at 1.2, 0.3: chars/mareMesh.ts)
      this.bell.position.set(0, -0.1, 0.545);
      chest.add(this.bell);
    }
    this.bell.visible = true;
    const sp = mare.body.speed;
    this.bell.rotation.x = Math.sin(g.time * 9) * Math.min(0.5, sp * 0.06);
    if (sp > 0.4 && mare.body.struck & 3) g.sound.cue('mare_bell', this.bell.getWorldPosition(this.v), Math.min(0.9, 0.35 + sp * 0.05));
  }

  /** For a check: what is on show, and what one is saving for. */
  report(): { rungs: string[]; saving: string | undefined } {
    return { rungs: rungs(this.g.state).map((r) => `${r.id} ${r.price}`), saving: saving(this.g.state)?.id };
  }
}
