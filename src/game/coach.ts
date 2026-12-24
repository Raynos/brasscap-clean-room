// The coach: a handful of one-line lessons, each shown once per save at the
// moment it is useful (the first steps, the first fight, the first time the
// health runs low, the first gun). A line leaves as soon as the drifter has
// done the thing, or after a few seconds. Flags `coach:<id>` keep them from
// coming back. Styles: extras/extras.css (.coach).
//
// A lesson is one of the things the HUD says (ui/messages-logic.ts): it
// speaks only into quiet, and gives way to a banner or a line that waits. A
// lesson taken down before it could be read comes back later.

import { bus } from '../core/events';
import { input, type Device } from '../input';
import { hintDevice } from '../ui/hint-device';
import { getEnemy } from './data/enemies';
import type { Game, System } from './game';

interface Lesson {
  id: string;
  /** What to say on a touch screen, and with keys and a mouse. */
  touch: string;
  keys: string;
  /** Time to speak? */
  when: (g: Game, c: Coach) => boolean;
  /** Learned: take the line down early. */
  done?: (g: Game, c: Coach) => boolean;
  secs?: number;
  /** Said as soon as nobody speaks, ahead of what else waits; and once each time the game is opened, until it is learned. */
  first?: boolean;
}

const near = (g: Game, r: number): boolean => {
  const p = g.player.pos;
  for (const m of g.mobs.list) if (!m.dead && m.aggro && Math.hypot(m.wpos.x - p.x, m.wpos.z - p.z) < r) return true;
  return false;
};

// On the phone the ammunition takes the corner from the round map.
const mapHidden = (g: Game): boolean => g.cam.fpTarget > .5 && g.hud.root.classList.contains('ph');

export const LESSONS: Lesson[] = [
  {
    // (before any other, and before the lines that wait: it came two minutes after the gun, with three coyotes shot by then)
    id: 'gun',
    first: true,
    touch: 'You have a gun. Press the wheel and slide up to draw it.',
    keys: 'You have a gun. X draws it, click to fire, R to reload. Right-click aims, and again to stop.',
    when: (g, c) => !c.drawn && !!g.state.weapon('ranged') && !near(g, 14),
    done: (_g, c) => c.drawn,
    secs: 9,
  },
  {
    id: 'move',
    touch: 'Left thumb walks. Right thumb looks around.',
    keys: 'W A S D to walk, the mouse to look, Shift to run.',
    when: (g, c) => c.age > 2.5 && g.state.level === 1 && c.walked < 3,
    done: (_g, c) => c.walked > 8,
    secs: 9,
  },
  {
    id: 'fight',
    touch: 'Tap the blade to strike.',
    keys: 'Click to strike. C rolls you clear when a blow winds up.',
    when: (g) => g.combat.stance === 'melee' && g.mobs.list.some(m => !m.dead &&
      Math.hypot(m.wpos.x - g.player.pos.x, m.wpos.y - g.player.pos.y, m.wpos.z - g.player.pos.z) < 12),
    secs: 7,
  },
  {
    // shot three times standing still: the one thing that makes a gunman miss
    id: 'underfire',
    touch: 'Under fire, keep moving. A gunman shoots wide of a running mark, and wider of a roll.',
    keys: 'Under fire, keep moving. A gunman shoots wide of a running mark, and wider of a roll.',
    when: (_g, c) => c.shotStill >= 3 && c.age - c.shotAt < 10,
    secs: 8,
  },
  {
    id: 'tonic',
    touch: 'Hurt: tap the bottle to drink a tonic.',
    keys: 'Hurt: H drinks a tonic.',
    when: (g) => !g.state.dead && g.state.hp < g.state.maxHp * 0.45 && !!g.state.bestTonic(),
    done: (g) => g.state.hp > g.state.maxHp * 0.6 || !g.state.bestTonic(),
    secs: 8,
  },
  {
    id: 'map',
    touch: 'Tap the round map for the whole mesa, your bags and everything else.',
    keys: 'M opens the map of the whole mesa and where the work is.',
    when: (g, c) => c.age > 40 && g.state.level >= 2 && !mapHidden(g) && !near(g, 20),
    done: mapHidden,
    secs: 7,
  },
];

/** A lesson's words for the device in hand: thumbs on a touch screen, keys and mouse otherwise. */
export function lessonText(l: Pick<Lesson, 'touch' | 'keys'>, device: Device): string {
  return device === 'touch' ? l.touch : l.keys;
}

/** A lesson cut before it was up this long was not read. */
const HINT_READ = 2.5;

