// Reactions to existing decisions only. None of these change a target,
// the number of shots, the length of recovery or the route to cover.
import { B } from './skeleton';
import type { HumanAnim } from './humanAnim';
import { ease } from './loading';

export class GangPose {
  private unseen = false;
  set hidden(on: boolean) {
    if (this.unseen !== on && !this.act) this.age = 0;
    this.unseen = on;
  }
  private cover = 0;
  private age = 0;
  private length = 0;
  private act = '';
  free = 0;

  signal(kind: string, seconds: number) {
    if (kind === 'shot' || kind === 'fan') {
      this.act = '';
      return;
    }
    if (kind !== 'reload' && kind !== 'shout' && kind !== 'panic') return;
    this.act = kind;
    this.length = seconds;
    this.age = 0;
  }

  get active() { return !!this.act; }

  pose(a: HumanAnim, dt: number, moving: number) {
    const {rot:r,off} = a.rig;
    const age = this.age += dt;
    this.free = 0;
    a.loading.weight = 0;
    const busy = a.isPlaying();
    if (age >= this.length || busy) this.act = '';
    if (busy || a.seated) return;
    const w = ease(age/.112)*ease((this.length-age)/.18);
    this.cover += ((this.unseen && !this.act ? 1 : 0)-this.cover)*Math.min(1,dt*12);
    if (this.act === 'reload') {
      // Recovery begins on the final shot. Let the muzzle kick before
      // looking down, then feed once and close before control passes back.
      const t = age/this.length;
      a.loading.set(t-.04,.22,.5,.96,.24);
      return;
    }
    if (this.act === 'shout') {
      const point = ease((age-.14)/.24);
      this.free = w;
      r[B.chest*3] += .23*w;
      r[B.chest*3+1] -= .55*w;
      r[B.head*3+1] += (.97-1.23*point)*w;
      r[B.head*3] -= .36*w;
      r[B.armL*3] += (-.76-1.0*point-r[B.armL*3])*w;
      r[B.armL*3+2] += (2.39-1.69*point-r[B.armL*3+2])*w;
      r[B.foreL*3] += (-.16-r[B.foreL*3])*w;
      off[1] -= .088*w;
      return;
    }
    if (this.act === 'panic') {
      const recoil = ease((.64-age)/.38);
      this.free = w;
      off[1] -= (.12+.14*recoil)*w;
      off[2] -= .145*recoil*w;
      r[B.chest*3] += (.47-.85*recoil)*w;
      r[B.chest*3+1] += .68*w;
      r[B.head*3+1] += (.88-1.7*ease((age-.52)/.32))*w;
      r[B.armL*3] -= 1.27*w;
      r[B.armL*3+2] += (1.35*recoil+.31)*w;
      r[B.foreL*3] -= w;
      r[B.armR*3+2] -= (.6*recoil+.26)*w;
      r[B.foreR*3] += (a.weapon?.twoHanded ? -.42 : .61)*w;
      return;
    }
    const side = Math.sin(a.seed) > 0 ? 1 : -1;
    if (this.cover > .001) {
      const peek = ease((age-.49)/.28)*ease((Math.cos(4.3*(age-.94))+.22)/1.22);
      const c = this.cover;
      if (a.weapon?.twoHanded) r[B.foreR*3] -= (.8-.4*peek)*c;
      off[0] += side*.164*peek*c;
      off[1] -= (.37-.176*peek)*c;
      r[B.spine*3] += (.33-.14*peek)*c;
      r[B.chest*3] += (.46-.23*peek)*c;
      r[B.chest*3+2] -= side*.39*peek*c;
      r[B.head*3] -= (.29+.17*peek)*c;
      r[B.head*3+1] += side*.42*peek*c;
      return;
    }
    // Give ground facing the target. Keep the sights level as each foot
    // goes back. Aiming and the true firing hand are solved afterward.
    if (Math.abs(a.moveAngle)>2 && moving>.1) {
      off[1] -= .11*moving;
      r[B.chest*3] += .17*moving;
      r[B.head*3] -= .14*moving;
      r[B.armL*3+2] += .38*moving;
    } else if (a.aim < .1 && moving < .25) {
      const scan = Math.sin(1.6*a.clock+a.seed);
      r[B.chest*3+1] += side*.22;
      r[B.head*3+1] += .48*scan;
      off[0] += side*.047;
      off[1] -= .046;
      r[B.foreR*3] -= .34+.24*scan;
    }
  }
}
