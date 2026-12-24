// Major: the tall black in Reed's yard, once a Company officer's. He runs no faster than the mare. What he has is a will of
// his own: until he has been ridden three times he wants a moment of standing still beside him before he takes a rider.
// Whichever of the two is not out with the drifter stands in the yard.
import * as THREE from 'three';
import { Steed, STEEDS } from '../../chars/steed';
import { bus } from '../../core/events';
import { castsDynamic } from '../../render/shadows';
import { getWant, hasWant, shown, wantFlag } from '../data/wants';
import type { Game } from '../game';
import { requestSave } from './common';

/** Inside Reed's fence (places/brasscap.ts: x 184 to 206, z 119 to 132), his head over the rail on the side of the alley from the street; and the open ground at the alley's mouth, where one is led out to. */
export const STALL = { x: 204.1, z: 124.8, yaw: 1.35 };
export const LED = { x: 217, z: 128.5, yaw: 1.5 };
/** Rides that count, how long one is (seconds at more than a walk), and the still moment he asks for before each. */
const RIDES = 3;
const RIDE = 25;
const STILL = 1.1;
const TRUST = 'major:rides';
/** The flag of a want that is bought is 1; for him, 2 is bought and out with the drifter. */
const OUT = 2;

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export class Major {
  private readonly mare: Steed;
  private black: Steed | null = null;
  private readonly at: THREE.Vector3;
  private still = 0;
  private rode = 0;
  private counted = false;

  constructor(private readonly g: Game, offer: () => void) {
    this.mare = g.horse.body;
    this.at = new THREE.Vector3(STALL.x, g.terrain.heightAt(STALL.x, STALL.z), STALL.z);
    if (this.out) this.change(false);
    g.horse.wary = () => this.wary();
    g.rpg.interact.add({
      id: 'want:horse', pos: this.at.clone().setY(this.at.y + 1), radius: 5.2, label: 'The horse in the yard', icon: 'mount', priority: -0.2,
      enabled: () => this.resting() !== null && !g.horse.mounted && g.mobs.inCombat <= 0,
      use: () => (hasWant(g.state, 'horse') ? this.ask() : offer()),
    });
  }

  private get out(): boolean {
    return this.g.state.getFlag(wantFlag('horse')) === OUT;
  }

  private get won(): boolean {
    return Number(this.g.state.getFlag(TRUST) || 0) >= RIDES;
  }

  private major(): Steed {
    if (!this.black) {
      const start = performance.now();
      this.black = new Steed({ ...STEEDS.horse_black!, blaze: true, socks: 8, tack: { leather: 0x2c1e18, blanket: [0x1d3a5c, 0xe0c27a, 0x1d3a5c, 0x14100e], roll: 0x3a4a5a } }, 23);
      const root = this.black.root;
      root.name = 'Major';
      root.rotation.order = 'YXZ';
      root.scale.setScalar(1.05);
      root.visible = false;
      castsDynamic(root);
      this.g.gfx.scene.add(root);
      performance.measure('major:made', { start });
    }
    return this.black;
  }

  /** The one that stands in the yard now, if there is one to see. */
  private resting(): Steed | null {
    if (this.out) return this.mare;
    return shown(this.g.state, getWant('horse')!) ? this.major() : null;
  }

  private ask(): void {
    const lead = this.out ? 'Lead the mare out' : 'Lead Major out';
    const note = this.out ? 'The mare puts her ears forward. She has been waiting.' : this.won ? 'Major knows your step.' : 'Major looks past you. He does that with officers.';
    this.g.rpg.panels.openAside('Reed’s yard', [note], [
      { label: lead, choose: () => this.swap() },
      { label: 'Leave it so', choose: () => undefined },
    ]);
  }

  /** The other one, from now on; the one that was out stands in the yard. */
  swap(): void {
    const g = this.g, st = g.state;
    if (!hasWant(st, 'horse') || g.horse.mounted) return;
    st.setFlag(wantFlag('horse'), this.out ? 1 : OUT);
    this.change(true);
    g.sound.cue('snort', this.at, 0.7);
    bus.emit('toast', { text: !this.out ? 'The mare is with you again.' : this.won ? 'Major comes along.' : 'Major comes along. Stand by him a moment before you ride.', kind: 'info' });
    requestSave(g);
  }

  private change(led: boolean): void {
    this.g.horse.become(this.out ? this.major() : this.mare, this.out ? 'Major' : 'the bay', led ? LED : undefined);
  }

  /** Will he have nobody up yet? (Never in a fight: then he knows what is wanted.) */
  private wary(): boolean {
    if (!this.out || this.won || this.g.mobs.inCombat > 0 || this.still >= STILL) return false;
    bus.emit('toast', { text: 'Major will not have it. Stand still by him a moment.', kind: 'info', key: 'major' });
    return true;
  }

  update(dt: number): void {
    const g = this.g, pl = g.player;
    const h = this.at.distanceToSquared(pl.pos) < 90 ** 2 ? this.resting() : null;
    if (h) this.stand(h, dt);
    else {
      const away = this.out ? this.mare : this.black;
      if (away) away.root.visible = false;
    }
    if (!this.out) return;
    const by = !g.horse.mounted && g.horse.present && g.horse.pos.distanceTo(pl.pos) < 3.6;
    this.still = !by ? 0 : pl.speed < 0.4 ? this.still + dt : Math.max(0, this.still - dt);
    if (!g.horse.mounted) {
      this.rode = 0;
      this.counted = false;
    } else if (!this.won && !this.counted && g.horse.speed > 2 && (this.rode += dt) > RIDE) {
      this.counted = true;
      const n = Number(g.state.getFlag(TRUST) || 0) + 1;
      g.state.setFlag(TRUST, n);
      bus.emit('toast', { text: n >= RIDES ? 'Major has made up his mind about you.' : 'Major has started to listen.', kind: 'quest' });
      requestSave(g);
    }
  }

  private stand(h: Steed, dt: number): void {
    const pl = this.g.player, r = h.root;
    r.visible = true;
    r.position.copy(this.at);
    r.rotation.set(0, STALL.yaw, 0);
    const dx = pl.pos.x - this.at.x, dz = pl.pos.z - this.at.z;
    const to = wrap(Math.atan2(dx, dz) - STALL.yaw);
    const watch = Math.hypot(dx, dz) < 13 && Math.abs(to) < 1.9;
    const k = 1 - Math.exp(-dt * 2.5);
    const graze = !watch && Math.sin(this.g.time * 0.13) > 0.2;
    h.speed = 0;
    h.alert += ((watch ? 0.8 : 0) - h.alert) * k;
    h.lookYaw += ((watch ? THREE.MathUtils.clamp(to, -1, 1) : 0) - h.lookYaw) * k;
    h.lookPitch += ((graze ? 1.3 : 0) - h.lookPitch) * k;
    h.update(dt);
  }
}
