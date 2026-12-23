import * as THREE from 'three';
import { Steed, STEEDS } from '../../chars/steed';
import { trackFrame } from '../../world/rail';
import type { Game } from '../game';
import { requestSave } from './common';
import { chooseGrey, coachAtHalt, GREY, homecoming, type Choice } from './trails';

const FIELD = { x: 428, z: 242 };
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** A bare mare. One rig serves the range and the Halt, never the player's saddle. */
export class Grey {
  private body?: Steed;
  private at: THREE.Vector3;
  private leaving = false;
  private stood = 0;
  private hand = new THREE.Vector3();

  constructor(private g: Game) {
    this.at = new THREE.Vector3(FIELD.x, g.terrain.heightAt(FIELD.x, FIELD.z), FIELD.z);
    g.rpg.interact.add({
      id: 'trail:grey', pos: this.at, radius: 3.2, label: 'Approach the grey', icon: 'mount',
      enabled: () => g.state.getFlag(GREY) === 'heard',
      use: () => g.rpg.panels.openAside('The loose grey', [
        'A white mark where a halter used to rub. She watches your hand.',
      ], [
        { label: 'Tame her', choose: () => this.choose('tame') },
        { label: 'Let her go', choose: () => this.choose('free') },
      ]),
    });
    g.rpg.interact.add({
      id: 'trail:pat', pos: this.at, radius: 3.2, label: 'Call the grey', icon: 'mount',
      enabled: () => g.state.getFlag(GREY) === 'tame' && !homecoming(g.state.save),
      use: () => this.call(),
    });
  }

  private call(): void {
    this.hand.copy(this.g.player.pos);
    this.hand.x = THREE.MathUtils.clamp(this.hand.x, FIELD.x - 3, FIELD.x + 3);
    this.hand.z = THREE.MathUtils.clamp(this.hand.z, FIELD.z - 2, FIELD.z + 2);
    this.stood = 6;
    this.g.sound.cue('snort', this.at, .6);
    this.body?.snort();
  }

  private choose(choice: Choice): void {
    const g = this.g;
    if (!chooseGrey(g.state.save, choice)) return;
    if (choice === 'tame') {
      this.call();
      g.hud.toast('She puts her nose in your palm. No rope needed.');
    } else {
      this.leaving = true;
      g.sound.cue('whinny', this.at, .6);
      g.hud.toast('You step aside. She takes the long way round.');
    }
    requestSave(g);
  }

  private mare(): Steed {
    if (!this.body) {
      this.body = new Steed({ ...STEEDS.horse_grey!, tack: undefined, col: 0xc5c2b9,
        back: 0xaaa8a5, belly: 0xddd9d0, mane: 0x565354, socks: 2 }, 55);
      this.body.root.name = 'The loose grey';
      this.body.root.position.copy(this.at);
      this.body.root.rotation.y = Math.PI / 2;
      this.g.gfx.scene.add(this.body.root);
    }
    this.body.root.visible = true;
    return this.body;
  }

  private field(dt: number): void {
    const h = this.mare(), root = h.root, p = root.position;
    const friend = this.stood > 0;
    this.stood = Math.max(0, this.stood - dt);
    const target = friend ? this.hand : this.g.player.pos;
    const dx = target.x - p.x, dz = target.z - p.z;
    const dist = Math.hypot(dx, dz);
    const face = this.leaving ? Math.PI / 2 : Math.atan2(dx, dz);
    const turn = angle(face - root.rotation.y);
    let speed = 0;
    if (this.leaving) {
      // Canter down the open strip south of the pen, then graze at its far end.
      speed = Math.min(8, 1.8 * Math.max(0, FIELD.x + 15 - p.x));
    } else if (friend && Math.abs(turn) < .4) speed = Math.min(1.45, Math.max(0, dist - 1.55) * 2);
    if (this.leaving || friend) root.rotation.y += THREE.MathUtils.clamp(turn, -2.6 * dt, 2.6 * dt);
    h.speed = speed;
    p.x += Math.sin(root.rotation.y) * speed * dt;
    p.z += Math.cos(root.rotation.y) * speed * dt;
    p.y = this.g.terrain.heightAt(p.x, p.z);
    if (!this.leaving) this.at.copy(p);
    const watch = dist < 5 && !this.leaving;
    const ease = Math.min(1, dt * 3);
    h.alert += (Number(watch) - h.alert) * ease;
    h.lookYaw += ((watch ? THREE.MathUtils.clamp(turn, -.7, .7) : 0) - h.lookYaw) * ease;
    h.lookPitch += ((speed > .1 || watch ? (friend ? .34 : 0) : 1.5) - h.lookPitch) * ease;
    this.animate(h, dt);
  }

  private animate(h: Steed, dt: number): void {
    h.update(dt);
    if (h.struck && h.speed > 3) {
      this.g.vfx.dust(h.root.position, .22);
      this.g.sound.cue('hoof', h.root.position, .38);
    }
  }

  private run(dt: number, tame: boolean): boolean {
    const g = this.g, t = g.train;
    const past = coachAtHalt(t.s, t.haltS, t.path.length, t.vehicles[4]!.off);
    if (past < -65 || past > 72) return false;
    // Keep to the ballast opposite the platform, inside the siding.
    const f = trackFrame(t.s - t.vehicles[4]!.off + (tame ? 1 : -3));
    const lane = tame ? 3.45 : 4.2;
    const x = f.x - lane * f.nx, z = f.z - lane * f.nz;
    const y = g.terrain.heightAt(x, z);
    if (Math.hypot(x - g.player.pos.x, y - g.player.pos.y, z - g.player.pos.z) > 80) return false;
    const h = this.mare();
    h.root.position.set(x, y, z);
    h.root.rotation.y = f.yaw;
    h.speed = t.speed;
    h.lookPitch = 0;
    h.lookYaw = t.speed < 1 ? -.6 : 0;
    h.alert = 1;
    this.animate(h, dt);
    return true;
  }

  update(dt: number): void {
    const save = this.g.state.save;
    const stage = save.flags[GREY];
    if (!stage) return;
    const near = this.at.distanceToSquared(this.g.player.pos) < 60 * 60;
    if (!near) {
      this.leaving = false;
      this.stood = 0;
    }
    if (stage !== 'heard' && homecoming(save) && !this.leaving && !this.stood) {
      if (this.run(dt, stage === 'tame')) return;
    } else if (near && (stage !== 'free' || this.leaving)) {
      this.field(dt);
      return;
    }
    if (this.body) this.body.root.visible = false;
  }
}
