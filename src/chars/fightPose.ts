// The pose starts with the warning. Its clock is entirely local to the
// skeleton. Only the attack already in progress owns contact and release.
import { B } from './skeleton';
import type { Humanoid } from './humanoid';
import type { WeaponModel } from './weapons';
import { brace, haul, steamValve } from './fightHands';
import type { Rig } from './rig';
import type { HumanAnim } from './humanAnim';

function ease(t: number) {
  return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
}

const walks = { boss_deacon: 'brisk', boss_bess: 'heavy', boss_ma_hobb: 'old', boss_crowe: 'tired' } as const;

function turn(r: Float32Array, i: number, w: number, pitch: number, yaw: number, roll: number) {
  const n = 3 * i;
  r[n] += w * (pitch - r[n]);
  r[n+1] += w * (yaw - r[n+1]);
  r[n+2] += w * (roll - r[n+2]);
}

/** The order matters. A boss can call for steam and swing on the same
 * tick. The order goes out with the left hand, the blow with the right. */
export class FightPose {
  private order = '';
  private orderAge = 0;
  // Crowe can call down the roof on the tick he opens the vents.
  private rocks = 0;
  private until = 0;
  private attack = '';
  private age = 0;
  private hit = 0;
  private rest = 0;
  private valve?: ReturnType<typeof steamValve>;
  private pull = 0;
  private fist?: Humanoid['sockets']['handL'];
  private braceWeight = 0;
  release = 0;

  constructor(readonly role: keyof typeof walks) {}

  static dress(a: HumanAnim, id: string) {
    if (!Object.hasOwn(walks, id)) return;
    const role = id as keyof typeof walks;
    a.walk = walks[role];
    a.fight = new FightPose(role);
  }

  signal(kind: string, delay: number) {
    if (kind === 'quake') return;
    if (kind === 'rockfall') this.rocks = delay;
    if (kind === 'rockfall' && this.order === 'steam' && this.orderAge < this.until) return;
    // One call, even when the ring consists of thirty individual marks.
    if (this.order === kind && this.orderAge <= this.until) {
      this.until = Math.max(this.until, this.orderAge + delay);
      return;
    }
    this.order = kind;
    this.orderAge = 0;
    this.until = delay;
  }

  wind(kind: string, seconds: number) {
    this.attack = kind;
    this.age = 0;
    this.hit = seconds;
  }

  cancel() {
    this.attack = '';
  }

  clear() {
    this.cancel();
    this.order = '';
    this.rocks = this.release = this.braceWeight = this.pull = 0;
    if (this.valve) this.valve.rotation.x = .16;
    this.openFist();
  }

  /** Give the stance back to an authored clip before its first contact. */
  stance({ rot: r, off }: Rig, dt: number, t: number, phase: number, moving: number, busy: boolean) {
    this.rest += ((busy || this.attack || this.order ? 0 : 1) - this.rest) * Math.min(1, dt * 14);
    const w = this.rest;
    if (w < .001) return;
    const step = Math.sin(phase) * moving;
    const beat = (1 - moving) * ease((Math.sin(1.28 * t) - .36) / .64);
    switch (this.role) {
      case 'boss_deacon': // breast out, the free palm opens to the congregation
        r[B.chest*3] -= .14*w;
        r[B.head*3] += .12*w;
        r[B.chest*3+1] += .26*w;
        turn(r, B.armL, w, -.16-.39*beat+.35*step, -.21, .49+.48*beat);
        turn(r, B.foreL, w, -1.1-.99*beat, 0, 0);
        turn(r, B.armR, w, .09-.26*step, 0, -.34);
        turn(r, B.foreR, w, -.65-.18*step, 0, 0);
        break;
      case 'boss_bess': // shoulder the maul, shrug it higher on a breath
        off[0] -= (.047+.018*step)*w;
        r[B.chest*3+2] -= .21*w;
        r[B.head*3+2] += .17*w;
        turn(r, B.armR, w, -.54-.29*beat, .2, -.73-.16*step);
        turn(r, B.foreR, w, -1.99-.13*beat, 0, 0);
        turn(r, B.handR, w, -.22, 0, 0);
        break;
      case 'boss_ma_hobb': // guard the fuse in the crook of the elbow
        off[0] += .061*w;
        r[B.spine*3] += (.23+.17*beat)*w;
        r[B.head*3] -= .24*w;
        r[B.head*3+1] += .49*beat*w;
        turn(r, B.armR, w, -.37, -.22, -.24);
        turn(r, B.foreR, w, -1.86+.22*step, 0, .46);
        turn(r, B.armL, w, .37+.28*step, .08, .73);
        turn(r, B.foreL, w, -1.52, 0, -.83);
        break;
      case 'boss_crowe': // low iron, leading with the plated shoulder
        off[1] -= (.09+.053*beat)*w;
        r[B.hips*3] += .19*w;
        r[B.chest*3+1] -= .26*w;
        r[B.head*3] -= (.19+.17*beat)*w;
        turn(r, B.armR, w, -.29+.15*step, 0, -.49);
        turn(r, B.foreR, w, -.51-.19*beat, 0, 0);
        turn(r, B.handR, w, .54, 0, 0);
        break;
    }
  }

