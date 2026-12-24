// The story's runtime: which scene is due, the people and marks it is shot
// with, and the set pieces that are not fights (the opening, the chase, the
// count). The director (director.ts) runs a scene; this gives it today's game
// to run it in.
//
// GameLens is the only thing here that touches the camera. The Solid lane's
// camera director replaces that one class.
import { STROLL, strolled } from './credits';
import { FarmRaid } from './raid';
import { requestSave } from '../game/extras/common';
import * as THREE from 'three';
import { disposeTree } from '../render/dispose';
import { bus } from '../core/events';
import { npcName } from './names';
import type { Game, System } from '../game/game';
import { pointsThrown } from '../game/boarding-logic';
import type { Shot } from '../game/director-logic';
import { HIDE_RANGE, type NpcActor } from '../game/rpg/npcs';
import { REGION_BANDS, REGION_NAMES, SCRIPT_SPOTS, UNDERHALT_STRIP } from '../game/rpg/logic';
import { RECAP_FLAG } from '../game/rules/migrate-v3';
import { input } from '../input';
import { hintDevice } from '../ui/hint-device';
import { Blocks } from '../world/blocks';
import { poi } from '../world/pois';
import { lookFor } from '../chars/looks';
import { Cast } from './actors';
import { Boarding } from './boarding';
import { RETURN, station } from './underhalt';
import { AT_YOUR_BACK, Fight, IN_THE_SADDLE } from './calm';
import { Chase } from './chase';
import { type Lens, type Look, SceneDirector, type Stage } from './director';
import type { Pose } from './frame';
import { Opening } from './opening';
import { openingFor } from './opening-logic';
import { StoryPage } from './page';
import { COAT_NAME } from './roster';
import type { P3, SceneDef } from './scene-def';
import { getScene } from './scenes';
import { heldSecs } from './held';
import { scriptLine } from './script';
import { DialogueMotion } from '../chars/dialogueMotion';
import { letOthersGo } from '../chars/folk/cast';
import { allHere, sendFor } from '../chars/folk/ready';
import { castAhead, castOf, countRest, headsFrom, linesAhead, REST_AT } from './ahead';
import { headsAhead } from '../chars/folk/heads';
import { HEARD, idleTalk, scriptIds } from './heard';
import { saidAt } from './roll';
import { readyLines, speak } from './voices';
import { recap } from './recap';
import { atEnd, HOME_BY_THE_RIM, SAID_AT, startWalk, stepWalk, type Step, type Walk } from './walk';
import { Hat, HAT_LIES, under } from './props/hat';
import { makeSet } from './sets';
import { FALLS, HOMECOMING, KNOCK } from './sets/marks';
import type { SceneSet } from './sets/set';
import { hatLies, inNave, onLanding, WAITS } from './sets/where';

const _v = new THREE.Vector3();
const _d = new THREE.Vector3();

/** Is that in front of the lens? */
function inSight(cam: THREE.Camera, p: THREE.Vector3): boolean {
  cam.getWorldDirection(_d);
  return _d.dot(_v.copy(p).sub(cam.position).normalize()) > 0.3;
}

/** Today's camera, as the scenes see it. */
class GameLens implements Lens {
  private shot: Shot | null = null;
  constructor(private readonly g: Game) {}
  show(p: Pose, cut: boolean, o: Look = {}): void {
    // (camera.ts opens a shot whole on the first frame it sees a new object)
    if (cut || !this.shot) this.shot = { rank: 'scene', from: new THREE.Vector3(), subject: new THREE.Vector3(), fixed: true };
    if (cut) {
      // (what is drawn is picked before the camera is posed: for the new place, not the last one)
      this.g.gfx.camera.position.copy(p.pos);
      Blocks.cut();
    }
    const s = this.shot;
    (s.from as THREE.Vector3).copy(p.pos);
    (s.subject as THREE.Vector3).copy(p.look);
    s.fov = s.fovTall = p.fov;
    s.whole = !!o.laid;
    this.g.cam.director.ask('scene', s);
    const f = this.g.gfx.focus;
    f.at = o.focus ?? 0;
    f.open = o.open ?? 0.5;
  }
  release(): void {
    this.g.cam.director.drop('scene');
    this.g.gfx.focus.at = 0;
    this.shot = null;
  }
  clear(from: THREE.Vector3, to: THREE.Vector3): boolean {
    // (sight to just short of them: their own body is in the way of the last of it)
    _d.copy(to).sub(from);
    const L = _d.length();
    return L < 0.8 || this.g.physics.lineOfSight(from, _v.copy(from).addScaledVector(_d, (L - 0.7) / L));
  }
}

/** The script each scene's outcome is sent as; the rest are `scene:<id>`. */
const KEY: Record<string, string> = { hand: 'opening:hand', catch: 'foreman:caught' };
/** The longest a scene stays black before it begins, for what it is made of to be made ready, s; and what that takes of a frame, ms. */
const WAIT = 2;
const WORK = 40;
/** And at most this long to make what it has put up ready to be drawn, seconds. */
const SHOW = 0.5;
/** The longest it waits for the people in it, s: then it is told in words, over the same black. They come again and again till then. */
export const PEOPLE = 15;
/** A scene that has thrown this often is told in words. */
export const CRASHES = 3;
/** What still happens in a scene told in words. */
const TOLD = new Set(['roll', 'here', 'page', 'page_off', 'knock', 'whistle']);
/** The whistle's four notes (long, short, short, long: the tune Iron begins with), and the gap after each (s). */
const NOTES = [['whistle_1', 1.15], ['whistle_2', 0.6], ['whistle_3', 0.6], ['whistle_4', 0]] as const;
/** Where the lens comes to stand behind a drifter set down by somebody: metres from the somebody, and how far round (radians). */
const LENS = 6.2;
const ASIDE = 0.32;
/** Amos's time along the fence, in seconds: six bottles, on a good day. */
const AMOS_BOTTLES = 10;
/** The dollar has changed hands: 1 to you, -1 to Amos. Once. */
const BET = 'bet:amos';

/** Lines a boss would open the fight with, and the scene that has said them. */
// The boss may aggro before the camera takes over. Reserve the entrance's
// words during the approach, and suppress its repeat after the card.
const SAID: Readonly<Record<string, readonly [string, string, number]>> = {
  '8.10': ['bess', 'mq08', 3], '12.32': ['crowe', 'mq12', 7], '12.33': ['crowe', 'mq12', 7],
};

/** The middle of Main Street, as far up it as the saloon and the sheriff's. */
const UP_THE_STREET = { x: 228, z: 74 } as const;

