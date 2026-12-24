import * as THREE from 'three';
import { HumanAnim } from '../../chars/humanAnim';
import { someone, townSettled } from '../../chars/folk/town';
import { bus } from '../../core/events';
import type { Game } from '../game';
import { NPC_LOOKS } from '../rpg/looks';
import { downGuard } from './clearance';
import { requestSave } from './common';
import { openFlag, RAIL_SITES, type RailSite } from './rail-sites';
import { reopened, type Arrival } from './reopened';

type Stop = ReturnType<typeof reopened> & { mesh: THREE.Mesh; site: RailSite };
const breeze = new THREE.Vector3(0.28, 1, 0.14).normalize();

// One pair of rigs, lent to the closest restored stop. Only the station
// has a walk-in. Seated figures start in their pose, never through a bench.
class Hand {
  readonly body;
  readonly anim;
  private path: THREE.Vector3[] = [];
  private goal = 0;

  constructor(g: Game, second: boolean) {
    const look = second
      ? { ...NPC_LOOKS.sato!, skin: 0x85492c, shirt: 0xc78645, coatCol: 0x553c29, hatCol: 0x3a4239, height: 1.03 }
      : { ...NPC_LOOKS.wen!, shirt: 0x6b918a, hatCol: 0xc39c67, hat: 'stetson' as const, height: 0.98 };
    this.body = someone({ ...look, lean: true }, second ? 977 : 809);
    this.anim = new HumanAnim(this.body);
    this.anim.loose = 1;
    this.anim.seed = second ? 0.75 : 3.5;
    this.body.root.name = 'Railway hand';
    g.gfx.scene.add(this.body.root);
  }

  place(a?: Arrival): void {
    const root = this.body.root;
    root.visible = !!a;
    if (!a) return;
    this.anim.stopAll();
    this.anim.clearJobs();
    this.anim.speed = 0;
    this.goal = 0;
    this.path = a.from ? [...a.from.slice(1), a.at] : [];
    root.position.copy(a.from?.[0] ?? a.at);
    root.rotation.y = a.yaw;
    if (!this.path.length) this.anim.play(a.pose);
    for (let i = 0; i < 10; i++) this.anim.update(0.05);
  }

  update(dt: number, a: Arrival): void {
    const root = this.body.root;
    const next = this.path[this.goal];
    if (next) {
      const p = root.position;
      const distance = p.distanceTo(next);
      const step = dt * 1.18;
      this.anim.speed = 1.18;
      root.rotation.y = Math.atan2(next.x - p.x, next.z - p.z);
      p.lerp(next, Math.min(1, step / Math.max(0.001, distance)));
      if (distance <= step && ++this.goal === this.path.length) {
        root.rotation.y = a.yaw;
        this.anim.speed = 0;
        this.anim.play(a.pose);
      }
    }
    this.anim.update(dt);
  }
}

export class Railway {
  readonly stops: Stop[] = [];
  private hands?: Hand[];
  private here?: Stop;
  private next = 0;

  constructor(private readonly g: Game) {
    for (const site of RAIL_SITES) if (g.state.getFlag(openFlag(site)) || this.openedByStory(site)) this.restore(site);
    bus.on('enemy:killed', ({ uid }) => {
      const mob = g.mobs.list.find(m => m.uid === uid);
      if (!mob?.spawnId) return;
      const change = downGuard(g.state.save.flags, mob.spawnId);
      if (!change) return;
      requestSave(g);
      if (!change.opened) return;
      g.extras.talk.record(change.site.kind);
      this.restore(change.site);
      bus.emit('toast', { text: change.site.news, kind: 'info' });
    });
  }

  /** The town's own railway runs from the third stage on (data/town-stages.ts): its station is open whoever still stands up the line. */
  private openedByStory(site: RailSite): boolean {
    return site.kind === 'station' && this.g.world.dresser.stages.halt >= 3;
  }

  private restore(site: RailSite): void {
    if (this.stops.some((s) => s.site === site)) return;
    const d = this.g.world.dresser;
    d.retire.remove(site.poi);
    const pieces = reopened(site, d.ground);
    const mesh = new THREE.Mesh(pieces.geometry, d.propMat);
    mesh.name = 'Reopened ' + site.poi;
    mesh.visible = false;
    this.g.gfx.scene.add(mesh);
    this.stops.push({ ...pieces, site, mesh });
    this.g.gfx.shadows.farDirty = true;
    this.next = 0;
  }

  update(dt: number): void {
    this.next -= dt;
    const looks = this.next <= 0;
    // (the stage comes while nobody is there to see it, and the windows light with it)
    if (looks) {
      this.next = 0.22;
      for (const site of RAIL_SITES) if (this.openedByStory(site)) this.restore(site);
    }
    if (!this.stops.length) return;
    if (looks) {
      this.next = 0.22;
      const p = this.g.player.pos;
      let nearest: Stop | undefined;
      let best = 37;
      for (const stop of this.stops) {
        const { site, cart, mesh, smoke } = stop;
        // Never build a wagon round a drifter still fighting in its footprint.
        if (cart) {
          if (Math.hypot(p.x - cart.x, p.z - cart.z) < 2.6) continue;
          this.g.world.dresser.solid(cart.x, cart.z, cart.yaw, cart.y, 0, 1.29, 0, 0.86, 1.27, 1.7);
          stop.cart = undefined;
        }
        const dist = Math.hypot(p.x - site.x, p.z - site.z, p.y - smoke.y);
        mesh.visible = dist < 98;
        if (dist < best) {
          nearest = stop;
          best = dist;
        }
        if (dist < 52) this.g.vfx.burst(smoke, {
          n: 1, dir: breeze, cone: 0.2, speed: [0.8, 1.25], life: [1.6, 2.8], size: [0.13, 0.23],
          gravity: -0.15, grow: 4, color: [0.75, 0.72, 0.66], alpha: 0.24,
        });
      }
      if (nearest !== this.here && (this.hands || townSettled())) {
        this.here = nearest;
        this.hands ??= [new Hand(this.g, false), new Hand(this.g, true)];
        this.hands.forEach((h, i) => h.place(nearest?.crew[i]));
      }
    }
    if (this.here) for (let i = 0; i < 2; i++) this.hands![i]!.update(dt, this.here.crew[i]!);
  }
}
