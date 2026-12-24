// The rooms off Main Street, lived in: whoever is behind each counter, what they sell that is not a gun or a tin of
// beans, and the one thing in each room to be found. The words are story/door-talk.ts, the prices game/data/doors.ts;
// where everything is was written down by what built it (world/places/spots.ts `ROOM_MARKS`), for the stage it is there.
import * as THREE from 'three';
import { MeshBuilder } from '../../chars/build';
import { someone, townSettled } from '../../chars/folk/town';
import { CAST_INDOORS, casting } from '../../chars/cast';
import { HumanAnim } from '../../chars/humanAnim';
import type { HumanLook } from '../../chars/humanoid';
import { lookFor } from '../../chars/looks';
import { doorLine, FINDS, GONE, TELLERS, THANKS, type Room } from '../../story/door-talk';
import { readyLines } from '../../story/voices';
import { ROOM_MARKS, WORK_SPOTS, type RoomMark } from '../../world/places/spots';
import { getItem } from '../data';
import * as D from '../data/doors';
import type { Stage } from '../data/town-stages';
import type { Game } from '../game';
import { dayKey } from '../rpg/daily-logic';
import { neckTurn, type Interactable, type Speaker } from '../rpg/logic';
import { extrasMaterial, payReward, requestSave } from './common';
import type { TownTalk } from './town-talk';

type Choice = { label: string; choose: () => void };

/** The three who came back to their own houses. The staff of the other five are chars/shopWorkers.ts's. */
const KEEPERS: Partial<Record<Room, { look: HumanLook; seed: number; does: Record<Stage, string> }>> = {
  hotel: {
    look: { ...lookFor('pruitt'), hat: 'none', hair: 0x6a3a26, shirt: 0xe0d2bb, coatCol: 0x5c2f3a, coatTrim: 0xe0d2bb, gunbelt: false },
    seed: 131, does: { 1: 'lean', 2: 'talk', 3: 'talk', 4: 'talk' },
  },
  bank: {
    look: { ...lookFor('wicks'), hat: 'none', hair: 0x8a8580, specs: true, shirt: 0xe6dcc8, coatCol: 0x39485a },
    seed: 57, does: { 1: 'bowed', 2: 'lean', 3: 'talk', 4: 'talk' },
  },
  assay: {
    look: { ...lookFor('townswoman_a'), skin: 0x8a5634, hair: 0x1c1512, hairStyle: 'bun', specs: true, coatCol: 0x41666a, coatTrim: 0xd8ccb4 },
    seed: 88, does: { 1: 'lean', 2: 'work', 3: 'talk', 4: 'talk' },
  },
};
/** Where the staff of the others stand (the same marks chars/shopWorkers.ts STAFF_MARKS stands them at). */
const STAFF: Partial<Record<Room, string>> = { saloon: 'saloon-bar', sheriff: 'sheriff-floor', guns: 'guns-bench', store: 'store-stock', telegraph: 'telegraph-bench' };

const NEAR = 26;
/** From here the recording of what a keeper would say next is sent for: from inside their own door. */
const HEARS = 8;
/** Company is seen to only this near: a room is looked into from its own door. */
const CLOSE = 17;
const LOOKS = ['townsman_a', 'townswoman_a', 'miner', 'townswoman_b', 'townsman_b'] as const;

/** PAID, stamped aslant in red: strokes of a brush, 0.26 m across, in the plane of the wall and looking along +z. */
function stamp(b: MeshBuilder): void {
  const red = 0xa8261a;
  const bar = (x: number, y: number, w: number, h: number, turn = 0) => {
    b.push().translate(x, y, 0).rotate(0, 0, turn);
    b.box(0, 0, 0, w, h, 0.004, red);
    b.pop();
  };
  b.push().rotate(0, 0, 0.3);
  for (const y of [-0.062, 0.062]) bar(0, y, 0.3, 0.012);
  for (const x of [-0.15, 0.15]) bar(x, 0, 0.012, 0.136);
  const T = 0.013;
  // P
  bar(-0.115, 0, T, 0.08); bar(-0.095, 0.034, 0.04, T); bar(-0.095, 0.002, 0.04, T); bar(-0.077, 0.018, T, 0.04);
  // A
  bar(-0.043, 0, T, 0.082, -0.22); bar(-0.014, 0, T, 0.082, 0.22); bar(-0.028, -0.012, 0.03, T);
  // I
  bar(0.025, 0, T, 0.08);
  // D
  bar(0.06, 0, T, 0.08); bar(0.078, 0.034, 0.036, T); bar(0.078, -0.034, 0.036, T); bar(0.099, 0, T, 0.06);
  b.pop();
}

