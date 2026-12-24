// The zone's optional content layer, as one system: collectible sets,
// containers, happenings and activities, plus their HUD. game.ts makes one
// after the train and ticks it. Console: __bc.game.extras (see goto / journal).
import { ACTIVITIES, aimOf, getActivity } from '../data/activities';
import { loadPortraits } from '../../world/props/portraits';
import { loadCuts } from '../../world/props/jobs';
import { FARO_BILL } from '../../world/props/bills';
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
import { Road } from './road';
import { Payroll } from './payroll';
import { Bugle } from './bugle';
import { Grey } from './grey';
import { Lookouts } from './lookouts';
import { Rooms } from './rooms';
import { TownTalk } from './town-talk';
import { Wayside } from './wayside';
import { Wants } from './wants';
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
  private inkRequested = false;
  readonly railway: Railway;
  readonly payroll: Payroll;
  readonly bugle: Bugle;
  readonly talk: TownTalk;
  readonly lookouts: Lookouts;
  readonly rooms: Rooms;
  readonly grey: Grey;
  readonly wants: Wants;
  readonly hud: ExtrasHud;
  readonly collect: Collect;
  readonly containers: Containers;
  readonly happenings: Happenings;
  readonly activities: Activities;
  readonly road: Road;
  readonly wayside: Wayside;

  constructor(private readonly g: Game) {
    this.talk = new TownTalk(g.state.save);
    this.talk.listen();
    this.grey = new Grey(g);
    this.wants = new Wants(g);
    this.lookouts = new Lookouts(g, this.talk);
    this.rooms = new Rooms(g, this.talk);
    this.railway = new Railway(g);
    this.hud = new ExtrasHud(g.hud.root);
    this.payroll = new Payroll(g, this.hud);
    this.bugle = new Bugle(g);
    this.collect = new Collect(g);
    this.containers = new Containers(g);
    this.happenings = new Happenings(g, this.hud);
    this.activities = new Activities(g, this.hud);
    // nothing new comes up over a race, or over a boss: the Queen's hunt and a boss's fight have the stage
    this.happenings.busy = () => this.payroll.active || !!this.activities.run || Happenings.stage(g);
    g.rpg.quests.hush = () => this.happenings.run?.def.kind === 'raid';
    this.happenings.talking = () => g.rpg.npcs.list.some((n) => n.talking);
    this.happenings.carried = () => !!g.train.riding || g.rides.lifts.some((l) => l.riding);
    this.road = new Road(g);
    this.road.busy = () => this.payroll.active || !!this.activities.run || this.happenings.talking() || this.happenings.carried();
    this.wayside = new Wayside(g);
    this.wayside.busy = this.road.busy;
    this.activities.busy = () => {
      const last = this.payroll.active && g.train.vehicles.at(-1);
      return last ? { name: 'Silver payroll', x: last.pos.x, z: last.pos.z } : this.happenings.where();
    };
  }

  update(dt: number): void {
    if (!this.inkRequested && this.g.frames > 20) {
      this.inkRequested = true;
      const prints = this.g.world.dresser.packs.prints;
      void loadPortraits().then(ready => { if (ready) prints.reprint?.('wanted-'); this.jimHangs = null; });
      if (prints.has('job-')) void loadCuts().then(ready => { if (ready) prints.reprint?.('job-'); });
    }
    this.jimsPoster();
    this.railway.update(dt);
    this.bugle.update(dt);
    this.lookouts.update(dt);
    this.rooms.update(dt);
    this.grey.update(dt);
    this.wants.update(dt);
    this.payroll.update(dt);
    this.collect.update(dt);
    this.containers.update(dt);
    this.happenings.update(dt);
    this.road.update(dt);
    this.wayside.update(dt);
    this.point();
    this.activities.update(dt);
    if (this.g.mobs.inCombat || this.g.story?.director.scene) this.hud.hurry();
    this.hud.update(dt);
  }

  /** The sheriff's board wants Dandy Jim for a murder. Until it is done, a bill for his table hangs there. */
  private jimsPoster(): void {
    if (this.g.frames <= 20 || this.g.frames % 30) return;
    const wanted = this.g.rpg.quests.view('bounty_dandy_jim')?.state !== 'locked';
    if (wanted === this.jimHangs) return;
    this.jimHangs = wanted;
    this.g.world.dresser.packs.prints.reprint?.('wanted-jim', wanted ? undefined : FARO_BILL.paint);
  }
  private jimHangs: boolean | null = null;

  /** What is happening is on the map with the quests, with an arrow when it is off the edge. */
  private point(): void {
    const at = this.happenings.where();
    const was = this.pointed;
    if (at && was && at.name === was.name && Math.hypot(at.x - was.x, at.z - was.z) < 4) return;
    if (!at && !was) return;
    this.pointed = at;
    this.g.rpg.quests.pointAt(at && { questId: '', label: at.name, x: at.x, z: at.z }, this.happenings.run?.def.id);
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
    const contest = getActivity(id);
    if (contest) {
      // on its line, looking the way it goes
      const { x, z, y } = contest.start;
      this.g.player.teleport(x, groundAt(this.g, x, z, y) + 0.03, z);
      this.g.player.yaw = aimOf(contest);
      this.g.cam.director.cutTo(this.g.player.yaw, 0.02);
      return true;
    }
    const at =
      getCollectible(id) ?? getContainer(id) ?? (getHappening(id) ? (HAPPENING_SITES[getHappening(id)!.sites] ?? HAPPENING_SITES[getHappening(id)!.regions[0]!])?.[0] : undefined);
    if (!at) return false;
    const y = groundAt(this.g, at.x + 2, at.z + 2, at.y);
    this.g.player.teleport(at.x + 2, y + 0.3, at.z + 2);
    return true;
  }
}
