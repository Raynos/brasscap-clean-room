// The zone's optional content layer, as one system: collectible sets,
// containers, happenings and activities, plus their HUD. game.ts makes one
// after the train and ticks it. Console: __bc.game.extras (see goto / journal).
import { ACTIVITIES, getActivity } from '../data/activities';
import { COLLECT_SETS, getCollectible } from '../data/collectibles';
import { CONTAINERS, containerFlag, getContainer } from '../data/containers';
import { HAPPENINGS, HAPPENING_SITES, getHappening } from '../data/happenings';
import type { Game, System } from '../game';
import { Activities } from './activities';
import { Collect, setDoneFlag } from './collect';
import { groundAt } from './common';
import { Containers } from './containers';
import { Happenings, happeningDoneFlag } from './happenings';
import { ExtrasHud } from './hud';
import { Railway } from './railway';
import { formatScore, medalFor, type Medal } from './logic';

export interface JournalSet {
  id: string;
  name: string;
  desc: string;
  found: number;
  total: number;
  done: boolean;
}

export interface JournalBest {
  id: string;
  name: string;
  /** Formatted best, or '' if never run. */
  best: string;
  medal: Medal;
  /** Waiting on a ride system (game[needs] missing). */
  waiting: string;
}

export interface Journal {
  sets: JournalSet[];
  bests: JournalBest[];
  containers: { opened: number; total: number };
  happenings: { id: string; name: string; done: boolean }[];
}

export class Extras implements System {
  readonly railway: Railway;
  readonly hud: ExtrasHud;
  readonly collect: Collect;
  readonly containers: Containers;
  readonly happenings: Happenings;
  readonly activities: Activities;

  constructor(private readonly g: Game) {
    this.railway = new Railway(g);
    this.hud = new ExtrasHud(g.hud.root);
    this.collect = new Collect(g);
    this.containers = new Containers(g);
    this.happenings = new Happenings(g, this.hud);
    this.activities = new Activities(g, this.hud);
    // nothing new comes up over a race, or over a boss: the Queen's hunt and a boss's fight have the stage
    this.happenings.busy = () => !!this.activities.run || !!g.queen?.mob || g.mobs.list.some((m) => m.def.boss && m.aggro && !m.dead);
    this.happenings.talking = () => g.rpg.npcs.list.some((n) => n.talking);
    this.happenings.carried = () => !!g.train.riding || g.rides.lifts.some((l) => l.riding);
    this.activities.busy = () => this.happenings.where();
  }

  update(dt: number): void {
    this.railway.update(dt);
    this.collect.update(dt);
    this.containers.update(dt);
    this.happenings.update(dt);
    this.point();
    this.activities.update(dt);
    this.hud.update(dt);
  }

  /** What is happening is on the map with the quests, with an arrow when it is off the edge. */
  private point(): void {
    const at = this.happenings.where();
    const was = this.pointed;
    if (at && was && at.name === was.name && Math.hypot(at.x - was.x, at.z - was.z) < 4) return;
    if (!at && !was) return;
    this.pointed = at;
    this.g.rpg.quests.pointAt(at && { questId: '', label: at.name, x: at.x, z: at.z });
  }
  private pointed: { name: string; x: number; z: number } | null = null;

  /** Everything a Records tab in the journal would show (no panel draws it yet). */
  journal(): Journal {
    const st = this.g.state;
    const g = this.g as unknown as Record<string, unknown>;
    return {
      sets: COLLECT_SETS.map((s) => ({ id: s.id, name: s.name, desc: s.desc, ...this.collect.progress(s.id), done: !!st.getFlag(setDoneFlag(s.id)) })),
      bests: ACTIVITIES.map((a) => {
        const b = st.best(a.id);
        return { id: a.id, name: a.name, best: b === undefined ? '' : formatScore(a, b), medal: b === undefined ? '' : medalFor(a, b), waiting: a.needs && !g[a.needs] ? a.needs : '' };
      }),
      containers: { opened: CONTAINERS.filter((c) => st.getFlag(containerFlag(c.id)) !== undefined).length, total: CONTAINERS.length },
      happenings: HAPPENINGS.map((h) => ({ id: h.id, name: h.name, done: !!st.getFlag(happeningDoneFlag(h.id)) })),
    };
  }

  /**
   * Debug: stand the player beside a collectible, container, activity start
   * or happening's first site (`goto('brass_cap_07')`, `goto('act_gallery')`).
   */
  goto(id: string): boolean {
    const at =
      getCollectible(id) ?? getContainer(id) ?? getActivity(id)?.start ?? (getHappening(id) ? (HAPPENING_SITES[getHappening(id)!.sites] ?? HAPPENING_SITES[getHappening(id)!.regions[0]!])?.[0] : undefined);
    if (!at) return false;
    const y = groundAt(this.g, at.x + 2, at.z + 2, at.y);
    this.g.player.teleport(at.x + 2, y + 0.3, at.z + 2);
    return true;
  }
}