export class Rooms {
  private readonly bodies = new Map<Room, { root: THREE.Object3D; anim: HumanAnim }>();
  private readonly posts: { it: Interactable; mark: string; here: boolean; keeps?: Room }[] = [];
  private stamps: THREE.Mesh | null = null;
  private stamped = '';
  private look = 0;
  private was = { soaked: 0, rested: 0 };
  /** Asleep: seconds in, or -1. */
  private asleep = -1;

  constructor(private readonly g: Game, private readonly talk: TownTalk) {
    const on = (mark: string, radius: number, label: string | (() => string), use: () => void, more: Partial<Interactable> = {}): void => {
      const keeps = (Object.keys(TELLERS) as Room[]).find((r) => mark === `${r}:keeper` || mark === `staff:${STAFF[r]}`);
      const post = { mark, here: false, keeps, it: undefined as unknown as Interactable };
      const it: Interactable = {
        id: `door:${mark}`, pos: { x: 0, y: -999, z: 0 }, radius, label: typeof label === 'string' ? label : label(), use,
        ...more,
        enabled: () => post.here && this.asleep < 0 && (more.enabled?.() ?? true),
      };
      if (typeof label === 'function') Object.defineProperty(it, 'label', { get: label, enumerable: true });
      post.it = it;
      g.rpg.interact.add(it);
      this.posts.push(post);
    };
    const flags = () => g.state.save.flags;
    for (const room of ['hotel', 'bank', 'assay'] as const) {
      on(`${room}:keeper`, 2.5, `Talk to ${TELLERS[room].name}`, () => this.speak(room), { kind: 'npc', priority: 0.2, enabled: () => TELLERS[room].at[this.stage].length > 0 });
    }
    for (const [room, spot] of Object.entries(STAFF) as [Room, string][]) on(`staff:${spot}`, 1.9, `Talk to ${TELLERS[room].name}`, () => this.speak(room), { kind: 'npc' });
    on('hotel:bath', 1.7, `Take a bath · $${D.BATH.cost}`, () => this.bath(), { enabled: () => this.stage >= 3 && D.worth(g.state.save, D.BATH) });
    on('hotel:bed', 1.8, `Sleep the night · $${D.BED.cost}`, () => this.sleep(), { enabled: () => this.stage >= 3 && D.worth(g.state.save, D.BED) });
    on('bank:notes', 1.7, 'Read the debts on the wall', () => this.debts());
    on('bank:strongbox', 1.6, 'Look in the open box', () => this.found('bank'), { enabled: () => this.stage >= 3 });
    on('assay:counter', 1.9, 'Read the card', () => g.rpg.panels.openAside(GONE.title, [GONE.text]), { enabled: () => !TELLERS.assay.at[this.stage].length });
    on('assay:surveys', 1.7, 'Look through the survey sheets', () => this.sheets(), { enabled: () => this.stage >= 2 });
    for (const [mark, room, label] of [
      ['hotel:letter', 'hotel', 'Look in pigeonhole seven'], ['assay:drawer', 'assay', 'Pull the drawer that sticks'], ['saloon:find', 'saloon', 'Look at the photograph'],
      ['sheriff:find', 'sheriff', 'Read the card by the coffee'], ['guns:find', 'guns', 'Read the ticket'], ['store:find', 'store', 'Turn the ledger over'], ['telegraph:find', 'telegraph', 'Look under the last wire'],
    ] as const) on(mark, mark === 'sheriff:find' ? 2.1 : 1.45, label, () => this.found(room), { priority: 0.6, enabled: () => (mark !== 'hotel:letter' || this.deskSide()) && (!flags()[D.findFlag(room)] || (!!FINDS[room].then && flags()[D.findFlag(room)] !== D.reads(g.state.save, room).length)) });
    this.was.soaked = D.lasting(g.state.save, D.BATH);
    this.was.rested = D.lasting(g.state.save, D.BED);
  }

