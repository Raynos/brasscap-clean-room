// Quick-draw duels: face him down the street, hands at your sides, and draw
// first. The stand-off is a cut scene the player is inside of: a low shot
// between the boots, his eyes, your hand, then over the hip while the wind
// blows and nobody moves. The bell goes; one tap draws, the muzzle swings up
// past him, a second tap shoots. Whoever's bullet is first wins the draw.
//
// The man in the street is a stand-in body until the draw is settled; then
// the real enemy takes his place (dying of the bullet, or fighting on hurt).
import * as THREE from 'three';
import { awaited } from '../chars/folk/leaders';
import type { Shot as LensShot } from './director-logic';
import { bus } from '../core/events';
import { buildWeapon, type WeaponModel } from '../chars/weapons';
import { input } from '../input';
import { getEnemy } from './data/enemies';
import { DUELS, HEAD_UP, LEARNING, judgeShot, lesson, mareInWay, mareWaits, muzzleOffset, standoff, stepAside, waitsForTap, type DuelDef, type Moment, type Shot } from './duel-logic';
import { Steam } from '../story/props/steam';
import { hintDevice } from '../ui/hint-device';
import type { Game, System } from './game';
import { BodyDraw, TAIL } from './body-draw';
import { backFrame, DRAW } from './hands-logic';
import { HumanBody } from './mobs/body';
import type { Mob } from './mobs/mob';

const CSS = `
.duel{position:absolute;inset:0;z-index:40;pointer-events:none;opacity:0;transition:opacity .25s}
.duel.on{opacity:1;pointer-events:auto;touch-action:none}
.duel .bar{position:absolute;left:0;right:0;height:0;background:#060304;transition:height .7s cubic-bezier(.2,.7,.2,1)}
.duel .bar.t{top:0}.duel .bar.b{bottom:0}
.duel.on .bar{height:calc(11vh + var(--st,0px))}
.duel.on .bar.b{height:calc(13vh + var(--sb,0px))}
.duel .card{position:absolute;left:0;right:0;bottom:calc(3.2vh + var(--sb,0px));text-align:center;opacity:0;transition:opacity .6s}
.duel .card.on{opacity:1}
.duel .card b{display:block;font-family:var(--f-title);font-weight:400;font-size:clamp(17px,5.4vw,30px);letter-spacing:.16em;color:var(--brass-hi,#f0d090)}
.duel .card i{display:block;font-style:normal;font-family:var(--f-title);font-size:10px;letter-spacing:.34em;text-transform:uppercase;color:#cdb690;margin-top:4px}
.duel .say{position:absolute;left:8%;right:8%;top:calc(3.4vh + var(--st,0px));text-align:center;font-family:var(--f-title);font-size:clamp(12px,3.6vw,17px);letter-spacing:.06em;color:#e9dcc4;opacity:0;transition:opacity .35s}
.duel .say.on{opacity:1}
.duel .word{position:absolute;left:0;right:0;top:61%;text-align:center;font-family:var(--f-title);letter-spacing:.5em;text-indent:.5em;font-size:16px;text-transform:uppercase;color:#f3e6cc;text-shadow:0 0 18px #000,0 1px 0 #000;opacity:0;transition:opacity .4s}
.duel .word.on{opacity:.9}
.duel .word.draw{top:40%;font-size:clamp(46px,17vw,110px);letter-spacing:.08em;text-indent:.08em;color:#fff2c8;text-shadow:0 3px 0 #6a1c10,0 0 40px rgba(255,120,40,.9),0 0 90px rgba(255,80,20,.6);opacity:1;transition:none;animation:duelDraw .5s cubic-bezier(.1,.8,.2,1) both}
.duel .word.end{font-size:clamp(26px,8.6vw,54px);letter-spacing:.14em;text-indent:.14em;color:var(--brass-hi,#f0d090);text-shadow:0 2px 0 #4a2f10,0 0 30px #000;opacity:1}
.duel .word.bad{color:#ff8a70;text-shadow:0 2px 0 #4a1008,0 0 30px #000}
.duel .word small{display:block;margin:10px 8% 0;font-size:14px;line-height:1.5;letter-spacing:.16em;text-indent:.16em;color:#e9dcc4;text-shadow:0 1px 0 #000,0 0 12px #000}
@keyframes duelDraw{0%{transform:scale(2.4);opacity:0}30%{opacity:1}100%{transform:scale(1)}}
.duel .ret{position:absolute;left:0;top:0;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;border:2px solid rgba(255,244,214,.95);box-shadow:0 0 0 1.5px rgba(40,10,0,.7),0 0 16px rgba(255,150,60,.7),inset 0 0 0 1.5px rgba(40,10,0,.5);opacity:0;will-change:transform}
.duel .ret::after{content:'';position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px;border-radius:50%;background:#fff4d6;box-shadow:0 0 0 1.5px rgba(40,10,0,.7)}
.duel .ret.on{opacity:1}
.duel .ret.hot{border-color:#ff5a3a;box-shadow:0 0 0 1.5px rgba(40,10,0,.7),0 0 22px rgba(255,70,30,1)}
.duel .ret.hot::after{background:#ff5a3a}
.duel .ret.closing::before{content:'';position:absolute;inset:-3px;border-radius:50%;border:4px solid #ff5a3a;box-shadow:0 0 0 1.5px rgba(40,10,0,.6),0 0 18px rgba(255,70,30,.9);animation:duelClose .9s cubic-bezier(.4,0,.7,1) infinite}
@keyframes duelClose{0%{transform:scale(3.4);opacity:0}25%{opacity:1}85%{transform:scale(1);opacity:1}100%{transform:scale(1);opacity:0}}
.duel .flash{position:absolute;inset:0;background:#fff3d0;opacity:0;pointer-events:none}
.duel .flash.go{animation:duelFlash .32s ease-out}
.duel .flash.red{background:#c0180c}
@keyframes duelFlash{0%{opacity:.85}100%{opacity:0}}
/* (not the game's own prompt plate: that one's place is set by the thumbs, and here it lay in the corner, on the black) */
.duel .tell{position:absolute;left:50%;top:51%;transform:translate(-50%,0);width:max-content;max-width:86%;padding:10px 24px;border-radius:26px;border:1.5px solid var(--brass-hi,#f0d090);background:rgba(24,12,8,.86);font-family:var(--f-title);font-size:clamp(20px,6.2vw,30px);line-height:1.2;letter-spacing:.04em;color:#fff2c8;opacity:0;transition:opacity .15s}
.duel .tell.on{opacity:1}
.duel-on>*:not(.duel){opacity:0!important;pointer-events:none!important;transition:opacity .3s}
`;

