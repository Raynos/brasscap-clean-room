// What a boss's own shots are played on: bars, a name, and at the last blow one
// button. Two sorts of piece use it (boss-stage defines them, each boss's file
// writes its own):
//
// - an INTRO, a few seconds the first time a boss turns on the drifter, that
//   shows what the fight will be about. A tap ends it.
// - a FINISH. The boss is worn down as far as he goes, everybody else stands
//   back, and the last blow waits for the player's own hand for as long as he
//   likes: nothing runs out and nobody can be hurt. The press is the blow: the
//   music (audio/stings.ts) and the picture both start on it.
//
// The kill itself goes through Mobs.damage like any other, so loot, experience
// and quests know nothing of any of this.
import * as THREE from 'three';
import type { StingId } from '../audio/stings';
import { bus } from '../core/events';
import { input } from '../input';
import { hintDevice } from '../ui/hint-device';
import type { Shot } from './director-logic';
import type { Game, System } from './game';
import type { Mob } from './mobs/mob';

const CSS = `
.bstage{position:absolute;inset:0;z-index:41;pointer-events:none;opacity:0;transition:opacity .2s}
.bstage.on{opacity:1;pointer-events:auto;touch-action:none}
.bstage .bar{position:absolute;left:0;right:0;height:0;background:#060304;transition:height .45s cubic-bezier(.2,.7,.2,1)}
.bstage .bar.t{top:0}.bstage .bar.b{bottom:0}
.bstage.on .bar.t{height:calc(7vh + var(--st,0px))}
.bstage.on .bar.b{height:calc(9vh + var(--sb,0px))}
.bstage .name{position:absolute;left:0;right:0;bottom:calc(13vh + var(--sb,0px));text-align:center;opacity:0;transform:translateY(10px);transition:opacity .4s,transform .5s}
.bstage .name.on{opacity:1;transform:none}
.bstage .name b{display:block;font-family:var(--f-title);font-weight:400;font-size:clamp(34px,11vw,72px);line-height:1;letter-spacing:.05em;color:#ffe9b8;text-shadow:0 3px 0 #4a1c10,0 0 26px #000,0 0 60px #000}
.bstage .name i{display:block;font-style:normal;font-family:var(--f-title);font-size:clamp(12px,3.6vw,18px);letter-spacing:.3em;text-indent:.3em;text-transform:uppercase;color:#f0d9ae;margin-top:9px;text-shadow:0 1px 0 #000,0 0 12px #000}
.bstage .skip{position:absolute;right:16px;bottom:calc(2.6vh + var(--sb,0px));font-family:var(--f-title);font-size:13px;letter-spacing:.12em;color:#cdb690;opacity:0;transition:opacity .4s}
.bstage .skip.on{opacity:.9}
.bstage .press{position:absolute;left:50%;top:77%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;opacity:0;transition:opacity .18s}
.bstage .press.on{opacity:1}
.bstage .press .disc{position:relative;display:flex;align-items:center;justify-content:center;width:clamp(116px,31vw,150px);height:clamp(116px,31vw,150px);border-radius:50%;border:3px solid #ffe2a0;background:radial-gradient(circle at 50% 38%,rgba(150,52,22,.95),rgba(58,16,8,.95));box-shadow:0 0 0 3px rgba(30,8,0,.8),0 0 34px rgba(255,130,50,.75);font-family:var(--f-title);font-size:clamp(21px,6.2vw,30px);line-height:1.05;letter-spacing:.03em;text-align:center;color:#fff3cf;text-shadow:0 2px 0 #3a0e04}
.bstage .press .disc::before{content:'';position:absolute;inset:-6px;border-radius:50%;border:4px solid #ffcf70;animation:bstagePulse 1.15s cubic-bezier(.2,.6,.4,1) infinite}
@keyframes bstagePulse{0%{transform:scale(1);opacity:1}100%{transform:scale(1.5);opacity:0}}
.bstage .press.hit .disc{transform:scale(.86);background:#fff0c0;color:#5a1a08;transition:none}
.bstage .press em{margin-top:16px;font-style:normal;font-family:var(--f-title);font-size:clamp(15px,4.5vw,21px);letter-spacing:.05em;color:#fff0d0;text-shadow:0 2px 0 #000,0 0 14px #000,0 0 30px #000;white-space:nowrap}
.bstage .press .left{display:flex;gap:9px;margin-top:11px}
.bstage .press .left u{width:12px;height:12px;border-radius:50%;border:2px solid #ffe2a0;background:rgba(20,6,2,.6)}
.bstage .press .left u.did{background:#ffcf70}
.bstage .white{position:absolute;inset:0;background:#fff3d6;opacity:0}
.bstage .white.go{animation:bstageWhite .34s ease-out}
@keyframes bstageWhite{0%{opacity:.4}100%{opacity:0}}
.bstage .white.all{animation:bstageAll .55s ease-out}
@keyframes bstageAll{0%,18%{opacity:1}100%{opacity:0}}
/* (what is said in the last of one is over the button, not across it) */
#ui.bstage-fin #story .sub{top:calc(12vh + 10px);bottom:auto!important}
#ui.portrait.bstage-on #story .sub{bottom:calc(9vh + var(--sb,0px) + 12px)}
.bstage-on>*:not(.bstage):not(#story){opacity:0!important;pointer-events:none!important;transition:opacity .2s}
@media (orientation:landscape){.bstage .press{top:76%}.bstage .name{bottom:calc(12vh + var(--sb,0px))}}
`;