export class Story implements System, Stage {
  readonly boarding: Boarding;
  readonly page: StoryPage;
  readonly cast = new Cast(() => this.g.gfx);
  readonly director: SceneDirector;
  readonly opening: Opening;
  readonly chase: Chase;
  private queue: { at: number; fn: () => void }[] = [];
  private clock = 0;
  private barks: { id: string; left: number; said?: boolean }[] = [];
  private called: string | null = null;
  private quiet = 0;
  private readonly fight = new Fight();
  private anchor = { x: 0, y: -999, z: 0 };
  private ending = 0;
  private signalled = false;
  private rollFrom = -1;
  /** The second half of the count's names has been sent for. */
  private restAsked = false;
  private held = false;
  private booted = false;
  private jimShown = false;
  /** He has said he saved you a chair. */
  private chair = false;
  /** As the page was opened (the front door tidies it afterwards). */
  private readonly address = location.search;

  constructor(private readonly g: Game) {
    this.page = new StoryPage(g.hud.root);
    this.director = new SceneDirector(new GameLens(g), this);
    this.opening = new Opening(g, this);
    this.chase = new Chase(g, this);
    this.boarding = new Boarding(g);
    // off the train in a step that is done on it: the mark is where it is boarded
    g.rpg.quests.markWorld.ashore = () => g.player.grounded && !g.train.riding;
    g.rpg.quests.markWorld.running = (key) => {
      if (key === 'foreman:caught') return this.chase.at;
      const run = g.extras?.happenings.run;
      return run?.def.id === key ? run.site : undefined;
    };
    g.uiSystems.push({ update: (dt) => this.tick(dt) });
    // the cord in the cab
    g.rpg.interact.add({
      id: 'story:cord',
      pos: this.anchor,
      radius: 3,
      label: 'Pull the whistle cord',
      icon: 'interact',
      kind: 'story',
      priority: 3,
      enabled: () => this.due('mq08') === 'cord' && g.train.riding === g.train.loco,
      use: () => {
        if (g.train.driving) g.train.setDriving(false);
        this.play('cord');
      },
    });
    bus.on('npc:talked', ({ npcId }) => {
      if (npcId === 'amos' && g.state.getFlag('name') === undefined) this.wantName = true;
    });
    bus.on('quest:completed', ({ questId }) => { if (questId === 'mq13') this.wantHome = true; });
    bus.on('mount:changed', ({ mounted }) => { if (mounted) this.page.hush('mount'); });
    bus.on('player:damaged', () => (this.quiet = 0));
    bus.on('quest:objective', ({ questId, objective }) => {
      if (pointsThrown(questId, objective)) this.boarding.pending = true;
      this.heard(`${questId}.${objective + 1}`);
    });
    bus.on('quest:accepted', ({ questId }) => this.heard(`${questId}.0`));
    bus.on('interact', ({ id }) => this.heard(`use:${id}`));
    bus.on('activity:finished', ({ activityId, score }) => {
      // the dollar with Amos (a time, in seconds)
      if (activityId !== 'act_bottles' || this.step('mq02') < 3 || g.state.getFlag(BET)) return;
      const won = score < AMOS_BOTTLES;
      const dollar = won ? 1 : -1;
      if (!g.state.addMoney(dollar)) return;
      g.state.setFlag(BET, dollar);
      this.later(0.8, () => this.bark(won ? '2.20' : '2.21'));
    });
    bus.on('script', ({ key, value }) => {
      if (key === 'say') {
        // (what a scene has said already is not said again when the fight begins)
        for (const id of scriptIds(String(value)) ?? []) {
          const intro = SAID[id];
          if (intro && (this.seen(intro[0]) || this.step(intro[1]) === intro[2])) continue;
          if (idleTalk(id) && (this.barks.length || this.director.scene)) continue;
          this.bark(id);
        }
      }
      // (a warning: whoever is talking is talked over)
      else if (key === 'shout') {
        this.barks.length = 0;
        for (const id of scriptIds(String(value)) ?? []) this.bark(id);
        this.ready(linesAhead(`shout:${value}`));
      }
      else this.heard(`script:${key}`);
    });
  }
  private wantName = false;
  private readonly raid = new FarmRaid();
  /** Ada has paid for all of it, and the street has not been seen yet. */
  private wantHome = false;
  private dropping = false;

  // ------------------------------------------------------------ for the rest

  get name(): string {
    return String(this.g.state.getFlag('name') ?? COAT_NAME);
  }

  /** Do something in a while (game seconds). */
  later(secs: number, fn: () => void): void {
    this.queue.push({ at: this.clock + secs, fn });
  }

  /** A line over play: nobody stops for it. One at a time, in order. */
  bark(id: string): void {
    if (this.held) return;
    this.barks.push({ id, left: heldSecs(id) });
  }

  /** Fetch these lines now: they may be wanted soon. */
  private ready(ids: readonly string[]): void {
    readyLines(ids, Number(this.g.state.getFlag('drifter') ?? 0));
  }

  /** What a step may call for: its lines, and who is in its scene. */
  private comes(step: string): void {
    this.ready(linesAhead(step));
    const who = castAhead(step);
    if (who.length) letOthersGo(who);
    void sendFor(who, this.g.gfx);
    if (headsFrom(step)) void headsAhead();
  }

  /** The people of the first ride's two scenes, one after another, on whatever line there is: once the country's files are here, never before. */
  async bringFirst(scenes = ['hand', 'river']): Promise<void> {
    for (const who of new Set(scenes.flatMap(castOf))) await sendFor([who], this.g.gfx, true);
  }

  /** Is everybody here who is in this scene? Whoever is not is sent for. */
  peopled(scene: string): boolean {
    return allHere(castOf(scene), this.g.gfx);
  }

  private heard(on: string): void {
    if (on.startsWith('mq')) this.comes(on);
    for (const h of HEARD) if (h.on === on && !(h.unless && getScene(h.unless))) this.later(h.wait, () => h.say.forEach((id) => this.bark(id)));
  }

  /** Sam's signal, on the whistle. */
  signal(from?: THREE.Vector3): void {
    let t = 0;
    for (const [cue, gap] of NOTES) {
      this.later(t, () => this.g.sound.cue(cue, from));
      t += gap;
    }
  }

  /** The same, on iron. */
  knock(vol = 1): void {
    for (const t of KNOCK.hits) this.later(t, () => this.g.sound.cue('knock_iron', undefined, vol));
  }