  /** The pigeonholes hang on the wall of the bath: they are not to be had through it. */
  private deskSide(): boolean {
    const m = this.mark('hotel:letter');
    return !!m && this.g.player.pos.x > m.at.x - 0.3;
  }

  private get stage(): Stage {
    return this.g.world.dresser.stages.street;
  }

  private mark(id: string): Pick<RoomMark, 'at' | 'yaw'> | undefined {
    if (id.startsWith('staff:')) {
      const spot = Object.values(WORK_SPOTS).flat().find((s) => s.id === id.slice(6));
      return spot && { at: spot.position, yaw: spot.facing };
    }
    return ROOM_MARKS.find((m) => m.id === id && (!m.when || this.g.world.dresser.now(m.when)));
  }

  private say(name: string, lines: (string | { id: string; text: string })[], choices: Choice[] = [], who?: Speaker): void {
    this.g.rpg.aside(name, lines, choices.length ? [...choices, { label: 'Not now', choose: () => {} }] : [], who);
  }

  /** Money over the counter; says so if there is too little. */
  private pay(cost: number): boolean {
    if (this.g.state.addMoney(-cost)) {
      requestSave(this.g);
      return true;
    }
    this.g.hud.toast(`That is $${cost}. You have $${this.g.state.money}.`, 'warn');
    return false;
  }

  private speak(room: Room): void {
    const { g } = this;
    const lines = D.speak(g.state.save, room, this.stage);
    if (!lines.length) return;
    this.say(TELLERS[room].name, lines.map((text) => ({ text, id: doorLine(TELLERS[room].who, text) })), this.offers(room), this.keeper(room));
    requestSave(g);
  }

  /** Whoever is there: behind the counter they stay as they stand. */
  private keeper(room: Room): Speaker | undefined {
    const m = this.mark(room in STAFF ? `staff:${STAFF[room as keyof typeof STAFF]}` : `${room}:keeper`);
    return m && { pos: m.at, yaw: m.yaw };
  }

  /** What else can be had of whoever is there. */
  private offers(room: Room): Choice[] {
    const { g } = this;
    const { flags } = g.state.save;
    const today = dayKey(new Date());
    if (room === 'bank' && this.stage >= 3) {
      const out: Choice[] = [];
      const left = D.waiting(flags, today);
      if (left.length) out.push({ label: 'What was left for me?', choose: () => this.fetch(left, today) });
      const next = D.nextDebt(flags);
      if (next) out.push({ label: `Tear up ${next.whose}’s paper · $${next.owed}`, choose: () => this.tear(next) });
      return [...out, ...g.extras.wants.offers(room, TELLERS[room].name)];
    }
    if (room === 'hotel') return g.extras.wants.offers(room, TELLERS[room].name);
    if (room === 'assay') {
      const next = D.nextSheet(flags, this.stage);
      return next ? [{ label: `Buy ${next.name} · $${next.cost}`, choose: () => this.buySheet(next) }] : [];
    }
    if (room === 'saloon') return [{ label: `A round for the house · $${D.ROUND.cost}`, choose: () => this.round() }];
    if (room === 'sheriff' && flags[D.CUP] !== today) return [{ label: 'Have a cup of the coffee', choose: () => {
      flags[D.CUP] = today;
      g.state.heal(g.state.maxHp * 0.25);
      requestSave(g);
      g.hud.toast('Seven spoons. It stands up by itself.');
    } }];
    if (room === 'telegraph') return [{ label: `What’s come over the wire? · $${D.WIRE}`, choose: () => {
      if (g.state.money < D.WIRE) return void this.pay(D.WIRE);
      const news = this.talk.rumour();
      if (!news) return g.hud.toast('Nothing you don’t know. She won’t take the money.');
      this.pay(D.WIRE);
      this.say('Off the wire', [news]);
    } }];
    return [];
  }

