// Chests, saddlebags, strongboxes and caches: open once per save (the
// `box:<id>` flag holds the play-second it was opened, so a row with
// `refill` can fill again). Loot rolls the container's table at the player's
// level (kept within its band). Only refilling boxes leave loot on the ground.
// Strongboxes are locked: a blast beside one pops it.
import * as THREE from 'three';
import { bus } from '../../core/events';
import { BLAST_OPEN_RADIUS, CONTAINER_KINDS, CONTAINERS, containerFlag, containerTable, type ContainerDef, type ContainerKind } from '../data/containers';
import type { Game } from '../game';
import { grantLoot } from '../payout';
import { rollLoot } from '../rules/loot-roll';
import { cacheModel, chestModel, saddlebagModel, strongboxModel } from './art';
import { Batch } from './batch';
import { extrasMaterial, groundAt, onExplosion, requestSave } from './common';
import { containerReady, lootLevel, mathRandom } from './logic';

const MODEL: Record<ContainerKind, (open: boolean) => THREE.BufferGeometry> = {
  chest: chestModel,
  saddlebag: saddlebagModel,
  strongbox: strongboxModel,
  cache: cacheModel,
};

interface Box {
  def: ContainerDef;
  pos: THREE.Vector3;
  shut: number;
  open: number;
  closed: boolean;
  placed: boolean;
  settled: boolean;
}

const _p = new THREE.Vector3();

export class Containers {
  private readonly boxes: Box[] = [];
  private readonly shut = new Map<ContainerKind, Batch>();
  private readonly opened = new Map<ContainerKind, Batch>();
  private readonly off: (() => void)[] = [];
  private checkT = 0;

  constructor(private readonly g: Game) {
    const mat = extrasMaterial();
    for (const k of Object.keys(CONTAINER_KINDS) as ContainerKind[]) {
      const n = Math.max(1, CONTAINERS.filter((c) => c.kind === k).length);
      this.shut.set(k, new Batch(g.gfx.scene, MODEL[k](false), mat, n, 80));
      this.opened.set(k, new Batch(g.gfx.scene, MODEL[k](true), mat, n, 60));
    }
    for (const def of CONTAINERS) {
      const y = def.y ?? g.terrain.heightAt(def.x, def.z);
      const pos = new THREE.Vector3(def.x, y, def.z);
      const shut = this.shut.get(def.kind)!.add(def.x, y, def.z, def.yaw);
      const open = this.opened.get(def.kind)!.add(def.x, y, def.z, def.yaw);
      const b: Box = { def, pos, shut, open, closed: true, placed: false, settled: false };
      this.boxes.push(b);
      this.place(b);
    }
    this.off.push(onExplosion((p) => this.blast(p)));
  }

  private available(def: ContainerDef): boolean {
    if (def.ifFlag && !this.g.state.getFlag(def.ifFlag)) return false;
    return !def.pending || !!(this.g as unknown as Record<string, unknown>)[def.pending];
  }

  isClosed(id: string): boolean {
    const b = this.boxes.find((x) => x.def.id === id);
    return !!b && this.ready(b.def);
  }

  private ready(def: ContainerDef): boolean {
    const at = this.g.state.getFlag(containerFlag(def.id));
    return containerReady(typeof at === 'number' ? at : at === undefined ? undefined : 0, def.refill, this.g.state.save.playSeconds);
  }

  /** Put it in the world (once available) with its prompt, shut or open. */
  private place(b: Box): void {
    if (!this.available(b.def)) {
      this.shut.get(b.def.kind)!.show(b.shut, false);
      this.opened.get(b.def.kind)!.show(b.open, false);
      return;
    }
    if (!b.placed) {
      b.placed = true;
      const kind = CONTAINER_KINDS[b.def.kind];
      this.g.rpg.interact.add({
        id: `extras:box:${b.def.id}`,
        pos: b.pos,
        radius: 2.2,
        label: kind.label,
        icon: 'interact',
        kind: 'pickup',
        priority: 0.1,
        enabled: () => b.closed,
        use: () => (kind.open === 'blast' ? this.locked(b) : b.def.key && !this.g.state.getFlag(b.def.key) ? this.shutFast(b) : this.open(b.def.id)),
      });
    }
    this.setClosed(b, this.ready(b.def));
  }