  /** What to press, for this player's hands. */
  keyName(a: 'dodge' | 'mount' | 'jump' | 'move'): string {
    const touch = hintDevice(input.device, this.g.hud.root) === 'touch';
    if (a === 'jump') return touch ? 'Tap the tall arrow to jump' : input.device === 'pad' ? 'Press A to jump' : 'Press Space to jump';
    if (a === 'move') return touch ? 'Left thumb walks, right thumb looks' : input.device === 'pad' ? 'Left stick walks, right stick looks' : 'W A S D to walk, Shift to run, the mouse to look';
    if (a === 'dodge') return touch ? 'Tap the double arrow to roll' : input.device === 'pad' ? 'Press B to roll' : 'Press C to roll';
    return touch ? 'Tap Mount' : input.device === 'pad' ? 'Mount' : 'Press V beside the bay';
  }

  /** Set the player down an arm's length from somebody, on the same floor, face to face, with nothing between. */
  beside(id: string): void {
    const g = this.g;
    const n = this.npcAt(id);
    if (!n) return;
    // how far from the rails the lens would stand, behind the drifter (a train ran through it once)
    const rails = (y: number): number => {
      const r = g.train.path.nearestXZ(n.pos.x + Math.sin(y) * LENS, n.pos.z + Math.cos(y) * LENS);
      return Math.abs(r.y - n.pos.y) > 6 ? Infinity : r.dist;
    };
    for (const clear of [true, false]) {
      for (const a of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI]) {
        const y = n.yaw + a;
        const x = n.pos.x + Math.sin(y) * 1.8;
        const z = n.pos.z + Math.cos(y) * 1.8;
        const floor = g.physics.groundY(x, n.pos.y + 1.2, z, 3);
        if (Math.abs(floor - n.pos.y) > 0.3) continue;
        const near = _v.set(n.pos.x + Math.sin(y) * 0.5, n.pos.y + 1.2, n.pos.z + Math.cos(y) * 0.5);
        if (!g.physics.lineOfSight(near, _d.set(x, n.pos.y + 1.2, z))) continue;
        if (clear && (rails(y) < 3.4 || !g.physics.lineOfSight(near, _d.set(n.pos.x + Math.sin(y) * LENS, n.pos.y + 1.9, n.pos.z + Math.cos(y) * LENS)))) continue;
        n.yaw = y;
        g.player.teleport(x, floor + 0.05, z, y + Math.PI);
        // a little round to the side away from the rails, so the one does not stand in front of the other
        g.cam.yaw = y + Math.PI + (rails(y + ASIDE) > rails(y - ASIDE) ? ASIDE : -ASIDE);
        return;
      }
    }
  }

  /** Nobody talks over a scene. */
  get hushed(): boolean {
    return this.held;
  }

  npcAt(id: string): NpcActor | undefined {
    return this.g.rpg.npcs.list.find((a) => a.def.id === id);
  }

  /** The step a quest is on, or -1 if it is not under way. */
  step(quest: string): number {
    const q = this.g.state.save.quests[quest];
    return q?.state === 'active' ? q.objective : -1;
  }

  /** The scene a quest is waiting for, if it is waiting for one. */
  private due(quest: string): string | null {
    const i = this.step(quest);
    const o = i < 0 ? undefined : this.g.rpg.quests.def(quest)?.objectives[i];
    return o?.type === 'event' && o.event === 'script' && o.key?.startsWith('scene:') ? o.key.slice(6) : null;
  }

  private fading = false;
  /** What the black is falling for. */
  private next = '';
  /** A scene that is on, and black, until what it is made of is ready. */
  private soon: { id: string; steps: (() => void)[]; left: number; people: number; made: boolean; frames: number } | null = null;
  /** How often each scene has thrown, since this page was opened. */
  private readonly crashes = new Map<string, number>();
  /** The scene that is on is told in words alone (it would not play). */
  private bare = false;

  /** A scene threw: said loudly, for the tests, the Judge and anybody with the console open. */
  private crashed(id: string, error: unknown): void {
    const n = (this.crashes.get(id) ?? 0) + 1;
    this.crashes.set(id, n);
    console.error(`SCENE CRASH ${id}, ${n} of ${CRASHES}${n >= CRASHES ? ': told in words from here' : ''}`, error);
  }

  /** Reserve the whole transition. The scene's own clock starts after the fade.
   * A refused call leaves its quest or opening trigger in place for a retry. */
  fadeTo(id: string, seconds: number, place: () => void): boolean {
    if (this.fading || this.director.scene || this.dead() || this.seen(id) || !getScene(id)) return false;
    this.fading = true;
    this.next = id;
    try {
      this.hold(true);
    } catch (error) {
      this.fading = false;
      this.hold(false);
      throw error;
    }
    this.later(seconds, () => {
      this.fading = false;
      try {
        if (this.dead() || this.seen(id)) return;
        try {
          place();
        } catch (error) {
          this.crashed(id, error);
          // (the third time it is told where they stand)
          if (this.crashes.get(id)! < CRASHES) throw error;
        }
        this.play(id);
      } finally {
        if (!this.director.scene || this.director.scene.free) this.hold(false);
        if (!this.director.scene) this.page.black(0, 0.4);
      }
    });
    return true;
  }

  play(id: string): boolean {
    const def = getScene(id);
    if (!def || this.fading || this.director.scene) return false;
    if ((this.crashes.get(id) ?? 0) >= CRASHES) return this.tell(def);
    try {
      if (!this.director.play(def)) return false;
      const build = (): void => {
        this.page.hush();
        this.set = makeSet(def, this.g, this);
      };
      const enter = (): void => {
        if (id !== 'rises') this.g.combat.putAway();
        this.ready((def.lines ?? []).map((l) => l.id));
        // everybody in it stands still for it, whatever work they were about
        this.still = this.g.rpg.npcs.list.filter((n) => def.shots.some((s) => s.frame.some((m) => m.split('+')[0] === n.def.id)));
        for (const n of this.still) n.talking = true;
        this.set?.begin();
      };
      // Behind a short black it is built, put on its marks and drawn once, a piece in each frame: all in the one frame that
      // showed it first, that was a picture held for half a second. (A free scene has no black to wait behind.)
      if (def.free || !this.g.samples) {
        build();
        enter();
      } else {
        this.soon = { id, steps: [build, enter], left: WAIT, people: PEOPLE, made: false, frames: 2 };
        this.page.black(1, this.page.dark ? 0 : 0.1);
      }
      return true;
    } catch (error) {
      this.abort(error);
      throw error;
    }
  }

  /**
   * It has thrown three times and would throw for ever, and its quest would
   * never go on. So its words are told, over black, with the skip and the one
   * tap it waits for; no lens, no set, nobody moved.
   */
  private tell(def: SceneDef): boolean {
    if ((this.crashes.get(def.id) ?? 0) > CRASHES) {
      // (even that threw)
      if (this.dead() || this.seen(def.id)) return false;
      this.commit(def.id);
      return true;
    }
    const events = def.events?.filter((e) => TOLD.has(e.do));
    if (!this.director.play({ ...def, shots: [], events })) return false;
    this.bare = true;
    this.page.hush();
    if (!def.free) this.page.black(1, 0.4);
    return true;
  }

  /** How the scene's clock runs: 1, or 0 for a picture of it nobody sees; null behind black, with a scene still to begin. */
  private rolls(): 0 | 1 | null {
    const s = this.soon;
    if (!s) return 1;
    s.left -= this.g.realDt;
    s.people -= this.g.realDt;
    if (!this.page.dark && s.left > 0) return null;
    const { samples } = this.g;
    // (mostly they are made: asked for when the step before this one began)
    if (!s.made && s.left > 0) s.made = samples!.hasten(s.id, WORK);
    // Nobody is ever filmed in the old body: black, and the scene's words over it if theirs will not come at all.
    if (s.steps.length === 2 && !allHere(castOf(s.id), this.g.gfx)) {
      if (s.people > 0) return null;
      const def = this.director.scene!;
      this.soon = null;
      this.director.cancel();
      this.tell(def);
      return null;
    }
    if (!s.made && s.left > 0) return null;
    if (s.steps.length) {
      s.steps.shift()!();
      if (!s.steps.length) s.left = SHOW;
      return null;
    }
    // (as many frames as it takes: they are counted, and the black is not up for any of them alone)
    if (this.set?.piece()) return (s.left = SHOW), null;
    if (s.left > 0 && this.set && !samples!.show(this.set.up, WORK)) return null;
    // (the first pictures of a place are the dearest: with its clock stopped, and still behind black)
    this.set?.all(s.frames === 1);
    if (s.frames-- > 0) return 0;
    this.soon = null;
    this.page.black(0, 0.25);
    return 1;
  }

  /** An exception is not an outcome. Return the controls before touching the set. */
  private abort(error: unknown): void {
    const id = this.director.scene?.id;
    if (id) this.crashed(id, error);
    this.bare = false;
    this.soon = null;
    this.hold(false);
    this.director.cancel();
    this.page.subtitle(null);
    speak(null, 0);
    this.page.closeSheet();
    this.page.roll(null);
    this.rollFrom = -1;
    for (const n of this.still) n.talking = false;
    this.still = [];
    const set = this.set;
    this.set = null;
    this.page.black(0, 0.4);
    set?.strike();
  }
  private still: NpcActor[] = [];
  /** What the scene that is on is played in (sets/), if it has one of its own. */
  private set: SceneSet | null = null;

  // ------------------------------------------------------------ Stage

  hold(on: boolean): void {
    const g = this.g;
    const changed = on !== this.held;
    this.held = on;
    g.state.sceneHeld = on;
    input.take('scene', on);
    this.page.held(on && !this.fading, this.director.scene?.yields);
    if (!changed) return;
    if (on) {
      if (g.horse?.mounted) g.horse.dismount();
      g.rpg.panels.close();
      g.mobs.calm();
      this.barks.length = 0;
      this.page.subtitle(null);
      g.player.vel.x = g.player.vel.z = 0;
    }
  }

  mark(name: string, out: THREE.Vector3): THREE.Vector3 | null {
    const g = this.g;
    const loco = g.train.loco;
    const own = this.set?.mark(name, out);
    if (own) return own;
    if (name === 'you') return out.copy(g.player.pos);
    if (name === 'train') return out.copy(loco.pos);
    if (name === 'cuff' || name === 'hand') {
      const sam = this.cast.get('sam');
      if (name === 'hand' && sam) return sam.human.sockets.handR.getWorldPosition(out);
      const cab = loco.model.cab!;
      return g.train.toWorld(loco, _v.set(-0.55, cab[1] + 1.55, cab[2] + 0.5), out);
    }
    const a = this.cast.get(name);
    if (a) return a.root.getWorldPosition(out);
    const n = this.npcAt(name);
    return n ? out.copy(n.pos) : null;
  }

  place(space: string, p: P3, out: THREE.Vector3): THREE.Vector3 | null {
    return this.set?.place(space, p, out) ?? null;
  }

  reins(): boolean {
    return Math.hypot(input.moveX, input.moveY) > 0.25 || Math.hypot(input.lookX, input.lookY) > 0.004 || input.pressed('jump') || input.pressed('attack') || input.pressed('dodge');
  }

  taken(): void {
    this.set?.reins();
  }

  yaw(def: SceneDef): number {
    const g = this.g;
    if (def.id === 'hand' || def.id === 'cord' || def.id === 'count') return g.train.loco.yaw;
    if (def.id === 'dollar') {
      const [a, b] = [this.cast.get('jim')?.root.position, g.player.pos];
      if (a) return Math.atan2(a.x - b.x, a.z - b.z);
    }
    return g.player.yaw;
  }

  say(id: string | null): void {
    this.page.subtitle(id);
    this.voice(id);
  }

  private readonly gestures = new DialogueMotion();
  private voice(id: string | null): void {
    const g = this.g, scene = this.director.scene;
    const drifter = Number(g.state.getFlag('drifter') ?? 0);
    speak(id, drifter);
    if (this.bare) return;
    const line = this.gestures.line(id, drifter, scene?.id);
    if (!line || g.duels?.active || g.mobs?.inCombat) return this.gestures.cut();
    const body = (who: string) => who === 'player' ? g.player.anim :
      this.cast.get(who)?.anim ?? this.npcAt(who)?.anim;
    const listeners = scene?.lines?.map(l => body(scriptLine(l.id).who)) ?? [];
    this.gestures.cue(line, body(line.who), g.player.anim, ...listeners);
  }

  /** Nothing is played or said for as long as this is so: no music, and nobody behind the saloon's doors (audiobridge.ts). */
  stopped = false;

  seen(id: string): boolean {
    return !!this.g.state.getFlag(`script:${KEY[id] ?? `scene:${id}`}`);
  }

  commit(id: string): void {
    const key = KEY[id] ?? `scene:${id}`;
    // the RPG layer keeps it as a flag (RECORDED_SCRIPTS) and the quest moves on it; both before the next save
    bus.emit('script', { key });
    this.after(id);
  }

  dead(): boolean {
    return this.g.state.dead;
  }

  act(e: string): void {
    const g = this.g;
    const pl = g.player;
    if (this.set?.act(e)) return;
    // who this is, as the picture has room for it
    if (e.startsWith('name:')) return this.page.card(e.slice(5));
    switch (e) {
      case 'whistle':
        return this.signal(this.mark('train', new THREE.Vector3())!);
      case 'whistle_plain':
        return g.sound.cue('whistle', this.mark('train', _v)!);
      case 'amos_shot':
        // (sets/dollar.ts has it; played bare, it is only heard)
        return g.sound.cue('shot_revolver', this.cast.get('jim')?.root.position ?? pl.pos);
      case 'hush':
        return;
      case 'brasscap':
        // the town's own card, as the street opens and not again at its edge
        if (g.state.getFlag('seen:brasscap')) return;
        g.state.setFlag('seen:brasscap', 1);
        document.getElementById('ui')?.classList.add('story-card');
        return bus.emit('banner', { title: REGION_NAMES.brasscap!, sub: REGION_BANDS.brasscap });
      case 'page':
        return this.page.ledger(this.name);
      case 'page_off':
        return this.page.closeSheet();
      case 'dark':
        g.gfx.fx.fade = 0;
        return this.page.black(0.72, 0.1);
      case 'light':
        return this.page.black(0, 0.8);
      case 'knock':
        return this.knock(0.7);
      case 'knock_back':
        pl.anim.play('interact');
        return this.knock(1);
      case 'roll':
        this.rollFrom = this.clock;
        return;
      case 'nothing':
        return this.page.black(1, 0.6);
      case 'here':
        // (the whistle has its own event: with one here as well there were two of them, a third of a second apart)
        this.page.roll(null);
        return this.page.black(0, 2);
    }
  }

  /** What a scene leaves behind, however it ended. */
  private after(id: string): void {
    this.inserting = undefined;
    const g = this.g;
    if (this.bare || this.soon) this.page.black(0, 0.8);
    this.bare = false;
    this.soon = null;
    for (const n of this.still) n.talking = false;
    this.still = [];
    const set = this.set;
    this.set = null;
    set?.strike();
    if (id === 'deed') this.chase.receive();
    // Also runs if the set could not be built. The only thing that
    // completes train:boarded is the player actually boarding a car.
    if (id === 'wakes' || id === 'aboard') {
      const { x, y, z } = id === 'wakes' ? UNDERHALT_STRIP : station(RETURN);
      const yaw = id === 'wakes' ? UNDERHALT_STRIP.yaw : -0.63;
      g.player.teleport(x, y, z, yaw);
      g.cam.yaw = yaw;
      g.cam.pitch = id === 'wakes' ? -0.1 : 0.06;
    }
    if (id === 'hand') {
      // The hand is saved before the bank. A reload here must still reach Sato.
      g.state.setFlag('opening:bank', 1);
      this.opening.bank();
    }
    if (id === 'river') delete g.state.save.flags['opening:bank'];
    if (id === 'dollar') {
      this.cast.off('jim');
      this.jimShown = false;
      // who was shot is said, however the scene ended
      if (this.director.last?.why !== 'end' || !getScene('dollar')?.lines?.some((l) => l.id === '4.19')) this.later(1, () => this.bark('4.19'));
      // no walk between: he has stood up, and so have you
      this.later(0.4, () => {
        if (g.state.getFlag('script:duel:open:act_duel_dandy_jim')) g.duels.start('act_duel_dandy_jim');
      });
    }
    if (id === 'ledger') this.page.closeSheet();
    if (id === 'knock') {
      this.page.black(0, 0.5);
      const cage = g.rides.lift('consolidated_cage');
      if (cage) cage.stuck = false;
    }
    if (id === 'count') this.home();
  }

  // ------------------------------------------------------------ frames

  /** On the clock, also while the game is paused. */
  private tick(real: number): void {
    const d = this.director;
    this.page.tick(real, { held: d.held, waiting: d.waiting ? d.scene!.tap!.label : null });
    // (the pause menu is up over the scene: the keys are its own)
    this.page.away = this.g.paused;
    if (this.g.paused) return;
    try {
      if (d.waiting && this.page.takeTap()) d.tap();
      else d.hold(this.page.skipping, real);
    } catch (error) {
      this.abort(error);
      throw error;
    }
  }

  /** Before anybody has looked where the drifter is standing: they may be about to stand somewhere else. */
  pre(): void {
    // Before combat reads the input snapshot, so the blow also lands in play.
    if (this.director.scene?.yields && input.sceneStrike) this.director.strike();
    if (this.booted) return;
    this.booted = true;
    this.boot();
  }

  private advance(dt: number): void {
    this.clock += dt;
    for (let i = this.queue.length - 1; i >= 0; i--) if (this.queue[i]!.at <= this.clock) this.queue.splice(i, 1)[0]!.fn();
  }

  /** What a scene set going and the world has now: run until it says it is done. */
  goOn(x: { update(dt: number): boolean; dispose(): void }): void {
    this.going.push(x);
  }
  private readonly going: { update(dt: number): boolean; dispose(): void }[] = [];

  update(dt: number): void {
    const g = this.g;
    this.advance(dt);
    for (let i = this.going.length - 1; i >= 0; i--) if (!this.going[i]!.update(dt)) this.going.splice(i, 1)[0]!.dispose();
    if (g.state.getFlag('opening:bank') && !this.fading && !this.director.scene && !this.dead() && !this.seen('river')) this.opening.bank();
    if (this.fading && this.page.dark) g.samples?.hasten(this.next, WORK);
    this.cast.update(dt);
    this.opening.update(dt);
    if (!this.opening.on && !this.fading) {
      this.chase.update(dt);
      this.triggers(dt);
      this.boarding.update(dt);
    }
    if (this.held) {
      g.player.iframes = Math.max(g.player.iframes, 0.3);
      if (g.mobs.inCombat) g.mobs.calm();
    }
    try {
      if (this.director.scene?.id === 'falls' && this.director.t >= FALLS.notes && !this.signalled) {
        this.signalled = true;
        this.signal();
      }
      // The killing blow freezes play and then runs it at quarter speed; sound does neither. So a scene that
      // holds the player runs on the clock, as its voices and its cues do (the fall: its own eight seconds,
      // with the hold on the eye). A free one goes with the cage it is about, and that is on the game's time.
      const own = this.director.scene && !this.director.scene.free;
      const sceneDt = own ? g.realDt : dt;
      const runs = this.rolls();
      if (runs !== null) {
        this.set?.tick(this.director.t, sceneDt * runs);
        this.director.update(sceneDt * runs, g.gfx.camera.aspect);
      }
    } catch (error) {
      this.abort(error);
      this.finishInsert(error);
    }
    this.page.soft(this.director.filming);
    // (the roll keeps the scene's own time, so a skip takes it along)
    if (this.rollFrom >= 0) {
      const on = this.director.scene?.id === 'count' && !this.director.tapped;
      if (on && !this.restAsked && this.director.t >= REST_AT) this.ready(countRest());
      this.restAsked = on && this.director.t >= REST_AT;
      this.page.roll(on ? this.director.t : null, this.name);
      // the names that are said: they are on the screen already, so there is no subtitle
      const say = on ? saidAt(this.director.t) : null;
      if (say && say !== this.called) this.voice(say);
      this.called = say;
      if (!on) this.rollFrom = -1;
    }
    // barks have the subtitle when no scene does
    if (!this.director.scene || this.director.scene.free) {
      // A practice lesson can begin before aggro. Cut the recording too,
      // without muting the tunnel warning, a boss tell or a directed line.
      if (g.mobs.inCombat && !this.director.line) {
        while (this.barks.length && scriptLine(this.barks[0]!.id).mood === 'teaching') {
          if (this.barks.shift()!.said) this.say(null);
        }
      }
      const b = this.barks[0];
      if (b && !b.said && !this.director.line) {
        b.said = true;
        this.voice(b.id);
        const l = scriptLine(b.id);
        bus.emit('heard', { who: npcName(l.who), text: l.text });
      }
      if (!this.director.line) this.page.subtitle(b?.id ?? null);
      if (b && (b.left -= dt) <= 0) this.barks.shift();
    }
    const cab = g.train.loco;
    g.train.toWorld(cab, _v.set(...cab.model.cab!), _d);
    this.anchor.x = _d.x;
    this.anchor.y = _d.y;
    this.anchor.z = _d.z;
  }

  /** The first frame of play: the opening, or a page for somebody who was here before it. */
  private boot(): void {
    const g = this.g;
    for (const [q, e] of Object.entries(g.state.save.quests)) if (e.state === 'active') this.comes(`${q}.${e.objective}`);
    const seen = !!g.state.getFlag('script:opening:hand');
    const mode = seen ? null : openingFor(this.address, this.step('mq01'));
    if (mode) this.opening.start(mode);
    else if (!seen && this.step('mq01') === 0) bus.emit('script', { key: 'opening:hand' });
    else if (g.state.getFlag(RECAP_FLAG)) this.wantRecap = true;
  }
  private wantRecap = false;

  /** Is it quiet enough for a scene: on their feet, nobody shooting? */
  private calm(dt: number): boolean {
    const g = this.g;
    const pl = g.player;
    const ok = !this.director.scene && !g.state.dead && !g.rpg.panels.isOpen && !this.page.sheetUp && !this.fight.on && pl.mode === 'move' && pl.grounded && !g.duels?.active;
    this.quiet = ok ? this.quiet + dt : 0;
    return this.quiet > 0.35;
  }

  private near(id: string, r: number): boolean {
    const n = this.npcAt(id);
    const p = this.g.player.pos;
    return !!n && Math.hypot(n.pos.x - p.x, n.pos.z - p.z) < r && Math.abs(n.pos.y - p.y) < 3;
  }

  /** Amos's hat is in the street until Jim has been seen to, and Ada told. */
  private lying: Hat | null = null;
  private left(): void {
    const q = this.g.state.save.quests.mq04;
    const want = this.seen('dollar') && !this.director.scene && !!q && q.state !== 'done';
    if (want && !this.lying) {
      const at = hatLies(this.g);
      this.lying = new Hat();
      this.lying.root.position.set(at.x, at.y, at.z);
      this.lying.root.rotation.set(0.05, at.yaw, 0.03, 'YXZ');
      const shade = under(0.21, 0.23, 0.75);
      shade.position.y = 0.004 - HAT_LIES;
      this.lying.root.add(shade);
      this.g.gfx.scene.add(this.lying.root);
    } else if (!want && this.lying) {
      disposeTree(this.lying.root);
      this.lying = null;
    }
  }

  // None of these pictures is a prerequisite. The quest owns the wheel,
  // the talk at the winch and the kill. A broken set must never hold them up.
  private entrance(): string | undefined {
    const g = this.g, p = g.player.pos;
    const alive = (id: string) => g.mobs.list.some(m => m.def.id === id && !m.dead);
    if (this.step('mq03') === 3 && this.chase.caught) return 'catch';
    if (this.step('mq03') === 4 && this.chase.takePaper) return 'deed';
    if ([4, 5].includes(this.step('mq05')) && inNave(p) && alive('boss_deacon')) return 'deacon';
    if (this.step('mq08') === 3 && g.train.riding === g.train.vehicles[1] && g.player.grounded && alive('boss_bess')) return 'bess';
    if (this.step('mq09') === 3 && onLanding(p) && alive('boss_ma_hobb')) return 'hobb';
    if (this.step('mq11') === 5) return 'scales';
    if (this.step('mq12') === 7 && Math.abs(p.y - 6) < 5 && Math.hypot(p.x - 394, p.z - 422) < 20 && alive('boss_crowe')) return 'crowe';
    if (this.step('mq12') === 10) return 'wakes';
    if (this.step('mq13') === 2 && this.boarding.pending) return 'aboard';
    if (this.step('mq13') === 4 && g.queen.atStand) return 'rises';
    if (this.step('mq13') === 5 && g.queen.mob?.dead) return 'falls';
  }

  private inserting?: string;

  private insert(id: string): void {
    this.inserting = id;
    try {
      if (!this.play(id)) this.inserting = undefined;
    } catch (error) {
      this.finishInsert(error);
    }
  }

  private finishInsert(error: unknown): void {
    const id = this.inserting;
    if (!id) throw error;
    this.inserting = undefined;
    // play / update already reported the error and released the controls.
    if (!this.seen(id)) this.commit(id);
  }

  private triggers(dt: number): void {
    const g = this.g;
    this.jim();
    this.left();
    // the cage, halfway down, before anything asks for a quiet moment
    const cage = g.rides.lift('consolidated_cage');
    if (cage && !this.seen('knock') && this.step('mq10') === 1 && cage.riding && cage.v < -2 && !this.director.scene) {
      if (!this.dropping) {
        this.dropping = true;
        this.barks.length = 0;
        this.bark('10.12');
      }
      const stops = cage.def.stops;
      if (cage.y < (stops[0]! + stops.at(-1)!) / 2) {
        cage.stuck = true;
        let on = false;
        try {
          on = this.play('knock');
        } finally {
          if (!on) cage.stuck = false;
        }
      }
    }
    // up the wall, the first time
    const drop = g.rides.lift('long_drop');
    if (drop && !this.director.scene && !this.seen('lift') && this.step('mq01') === 2 && drop.riding && drop.at < 0 && drop.target === 1) this.play('lift');
    // and down it, the first time that is for something
    if (drop && !this.director.scene && !this.seen('daylight') && this.step('mq06') === 1 && drop.riding && drop.at < 0 && drop.target === 0) this.play('daylight');
    const loco = g.train.riding;
    if (loco && this.step('mq08') === 2 && g.train.vehicles.indexOf(loco) <= 1) bus.emit('script', { key: 'train:engine' });
    // The hunt can end while the player still has the free lens.
    if (this.step('mq13') === 5 && this.director.scene?.id === 'rises') this.director.stop('end');
    if (!this.director.scene && !this.dead() && !g.rpg.panels.isOpen) {
      const id = this.entrance();
      if (id && !this.seen(id)) return this.insert(id);
    }
    this.walkHome();
    this.raid.update(g, this.step('mq02') === 4 && !this.director.scene, dt);
    this.fight.update(g.mobs.list, g.player.pos, dt);
    this.heldUp(dt);
    if (!this.calm(dt)) return;
    if (this.wantRecap) {
      this.wantRecap = false;
      return void this.recapPage();
    }
    if (this.wantHome) {
      this.wantHome = false;
      return this.homecoming();
    }
    if (this.stroll(dt)) return void this.play('credits');
    if (this.wantName) {
      this.wantName = false;
      return void this.namePage();
    }
    // a scene whose outcome is in the save, and whose quest has not heard (a reload between the two)
    for (const q of Object.keys(g.state.save.quests)) {
      const id = this.due(q);
      if (!id) continue;
      if (this.seen(id)) return bus.emit('script', { key: `scene:${id}` });
      if (id === 'rim' && this.near('amos', 7) && atEnd(HOME_BY_THE_RIM, this.npcAt('amos')!.pos)) {
        this.face('amos');
        // the train comes over the river as you look
        if (!g.train.riding) g.train.jump(g.train.haltS - 95);
        this.play('rim');
      } else if (id === 'dollar' && !this.chair && this.near('amos', 14)) {
        this.chair = true;
        this.bark('4.05');
      } else if (id === 'dollar' && !this.barks.length && this.near('amos', 5)) {
        this.face('amos');
        this.play('dollar');
      } else if (id === 'ledger' && this.quiet > 1.2) this.play('ledger');
      else if (id === 'knock') this.play('knock');
      else if (id === 'count') this.count(dt);
      return;
    }
  }

  /** The scene a quest waits for, if you are where it plays. */
  private awaited(): { quest: string; id: string } | null {
    for (const quest of Object.keys(this.g.state.save.quests)) {
      const id = this.due(quest);
      if (!id) continue;
      const there = id === 'rim' ? this.near('amos', 7) && atEnd(HOME_BY_THE_RIM, this.npcAt('amos')!.pos) : id === 'dollar' ? this.near('amos', 14) : id !== 'cord';
      return there ? { quest, id } : null;
    }
    return null;
  }

  /** A scene that waits for a fight to be over, or for you to get off your horse, says so on the card. */
  private heldUp(dt: number): void {
    const g = this.g;
    const free = !this.director.scene && !this.dead();
    const why = !free ? null : this.fight.on ? AT_YOUR_BACK : g.horse?.mounted ? IN_THE_SADDLE : null;
    const by = why ? this.awaited() : null;
    this.heldFor = by ? this.heldFor + dt : 0;
    const text = this.heldFor > 0.5 ? why : null;
    // (the card drops a line it has not heard again in ninety seconds)
    if (text === this.told && !(text && this.heldFor - this.toldAt > 60)) return;
    this.told = text;
    this.toldAt = this.heldFor;
    const title = by ? g.rpg.quests.def(by.quest)?.objectives[this.step(by.quest)]?.text : undefined;
    bus.emit('task', { by: 'story', title, text });
  }
  private heldFor = 0;
  private told: string | null = null;
  private toldAt = 0;

  /** Amos walks home by the rim with you, and has a word to say on the way. */
  private walkHome(): void {
    const g = this.g;
    const a = this.npcAt('amos');
    if (!a) return;
    if (this.step('mq02') !== 5 || a.place !== 'amos_home') {
      if (this.walk) a.led = this.walk = null;
      return;
    }
    if (this.walk) {
      // (whoever stopped him on the way has let him go: on from where he had got to)
      a.led ??= this.lead;
      return;
    }
    const w = (this.walk = startWalk(HOME_BY_THE_RIM, g.player.pos));
    let said = SAID_AT.filter((m) => m < w.s).length;
    a.led = this.lead = (dt) => {
      const s = stepWalk(w, g.player.pos, dt, a.dist > HIDE_RANGE || !inSight(g.gfx.camera, a.pos));
      if (s.waits) this.bark('2.28');
      if (said < SAID_AT.length && w.s >= SAID_AT[said]! && a.dist < 14 && !this.barks.length) bus.emit('script', { key: `home:${++said}` });
      return s;
    };
  }
  private walk: Walk | null = null;
  private lead: ((dt: number) => Step) | null = null;

  private face(npc: string): void {
    const n = this.npcAt(npc);
    const p = this.g.player;
    if (n) p.yaw = Math.atan2(n.pos.x - p.pos.x, n.pos.z - p.pos.z);
  }

  /** Dandy Jim is on the porch when he is wanted: the hat (1), the cards (4). */
  private jim(): void {
    const g = this.g;
    // (in the street already when they come up it; and in his chair by the fourth)
    const street = (this.step('mq01') === 4 || this.step('mq01') === 5) && !this.seen('hat');
    const want = street || this.step('mq04') === 0 || this.step('mq04') === 1;
    if (want && (!this.jimShown || this.jimStreet !== street)) {
      const a = street ? this.jimWaits() : this.porch();
      if (!a || !allHere(castOf('hat'), g.gfx)) return;
      this.jimShown = true;
      this.jimStreet = street;
      const jim = this.cast.bring('jim', lookFor('dandy_jim'), 77, g.gfx.scene).at(a.x, a.y, a.z, a.yaw);
      if (!street) {
        jim.anim.play('lean', { exclusive: false });
        g.duels.soon('act_duel_dandy_jim');
      }
    }
    if (this.jimShown && this.step('mq01') === 5 && !this.seen('hat') && !this.director.scene && g.player.grounded && this.jimFaces() && this.jimSeen()) this.play('hat');
    if (!want && this.jimShown && !this.director.scene && !this.jimSeen()) {
      this.jimShown = false;
      this.cast.off('jim');
    }
  }

  private jimStreet = false;
  /** Is he before the lens? Then he is not taken away; and only then does he shoot (somebody who looked at a shop heard a shot and never knew whose). */
  private jimSeen(): boolean {
    const p = this.cast.get('jim')?.root.position;
    if (!p) return false;
    const c = this.g.gfx.camera;
    _v.copy(p).sub(c.position);
    return _v.length() < 26 && _v.dot(c.getWorldDirection(_d)) > 0;
  }

  /** Nothing between him and the drifter. (Coming up by the alley one lost the hat to a shot through a house.) */
  private jimFaces(): boolean {
    const p = this.cast.get('jim')?.root.position;
    if (!p) return false;
    const him = this.g.player.pos;
    _v.set(p.x, p.y + 1.5, p.z);
    _d.set(him.x, him.y + 1.5, him.z);
    return _v.distanceTo(_d) < 40 && this.g.physics.lineOfSight(_d, _v);
  }

  /** The middle of Main Street, looking down it at who comes. */
  private jimWaits(): { x: number; y: number; z: number; yaw: number } | null {
    const { x, z } = WAITS;
    const y = this.g.physics.groundY(x, this.g.terrain.heightAt(x, z) + 1.5, z, 4);
    return y > -Infinity ? { x, y, z, yaw: 0.15 } : null;
  }

  /** Where Jim deals: on the porch, by Amos's chair. */
  private porch(): { x: number; y: number; z: number; yaw: number } | null {
    const s = SCRIPT_SPOTS.amos_porch!;
    const at = poi(s.poi)!;
    const x = at.x + s.dx - 0.2;
    const z = at.z + s.dz + 1.7;
    const y = this.g.physics.groundY(x, this.g.terrain.heightAt(x, z) + 2.6, z, 6);
    return y > -Infinity ? { x, y, z, yaw: Math.PI * 0.75 } : null;
  }

  // ------------------------------------------------------------ the end

  /** She is dead. Black, and the train is standing at the Halt, where it has never stood. */
  private count(dt: number): void {
    const g = this.g;
    this.ending += dt;
    if (this.ending < 3) return;
    this.ending = 0;
    const tr = g.train;
    if (!this.fadeTo('count', 3.4, () => {
      tr.hold('story', 0);
      tr.speed = 0;
      const coach = tr.vehicles[4]!;
      tr.jump(tr.haltS + coach.off);
      const roof = coach.model.decks[0]!;
      tr.toWorld(coach, _v.set(0, roof.y + 0.06, 0), _d);
      g.player.placeUnchecked(_d.x, _d.y, _d.z);
      g.player.mode = 'move';
      g.player.yaw = coach.yaw + Math.PI / 2;
      tr.riding = coach;
      this.page.black(0, 1.6);
    })) return;
    this.page.black(1, 0.8);
    // in the dark, Sam on the cord: it is what brings Ada down to the Halt
    if (!this.signalled) this.later(0.3, () => this.signal());
  }

  /** "Here." is said: down onto the platform, beside Ada, and the train goes round again. */
  private home(): void {
    const g = this.g;
    this.page.roll(null);
    this.page.black(1, 0);
    g.train.riding = null;
    this.beside('larkin');
    this.later(0.5, () => this.page.black(0, 1.2));
    this.later(14, () => g.train.hold('story', null));
  }

  /** Is it time for the credits: they are home, and have walked about in it for a while? Once, and never from anywhere else. */
  private stroll(dt: number): boolean {
    if (!this.seen('homecoming') || this.seen('credits')) return false;
    const { x, z } = this.g.player.pos;
    const was = this.strollAt;
    this.strollAt = { x, z };
    if (!was) return false;
    const away = Math.hypot(x - STROLL.street.x, z - STROLL.street.z) + (Math.abs(this.g.player.pos.y - 250) > 14 ? 999 : 0);
    return strolled(this.strolls, Math.hypot(x - was.x, z - was.z), dt, away);
  }
  /** From the first sight of them all at home until the credits have gone by, in the town: the way home is played (game/audiobridge.ts). */
  get homeward(): boolean {
    if (this.wantHome || (this.fading && this.next === 'homecoming') || this.director.scene?.id === 'homecoming' || this.director.scene?.id === 'credits') return true;
    // (where they stand, not where the walk was last counted from: that begins a moment after the scene, and into that moment fell the newspaper)
    const at = this.g.player.pos;
    return this.seen('homecoming') && !this.seen('credits') && Math.hypot(at.x - STROLL.street.x, at.z - STROLL.street.z) < STROLL.street.r;
  }
  private readonly strolls = { m: 0, s: 0 };
  private strollAt: { x: number; z: number } | null = null;

  /** Black, and up on Main Street with everybody home: it changed for the last time in the dark. */
  private homecoming(): void {
    const g = this.g;
    if (!this.fadeTo('homecoming', 2.4, () => {
      const { x, z, yaw } = HOMECOMING.you;
      g.player.teleport(x, g.terrain.heightAt(x, z) + 0.05, z, yaw);
      g.cam.yaw = yaw;
      g.cam.pitch = 0.04;
      g.townStage.cut();
      this.page.black(0, 1.4);
    })) return;
    this.page.black(1, 0.9);
  }

  // ------------------------------------------------------------ pages

  /** A page to read or write on: the world and the player's hands wait for it. */
  private sheet(on: boolean): void {
    this.g.stop('sheet', on);
    input.take('sheet', on);
    if (on) document.exitPointerLock?.();
  }

  private async namePage(): Promise<void> {
    const g = this.g;
    // (his talk ended on the undertaker's front, wherever they had come from to talk to him: "up the street" is what is seen past his page)
    const { x, z } = g.player.pos;
    if (this.step('mq01') === 4 && Math.hypot(x - UP_THE_STREET.x, z - UP_THE_STREET.z) < 60) g.cam.director.cutTo(Math.atan2(UP_THE_STREET.x - x, UP_THE_STREET.z - z), -0.04);
    this.sheet(true);
    const n = await this.page.book(this.name);
    g.state.setFlag('name', n);
    // (signed is signed: opened again before the next save, Amos asked for it a second time)
    requestSave(g);
    this.sheet(false);
    bus.emit('toast', { text: `Amos writes: ${n}`, kind: 'quest' });
  }

  private async recapPage(): Promise<void> {
    const g = this.g;
    this.sheet(true);
    await this.page.recap(recap((q) => g.state.save.quests[q]?.state === 'done'));
    delete g.state.save.flags[RECAP_FLAG];
    if (g.state.getFlag('name') === undefined) return this.namePage();
    this.sheet(false);
  }
}