  // ---------------------------------------------------------------- what is to be had

  private bath(): void {
    if (this.g.mobs.inCombat || !this.pay(D.BATH.cost)) return;
    D.begin(this.g.state.save, D.BATH);
    this.g.sound.ui('splash');
    this.night(0.9);
    this.g.hud.toast('Clean, and warm to the bone. You will mend as you go for a good while.', 'loot');
    this.was.soaked = D.BATH.lasts;
  }

  /** In the house's bed, or in one's own (extras/wants.ts), which costs nothing. */
  sleep(cost: number = D.BED.cost): void {
    if (this.g.mobs.inCombat || (cost && !this.pay(cost))) return;
    D.begin(this.g.state.save, D.BED);
    this.night(2.2);
    this.g.state.heal(this.g.state.maxHp);
    this.g.hud.toast('A good night. Your legs will not tire for a long while, out of a fight.', 'loot');
    this.was.rested = D.BED.lasts;
  }

  private dark = 0;
  private night(secs: number): void {
    this.asleep = 0;
    this.dark = secs;
  }

  private debts(): void {
    const { flags } = this.g.state.save;
    const next = D.nextDebt(flags);
    const done = D.paid(flags).length;
    if (!next) return this.say('The wall', ['Five debts, five stamps. Somebody has dusted the frames.']);
    const words = `${D.DEBTS.map((d) => `${d.whose.replace('the ', '')} $${d.owed}`).join(', ')}. Payable to the Company. ${done ? `${done} of them ${done === 1 ? 'is' : 'are'} stamped PAID.` : 'Not one is stamped.'}`;
    this.say('The wall', [words.charAt(0).toUpperCase() + words.slice(1)], this.stage >= 3 ? [{ label: `Tear up ${next.whose}’s paper · $${next.owed}`, choose: () => this.tear(next) }] : []);
  }

  private tear(d: D.Debt): void {
    const { g } = this;
    if (!this.pay(d.owed)) return;
    g.state.setFlag(D.debtFlag(d.id), 1);
    g.sound.ui('hammer_cock');
    this.stampAll();
    requestSave(g);
    this.say('Paid', [THANKS[d.id], `There will be something at the bank each day, from ${d.sends.from}.`]);
  }

  private fetch(left: D.Debt[], today: string): void {
    const { g } = this;
    D.fetched(g.state.save.flags, today);
    for (const d of left) {
      const short = g.state.giveItem(d.sends.id, 1);
      if (short) g.state.owe(d.sends.id, short);
    }
    g.sound.ui('loot');
    requestSave(g);
    g.hud.toast(`Left for you: ${left.map((d) => `${getItem(d.sends.id)!.name}, from ${d.sends.from}`).join('; ')}.`, 'loot');
  }

  private sheets(): void {
    const { g } = this;
    const { flags } = g.state.save;
    const next = D.nextSheet(flags, this.stage);
    const left = D.sheeted(g.state.save).length;
    const have = D.sheets(flags).length ? `Your sheets still show ${left} you have not been to.` : 'The survey’s own sheets, in pencil. Each marks where something is.';
    this.say('The plan chest', [have], next ? [{ label: `Buy ${next.name} · $${next.cost}`, choose: () => this.buySheet(next) }] : []);
  }

  private buySheet(s: (typeof D.SHEETS)[number]): void {
    if (!this.pay(s.cost)) return;
    this.g.state.setFlag(D.sheetFlag(s.set), 1);
    this.g.sound.ui('ui_open');
    requestSave(this.g);
    this.g.hud.toast(`On your map: ${s.name}, wherever you have not found one.`, 'loot');
  }

  private round(): void {
    if (!this.pay(D.ROUND.cost)) return;
    this.g.state.setFlag(D.ROUND.flag, 1);
    this.g.sound.ui('glasses');
    this.g.hud.toast('Every glass in the house goes up. You are told your own name six times.');
  }

