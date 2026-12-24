import * as THREE from 'three';
import { bus } from '../../core/events';
import type { Game } from '../game';
import type { Mob } from '../mobs/mob';
import { requestSave } from './common';
import type { ExtrasHud } from './hud';
import { formatClock } from './logic';

export const PAYROLL = [
  { name: 'Light', pay: 125, spots: ['caboose_roof'] },
  { name: 'Guarded', pay: 245, spots: ['caboose_roof', 'flat2_gun', 'box2_gun'] },
  { name: 'Fortified', pay: 425, spots: ['caboose_roof', 'flat2_maul', 'flat2_gun', 'box2_gun', 'coach_rear'] },
] as const;
const NEXT = 'rail:payroll:next';
const INTERVAL = 600;
const WARNING = 1.5;
type Phase = 'waiting' | 'swap' | 'board' | 'warning' | 'fight';
type Run = { tier: number; phase: Phase; left: number; off: number; guards: Mob[] };

const frustum = new THREE.Frustum();
const matrix = new THREE.Matrix4();
const ball = new THREE.Sphere();

// Check whole cars, not just the spot on the roof. A coupler in view
// counts as a visible car. Include the private car before its swap.
export function carsHidden(camera: THREE.Camera, cars: readonly { pos: THREE.Vector3; front: number; rear: number }[]): boolean {
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
  return cars.every(car => {
    ball.center.copy(car.pos).y += 2;
    ball.radius = Math.hypot(Math.max(Math.abs(car.front), Math.abs(car.rear)), 4);
    return ball.center.distanceTo(camera.position) > 30 && !frustum.intersectsSphere(ball);
  });
}

export class Payroll {
  private run?: Run;
  constructor(private readonly g: Game, private readonly hud: ExtrasHud) {}

  get active(): boolean { return !!this.run; }
  /** Train restores the plain boxcar and bars private departures while held. */
  get busy(): boolean { return !!this.run && this.run.phase !== 'waiting'; }
  get available(): boolean { return !!this.g.state.getFlag('train_owned'); }
  get wait(): number {
    return Math.max(0, (Number(this.g.state.getFlag(NEXT)) || 0) - this.g.state.save.playSeconds);
  }

  start(tier: number): boolean {
    const g = this.g;
    if (!Number.isInteger(tier) || !PAYROLL[tier] || !this.available || this.run || this.wait || g.state.dead ||
        g.train.scripted || g.train.riding || g.mobs.inCombat || g.extras.happenings.run || g.extras.activities.run) return false;
    this.run = { tier, phase: 'waiting', left: INTERVAL, off: 0, guards: [] };
    this.hud.hideResult();
    this.hud.showCard('Silver payroll', 'Wait for the line to clear');
    return true;
  }

  private hidden(): boolean {
    const g = this.g;
    const spots: readonly string[] = PAYROLL[this.run!.tier]!.spots;
    const cars = new Set([5]);
    for (const slot of g.trainFight.crew) if (spots.includes(slot.spot.id)) cars.add(slot.spot.car);
    return carsHidden(g.gfx.camera, g.train.vehicles.filter((_, i) => cars.has(i)));
  }

  private post(run: Run): boolean {
    const g = this.g;
    const slots = PAYROLL[run.tier]!.spots.map(id => g.trainFight.crew.find(s => s.spot.id === id));
    if (slots.some(s => !s || (s.mob && !s.mob.dead && !s.mob.gone))) return false;
    for (const slot of slots) {
      const { spot, frame } = slot!;
      // The back ladder lands at -2.4. Leave five metres to the lookout.
      const lookout = spot.id === 'caboose_roof';
      const m = g.mobs.spawn(spot.def, spot.x, frame.y, lookout ? 2.6 : spot.z, lookout ? Math.PI : spot.yaw, {
        camp: 'payroll', frame, rare: false, level: Math.max(10, Math.min(20, g.state.level + run.tier * 2 - 2)),
      });
      if (!m) return false;
      m.blind = true;
      m.setInvulnerable(true);
      run.guards.push(m);
    }
    g.state.setFlag(NEXT, g.state.save.playSeconds + INTERVAL);
    requestSave(g);
    return true;
  }

  update(dt: number): void {
    const run = this.run;
    if (!run) return;
    const g = this.g;
    if (g.state.dead || g.train.scripted) return this.stop('Run interrupted');
    run.left -= dt;
    if (run.left <= 0) return this.stop('The payroll got through');
    if (run.phase === 'waiting' || run.phase === 'swap') {
      if (g.train.riding || !this.hidden()) return;
      // Give Train a full update to return car 5 before borrowing its frame.
      if (run.phase === 'waiting') { run.phase = 'swap'; return; }
      if (!this.post(run)) return this.stop('The line is occupied');
      run.phase = 'board';
      this.hud.setLine('Board at Brasscap Halt · rear cars');
    }
    if (run.phase !== 'warning') this.hud.setValue(formatClock(run.left));
    if (run.phase === 'board') {
      if (!g.train.riding || g.train.speed < 1) return;
      run.phase = 'warning';
      run.off = WARNING;
      this.hud.setLine('Guard on the caboose roof');
      this.hud.setValue('Get ready');
      this.hud.setUrgent(true);
      return;
    }
    if (run.phase === 'warning') {
      if (!g.train.riding) {
        run.phase = 'board';
        this.hud.setLine('Board the train');
        this.hud.setUrgent(false);
        return;
      }
      if ((run.off -= dt) > 0) return;
      run.phase = 'fight';
      run.off = 0;
      this.hud.setUrgent(false);
      for (const m of run.guards) { m.setInvulnerable(false); m.blind = false; }
    }
    if (!g.train.riding) {
      if ((run.off += dt) > 8) return this.stop('You left the train');
      this.hud.setLine('Get back aboard · ' + Math.ceil(8 - run.off) + 's');
      return;
    }
    run.off = 0;
    const left = run.guards.filter(m => !m.dead);
    if (!left.length) return this.finish(true, 'Silver delivered');
    if (left.some(m => m.gone)) return this.stop('A guard escaped');
    for (const m of left) if (!m.aggro && m.wpos.distanceTo(g.player.pos) < 35) m.alerted = true;
    const first = left[0]!;
    const where = g.train.vehicles.find(v => v.node === first.frame?.node);
    const car = where ? g.train.vehicles.indexOf(where) + 1 : 0;
    this.hud.setLine('Guards left ' + left.length + ' · ' + (car === g.train.vehicles.length ? 'Caboose roof' : 'Car ' + car));
  }

  stop(reason = 'Called off'): void { this.finish(false, reason); }

  private finish(win: boolean, reason: string): void {
    const run = this.run;
    if (!run) return;
    this.run = undefined;
    for (const m of run.guards) if (!m.dead) { m.setAggro(false); m.gone = true; }
    const job = PAYROLL[run.tier]!;
    if (win) {
      // Cash goes straight into the purse. Only the result card prints it.
      this.g.state.addMoney(job.pay);
      this.g.extras.talk.record('payroll');
      // (a card came up without a sound, over a roof with nobody on it)
      this.g.vfx.glitter(this.g.player.pos);
      bus.emit('sfx', { name: 'quest_progress' });
      requestSave(this.g);
    }
    this.hud.hideCard();
    this.hud.showResult({ title: 'Silver payroll', score: win ? '+$' + job.pay : 'No pay', medal: '',
      best: job.name, isNew: win, sub: reason });
  }
}
