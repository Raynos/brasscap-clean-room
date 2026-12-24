// Three shifts of the pick. A fourth blow never comes. Instead, the valve.
import * as THREE from 'three';
import { take } from '../props/kept';
import { lookFor } from '../../chars/looks';
import { SAM_WINCH, WINCH } from '../../world/props/hands-on';
import type { Actor } from '../actors';
import { SAM_ABOARD } from '../drifters';
import { boiler, pick, visor } from '../props/crowe';
import { Steam } from '../props/steam';
import { CROWE } from './marks';
import { lastWord, setPose } from './pose';
import { SceneSet } from './set';
import { MINE } from './wakes';

const v = new THREE.Vector3(), w = new THREE.Vector3(), intoArmor = new THREE.Matrix4();

export class CroweSet extends SceneSet {
  private readonly miners: Actor[] = [];
  private readonly hiddenFoes: THREE.Object3D[] = [];
  private boss!: Actor;
  private sam!: Actor;
  private steam!: Steam;
  private shine!: THREE.Mesh;
  private brow!: THREE.Mesh;
  private keyLight!: ReturnType<SceneSet['lamp']>;
  private next = 0;
  private side = 1;

  enter(): void {
    this.away('sam');
    this.hideDrifter();
    for (const m of this.g.mobs.list) {
      if (m.dead || (m.def.id !== 'boss_crowe' && Math.hypot(m.pos.x - 399, m.pos.z - 422) > 6)) continue;
      const root = m.body.root, was = root.visible;
      this.after(m.waitForEntrance());
      this.hiddenFoes.push(root);
      this.after(() => { root.visible = was; });
    }
    const line = this.space('line', 398, 6, 416, 0);
    for (const i of CROWE.picks.keys()) {
      const clip = 'miner_stop_' + (i + 1);
      const a = this.bring(clip, { ...lookFor('miner'), lean: true, shirt: [0x5a453d, 0x69513f, 0x4c5462][i] }, 310 + i, line).at(1.48 * (i - 1), 0, 0, 0);
      a.anim.play(clip);
      a.update(0);
      this.add(pick(), a.anim.acting!.marks.pick);
      // One of the three hears Crowe before the last pick falls. Keep
      // his hands on the shaft as he lifts his eyes towards the lamp.
      if (i === 1) lastWord(a, () => {
        const up = THREE.MathUtils.smoothstep(this.t, CROWE.picks[1] + 0.1, 1.98);
        setPose(a.human, { head: [-0.32, -0.8, -0.04] }, up);
      });
      this.miners.push(a);
    }
    const armor = this.space('armor', 400.55, 6, 422, -Math.PI / 2);
    this.boss = this.bring('crowe', { ...lookFor('boss_crowe'), tin: 2 }, 98, armor);
    this.boss.anim.play('crowe_steam');
    this.boss.update(0);
    this.add(boiler(), this.boss.anim.acting!.marks.boiler);
    const helm = visor();
    this.add(helm.mask, this.boss.human.sockets.head);
    this.shine = helm.shine;
    this.brow = helm.brow;
    this.spaces.set('visor', this.boss.human.sockets.head);
    this.steam = take('steam', () => new Steam());
    this.add(this.steam.mesh);
    this.steam.look.lit.value.setRGB(0.79, 0.82, 0.89);
    this.steam.look.dark.value.setRGB(0.09, 0.11, 0.18);

    const { x, y, z, yaw } = SAM_WINCH;
    const crank = this.space('crank', x, y, z, yaw);
    this.sam = this.bring('sam', SAM_ABOARD, 212, crank);
    this.after(() => { this.g.rides.winch.turn = WINCH.rest; });
    this.grade(MINE);
    this.keyLight = this.lamp([0, 0, 0], 0xffb979, 3.4, { flicker: 0.075 });
    this.keyLight.light.moves = true;
  }

  override update(t: number, dt: number): void {
    const now = t + dt;
    const picks = now < CROWE.valve, winch = now >= this.cut(3) && now < CROWE.ratchet;
    for (const root of this.hiddenFoes) root.visible = false;
    this.spaces.get('line')!.visible = picks;
    this.spaces.get('crank')!.visible = winch;
    this.spaces.get('armor')!.visible = !picks && !winch;
    this.steam.mesh.visible = !picks && now < this.cut(2);
    const light = this.keyLight;
    if (picks) {
      this.miners.forEach((a, i) => a.anim.scrub('miner_stop_' + (i + 1), t / 3.1));
      // Cool bounce from the seam under the brim. Keep it close to the
      // middle face so the other two still read against the furnace.
      light.on = this.miners[1]!.human.sockets.head;
      light.at.set(-0.19, 0.1, 0.46);
      light.light.color.setHex(0xbcdcff);
      light.light.radius = 1.25;
      light.light.intensity = 1.42 * THREE.MathUtils.smoothstep(now, 0.9, 1.48);
    } else {
      light.on = this.spaces.get(winch ? 'crank' : 'armor')!;
      if (winch) light.at.set(-0.75, 1.38, 1);
      else light.at.set(-0.86, 2.23, 2.51);
      light.light.color.setHex(0xffb979);
      light.light.radius = 3.4;
      light.light.intensity = winch ? 2.45 : 0.69;
    }
    this.boss.anim.scrub('crowe_steam', t / 12);
    // The cylinder turns with his head. The reflected lamp stays put.
    this.brow.visible = this.shine.visible = now >= this.cut(2) && now < this.cut(3);
    if (this.shine.visible) {
      const head = this.boss.human.sockets.head;
      const axis = this.spaces.get('armor')!;
      v.set(0, 0, 1);
      head.localToWorld(v);
      v.sub(head.getWorldPosition(w));
      axis.updateWorldMatrix(true, false);
      v.transformDirection(intoArmor.copy(axis.matrixWorld).invert());
      this.shine.rotation.y = THREE.MathUtils.clamp(-0.5 * Math.atan2(v.x, v.z), -0.062, 0.062);
    }
    // (staged, or he is too busy to change into his own body when it comes)
    this.sam.stage('sam_winch', t / 12);
    this.g.rides.winch.turn = this.sam.anim.acting?.marks.winch?.rotation.x ?? WINCH.rest;

    if (now >= CROWE.valve - 0.5 && now < CROWE.pressure && now >= this.next) {
      this.next = now + 0.038;
      this.side *= -1;
      const x = this.side, z = 0.89 + (now - CROWE.valve) * 0.35;
      this.place('armor', [x * 0.29, 1.58, z], v);
      this.steam.puff({ at: v, vel: w.set(-0.12, 0.9, 1.5 * x), size: 0.82, life: 1.18, grow: 3, alpha: 0.58 * (1 - THREE.MathUtils.smoothstep(now, 3.5, CROWE.pressure)) });
    }
    this.steam.update(dt, this.g.gfx.camera.position);
  }
}