  private found(room: Room): void {
    const { g } = this;
    const { save } = g.state;
    const words = D.reads(save, room);
    const first = !save.flags[D.findFlag(room)];
    // (its length: so that what it says at the end is new again)
    save.flags[D.findFlag(room)] = words.length;
    this.say(FINDS[room].title, [words]);
    if (first) payReward(g, { xp: 0.03 }, g.player.pos);
    requestSave(g);
  }

  // ---------------------------------------------------------------- each frame

  /** The red stamps over the debts that were bought. */
  private stampAll(): void {
    const { g } = this;
    const paid = D.DEBTS.map((d, i) => (g.state.getFlag(D.debtFlag(d.id)) ? i : -1)).filter((i) => i >= 0);
    const key = `${this.stage}:${paid.join()}`;
    if (key === this.stamped) return;
    this.stamped = key;
    if (this.stamps) {
      this.stamps.removeFromParent();
      this.stamps.geometry.dispose();
      this.stamps = null;
    }
    const b = new MeshBuilder();
    let n = 0;
    for (const i of paid) {
      const m = this.mark(`bank:note:${i}`);
      if (!m) continue;
      n++;
      b.push().translate(m.at.x, m.at.y, m.at.z).rotate(0, m.yaw, 0).translate(0, 0, 0.03);
      stamp(b);
      b.pop();
    }
    if (!n) return;
    this.stamps = new THREE.Mesh(b.geometry(), extrasMaterial());
    this.stamps.name = 'bank-stamps';
    this.stamps.visible = false;
    g.gfx.scene.add(this.stamps);
  }

  private asked = '';
  /** What this keeper would say next is at hand before they are spoken to. */
  private ready(room: Room): void {
    const { g } = this;
    const ids = D.wouldSay(g.state.save, room, this.stage).map((text) => doorLine(TELLERS[room].who, text));
    if (room === 'saloon') ids.push(...g.extras.wants.nextWord());
    const key = ids.join();
    if (key === this.asked) return;
    this.asked = key;
    if (ids.length) readyLines(ids, Number(g.state.getFlag('drifter') ?? 0));
  }

  private settle(): void {
    const { pos } = this.g.player;
    for (const p of this.posts) {
      const m = this.mark(p.mark);
      p.here = !!m;
      if (m) Object.assign(p.it.pos, { x: m.at.x, y: m.at.y, z: m.at.z });
      if (m && p.keeps && Math.hypot(m.at.x - pos.x, m.at.z - pos.z) < HEARS) this.ready(p.keeps);
    }
    this.stampAll();
    const { x, z } = this.g.player.pos;
    for (const room of Object.keys(KEEPERS) as Room[]) {
      const m = this.mark(`${room}:keeper`);
      const { look, seed, does } = KEEPERS[room]!;
      const there = !!m && TELLERS[room].at[this.stage].length > 0;
      let body = this.bodies.get(room);
      if (!body && there && townSettled() && Math.hypot(m.at.x - x, m.at.z - z) < NEAR + 14) {
        const h = someone(look, seed);
        body = { root: h.root, anim: new HumanAnim(h) };
        body.anim.loose = 1;
        body.root.name = `keeper-${room}`;
        body.root.visible = false;
        this.g.gfx.scene.add(body.root);
        this.bodies.set(room, body);
      }
      if (!body) continue;
      body.root.userData.there = there;
      if (!there) continue;
      body.root.position.set(m.at.x, m.at.y, m.at.z);
      body.root.rotation.y = m.yaw;
      const act = does[this.stage];
      if (body.root.userData.act !== act) {
        body.root.userData.act = act;
        body.anim.play(act);
      }
    }
  }