export class Coach implements System {
  /** Seconds since this session started, and metres walked in it. */
  age = 0;
  walked = 0;
  /** Bullets taken standing still, lately. */
  shotStill = 0;
  shotAt = -99;
  private el: HTMLElement | null = null;
  private now: Lesson | null = null;
  private left = 0;
  private rest = 0;
  private checkT = 1;
  private lastX = 0;
  private lastZ = 0;
  private g: Game;

  constructor(g: Game) {
    this.g = g;
    this.lastX = g.player.pos.x;
    this.lastZ = g.player.pos.z;
    bus.on('player:damaged', ({ source }) => {
      const d = getEnemy(source);
      if (!d || !(d.brain === 'gunner' || (d.brain === 'boss' && d.range >= 12))) return;
      const v = g.player.vel;
      if (Math.hypot(v.x, v.z) > 3) return;
      if (this.age - this.shotAt > 6) this.shotStill = 0;
      this.shotAt = this.age;
      this.shotStill++;
    });
    const ui = typeof document !== 'undefined' ? document.getElementById('ui') : null;
    if (ui) {
      this.el = document.createElement('div');
      this.el.className = 'coach';
      ui.append(this.el);
    }
  }

  private show(l: Lesson | null): void {
    this.now = l;
    this.shownFor = hintDevice(input.device, this.g.hud.root);
    if (!this.el) return;
    if (l) this.el.textContent = lessonText(l, this.shownFor);
    this.el.classList.toggle('on', !!l);
  }
  /** The device the line on screen was worded for. */
  private shownFor: Device = 'touch';

  /** Has the gun been in the hand? The lesson and the light on the wheel both go by it. On a phone a gun is in the wheel, and the large button stays a blade: the wheel is lit from the moment there is one till it has been drawn. */
  private unwornGun(): void {
    const { state, combat, hud } = this.g;
    if (this.drawn) return;
    // (in the hand once, whichever way: a slide, a tap, a key. A save from before this was asked: the job that lends the gun is done)
    this.drawn = combat.stance === 'gun' || !!state.getFlag('coach:drawn') || state.save.quests.mq02?.state === 'done';
    if (this.drawn) state.setFlag('coach:drawn', 1);
    const lit = !this.drawn && !!state.weapon('ranged');
    if (lit !== this.lit) hud.root.classList.toggle('gun-new', (this.lit = lit));
  }
  drawn = false;
  /** What `first` lessons have been said since the game was opened. */
  private readonly told = new Set<string>();
  private lit = false;

  update(dt: number): void {
    const g = this.g;
    this.age += dt;
    const p = g.player.pos;
    const step = Math.hypot(p.x - this.lastX, p.z - this.lastZ);
    // a teleport is not a walk
    if (step < 2) this.walked += step;
    this.lastX = p.x;
    this.lastZ = p.z;

    this.unwornGun();
    const busy = !!g.cam.cine || g.rpg.panels.isOpen || g.state.dead || g.paused || !!g.mobs.inCombat ||
      !!g.story?.page.coversBanner || !!g.story?.opening.on || !!g.train?.riding ||
      !!g.rides?.lifts.some(l => l.riding || l.aboard());
    if (this.now) {
      // the hand moved to another device: say it in that device's words
      if (hintDevice(input.device, g.hud.root) !== this.shownFor) this.show(this.now);
      this.left -= dt;
      const msg = g.hud.messages;
      if (!msg.hintUp) {
        // something waiting took the slot: a lesson not yet read comes back another time
        // (not one cut by a death: "keep moving under fire" is not for the town he wakes in)
        if ((this.now.secs ?? 7) - this.left < HINT_READ && !g.state.dead) {
          g.state.setFlag(`coach:${this.now.id}`, 0);
          this.told.delete(this.now.id);
        }
        this.show(null);
        this.rest = 4;
        return;
      }
      if (busy || this.left <= 0 || this.now.done?.(g, this)) {
        this.show(null);
        msg.hintEnd();
        // a breath between lessons
        this.rest = 4;
      }
      return;
    }
    this.rest -= dt;
    this.checkT -= dt;
    // nothing in the first breaths: let the place land first
    if (busy || this.checkT > 0 || this.age < 3) return;
    this.checkT = 0.5;
    for (const l of LESSONS) {
      if (!l.first && this.rest > 0) return;
      if ((l.first ? this.told.has(l.id) : g.state.getFlag(`coach:${l.id}`)) || !l.when(g, this)) continue;
      // one thing said at a time: the lesson waits for quiet
      if (!g.hud.messages.hintStart(l.first)) return;
      g.state.setFlag(`coach:${l.id}`, 1);
      this.told.add(l.id);
      this.left = l.secs ?? 7;
      this.show(l);
      return;
    }
  }
}