  private openFist() {
    if (!this.fist) return;
    delete this.fist.userData.gripCurl;
    this.fist = undefined;
  }

  hands(h: Humanoid, weapon: WeaponModel | null, pitch: number) {
    if (this.role === 'boss_bess') {
      if (h.update) {
        // The painted boss has no boiler. Her belt wheel is stitched
        // to the apron, so she signals the fireman with a closed fist.
        if (this.order === 'steam' && this.orderAge <= this.until + .08) {
          this.fist = h.sockets.handL;
          this.fist.userData.gripCurl = 1;
        } else this.openFist();
        return;
      }
      this.valve ??= steamValve(h);
      this.valve.rotation.x = .16;
      if (this.order === 'steam') haul(h, this.valve, this.release, this.pull);
    } else if (this.braceWeight && weapon) {
      const lift = .24 * (1-ease(this.orderAge/.148));
      brace(h, weapon, this.braceWeight, this.attack === 'shot' ? pitch : null, lift);
    }
  }

  pose({ rot: r, off }: Rig, dt: number, painted = false) {
    this.braceWeight = 0;
    this.release = 0;
    if (this.attack === 'slam' && this.age < this.hit && off[1] > 0) off[1] = 0;
    if (this.attack) {
      const t = this.age += dt;
      const shot = this.attack === 'shot' || this.attack === 'fan';
      const charge = this.attack === 'charge';
      // The normal keys carry the last part of the swing and the follow-through.
      const left = this.hit - t;
      const w = ease(t/.135) * (shot || charge ? ease((left+.18)/.18) : ease((left-.035)/.14));
      const load = Math.min(1, t/this.hit);
      if (left < -.18) this.cancel();
      if (w) {
        const tremor = load * Math.sin(31*t);
        off[1] -= (.076*load + .008*tremor)*w;
        r[B.head*3] += (.23*load+.025*tremor)*w;
        if (charge) {
          off[1] += (-.16-.117*load-off[1])*w;
          off[2] += (.11-off[2])*w;
          turn(r, B.hips, w, .31, 0, 0);
          turn(r, B.chest, w, .39+.12*load, -.48, .14);
          turn(r, B.spine, w, .08, 0, 0);
          turn(r, B.head, w, -.68+.24*load, .33, 0);
          turn(r, B.armR, w, .38, 0, -.52);
          turn(r, B.foreR, w, -.84, 0, 0);
          turn(r, B.handR, w, .48-.38*load, 0, 0);
        } else if (shot) {
          const fan = this.attack === 'fan';
          const iron = this.role === 'boss_crowe';
          off[1] -= (iron ? .18 : fan ? .14 : .045)*w;
          r[B.spine*3] += (fan ? .29 : .115)*w;
          r[B.head*3] -= (fan ? .19 : .09)*w;
          turn(r, B.armL, w, fan ? -1.18 : .32, fan ? -.7 : 0, fan ? -.39 : .69);
          turn(r, B.foreL, w, fan ? -1.17 : -.84, 0, fan ? -.88 : 0);
          if (iron) {
            this.braceWeight = w;
            turn(r, B.armR, w, -.75, -.25, -.43);
            turn(r, B.foreR, w, -.87, 0, 0);
            turn(r, B.handR, w, 1.03, 0, .16);
          }
        } else if (this.attack === 'slam' || this.attack === 'heavy') {
          const slam = this.attack === 'slam';
          // The two boots stay down through the warning, even on a long wind-up.
          off[1] += ((slam ? -.12 : -.046)-.096*load+.01*tremor-off[1])*w;
          turn(r, B.chest, w, slam ? -.17 : -.24, slam ? 0 : -.61, slam ? 0 : -.24);
          turn(r, B.spine, w, -.08, 0, 0);
          turn(r, B.head, w, .13+.34*load, slam ? 0 : .44, 0);
          turn(r, B.armR, w, slam ? -2.94 : -.63, -.05, slam ? -.3 : -1.95-.26*load);
          turn(r, B.foreR, w, slam ? -.54 : -1.07, 0, 0);
          turn(r, B.handR, w, slam ? .58 : .79, 0, 0);
        } else if (this.attack === 'throw' || this.attack === 'spit') {
          const coal = this.attack === 'spit';
          off[0] -= .084*w;
          off[1] -= .109*w;
          turn(r, B.chest, w, coal ? .36 : -.15, -.53, -.18);
          turn(r, B.armR, w, coal ? .47 : -.24, 0, coal ? -.76 : -2.05-.31*load);
          turn(r, B.foreR, w, coal ? -.88 : -1.65, 0, 0);
          turn(r, B.armL, w, -1.38, 0, .38);
          turn(r, B.foreL, w, -.24, 0, 0);
        } else {
          off[0] -= .076*w;
          off[1] -= .08*w;
          turn(r, B.armL, w, .34, 0, 1.14);
          turn(r, B.foreL, w, -.65, 0, 0);
        }
      }
    }
    if (this.rocks > 0) {
      this.rocks -= dt;
      if (this.order === 'steam' && this.orderAge >= this.until && this.rocks > 0) {
        this.order = 'rockfall';
        this.until = this.orderAge + this.rocks;
      }
    }
    if (!this.order) return;
    const t = this.orderAge += dt;
    const w = ease(t/.13) * ease((this.until+.21-t)/.21);
    if (t >= this.until+.23) this.order = '';
    this.release = w;
    const load = Math.min(1, t / this.until);
    const beat = Math.sin(5*t);
    const strain = load * Math.sin(33*t);
    const free = !this.attack;
    if (free) {
      off[1] -= w*(.048+.12*load+.013*strain);
      r[B.chest*3+2] += .18*w;
    }
    switch (this.order) {
      case 'bell': // reach high, then pull against the weight of the bell
        turn(r, B.armL, w, -.34, 0, 2.96-.49*load+.044*strain);
        turn(r, B.foreL, w, -.32-.38*load+.06*strain, 0, 0);
        turn(r, B.head, w, -.48+.61*load, .44, .12);
        break;
      case 'blast': // send the kegs rolling low and wide
        turn(r, B.armL, w, -1.54, 0, .92+.17*beat);
        turn(r, B.foreL, w, -.22, 0, 0);
        if (free) {
          turn(r, B.spine, w, .28+.38*load, .21, 0);
          turn(r, B.armR, w, -.49-.58*load, 0, -1.32);
          turn(r, B.foreR, w, -.28, 0, 0);
          turn(r, B.head, w, -.33, -.35, 0);
        }
        break;
      case 'rockfall':
        turn(r, B.armL, w, -.12, 0, 2.12+.57*load+.079*strain);
        turn(r, B.foreL, w, -.24, 0, 0);
        turn(r, B.head, w, -.34-.44*load, 0, -.27);
        break;
      case 'steam':
        if (this.role === 'boss_bess') {
          if (painted) {
            const drop = ease((t-this.until)/.125);
            turn(r, B.armL, w, -.12-.81*drop, 0, 2.94-.35*load+.035*strain-1.74*drop);
            turn(r, B.foreL, w, -.63+.41*load-.65*drop, -.09, .08);
            turn(r, B.handL, w, -.13, -.17, .08);
          } else {
            this.pull = ease((t-.14)/Math.max(.2,this.until-.14))*w;
            turn(r, B.armL, w, -.17, 0, 2.48-.59*load);
          }
          turn(r, B.head, w, -.32+.61*load, .49-.72*load, -.13);
          if (free) {
            turn(r, B.chest, w, -.34+.39*load, .52-.73*load, -.32+.49*load);
            turn(r, B.spine, w, -.13+.17*load, .15, 0);
            turn(r, B.armR, w, .11, 0, -.53);
            turn(r, B.foreR, w, -.63, 0, 0);
            turn(r, B.handR, w, .56, 0, 0);
          }
        } else {
          turn(r, B.head, w, this.rocks > 0 ? -.79 : -.29+.42*load, 0, .1*beat);
          if (free) {
            this.braceWeight = w;
            off[1] += (-.181-.123*load+.011*strain-off[1])*w;
            off[2] += (.054+.066*load-off[2])*w;
            turn(r, B.chest, w, .22+.29*load, 0, .06*beat);
            turn(r, B.spine, w, .13+.21*load, 0, 0);
          } else {
            turn(r, B.armL, w, -1.08, 0, 1.91-.65*load);
            turn(r, B.foreL, w, -.48, 0, 0);
          }
        }
        break;
    }
  }

  get planting() {
    if (!this.attack) return 0;
    if (this.attack === 'charge') return ease((this.hit+.2-this.age)/.2);
    return ease((this.hit-.03-this.age)/.13);
  }
}