  /** Who else is about in a room at this stage: each mark `company:<room>:<act>:<n>` has a person of its own, made once when somebody comes near. */
  private callIn(): void {
    const { x, z } = this.g.player.pos;
    for (const c of this.company) c.there = false;
    if (!townSettled()) return;
    let made = false;
    for (const m of ROOM_MARKS) {
      if (!m.id.startsWith('company:') || Math.hypot(m.at.x - x, m.at.z - z) > NEAR || (m.when && !this.g.world.dresser.now(m.when))) continue;
      let c = this.company.find((o) => o.mark === m);
      if (!c) {
        // (one a look, so that a crowd is not dressed in one frame)
        if (made) continue;
        made = true;
        const n = this.company.length;
        const [, , act] = m.id.split(':') as [string, string, string];
        const h = someone(lookFor(LOOKS[n % LOOKS.length]!), 301 + n * 17, { vary: true });
        c = { mark: m, root: h.root, anim: new HumanAnim(h), there: true };
        c.anim.loose = 1;
        if (act.startsWith('sit')) c.anim.seat = { y: 0.4725, z: 0 };
        h.root.position.set(m.at.x, m.at.y, m.at.z);
        h.root.rotation.y = m.yaw;
        h.root.visible = false;
        c.anim.play(act);
        this.g.gfx.scene.add(h.root);
        this.company.push(c);
      }
      c.there = true;
    }
  }
  private readonly company: { mark: RoomMark; root: THREE.Object3D; anim: HumanAnim; there: boolean }[] = [];

  update(dt: number): void {
    const { g } = this;
    if (!ROOM_MARKS.length) return;
    this.look -= dt;
    if (this.look <= 0) {
      this.look = 0.4;
      this.settle();
      this.callIn();
    }
    const eye = g.gfx.camera.position;
    for (const { root, anim } of this.bodies.values()) {
      const d = Math.hypot(root.position.x - eye.x, root.position.z - eye.z);
      // (not with the lens in their hat)
      root.visible = !!root.userData.there && d < NEAR && !(d < 0.55 && Math.abs(eye.y - root.position.y - 1) < 1.1);
      if (!root.visible) continue;
      const to = g.rpg.gaze(root.position);
      anim.attend = to ? neckTurn(root.rotation.y, Math.atan2(to.x - root.position.x, to.z - root.position.z)) : null;
      anim.update(dt);
      casting(root, d < CAST_INDOORS);
    }
    for (const { root, anim, there } of this.company) {
      const d = Math.hypot(root.position.x - eye.x, root.position.z - eye.z);
      root.visible = there && d < CLOSE && !(d < 0.55 && Math.abs(eye.y - root.position.y - 1) < 1.1);
      if (!root.visible) continue;
      anim.update(dt);
      casting(root, d < CAST_INDOORS);
    }
    if (this.stamps) this.stamps.visible = Math.hypot(this.stamps.geometry.boundingSphere!.center.x - eye.x, this.stamps.geometry.boundingSphere!.center.z - eye.z) < 14;
    this.lasts(dt);
    this.sleeps(dt);
  }

  /** The bath and the bed, going on. */
  private lasts(dt: number): void {
    const { g } = this;
    const { state } = g;
    const soaked = D.lasting(state.save, D.BATH);
    const rested = D.lasting(state.save, D.BED);
    const calm = !g.mobs.inCombat && !state.dead;
    if (soaked > 0 && calm && state.hp < state.maxHp) {
      this.mend += state.maxHp * D.SOAK * dt;
      if (this.mend >= state.maxHp * 0.03) this.mend -= state.heal(Math.floor(this.mend));
    }
    if (rested > 0 && calm) state.stamina = state.maxStamina;
    if (this.was.soaked > 0 && soaked <= 0) g.hud.toast('The warmth of the bath has worn off.');
    if (this.was.rested > 0 && rested <= 0) g.hud.toast('That good night has worn off. Your legs know it.');
    this.was.soaked = soaked;
    this.was.rested = rested;
  }
  private mend = 0;

  private sleeps(dt: number): void {
    if (this.asleep < 0) return;
    const { fx } = this.g.gfx;
    if (this.g.story?.director.scene) {
      this.asleep = -1;
      return;
    }
    this.asleep += dt;
    const [down, up] = [0.5, 0.8];
    const t = this.asleep;
    fx.fade = t < down ? t / down : t < down + this.dark ? 1 : Math.max(0, 1 - (t - down - this.dark) / up);
    if (t >= down + this.dark + up) {
      fx.fade = 0;
      this.asleep = -1;
    }
  }
}
