// Collectible sets: walk up to one and it is yours. Each find goes in
// save.collected, hands over its item and a little XP, toasts "Cap 3 / 20",
// and finishing a set pays the set's reward once. Unfound ones glint now and
// then when you are close. Mine rows wait until game.mines exists.
import * as THREE from 'three';
import { bus } from '../../core/events';
import { COLLECT_SETS, COLLECTIBLES, collectiblesOf, type CollectKind, type CollectSet, type CollectSpot } from '../data/collectibles';
import type { Game } from '../game';
import { questXp } from '../rules/leveling';
import { boneModel, capModel, epitaphModel, novelModel, vistaModel } from './art';
import { Batch } from './batch';
import { extrasMaterial, groundAt, payReward, requestSave } from './common';
import { collectToast, setProgress } from './logic';

const MODEL: Record<CollectKind, () => THREE.BufferGeometry> = {
  cap: capModel,
  novel: novelModel,
  bone: boneModel,
  vista: vistaModel,
  epitaph: epitaphModel,
};

/** Flag set once a set's completion reward is paid. */
export const setDoneFlag = (id: string) => `set_done:${id}`;

interface Spot {
  row: CollectSpot;
  set: CollectSet;
  batch: Batch;
  i: number;
  y: number;
  settled: boolean;
  live: boolean;
}

const _p = new THREE.Vector3();

export class Collect {
  private readonly spots: Spot[] = [];
  private readonly batches = new Map<CollectKind, Batch>();
  private readonly found: Set<string>;
  private checkT = 0;
  private glintT = 0;
  private warnT = 0;
  private pendingT = 0;

  constructor(private readonly g: Game) {
    this.found = new Set(g.state.save.collected);
    const mat = extrasMaterial();
    for (const set of COLLECT_SETS) {
      if (this.batches.has(set.kind)) continue;
      const n = COLLECTIBLES.filter((c) => getKind(c) === set.kind).length;
      this.batches.set(set.kind, new Batch(g.gfx.scene, MODEL[set.kind](), mat, n, set.kind === 'vista' ? 160 : 90));
    }
    for (const row of COLLECTIBLES) {
      const set = COLLECT_SETS.find((s) => s.id === row.set)!;
      const batch = this.batches.get(set.kind)!;
      const y = row.y ?? g.terrain.heightAt(row.x, row.z);
      const i = batch.add(row.x, y, row.z, row.yaw);
      const s: Spot = { row, set, batch, i, y, settled: false, live: false };
      this.spots.push(s);
      this.refresh(s);
    }
  }

  /** Found / total of a set. */
  progress(setId: string): { found: number; total: number } {
    return setProgress(
      collectiblesOf(setId).map((c) => c.id),
      this.found,
    );
  }

  has(id: string): boolean {
    return this.found.has(id);
  }

  /** Where the nearest unfound one of a set is (debug, and a future map). */
  nearest(setId: string, x: number, z: number): CollectSpot | null {
    let best: CollectSpot | null = null;
    let bd = Infinity;
    for (const s of this.spots) {
      if (s.set.id !== setId || this.found.has(s.row.id) || !this.available(s)) continue;
      const d = Math.hypot(s.row.x - x, s.row.z - z);
      if (d < bd) {
        bd = d;
        best = s.row;
      }
    }
    return best;
  }

  private available(s: Spot): boolean {
    return !s.row.pending || !!(this.g as unknown as Record<string, unknown>)[s.row.pending];
  }

  private refresh(s: Spot): void {
    const found = this.found.has(s.row.id);
    // a vista's tripod stays where it stood; everything else is carried off
    s.live = this.available(s) && !found;
    s.batch.show(s.i, this.available(s) && (!found || s.set.kind === 'vista'));
  }

  /** Take one (from walking up to it, or the console). */
  take(id: string): boolean {
    const s = this.spots.find((x) => x.row.id === id);
    if (!s || this.found.has(id)) return false;
    const g = this.g;
    const st = g.state;
    if (s.set.item && st.giveItem(s.set.item, 1) > 0) {
      if (this.warnT <= 0) bus.emit('toast', { text: 'Saddlebags full. Make room and come back.', kind: 'warn' });
      this.warnT = 4;
      return false;
    }
    this.found.add(id);
    st.save.collected.push(id);
    this.refresh(s);
    _p.set(s.row.x, s.y + 0.6, s.row.z);
    g.vfx.glitter(_p, 26);
    g.sound.cue(s.set.kind === 'vista' ? 'quest_progress' : 'coin', _p);
    const xp = questXp(st.level, s.set.xpEach);
    if (xp > 0) {
      st.gainXp(xp);
      g.hud.number(_p, `+${xp} XP`, 'xp');
    }
    const { found, total } = this.progress(s.set.id);
    bus.emit('toast', { text: collectToast(s.set.noun, found, total), kind: 'quest' });
    if (s.set.kind === 'vista' || s.set.kind === 'epitaph' || s.set.kind === 'novel') bus.emit('toast', { text: s.row.text, kind: 'info' });
    bus.emit('collectible:found', { id, kind: s.set.kind });
    if (found >= total && !st.getFlag(setDoneFlag(s.set.id))) {
      st.setFlag(setDoneFlag(s.set.id), 1);
      bus.emit('banner', { title: s.set.name, sub: 'Set complete' });
      g.sound.cue('loot_rare');
      const paid = payReward(g, s.set.reward, g.player.pos);
      if (paid) bus.emit('toast', { text: `${s.set.name}: ${paid}`, kind: 'loot' });
    }
    requestSave(g);
    return true;
  }

  update(dt: number): void {
    const g = this.g;
    const p = g.player.pos;
    for (const b of this.batches.values()) b.update(dt, p.x, p.y, p.z);

    this.warnT -= dt;
    this.pendingT -= dt;
    if (this.pendingT <= 0) {
      this.pendingT = 2;
      for (const s of this.spots) if (s.row.pending && !s.live && !this.found.has(s.row.id) && this.available(s)) this.refresh(s);
    }

    this.checkT -= dt;
    if (this.checkT > 0 || g.state.dead) return;
    this.checkT = 0.2;
    const glint = (this.glintT -= 0.2) <= 0;
    if (glint) this.glintT = 1.6;
    for (const s of this.spots) {
      if (!s.live) continue;
      const dx = s.row.x - p.x;
      const dz = s.row.z - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > 30 * 30) continue;
      if (!s.settled) {
        // sit on the real floor (props, ledges) once it is near enough to matter
        s.settled = true;
        s.y = groundAt(g, s.row.x, s.row.z, s.row.y);
        s.batch.setY(s.i, s.y);
      }
      if (Math.abs(s.y - p.y) > 3) continue;
      const r = s.set.radius;
      if (d2 <= r * r) this.take(s.row.id);
      else if (glint && d2 < 22 * 22 && s.set.kind !== 'vista') g.vfx.glitter(_p.set(s.row.x, s.y + 0.7, s.row.z), 4);
    }
  }
}

function getKind(c: CollectSpot): CollectKind {
  return COLLECT_SETS.find((s) => s.id === c.set)!.kind;
}