/** Seconds without a new blow from anybody: after the last of a boss, and after any other piece. */
export const QUIET = { last: 3, other: 0.8 } as const;

/** Everything a piece may ask of the stage. */
export interface Stage {
  readonly g: Game;
  /** A picture laid out by hand: the lens at `from`, looking at `at`. `cut`: a new picture, not the same one moving. */
  look(from: THREE.Vector3, at: THREE.Vector3, fov: number, fovTall: number, cut?: boolean): void;
  /** A white frame, under a blow. `whole`: nothing else is to be seen for a moment. */
  white(whole?: boolean): void;
}

export interface Intro {
  boss: string;
  name: string;
  sub: string;
  /** Seconds it lasts, and when the name comes up. */
  long: number;
  named: number;
  /** Not yet: he has to be where it is played, and so has the drifter. */
  ready?(m: Mob): boolean;
  begin(m: Mob, s: Stage): void;
  frame(m: Mob, t: number, dt: number, s: Stage): void;
  /** Always called once, skipped or not. */
  over(m: Mob, s: Stage): void;
}

export interface Finish {
  boss: string;
  /** His health stops at this share of it until the last blow. */
  at: number;
  /** On the button, and under it. */
  label: string;
  sub: string;
  /** Presses it takes (1), and the least seconds between two. */
  presses?: number;
  gap?: number;
  sting: StingId;
  /** Which press starts the music (the last one, unless said). */
  singsOn?: 'first' | 'last';
  /** Seconds after the last press: his death goes through, and the drifter has the reins again. */
  kill: number;
  end: number;
  /** Another press, once the last blow has been seen to land, takes them to his death at once. */
  skips?: boolean;
  /** Not for this one of him at all: he dies as anybody does (the Deacon met again another day). */
  when?(m: Mob): boolean;
  /** More than worn down: he has to be where it is played (Old Thunder ridden, Bess on her tender). */
  ready?(m: Mob): boolean;
  /** Seconds he is kept alive while it cannot be given him (UNFIT). */
  unfit?: number;
  begin(m: Mob, s: Stage): void;
  /** Waiting for the press: `t` seconds so far, `n` presses had. */
  hold(m: Mob, t: number, dt: number, n: number, s: Stage): void;
  /** Press `n` (from 1) has landed, `t` seconds ago. The last one runs to `end`. */
  blow(m: Mob, t: number, dt: number, n: number, s: Stage): void;
  /** Always called once: over, or broken off. `done` is false if it was broken off. */
  over(m: Mob, s: Stage, done: boolean): void;
}

interface Run {
  m: Mob;
  t: number;
  intro?: Intro;
  fin?: Finish;
  n: number;
  /** When the button was last pressed under the last blow, s after it. */
  hit: number;
  phase: 'hold' | 'blow';
  killed: boolean;
  others: Mob[];
}

/** The button takes no press for this long after it comes up: whoever was hammering the trigger sees it first. */
export const LOOK_FIRST = 0.55;
/** A last blow can be skipped so long after it, by a press that has none before it for so long, s. */
const SKIP_FROM = 1;
const SKIP_ALONE = 0.6;
export const introFlag = (boss: string): string => `boss:met:${boss}`;

