// A fall from a rim is no death: the picture goes black, and he comes to a few metres in from the edge he went over,
// his back to it, on the ground and getting up, a quarter of his health gone. No trip to Boot Hill, none on the
// count, and the mare stays where she was. Everything stays as it was where a fall is part of it: with a boss (but for one whose ground ends in a cliff), on
// the train, in a scene, off a lift or a rope or a horse, and down a shaft.
import { bus } from '../core/events';
import { input } from '../input';
import { checkSpot } from '../physics/open-ground';
import { OCULUS } from '../world/mission';
import type { Game, System } from './game';
import { inShaft } from './ride-solids';
import { awayFrom, Footing, price, SETBACK, setsBack, type At } from './setback-logic';

/** Bosses fought by a rim that is no part of the fight: a roll too far there is a quarter of his health, not his death. */
const ON_A_RIM = new Set(['boss_old_thunder']);
/** So near a shaft's axis its own fall is meant, metres past its block. */
const SHAFT = 2;
/** In from the edge there is ground all round this far off, and no more than this under him. */
const ROUND = 2;
const STEP = 2.5;

const down = (p: At): boolean => !!inShaft(p.x, p.z, SHAFT) || Math.hypot(p.x - OCULUS.x, p.z - OCULUS.z) < OCULUS.r + SHAFT;

export class SetBack implements System {
  readonly foot = new Footing();
  /** He left the ground on his own feet: not carried off it, nor thrown or let down by something. */
  private own = true;
  /** Seconds into it, or -1. */
  private t = -1;
  private to: { at: At; yaw: number } | null = null;

  constructor(private readonly g: Game) {
    const pl = g.player;
    // (every spot he is put on, by whoever puts him there)
    const placed = pl.onPlaced;
    pl.onPlaced = () => {
      placed?.();
      this.foot.set(pl.pos);
      this.own = true;
    };
    this.foot.set(pl.pos);
  }

  /** It is under way: he is not to be harmed or moved by anything else. */
  get on(): boolean {
    return this.t >= 0;
  }

  /** A landing that would take `hurt` (game.ts asks at every one). True: it is seen to here, and takes nothing now. */
  takes(hurt: number): boolean {
    const g = this.g;
    const pl = g.player;
    if (this.on) return true;
    const edge = this.foot.at;
    if (!edge || !this.own || !this.may() || !setsBack(hurt, g.state.hp, edge.y - pl.pos.y)) return false;
    if (down(edge) || down(pl.pos)) return false;
    const at = this.spot(edge);
    if (!at) return false;
    this.to = { at, yaw: awayFrom(edge, at) };
    this.t = 0;
    pl.rising = SETBACK.black + SETBACK.settle + SETBACK.rise;
    pl.iframes = Math.max(pl.iframes, pl.rising + 0.5);
    g.rpg.blackout(true);
    g.sound.cue('hit_heavy', pl.pos);
    return true;
  }

  private may(): boolean {
    const g = this.g;
    const boss = g.mobs.boss;
    return !g.state.dead && !(boss && !boss.dead && !ON_A_RIM.has(boss.def.id)) && !g.train?.riding && !input.heldBy('scene') && !g.story?.director.scene;
  }

  /** In from the edge the way he came: open ground with ground all round it, else any that is open, else the nearest. */
  private spot(edge: At): At | null {
    const g = this.g;
    // (the rim may be far over him by now, and its solids gone with the ground they stood on)
    g.physics.ensureTerrain(edge);
    g.physics.step();
    const open = (p: At): boolean => checkSpot(g.unstuck.probe, p.x, p.y, p.z).ok;
    const inside = (p: At): boolean => {
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        if (g.physics.groundY(p.x + Math.sin(a) * ROUND, p.y + 1.2, p.z + Math.cos(a) * ROUND, 1.2 + STEP) < p.y - STEP) return false;
      }
      return true;
    };
    return this.foot.back((p) => open(p) && inside(p)) ?? this.foot.back(open) ?? g.unstuck.nearest(edge, 1);
  }

  update(dt: number): void {
    const g = this.g;
    const pl = g.player;
    if (this.on) {
      const was = this.t;
      this.t += dt;
      if (was < SETBACK.black && this.t >= SETBACK.black) this.place();
      if (this.t >= SETBACK.black + SETBACK.settle) this.show();
      return;
    }
    const carried = pl.sinceCarried < 0.3 || pl.platformVel.lengthSq() > 1e-4 || pl.ghost;
    const feet = pl.mode === 'move' || pl.mode === 'roll' || pl.mode === 'action';
    if (carried || pl.mode === 'ride') this.own = false;
    else if (pl.grounded && feet) this.own = true;
    this.foot.feed(pl.pos, pl.grounded && feet && !carried, dt);
  }

  private place(): void {
    const g = this.g;
    const pl = g.player;
    const { at, yaw } = this.to!;
    pl.mode = 'move';
    pl.teleport(at.x, at.y + 0.02, at.z, yaw, false);
    g.state.damage(price(g.state.hp, g.state.maxHp), 'fall');
    g.cam.director.cutTo(yaw);
  }

  private show(): void {
    const g = this.g;
    const pl = g.player;
    this.t = -1;
    // (once the place is solid round him, find the lens some room)
    g.cam.arrive(pl, this.to!.yaw);
    // (and nobody falls on one who is getting up: four coyotes had them before they knew where they were)
    g.mobs.overlook(SETBACK.rise + 4);
    pl.anim.stopAll();
    pl.anim.getUp();
    pl.rising = SETBACK.rise;
    g.rpg.blackout(false);
    bus.emit('toast', { text: 'Back from the edge, and sore for it.', kind: 'info' });
  }
}