  private setClosed(b: Box, closed: boolean): void {
    b.closed = closed;
    this.shut.get(b.def.kind)!.show(b.shut, closed);
    this.opened.get(b.def.kind)!.show(b.open, !closed);
  }

  private shutFast(b: Box): void {
    bus.emit('toast', { text: 'Locked. Somebody has the key.', kind: 'info' });
    this.g.sound.cue('door', b.pos, 0.6);
  }

  /** Its flag was set by somebody else (what was in it has been given away): it stands open. */
  settle(id: string): void {
    const b = this.boxes.find((x) => x.def.id === id);
    if (b?.placed) this.setClosed(b, this.ready(b.def));
  }

  private locked(b: Box): void {
    const has = !!this.g.state.weapon('thrown');
    bus.emit('toast', { text: has ? 'Locked tight. Dynamite beside it should do.' : 'Locked tight. It would take dynamite.', kind: 'info' });
    this.g.sound.cue('door', b.pos, 0.6);
  }

  /** Open it and hand over the loot (also the console's way in). */
  open(id: string): boolean {
    const b = this.boxes.find((x) => x.def.id === id);
    if (!b || !b.closed || !this.available(b.def)) return false;
    const g = this.g;
    const st = g.state;
    const drops = rollLoot(containerTable(b.def), lootLevel(b.def.band, st.level), mathRandom);
    _p.copy(b.pos).setY(b.pos.y + 0.5);
    if ((b.def.refill ?? 0) > 0) g.pickups.drop(_p, drops);
    else grantLoot(g, _p, drops);
    st.setFlag(containerFlag(id), Math.round(st.save.playSeconds));
    this.setClosed(b, false);
    g.vfx.glitter(_p, 30);
    g.vfx.dust(b.pos, 0.8);
    g.sound.cue(b.def.kind === 'cache' ? 'pick_clink' : 'chest_open', b.pos);
    bus.emit('toast', { text: `${CONTAINER_KINDS[b.def.kind].name} opened`, kind: 'loot' });
    bus.emit('chest:opened', { id });
    requestSave(g);
    return true;
  }

  private blast(p: { x: number; y: number; z: number }): void {
    for (const b of this.boxes) {
      if (b.def.kind !== 'strongbox' || !b.closed || !b.placed) continue;
      const d = Math.hypot(b.pos.x - p.x, b.pos.z - p.z);
      if (d <= BLAST_OPEN_RADIUS && Math.abs(b.pos.y - p.y) < 3) {
        bus.emit('toast', { text: 'The lock gives!', kind: 'quest' });
        this.open(b.def.id);
      }
    }
  }

  /** Nearest closed one (debug). */
  nearest(x: number, z: number): ContainerDef | null {
    let best: ContainerDef | null = null;
    let bd = Infinity;
    for (const b of this.boxes) {
      if (!b.closed || !this.available(b.def)) continue;
      const d = Math.hypot(b.pos.x - x, b.pos.z - z);
      if (d < bd) {
        bd = d;
        best = b.def;
      }
    }
    return best;
  }

  update(dt: number): void {
    const g = this.g;
    const p = g.player.pos;
    for (const b of this.shut.values()) b.update(dt, p.x, p.y, p.z);
    for (const b of this.opened.values()) b.update(dt, p.x, p.y, p.z);
    this.checkT -= dt;
    if (this.checkT > 0) return;
    this.checkT = 1;
    for (const b of this.boxes) {
      if (!b.placed) {
        if (this.available(b.def)) this.place(b);
        continue;
      }
      const dx = b.pos.x - p.x;
      const dz = b.pos.z - p.z;
      if (!b.settled && dx * dx + dz * dz < 60 * 60) {
        b.settled = true;
        const y = groundAt(g, b.def.x, b.def.z, b.def.y);
        b.pos.y = y;
        this.shut.get(b.def.kind)!.setY(b.shut, y);
        this.opened.get(b.def.kind)!.setY(b.open, y);
      }
      // refills (none today) close again with time
      if (!b.closed && b.def.refill && this.ready(b.def)) this.setClosed(b, true);
    }
  }

  dispose(): void {
    for (const f of this.off) f();
  }
}