type Phase = 'intro' | 'steady' | 'draw' | 'won' | 'lost';

interface Stand {
  def: DuelDef;
  body: HumanBody;
  pos: THREE.Vector3;
  yaw: number;
  shown: boolean;
  /** The real enemy, once the draw put him in the street. */
  mob: Mob | null;
  /** Game time before which he will not be called out again. */
  rest: number;
  anchor: { x: number; y: number; z: number };
}

interface Run {
  stand: Stand;
  def: DuelDef;
  phase: Phase;
  /** Real seconds in this phase. */
  t: number;
  bell: number;
  feints: number[];
  /** Seconds after the bell the challenger's hand moved; -1 until it does. */
  drew: number;
  /** No shot before this (re-cocking after a miss). */
  cock: number;
  seed: number;
  shot: Shot;
  time: number;
  settled: boolean;
  foeFired: boolean;
  shotN: number;
  early: boolean;
  /** Their first: told what to do as it comes, and a first try lost is only tried again. */
  learning: boolean;
  /** Seconds from the bell to his shot. */
  draw: number;
  /** Where the camera is in the intro. */
  cut: number;
}

/** How long the one who lost lies in the street once the drifter has the reins again, s. */
const LIES = 20;

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _d = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export class Duels implements System {
  /** A duel is being fought right now. */
  active = false;
  private g: Game;
  private stands: Stand[] = [];
  private run: Run | null = null;
  private tapped = false;
  private root: HTMLElement;
  private card: HTMLElement;
  private say: HTMLElement;
  private word: HTMLElement;
  private ret: HTMLElement;
  private flash: HTMLElement;
  private told: HTMLElement;
  /** Whoever fell in the last one: laid out till the scene over them is done, and a while after. */
  private fallen: { mob: Mob; left: number } | null = null;
  private gun: WeaponModel | null = null;
  private hands = new Map<HumanBody, BodyDraw>();
  private was: { weapon: WeaponModel | null; carry: string } | null = null;
  private wasOut: 'auto' | 0 | 1 | 2 = 'auto';
  private from = new THREE.Vector3();
  private at = new THREE.Vector3();
  private view: LensShot | null = null;
  private checkT = 0;

  constructor(g: Game) {
    this.g = g;
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    const mk = (cls: string, parent: HTMLElement, tag = 'div'): HTMLElement => {
      const e = document.createElement(tag);
      e.className = cls;
      parent.appendChild(e);
      return e;
    };
    this.root = mk('duel', g.hud.root);
    mk('bar t', this.root);
    mk('bar b', this.root);
    this.say = mk('say', this.root);
    this.card = mk('card', this.root);
    this.card.innerHTML = '<b></b><i></i>';
    this.word = mk('word', this.root);
    this.ret = mk('ret', this.root);
    this.flash = mk('flash', this.root);
    this.told = mk('tell', this.root);
    this.root.addEventListener('pointerdown', (e) => {
      if (!this.run) return;
      this.tapped = true;
      e.preventDefault();
      e.stopPropagation();
    });

    for (const def of DUELS) {
      const enemy = getEnemy(def.enemy);
      if (!enemy) continue;
      const body = new HumanBody(enemy, 7 + this.stands.length * 13);
      body.root.visible = false;
      g.gfx.scene.add(body.root);
      const y = g.terrain.heightAt(def.foe.x, def.foe.z);
      const st: Stand = {
        def,
        body,
        pos: new THREE.Vector3(def.foe.x, y, def.foe.z),
        yaw: Math.atan2(def.mark.x - def.foe.x, def.mark.z - def.foe.z),
        shown: false,
        mob: null,
        rest: 0,
        anchor: { x: def.foe.x, y, z: def.foe.z },
      };
      body.root.position.copy(st.pos);
      body.root.rotation.y = st.yaw;
      this.stands.push(st);
      g.rpg.interact.add({
        id: `duel:${def.id}`,
        pos: st.anchor,
        radius: 4.2,
        label: `Call out ${def.name}`,
        icon: 'interact',
        kind: 'duel',
        priority: 1,
        enabled: () => st.shown && !this.run && g.time >= st.rest && !g.state.dead,
        use: () => this.start(def.id),
      });
    }
  }

  /** Is this duel on offer: its quest opened it and it has not been won. */
  private open(st: Stand): boolean {
    const s = this.g.state;
    // quests open a duel with the script `duel:open:<id>`, which the RPG layer records as `script:duel:open:<id>`
    return (!!s.getFlag(`script:duel:open:${st.def.id}`) || !!s.getFlag(`duel:open:${st.def.id}`)) && !s.getFlag(`duel:done:${st.def.id}`);
  }

  /** He will be called out before long: his own body is sent for (game/mobs/body.ts). */
  soon(id: string): void {
    this.stands.find((s) => s.def.id === id)?.body.bring();
  }

  /** Call him out. */
  start(id: string): boolean {
    const g = this.g;
    const st = this.stands.find((s) => s.def.id === id);
    if (!st || this.run || g.state.dead) return false;
    const pl = g.player;
    if (g.horse?.mounted) g.horse.dismount();
    if (pl.mode !== 'move' && pl.mode !== 'ride') return false;
    g.mobs.calm();
    this.show(st, true);
    const def = st.def;
    const so = standoff(def, Math.random);
    const learning = !g.state.getFlag('duel:learnt') && !DUELS.some((d) => g.state.getFlag(`duel:done:${d.id}`));
    this.run = { stand: st, def, phase: 'intro', t: 0, bell: so.bell, feints: so.feints, drew: -1, cock: 0, seed: Math.random(), shot: 'miss', time: 0, settled: false, foeFired: false, shotN: 0, early: false, cut: -1, learning, draw: def.draw + (learning ? LEARNING : 0) };
    this.active = true;
    this.tapped = false;
    if (!this.haze) {
      this.haze = new Steam();
      this.haze.look.lit.value.setRGB(0.95, 0.72, 0.56);
      this.haze.look.dark.value.setRGB(0.44, 0.33, 0.29);
      this.haze.look.torn.value = 0.75;
      g.gfx.scene.add(this.haze.mesh);
    }

    // (she stood four metres behind them, her head a third of the picture when it was over)
    const mare = g.horse;
    if (mare && Math.abs(mare.pos.y - pl.pos.y) < 12 && mareInWay(mare.pos, def)) mare.waitAt(mareWaits(def), g.terrain.heightAt(def.mark.x, def.mark.z));
    this.cleared = false;

    // toe the line, hands empty
    const my = g.terrain.heightAt(def.mark.x, def.mark.z);
    pl.teleport(def.mark.x, my + 0.1, def.mark.z, Math.atan2(def.foe.x - def.mark.x, def.foe.z - def.mark.z));
    pl.mode = 'ride';
    const a = pl.anim;
    this.was = { weapon: a.weapon, carry: a.carry };
    if (a.weapon) a.weapon.mesh.visible = false;
    a.weapon = null;
    a.carry = 'none';
    // both men start with iron in the leather, whatever was in the hand a moment ago
    this.wasOut = a.gunsOut;
    a.gunsOut = 0;
    this.leather(st, true);
    a.play('duel_ready', { exclusive: false });
    st.body.anim.play('duel_ready', { exclusive: false });
    st.body.aim(0, 0);

    this.root.classList.add('on');
    g.hud.root.classList.add('duel-on');
    this.card.querySelector('b')!.textContent = def.name;
    this.card.querySelector('i')!.textContent = def.sub;
    this.card.classList.add('on');
    this.word.className = 'word';
    this.word.textContent = '';
    this.ret.className = 'ret';
    g.sound.cue('wind_gust', pl.pos);
    return true;
  }

  /** The street empties for it: they step to the porches as his hand goes down, and come back when it is over. */
  private clearStreet(def: DuelDef | null): void {
    const g = this.g;
    if (this.cleared === !!def) return;
    this.cleared = !!def;
    g.rpg.npcs.stepOut(def ? (p, side) => stepAside(p, def, side) : null);
    g.rpg.town.clear = def ? (p) => stepAside(p, def) : null;
  }
  private cleared = false;

  /** Gun smoke that can be looked at, a body and a half from the lens (the game's own is cut in flat facets, for across a street). */
  private smoke(at: THREE.Vector3, dir: THREE.Vector3): void {
    const s = this.haze;
    if (!s) return;
    for (let i = 0; i < 7; i++) {
      const k = 0.25 + (i / 6) * 2.1;
      s.puff({ at: _d.copy(at).addScaledVector(dir, 0.05 + i * 0.035), vel: new THREE.Vector3(dir.x * k + (Math.random() - 0.5) * 0.3, dir.y * k + 0.12 + Math.random() * 0.2, dir.z * k + (Math.random() - 0.5) * 0.3), size: 0.08, grow: 5, life: 1.7 + Math.random() * 0.6, alpha: 0.42, rise: 0.16, drag: 1.7, white: 0.75, swell: 0.08 });
    }
  }
  private haze: Steam | null = null;

  private show(st: Stand, on: boolean): void {
    if (st.shown === on) return;
    st.shown = on;
    st.body.root.visible = on;
    if (on) {
      st.body.dressNow();
      st.body.root.position.copy(st.pos);
      st.body.root.rotation.y = st.yaw;
      st.body.anim.stopAll();
      st.body.aim(0, 0);
    }
  }

  /** One camera set-up of the stand-off. */
  private shot(n: number, u: number): void {
    const g = this.g;
    const r = this.run!;
    const P = g.player.pos;
    const F = r.stand.pos;
    _d.set(F.x - P.x, 0, F.z - P.z).normalize();
    const rx = -_d.z;
    const rz = _d.x;
    let fov = 40;
    switch (n) {
      case 0: // low behind the boots, pushing in: him small down the street
        this.from.set(P.x - _d.x * (3.5 - u * 0.5) - rx * 0.5, P.y + 0.34, P.z - _d.z * (3.5 - u * 0.5) - rz * 0.5);
        this.at.set(F.x, F.y + 1.5, F.z);
        fov = 44;
        break;
      case 1: // his eyes
        this.from.set(F.x - _d.x * (2.6 - u * 0.25) + rx * 0.3, F.y + 1.56, F.z - _d.z * (2.6 - u * 0.25) + rz * 0.3);
        this.at.set(F.x, F.y + 1.74, F.z);
        fov = 30;
        break;
      case 2: // your hand
        g.player.human.sockets.handR.getWorldPosition(this.at);
        this.from.set(this.at.x + _d.x * 1.15 + rx * 0.45, this.at.y + 0.12, this.at.z + _d.z * 1.15 + rz * 0.45);
        fov = 30;
        break;
      case 3: // over the gun hand: him up the frame, the holster at the bottom of it
        this.from.set(P.x - _d.x * 1.7 + rx * 0.56, P.y + 1.42, P.z - _d.z * 1.7 + rz * 0.56);
        this.at.set(F.x + rx * 0.2, F.y - 0.2, F.z + rz * 0.2);
        fov = 40 - u * 7;
        break;
      default:
        break;
    }
    const cut = r.cut !== n;
    r.cut = n;
    // (laid out by hand, and moving: a new one for each cut)
    if (cut || !this.view) this.view = { rank: 'scene', from: this.from, subject: this.at, fixed: true };
    this.view.fov = this.view.fovTall = fov;
    g.cam.director.ask('duel', this.view);
  }

  private words(text: string, cls = '', sub = ''): void {
    this.word.className = `word on ${cls}`;
    this.word.textContent = text;
    if (sub) {
      const s = document.createElement('small');
      s.textContent = sub;
      this.word.appendChild(s);
    }
  }

  /** Their first duel: what to do now, under the ring. */
  private teach(at: Moment | null): void {
    const on = !!at && !!this.run?.learning;
    this.told.classList.toggle('on', on);
    if (on) this.told.textContent = lesson(at, hintDevice(input.device, this.g.hud.root) === 'touch');
  }

  /** The first duel holds its breath until they tap: his gun comes no higher, the muzzle stays on him. */
  private wait(r: Run, real: number): void {
    r.t -= real;
    this.g.slow(0.12, 0.1);
  }

  /** Is this the first try of somebody's first duel? */
  private first(r: Run): boolean {
    return r.learning && !this.g.state.getFlag('duel:learnt');
  }

  /** Lost, the first time out: no bullet and no blame. Steady again, and the same words. */
  private again(): void {
    const g = this.g;
    const r = this.run!;
    const so = standoff(r.def, Math.random);
    this.holster();
    this.leather(r.stand, true);
    r.stand.body.aim(0, 0);
    g.player.anim.aim = 0;
    g.player.anim.play('duel_ready', { exclusive: false });
    r.stand.body.anim.play('duel_ready', { exclusive: false });
    g.state.setFlag('duel:learnt', 1);
    Object.assign(r, { phase: 'steady', t: 0, bell: so.bell, feints: so.feints, drew: -1, cock: 0, seed: Math.random(), shot: 'miss', shotN: 0, early: false });
    this.ret.className = 'ret';
    this.words('Once more');
    this.teach('steady');
  }

  private blink(red = false): void {
    this.flash.className = red ? 'flash red' : 'flash';
    void this.flash.offsetWidth;
    this.flash.classList.add('go');
  }

  /** The challenger's revolver, in the hand at last. */
  private arm(): void {
    const pl = this.g.player;
    if (!this.gun) {
      this.gun = buildWeapon('revolvers');
      this.gun.mesh.userData.kept = true; // holstered between duels
    }
    this.gun.mesh.traverse((o) => (o.layers.mask = pl.human.mesh.layers.mask));
    pl.human.sockets.handR.add(this.gun.mesh);
    pl.anim.weapon = this.gun;
    pl.anim.carry = 'pistol';
    pl.anim.gunsOut = 1;
  }

  /** A man's hand at a frame of the draw (body-draw.ts), his gun in the leather until frame 8. */
  private hand(who: 'you' | 'him', frame: number): void {
    const over = frame >= DRAW.end + TAIL;
    if (who === 'you') {
      const d = this.g.combat.bodyDraw;
      if (over) d.finish();
      else if (this.gun) d.at(this.gun, frame);
      return;
    }
    const b = this.run!.stand.body;
    if (!b.weapon || b.weapon.cls !== 'revolvers' || !b.human.parts.guns) return;
    let d = this.hands.get(b);
    if (!d) this.hands.set(b, (d = new BodyDraw(b.human, b.anim)));
    b.weapon.mesh.visible = true;
    if (over) d.finish();
    else d.at(b.weapon, frame);
  }

  /** The gun goes home: out of the hand and back in the holster. */
  private holster(): void {
    const a = this.g.player.anim;
    if (a.weapon !== this.gun || !this.gun) return;
    this.g.combat.bodyDraw.finish();
    this.gun.mesh.removeFromParent();
    a.weapon = null;
    a.carry = 'none';
    a.gunsOut = 0;
  }

  /** His revolver in his holster (if he wears one) or in his hand. */
  private leather(st: Stand, holstered: boolean): void {
    const b = st.body;
    this.hands.get(b)?.finish();
    if (!b.weapon || b.weapon.cls !== 'revolvers' || !b.human.parts.guns) return;
    b.weapon.mesh.visible = !holstered;
    b.anim.gunsOut = holstered ? 0 : 'auto';
  }

  /** A pistol shot from one man toward the other. */
  private bang(fromFoe: boolean, hit: boolean): void {
    const g = this.g;
    const r = this.run!;
    const pl = g.player;
    const F = r.stand.pos;
    if (fromFoe) {
      r.stand.body.muzzle(_a);
      pl.center(_b);
      r.stand.body.fire();
    } else {
      _a.set(0, 0, 0);
      pl.human.sockets.handR.getWorldPosition(_a);
      _a.y += 0.06;
      _b.set(F.x, F.y + 1.3 + (r.shot === 'head' ? HEAD_UP : 0), F.z);
      if (!hit) _b.x += 0.9;
      pl.anim.fire(1.3);
    }
    _c.copy(_b).sub(_a).normalize();
    g.vfx.muzzle(_a, _c, 1.4, fromFoe || 'none');
    if (!fromFoe) this.smoke(_a, _c);
    g.vfx.tracer(_a, _b, 0.035);
    g.sound.cue('shot_revolver', _a);
    g.cam.shake(fromFoe ? 0.5 : 0.35);
  }

  /** The man who stood there is a foe from now on, in the same body and the same pose: nobody sees a change. */
  private fights(st: Stand): Mob | null {
    const g = this.g;
    const { body } = st;
    const m = g.mobs.spawn(st.def.enemy, st.pos.x, st.pos.y, st.pos.z, st.yaw, { rare: false, body });
    if (!m) {
      this.show(st, false);
      return null;
    }
    this.hands.get(body)?.finish();
    this.hands.delete(body);
    body.anim.stop('duel_ready');
    body.aim(0, 0);
    if (st.def.boss && body.weapon) {
      // (he fights on, so what he fights with is in his hand)
      body.weapon.mesh.visible = true;
      body.anim.gunsOut = 'auto';
    }
    // another waits out of sight for the next time he is called out
    st.shown = false;
    st.body = new HumanBody(getEnemy(st.def.enemy)!, 7);
    st.body.root.visible = false;
    g.gfx.scene.add(st.body.root);
    return m;
  }

  /** The draw is over: put the real man in the street and let the bullet land (or his). */
  private settle(won: boolean): void {
    const g = this.g;
    const r = this.run!;
    if (r.settled) return;
    r.settled = true;
    const st = r.stand;
    const def = r.def;
    const pl = g.player;
    if (won) {
      const m = this.fights(st);
      if (m) {
        _c.set(st.pos.x - pl.pos.x, 0, st.pos.z - pl.pos.z).normalize();
        const head = r.shot === 'head';
        const dmg = def.boss ? Math.round(m.maxHp * (head ? 0.5 : 0.35)) : m.maxHp * 3;
        m.center(_a);
        if (head) _a.y += 0.5;
        g.mobs.damage(m, dmg, { dir: _c, point: _a, kind: 'bullet', head, crit: head, stagger: 3, pierceArmor: 1 });
        g.vfx.hit(_a, _c, true);
        st.mob = m;
        if (def.boss) m.setAggro(true);
        else {
          m.lies = true;
          this.fallen = { mob: m, left: LIES };
        }
      }
      if (!def.boss) g.state.setFlag(`duel:done:${def.id}`, 1);
      const best = g.state.setBest(def.id, Math.round(r.time * 1000) / 1000, false);
      this.words(head(r.shot), 'end', `${r.time.toFixed(2)} s${best ? '  ·  new best' : ''}`);
      g.sound.cue('duel_bell');
      bus.emit('duel:finished', { duelId: def.id, won: true, reaction: r.time });
    } else {
      // his bullet
      this.bang(true, true);
      this.blink(true);
      const hurt = Math.round(g.state.maxHp * 0.55);
      g.state.damage(hurt, 'duel');
      pl.center(_a);
      g.hud.number(_a, String(hurt), 'hurt');
      _c.set(pl.pos.x - st.pos.x, 0, pl.pos.z - st.pos.z).normalize();
      g.vfx.hit(_a, _c, true);
      pl.anim.play('flinch');
      this.words(r.early ? 'Too soon' : 'Too slow', 'end bad', `${def.name}: "${def.gloat}"`);
      bus.emit('duel:finished', { duelId: def.id, won: false, reaction: r.time });
      if (def.boss && !g.state.dead) {
        const m = this.fights(st);
        if (m) {
          m.setAggro(true);
          st.mob = m;
        }
      } else st.rest = g.time + 3;
    }
  }

  private end(): void {
    const g = this.g;
    const r = this.run;
    if (!r) return;
    const pl = g.player;
    const a = pl.anim;
    this.run = null;
    this.active = false;
    g.cam.director.drop('duel');
    // look where the duel looked
    g.cam.director.cutTo(pl.yaw, -0.08);
    if (pl.mode === 'ride') pl.mode = 'move';
    a.stop('duel_ready');
    g.combat.bodyDraw.finish();
    a.aim = 0;
    if (this.gun) this.gun.mesh.removeFromParent();
    a.gunsOut = this.wasOut;
    this.leather(r.stand, true);
    if (this.was) {
      a.weapon = this.was.weapon as typeof a.weapon;
      a.carry = this.was.carry as typeof a.carry;
      if (this.was.weapon) this.was.weapon.mesh.visible = true;
      this.was = null;
    }
    r.stand.body.aim(0, 0);
    r.stand.body.anim.stop('duel_ready');
    this.root.classList.remove('on');
    g.hud.root.classList.remove('duel-on');
    this.card.classList.remove('on');
    this.say.classList.remove('on');
    this.ret.className = 'ret';
    this.word.className = 'word';
    this.told.classList.remove('on');
    this.clearStreet(null);
  }

  update(dt: number): void {
    const g = this.g;
    // the game's own frame, unslowed: it stops when the game is paused
    const real = g.realDt;

    // ---- who is standing in the street
    this.checkT -= real;
    if (this.checkT <= 0 && !this.run) {
      this.checkT = 0.4;
      const p = g.player.pos;
      for (const st of this.stands) {
        if (st.mob) {
          if (st.mob.dead) {
            if (st.def.boss) g.state.setFlag(`duel:done:${st.def.id}`, 1);
            st.mob = null;
          } else if (st.mob.gone) st.mob = null;
        }
        const near = Math.hypot(p.x - st.pos.x, p.z - st.pos.z) < 110 && Math.abs(p.y - st.pos.y) < 30;
        // two duelists share Main Street: only the one whose quest is open stands there
        this.show(st, near && !st.mob && this.open(st) && (st.shown || !awaited(getEnemy(st.def.enemy)!)));
        if (st.shown && !st.body.anim.isPlaying('lean')) st.body.anim.play('lean', { exclusive: false });
      }
    }
    for (const st of this.stands) if (st.shown) st.body.update(dt);

    this.haze?.update(dt, g.gfx.camera.position);

    const f = this.fallen;
    if (f) {
      if (this.run || g.story?.director.scene) f.left = LIES;
      else if ((f.left -= dt) <= 0) {
        f.mob.lies = false;
        this.fallen = null;
      }
    }

    const r = this.run;
    if (!r) return;
    const pl = g.player;
    const st = r.stand;
    const def = r.def;
    if (g.state.dead && r.phase !== 'lost') return this.end();
    const tap = this.tapped || input.pressed('attack') || input.pressed('interact') || input.pressed('jump');
    this.tapped = false;
    r.t += real;
    pl.vel.x = pl.vel.z = 0;
    pl.yaw = Math.atan2(st.pos.x - pl.pos.x, st.pos.z - pl.pos.z);

    switch (r.phase) {
      case 'intro': {
        if (r.t < 2.5) this.shot(0, r.t / 2.5);
        else if (r.t < 3.9) {
          if (r.cut !== 1) {
            this.say.textContent = `"${def.line}"`;
            this.say.classList.add('on');
            g.sound.cue('heartbeat');
          }
          this.shot(1, (r.t - 2.5) / 1.4);
        } else if (r.t < 5.0) {
          if (r.cut !== 2) {
            g.sound.cue('heartbeat');
            this.clearStreet(def);
          }
          this.shot(2, (r.t - 3.9) / 1.1);
        } else {
          r.phase = 'steady';
          r.t = 0;
          this.say.classList.remove('on');
          this.card.classList.remove('on');
          this.words('Steady');
          this.teach('steady');
          this.shot(3, 0);
        }
        break;
      }
      case 'steady': {
        this.shot(3, 0);
        if (Math.floor(r.t / 1.1) !== Math.floor((r.t - real) / 1.1)) g.sound.cue('heartbeat');
        // his hand twitches; a drifter who bites has drawn on an unready man
        for (let i = 0; i < r.feints.length; i++) {
          const f = r.feints[i]!;
          // (to the grip and off it again, in a fifth of a second)
          const u = (r.t - f) / 0.2;
          if (u >= 0 && u < 1) this.hand('him', 6.5 * Math.sin(Math.PI * u));
          else if (u >= 1 && r.t - real < f + 0.2) this.leather(st, true);
        }
        if (tap && this.first(r)) {
          this.again();
          break;
        }
        if (tap) {
          r.early = true;
          r.phase = 'lost';
          r.t = 0;
          this.ret.className = 'ret';
          st.body.anim.stop('duel_ready');
          this.leather(st, false);
          st.body.aim(1, 0);
          break;
        }
        if (r.t >= r.bell) {
          r.phase = 'draw';
          r.t = 0;
          this.words('Draw!', 'draw');
          this.teach('draw');
          this.blink();
          g.sound.cue('duel_bell');
          g.slow(0.3, r.draw + 0.3);
          st.body.anim.stop('duel_ready');
          this.leather(st, false);
        }
        break;
      }
      case 'draw': {
        this.shot(3, 0);
        // his gun comes up over his draw time
        st.body.aim(Math.min(1, (r.t / r.draw) * 1.15), 0);
        this.hand('him', 33 * Math.min(1, r.t / (r.draw * 0.96)));
        if (r.t > 0.5) this.word.className = 'word';
        if (r.drew < 0) {
          if (!tap && r.learning && waitsForTap(r.t, -1, _c, def.zone)) this.wait(r, real);
          if (tap) {
            r.drew = r.t;
            this.teach(null);
            this.arm();
            g.sound.cue('duel_draw');
          }
        } else {
          const u = r.t - r.drew;
          pl.anim.aim = Math.min(1, u / 0.16);
          // out in a third of a second, and then it is his own arm again, free to kick
          this.hand('you', u * 100);
          const off = muzzleOffset(u, r.seed);
          const on = judgeShot(off, def.zone) !== 'miss';
          const wait = r.learning && r.t >= r.cock && waitsForTap(r.t, r.drew, off, def.zone);
          this.placeReticle(off.x, off.y, on, wait);
          if (wait && !tap) {
            this.teach('aim');
            this.wait(r, real);
          }
          if (tap && r.t >= r.cock) {
            r.shot = judgeShot(off, def.zone);
            r.shotN++;
            this.bang(false, r.shot !== 'miss');
            this.blink();
            if (r.shot !== 'miss') {
              r.time = r.t;
              r.phase = 'won';
              this.teach(null);
              g.state.setFlag('duel:learnt', 1);
              this.hands.get(st.body)?.finish();
              r.t = 0;
              this.ret.className = 'ret';
              g.slow(0.16, 1.5);
              g.hitstop(0.06);
              break;
            }
            r.cock = r.t + 0.3;
            this.teach(null);
            this.words('Missed', 'end bad');
          }
        }
        if (r.t >= r.draw && this.first(r)) {
          this.again();
          break;
        }
        if (r.t >= r.draw) {
          r.time = r.t;
          r.phase = 'lost';
          r.t = 0;
          this.ret.className = 'ret';
        }
        break;
      }
      case 'won': {
        // the muzzle stays on him while he falls, then comes down and the gun goes home
        pl.anim.aim = 1 - Math.min(1, Math.max(0, (r.t - 1.75) / 0.4));
        if (r.t > 2.55) this.holster();
        else if (r.t > 1.75) this.hand('you', backFrame(45 + (r.t - 1.75) * 54));
        else this.hand('you', (r.time - r.drew + r.t) * 100);
        // stay over the gun: watch it land, pushing in as he goes down
        this.shot(3, Math.min(1, r.t / 1.6));
        if (r.t > 0.05) this.settle(true);
        if (r.t > 2.6) this.end();
        break;
      }
      case 'lost': {
        st.body.aim(1, 0);
        this.hand('him', r.early ? r.t * 90 : 33 + r.t * 60);
        // a beat for his gun to come level, then the shot
        if (r.t > (r.early ? 0.38 : 0.02)) this.settle(false);
        if (r.t > 2.4) this.end();
        break;
      }
    }
  }

  /** Put the reticle where the muzzle points: metres off his chest, through the camera. */
  private placeReticle(x: number, y: number, hot: boolean, tell = false): void {
    const g = this.g;
    const r = this.run!;
    const cam = g.gfx.camera;
    const F = r.stand.pos;
    _a.set(F.x, F.y + 1.3, F.z);
    // the camera's own right keeps "sideways" honest on screen
    _b.setFromMatrixColumn(cam.matrixWorld, 0);
    _a.addScaledVector(_b, x).addScaledVector(UP, y);
    _a.project(cam);
    const w = this.root.clientWidth;
    const h = this.root.clientHeight;
    const sx = (_a.x * 0.5 + 0.5) * w;
    const sy = (-_a.y * 0.5 + 0.5) * h;
    this.ret.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
    this.ret.className = tell ? 'ret on hot closing' : hot ? 'ret on hot' : 'ret on';
  }
}

function head(s: Shot): string {
  return s === 'head' ? 'Between the eyes' : 'You drew first';
}
