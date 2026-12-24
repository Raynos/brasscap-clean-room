// The small things off the road, as the game has them (data/wayside.ts says what and where). A kind is one instanced
// shape, drawn only within fifty-four metres, so seldom more than three at a time and none from Main Street. Nothing is solid.
// All of them share one prompt, which goes to whichever is nearest: a hundred more of them would cost the drifter nothing.
import * as THREE from 'three';
import { tier } from '../../base/tier';
import { bus } from '../../core/events';
import { PLACES, WAYSIDE, waysideFlag, waysideId, type WaysideDef, type WaysidePlace, type WaysideText } from '../data/wayside';
import type { Game } from '../game';
import { Batch } from './batch';
import { extrasMaterial, groundAt, payReward, requestSave } from './common';
import { Happenings } from './happenings';
import { waysideModel } from './wayside-art';

/** Drawn within this at most, metres (tier.findsTo). */
export const WAYSIDE_CULL = 54;
const REACH = 2.4;
const LOOKED = 1;
const TAKEN = 2;

interface Thing {
  p: WaysidePlace;
  id: string;
  def: WaysideDef;
  text: WaysideText;
  at: THREE.Vector3;
  batch: Batch;
  i: number;
  settled: boolean;
}

/** How it lies on a slope: turned to face down it, and tipped as much as it falls. Things that stand upright keep their own way. */
export function lie(yaw: number, sx: number, sz: number, upright: boolean): { yaw: number; tilt: number } {
  const s = Math.hypot(sx, sz);
  if (upright || s < 0.05) return { yaw, tilt: 0 };
  return { yaw: Math.atan2(-sx, -sz), tilt: Math.atan(s) };
}

export class Wayside {
  readonly things: Thing[] = [];
  /** Set by the facade: something else is on. */
  busy: () => boolean = () => false;
  private readonly batches: Batch[] = [];
  private near: Thing | null = null;
  private lookT = 0;

  constructor(private readonly g: Game) {
    const mat = extrasMaterial();
    const by = new Map<string, Batch>();
    for (const p of PLACES) {
      const [kind, n, x, z, turn, y0] = p;
      const def = WAYSIDE[kind];
      let batch = by.get(kind);
      if (!batch) {
        batch = new Batch(g.gfx.scene, waysideModel(kind), mat, PLACES.filter((q) => q[0] === kind).length, tier.findsTo, tier.findsCast);
        by.set(kind, batch);
        this.batches.push(batch);
      }
      const h = (dx: number, dz: number) => g.terrain.heightAt(x + dx, z + dz);
      const on = lie(turn, (h(0.6, 0) - h(-0.6, 0)) / 1.2, (h(0, 0.6) - h(0, -0.6)) / 1.2, !!def.upright || kind === 'bench');
      const at = new THREE.Vector3(x, y0 ?? h(0, 0), z);
      const i = batch.add(x, at.y, z, on.yaw);
      batch.set(i, x, at.y, z, on.yaw, on.tilt);
      this.things.push({ p, id: waysideId(p), def, text: def.texts[n]!, at, batch, i, settled: false });
    }
    // one prompt, moved to the nearest
    const self = this;
    g.rpg.interact.add({
      id: 'wayside', pos: { get x() { return self.near?.at.x ?? 0; }, get y() { return self.near?.at.y ?? -999; }, get z() { return self.near?.at.z ?? 0; } },
      radius: REACH, get label() { return self.near?.def.label ?? ''; }, icon: 'interact', kind: 'pickup', priority: -0.2,
      enabled: () => !!this.near && this.open(this.near) && this.calm(),
      use: () => this.near && this.look(this.near),
    });
  }

  private state(t: Thing): number {
    return Number(this.g.state.getFlag(waysideFlag(t.id)) ?? 0);
  }
  /** Read once is read, unless it is a thing one reads again; what is left lying can still be taken. */
  private open(t: Thing): boolean {
    const s = this.state(t);
    return !s || !!t.def.again || (!!t.text.take && s !== TAKEN);
  }
  private calm(): boolean {
    const g = this.g;
    return !g.state.dead && !this.busy() && !Happenings.stage(g) && !g.mobs.inCombat && !g.rpg.panels.isOpen && !g.duels?.active;
  }

  private look(t: Thing): void {
    const g = this.g;
    const was = this.state(t);
    const { take } = t.text;
    const over = g.state.save.quests.mq13?.state === 'done';
    if (!was) {
      g.state.setFlag(waysideFlag(t.id), LOOKED);
      payReward(g, { xp: 0.005 }, t.at);
      requestSave(g);
    }
    if (t.p[0] === 'bench') this.sit(t);
    g.rpg.panels.openAside(t.def.title, [...((over && t.text.after) || t.text.lines)], take && was !== TAKEN
      ? [{ label: take.label, choose: () => {
          if (this.state(t) === TAKEN) return;
          g.state.setFlag(waysideFlag(t.id), TAKEN);
          payReward(g, take.reward, t.at);
          requestSave(g);
        } }, { label: 'Leave it', choose: () => {} }]
      : []);
  }

  /** The lens goes to the view, and a sit does what a sit does. */
  private sit(t: Thing): void {
    const g = this.g;
    if (!g.horse.mounted) {
      g.player.yaw = t.p[4];
      g.cam.director.cutTo(t.p[4], 0.05);
    }
    if (g.state.heal(g.state.maxHp) > 0) bus.emit('toast', { text: 'Rested', kind: 'info' });
  }

  update(dt: number): void {
    const p = this.g.player.pos;
    for (const b of this.batches) b.update(dt, p.x, p.y, p.z);
    this.lookT -= dt;
    if (this.lookT > 0) return;
    this.lookT = 0.2;
    let best = 10 * 10;
    this.near = null;
    for (const t of this.things) {
      const d = (t.at.x - p.x) ** 2 + (t.at.z - p.z) ** 2;
      if (d > WAYSIDE_CULL * WAYSIDE_CULL || Math.abs(t.at.y - p.y) > 40) continue;
      if (!t.settled) {
        t.settled = true;
        t.at.y = groundAt(this.g, t.at.x, t.at.z, t.p[5]);
        t.batch.setY(t.i, t.at.y);
      }
      if (d >= best || Math.abs(t.at.y - p.y) > 12) continue;
      best = d;
      this.near = t;
    }
  }
}
