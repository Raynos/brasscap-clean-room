// Five blows on the cage. The drifter stops to listen, then answers on
// the gate. During the wait for a tap the fist stays in the air.
import * as THREE from 'three';
import { CAGE_HW } from '../../game/ride-solids';
import { drifterOf } from '../drifters';
import { Hand } from '../props/hand';
import { KNOCK } from './marks';
import { feel, lastWord, setPose } from './pose';
import { SceneSet } from './set';
import { MINE } from './wakes';

const ease = THREE.MathUtils.smoothstep;
const gate = CAGE_HW - 0.06;

/** Fast fall, a beat in contact and a slower recoil. */
export function stroke(t: number): number {
  let down = 0;
  for (const hit of KNOCK.hits) down = Math.max(down, ease(t, hit - 0.095, hit) - ease(t, hit + 0.035, hit + 0.24));
  return down;
}

export class KnockSet extends SceneSet {
  private fist!: Hand;
  private wick!: ReturnType<SceneSet['lamp']>;
  private edge!: ReturnType<SceneSet['lamp']>;
  private rail!: ReturnType<SceneSet['lamp']>;
  private railTop = 1.03;

  enter(): void {
    const g = this.g, pl = g.player;
    const lift = g.rides.lift('consolidated_cage')!;
    const on = this.add(new THREE.Group(), lift.node);
    // A save opened after ride:ended can still owe the answer. On a
    // landing both gates are up. Turn to the fixed iron on the west side.
    if (lift.at >= 0) {
      on.rotation.y = -Math.PI / 2;
      this.railTop = 1.09;
    }
    this.spaces.set('cage', on);
    const was = lift.lamp.intensity;
    lift.lamp.intensity = 0;
    this.after(() => { lift.lamp.intensity = was; });
    this.grade({ ...MINE, exposure: 0.78, vignette: 1.12, bloom: 0.22 });
    this.wick = this.lamp([-0.64, 1.74, 0.94], 0xffa95d, 2.4, { on, flicker: 0.06 });
    this.edge = this.lamp([0.55, 1.87, -0.32], 0x78aeed, 2.1, { on });
    this.rail = this.lamp([-0.47, 1.21, 1.21], 0xffaf6b, 1.24, { on });
    const look = drifterOf(g.state.getFlag('drifter')).look;
    this.fist = new Hand({ skin: look.skin, sleeve: { col: look.coatCol ?? look.shirt, from: 0.08 }, cell: 0.0032 });
    on.add(this.fist.root);
    pl.anim.stopAll();
    // Stage the body only. The rider keeps their actual place on the
    // floor, even if they loaded the save after leaving the cage.
    this.after(() => {
      pl.human.root.position.copy(pl.pos);
      pl.human.root.rotation.y = pl.yaw;
      feel(pl.human, {}, [0, 0]);
    });
    this.after(lastWord(pl, () => {
      const t = this.t;
      const listen = ease(t, KNOCK.call, 2.84) - ease(t, 5.22, 6.34);
      const lookDown = ease(t, 5.12, 6.49) - ease(t, 10.6, 11.9);
      const start = stroke(t - KNOCK.call);
      setPose(pl.human, {
        head: [0.28 * lookDown - 0.16 * listen, 0.39 * listen - 0.26 * lookDown, -0.19 * listen],
        chest: [-0.06 * start + 0.09 * lookDown, 0.19 * listen, -0.04 * listen],
      });
      feel(pl.human, { browUp: 0.45 * listen, wide: 0.32 * listen, press: 0.4 * lookDown }, [0.28 * listen, -0.25 * lookDown]);
    }));
  }

  override act(e: string): boolean {
    // Take the lamp down instead of putting black glass over the lens.
    if (e === 'dark') this.g.gfx.fx.fade = 0;
    else if (e !== 'light' && e !== 'knock' && e !== 'knock_back') return false;
    return true;
  }

  override update(t: number, dt: number): void {
    const now = this.st.director.tapped ? t + dt : Math.min(t + dt, this.def.tap!.t);
    // The hand and its sound share the scene clock, including through
    // slow motion. A skip never leaves a delayed knock playing over the ride.
    for (const hit of KNOCK.hits) {
      if (t < KNOCK.call + hit && now >= KNOCK.call + hit) this.g.sound.cue('knock_iron', undefined, 0.7);
      if (t < KNOCK.reply + hit && now >= KNOCK.reply + hit) this.g.sound.cue('knock_iron', undefined, 1);
    }
    const root = this.g.player.human.root;
    const on = this.spaces.get('cage')!;
    on.localToWorld(root.position.set(0, 0.025, 0.59));
    root.rotation.y = on.rotation.y;
    const close = now >= this.cut(2) && now < this.cut(3);
    this.hideDrifter(close);
    this.fist.root.visible = close;
    const draw = ease(t, 6.29, 7.38);
    const blow = stroke(now - KNOCK.reply);
    if (close) {
      this.fist.pose('easy', 'fist', draw);
      this.fist.root.position.set(-0.22, this.railTop + 0.282 - 0.16 * blow, gate - 0.21 * (1 - draw) - 0.045 * (1 - blow));
      this.fist.root.rotation.set(-0.36 * (1 - blow), -0.4, 0.035);
      this.fist.wrist(0.08, -0.75);
    }
    const lit = 1 - ease(t, 0.45, 1.85) + ease(t, 10.87, 12.35);
    this.wick.light.intensity = close ? 0 : 0.89 + 0.75 * lit;
    if (close) this.edge.at.set(0.03, 1.38, 1.07);
    else this.edge.at.set(0.51, 1.78, 0.64);
    this.edge.light.intensity = close ? 0.54 : 1.52 + 0.32 * stroke(t - KNOCK.call);
    this.rail.light.intensity = close ? 0.48 : 0;
  }
}