const _d = new THREE.Vector3();

/** Seconds a boss is kept alive for a last blow that cannot be given. */
export const UNFIT = 10;

export class BossStage implements System, Stage {
  private readonly intros = new Map<string, Intro>();
  private readonly finishes = new Map<string, Finish>();
  private run: Run | null = null;
  private tapped = false;
  private root: HTMLElement;
  private readonly el: Record<'name' | 'press' | 'skip' | 'white' | 'left', HTMLElement>;
  private readonly shot: { from: THREE.Vector3; at: THREE.Vector3 } = { from: new THREE.Vector3(), at: new THREE.Vector3() };
  private view: Shot | null = null;

  constructor(readonly g: Game) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head?.appendChild(style);
    this.root = document.createElement('div');
    this.root.className = 'bstage';
    this.root.innerHTML = '<div class="bar t"></div><div class="bar b"></div><div class="name"><b></b><i></i></div><div class="skip"></div><div class="press"><div class="disc"><span></span></div><em></em><div class="left"></div></div><div class="white"></div>';
    g.hud.root.appendChild(this.root);
    const q = (s: string) => this.root.querySelector(s) as HTMLElement;
    this.el = { name: q('.name'), press: q('.press'), skip: q('.skip'), white: q('.white'), left: q('.left') };
    this.root.addEventListener('pointerdown', (e) => {
      if (!this.run) return;
      this.tapped = true;
      e.preventDefault();
      e.stopPropagation();
    });
  }

  intro(i: Intro): void {
    this.intros.set(i.boss, i);
  }
  finish(f: Finish): void {
    this.finishes.set(f.boss, f);
  }
  /** One is being played. */
  get active(): boolean {
    return !!this.run;
  }
  /** Nothing else is to be said over it: while one plays, and a few seconds after (hud.ts holds its cards and lines). */
  get quiet(): boolean {
    return !!this.run || this.g.time - this.endedAt < 3.5;
  }
  private endedAt = -99;
  /** Game time till which nobody begins a blow: whoever comes out of one of these has a moment to see where they are. */
  quietTill = -99;
  /** Which, for tests and checks. */
  get playing(): { boss: string; phase: 'intro' | 'hold' | 'blow'; t: number } | null {
    const r = this.run;
    return r && { boss: r.m.def.id, phase: r.intro ? 'intro' : r.phase, t: r.t };
  }

  // ------------------------------------------------------------------ Stage

  look(from: THREE.Vector3, at: THREE.Vector3, fov: number, fovTall: number, cut = false): void {
    this.shot.from.copy(from);
    this.shot.at.copy(at);
    // (laid out by hand, and moving: a new one for each cut)
    if (cut || !this.view) this.view = { rank: 'scene', from: this.shot.from, subject: this.shot.at, fixed: true, whole: true, blend: 0, out: 0.5 };
    this.view.fov = fov;
    this.view.fovTall = fovTall;
    this.g.cam.director.ask('boss-stage', this.view);
  }

  white(whole = false): void {
    const w = this.el.white;
    w.className = 'white';
    void w.offsetWidth;
    w.classList.add(whole ? 'all' : 'go');
  }

  // ------------------------------------------------------------------ frame

  update(dt: number): void {
    void dt;
    const g = this.g;
    const real = g.realDt;
    if (this.run) return this.step(this.run, real);
    for (const m of g.mobs.list) {
      if (m.dead) continue;
      let f = this.finishes.get(m.def.id);
      if (f?.when?.(m) === false) f = undefined;
      if (f) {
        // (it cannot be given him from where they are, and has not been for a while: then any ball will do)
        const down = m.hp <= Math.ceil(f.at * m.maxHp) + 0.5;
        m.mem.unfit = down && m.aggro && !(f.ready?.(m) ?? true) ? (m.mem.unfit ?? 0) + real : 0;
        if (m.mem.unfit < (f.unfit ?? UNFIT)) m.least = Math.max(m.least, Math.ceil(f.at * m.maxHp));
        else if (m.least <= Math.ceil(f.at * m.maxHp)) m.least = 0;
      }
      if (g.state.dead || !m.aggro || !this.free()) continue;
      if (f && m.hp <= Math.ceil(f.at * m.maxHp) + 0.5 && m.least <= Math.ceil(f.at * m.maxHp) && (f.ready?.(m) ?? true)) return this.begin(m, undefined, f);
      const i = this.intros.get(m.def.id);
      if (i && !m.rule && !g.state.getFlag(introFlag(m.def.id)) && (i.ready?.(m) ?? true)) return this.begin(m, i);
    }
  }

  /** Play one now (the turn of a fight), if nobody else has the screen. */
  play(m: Mob, piece: Intro): boolean {
    if (this.run || this.g.state.dead || !this.free()) return false;
    this.begin(m, piece);
    return true;
  }

  /** Nobody else has the screen. */
  private free(): boolean {
    const g = this.g;
    return !g.state.sceneHeld && !g.story?.director?.scene && !g.duels?.active && !g.rpg.panels?.isOpen;
  }

  private begin(m: Mob, intro?: Intro, fin?: Finish): void {
    const g = this.g;
    const pl = g.player;
    if (g.horse?.mounted) g.horse.dismount();
    this.run = { m, t: 0, intro, fin, n: 0, hit: 0, phase: 'hold', killed: false, others: [] };
    this.tapped = false;
    this.view = null;
    // everybody else stands where he is and watches
    for (const o of g.mobs.list) {
      if (o === m || o.dead || o.held || (!o.aggro && o.wpos.distanceToSquared(m.wpos) > 45 * 45)) continue;
      // (whatever they were at is off: a stick thrown before it was in the air for the first picture after it)
      o.hush();
      g.mobs.douse(o);
      o.held = true;
      this.run.others.push(o);
    }
    m.hush();
    m.held = true;
    g.mobs.douse(m);
    g.state.sceneHeld = true;
    pl.mode = 'ride';
    pl.vel.set(0, 0, 0);
    pl.impulse.set(0, 0, 0);
    this.root.classList.add('on');
    g.hud.root.classList.add('bstage-on');
    if (intro) {
      if (this.intros.get(m.def.id) === intro) g.state.setFlag(introFlag(m.def.id), 1);
      this.el.name.querySelector('b')!.textContent = intro.name;
      this.el.name.querySelector('i')!.textContent = intro.sub;
      this.offer();
      intro.begin(m, this);
    } else if (fin) {
      this.el.press.querySelector('span')!.textContent = fin.label;
      this.el.press.querySelector('em')!.textContent = fin.sub;
      this.dots(0);
      bus.emit('task', { by: m.def.id, text: null });
      bus.emit('music:hit', { id: 'hold', on: true });
      this.white();
      g.cam.shake(0.3);
      g.hud.root.classList.add('bstage-fin');
      fin.begin(m, this);
    }
    this.step(this.run, 0);
  }

  private offer(): void {
    this.el.skip.textContent = this.touch() ? 'Tap to go on' : input.device === 'pad' ? 'Press A to go on' : 'Click to go on';
    this.el.skip.classList.add('on');
  }

  private touch(): boolean {
    return hintDevice(input.device, this.g.hud.root) === 'touch';
  }

  private dots(did: number): void {
    const n = this.run?.fin?.presses ?? 1;
    const l = this.el.left;
    l.replaceChildren();
    if (n > 1) for (let i = 0; i < n; i++) {
      const u = document.createElement('u');
      if (i < did) u.className = 'did';
      l.appendChild(u);
    }
  }

  private pressed(): boolean {
    const p = this.tapped || input.pressed('attack') || input.pressed('interact') || input.pressed('jump') || input.pressed('confirm');
    this.tapped = false;
    return p;
  }

  private step(r: Run, real: number): void {
    const g = this.g;
    const { m } = r;
    // broken off: he is gone (left behind, loaded over), or the drifter is
    if (g.state.dead || (!r.killed && (m.gone || m.dead || !g.mobs.list.includes(m)))) return this.stop(false);
    r.t += real;
    // (whatever his own system says of it, and it says it every frame: balls are in the air, his men's powder lies about, and
    // only the last blow kills him. This runs after all of theirs, so it holds till the next frame's blows are in.)
    const fin = r.fin ?? this.finishes.get(m.def.id);
    if (!r.killed && fin && (r.fin || fin.when?.(m) !== false)) m.least = Math.max(m.least, Math.ceil(fin.at * m.maxHp));
    g.player.iframes = Math.max(g.player.iframes, 0.3);
    g.player.vel.set(0, g.player.vel.y, 0);
    const press = this.pressed();
    if (r.intro) {
      this.el.name.classList.toggle('on', r.t >= r.intro.named);
      if (r.t >= r.intro.long || (press && r.t > 0.35)) return this.stop(true);
      r.intro.frame(m, r.t, real, this);
      return;
    }
    const f = r.fin!;
    const need = f.presses ?? 1;
    const last = r.n >= need;
    // up when it can be pressed, and gone under the last blow
    const wait = r.n ? (f.gap ?? 0.5) : LOOK_FIRST;
    const open = !last && r.t >= wait;
    this.el.press.classList.toggle('on', open || (!last && r.n === 0 && r.t > 0.2));
    if (press && open) {
      r.n++;
      r.t = 0;
      r.phase = 'blow';
      this.dots(r.n);
      this.el.press.classList.add('hit');
      setTimeout(() => this.el.press.classList.remove('hit'), 110);
      bus.emit('sfx', { name: 'hammer_cock', vol: 0.5 });
      if (r.n === (f.singsOn === 'first' ? 1 : need)) {
        bus.emit('music:hit', { id: 'hold', on: false });
        bus.emit('music:hit', { id: f.sting });
      }
    }
    if (f.skips && last && !r.killed) {
      // (not for whoever is still hammering the button from the fight: a press by itself, a second after the last blow or later)
      if (r.t > SKIP_FROM && !this.el.skip.classList.contains('on')) this.offer();
      const alone = r.t - r.hit > SKIP_ALONE;
      if (press) r.hit = r.t;
      if (press && alone && r.t > SKIP_FROM) r.t = Math.max(r.t, f.kill);
    }
    if (r.phase === 'hold') f.hold(m, r.t, real, r.n, this);
    else f.blow(m, r.t, real, r.n, this);
    if (r.n < need) return;
    if (!r.killed && r.t >= f.kill) this.slay(r);
    // (the story has the lens from here: a scene that begins with his death)
    if (r.t >= f.end || (r.killed && g.story?.director?.scene)) this.stop(true);
  }

  /** The last blow goes through the same door as any other. */
  private slay(r: Run): void {
    const { m } = r;
    r.killed = true;
    m.held = false;
    m.pace = 0;
    m.least = 0;
    m.invulnerable = false;
    if (m.burrowed) m.burrow(false);
    m.staged = true; // (he has had his ceremony: no slowing of the clock over it)
    _d.subVectors(m.wpos, this.g.player.pos).setY(0).normalize();
    if (!(_d.lengthSq() > 0.5)) _d.set(0, 0, 1);
    this.g.mobs.damage(m, m.hp + 10, { dir: _d, kind: 'melee', flat: true, finish: true });
    if (!m.dead) this.g.mobs.damage(m, m.hp * 20 + 100, { dir: _d, kind: 'blast', pierceArmor: 1 });
  }

  /** Give everything back. */
  stop(done: boolean): void {
    const r = this.run;
    if (!r) return;
    const g = this.g;
    this.run = null;
    this.endedAt = g.time;
    if (r.fin) bus.emit('music:hit', { id: 'hold', on: false });
    this.root.classList.remove('on');
    g.hud.root.classList.remove('bstage-on', 'bstage-fin');
    this.quietTill = g.time + (r.fin ? QUIET.last : QUIET.other);
    this.el.name.classList.remove('on');
    this.el.press.classList.remove('on');
    this.el.skip.classList.remove('on');
    for (const o of r.others) o.held = false;
    r.m.held = false;
    r.m.pace = 0;
    if (!g.story?.director?.scene) g.state.sceneHeld = false;
    g.player.human.root.rotation.set(0, g.player.yaw, 0);
    if (g.player.mode === 'ride') g.player.mode = g.state.dead ? 'dead' : 'move';
    (r.intro ?? r.fin)!.over(r.m, this, done);
    g.cam.director.drop('boss-stage');
    this.view = null;
    g.player.iframes = Math.max(g.player.iframes, 1);
  }
}
