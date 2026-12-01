// Standalone harness for the menu panels (panels-test.html). Mounts the HUD
// with a believable mid-game rider and a stub quest log, then opens panels
// from URL params:
//
//   ?panel=bags|character|quests|map|pause|shop|dialogue
//   &layout=portrait|landscape|desktop   force the #ui layout class
//   &sel=<key>        bag index | slot | quest id | stock id | poi id | settings|controls
//   &sel=<key>        ... | pastimes|finds|bounties|trophies|places (records) | a pin id (map)
//   &tab=<tab>        active|available|done (journal) · buy|sell (shop) · gear|records (rider)
//   &zoom=<n>         map: zoom in n times after opening
//   &shop=<shopId>    which store (default shop_gunsmith)
//   &dlg=line|reward|offer   step the conversation to that card
//   &safe=1           fake iPhone safe-area insets
//   &bar=1            show the harness toolbar even with ?panel

import * as THREE from 'three';
import './hud.css';
import { bus } from '../core/events';
import type { SaveData } from '../game/defs';
import type { Game } from '../game/game';
import type { Conversation, IQuestLog, QuestMarker, QuestState, QuestView, Waypoint } from '../game/quests/types';
import { newGame, PlayerState } from '../game/rules/player-state';
import { input } from '../input';
import { POIS } from '../world/pois';
import { Hud, type HudLayout } from './hud';
import { Panels, type PanelName } from './panels';

const P = new URLSearchParams(location.search);

// ------------------------------------------------------------------ height field

async function loadHeights(): Promise<(x: number, z: number) => number> {
  try {
    const m = await (await fetch('/world/manifest.json')).json();
    const buf = await (await fetch('/world/height.bin')).arrayBuffer();
    const H = new Float32Array(buf);
    const h = m.height as { nx: number; nz: number; cell: number; x0: number; z0: number };
    if (H.length < h.nx * h.nz) throw new Error('short height map');
    return (x, z) => {
      const fx = Math.min(h.nx - 1.001, Math.max(0, (x - h.x0) / h.cell));
      const fz = Math.min(h.nz - 1.001, Math.max(0, (z - h.z0) / h.cell));
      const ix = Math.floor(fx);
      const iz = Math.floor(fz);
      const tx = fx - ix;
      const tz = fz - iz;
      const a = H[iz * h.nx + ix]!;
      const b = H[iz * h.nx + ix + 1]!;
      const c = H[(iz + 1) * h.nx + ix]!;
      const d = H[(iz + 1) * h.nx + ix + 1]!;
      return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz;
    };
  } catch (e) {
    console.warn('[harness] no baked heights, using a fake canyon', e);
    // an X of canyons through four mesas, a river in the bottom
    return (x, z) => {
      const d1 = Math.abs(z - 120 - (x - 0) * 0.42) / 1.1;
      const d2 = Math.abs(z - 330 + (x - 300) * 0.5) / 1.1;
      const d = Math.min(d1, d2);
      if (d < 6) return 7;
      if (d < 40) return 18;
      if (d < 70) return 18 + ((d - 40) / 30) * 105;
      if (d < 80) return 123;
      return Math.min(250, 123 + (d - 80) * 9) + Math.sin(x * 0.05) * Math.cos(z * 0.04) * 8;
    };
  }
}

// ------------------------------------------------------------------ a level 9 rider

function midGameSave(): SaveData {
  const s = newGame();
  s.level = 9;
  s.xp = 1240;
  s.money = 412;
  s.playSeconds = 4 * 3600 + 12 * 60;
  s.flags.bag_slots = 4;
  s.pos = [214, 123, 268];
  s.equipped = {
    melee: 'sabre_dragoon',
    ranged: 'rev_peacemaker',
    ranged2: 'lever_saddle_carbine',
    thrown: 'dyn_blasting',
    tool: null,
    hat: 'hat_campaign',
    coat: 'coat_shell_jacket',
    boots: 'boots_stovepipe',
    charm: 'charm_rattle',
  };
  const b = (id: string, count = 1) => ({ id, count });
  s.bags = [
    b('rev_psalm_and_verse'),
    b('lever_tin_repeater'),
    b('coach_messenger'),
    b('knife_skinner'),
    b('hat_riverboat'),
    b('coat_tin_cuirass'),
    b('boots_jinglebob'),
    b('charm_bell_clapper'),
    b('tonic', 6),
    b('tonic_small', 4),
    b('whiskey', 3),
    b('jerky', 12),
    b('coffee', 2),
    b('oil_vigor', 2),
    b('dynamite_stick', 9),
    b('coyote_pelt', 7),
    b('rattler_skin', 3),
    b('tin_scrap', 23),
    b('silver_nugget', 2),
    b('pocket_watch'),
    b('mission_key'),
    b('saddlebag_strap'),
  ];
  s.discovered = [
    'north_trailhead', 'brasscap', 'sheriff_office', 'bounty_board', 'saloon', 'gunsmith', 'general_store', 'stable',
    'telegraph_office', 'doc_office', 'gallery', 'depot', 'cliff_lift_top', 'pruitt_homestead', 'telegraph_hill',
    'needles', 'longrope_north', 'lazy_k', 'race_start', 'anvil_butte', 'east_trailhead', 'boot_hill', 'mission_gate',
    'mission', 'west_trailhead', 'draw_bridge', 'draw_mouth', 'brasscap_halt', 'perdition', 'gallows', 'widow',
  ];
  // the record book of a rider that far in
  s.bests = { act_gallery: 410, act_bottles: 5.2, act_rim_run: 26.4, act_dynamite: 190, act_horse_race: 71.8, act_duel_dandy_jim: 0.31 };
  s.collected = [
    'brass_cap_01', 'brass_cap_02', 'brass_cap_04', 'brass_cap_05', 'brass_cap_08', 'brass_cap_12', 'brass_cap_15',
    'novel_01', 'novel_02', 'novel_03', 'novel_05', 'novel_08',
    'bone_01', 'bone_02', 'vista_01', 'vista_02', 'vista_03', 'epitaph_01', 'epitaph_02', 'epitaph_03',
  ];
  Object.assign(s.flags, {
    'seen:brasscap': 1, 'seen:north_mesa': 1, 'seen:east_mesa': 1, 'seen:west_mesa': 1, 'seen:canyon_floor': 1,
    'hap_done:hap_raid': 1, 'hap_done:hap_stampede': 1, 'hap_done:hap_mail_sacks': 1,
    'rec:kills': 318, 'rec:deaths': 7, 'rec:earned': 2140,
    'rec:k:elite_old_scratch': 2, 'rec:k:elite_grandfather_rattler': 1, 'rec:k:elite_three_finger_hale': 1,
    'rec:k:elite_dandy_jim': 1, 'rec:k:boss_deacon': 1, 'rec:k:elite_lariat_lou': 3,
  });
  for (const id of ['mq01', 'mq02', 'mq03', 'mq04', 'bounty_dandy_jim', 'bounty_deacon']) s.quests[id] = { state: 'done', objective: 0, count: 0 };
  s.quests.bounty_coyote_kate = { state: 'active', objective: 0, count: 0 };
  return s;
}

// ------------------------------------------------------------------ stub quest log

type QIn = Pick<QuestView, 'id' | 'name' | 'kind' | 'level' | 'state' | 'summary'> & Partial<QuestView>;

function qv(o: QIn): QuestView {
  return {
    giver: 'larkin',
    turnIn: 'larkin',
    objectives: [],
    current: 0,
    rewards: { xp: 0, money: 0, items: [], choice: [] },
    ...o,
  };
}

const ob = (text: string, done: boolean, count?: number, need?: number) => ({ text, done, count, need });

class StubQuests implements IQuestLog {
  revision = 1;
  private q = new Map<string, QuestView>();

  constructor() {
    const all: QuestView[] = [
      qv({
        id: 'mq06', name: 'The Long Drop', kind: 'main', level: 8, state: 'active', giver: 'larkin', turnIn: 'jubal',
        summary: 'Ride the cliff lift down to Brasscap Halt, find Old Jubal in Perdition and learn what is stirring the dust wyrms.',
        objectives: [ob('Ride the Long Drop to Brasscap Halt', true), ob('Find Old Jubal in Perdition', true), ob('Hunt dust wyrms in the Sorrow', false, 3, 5), ob('Bring the wyrm spoor to Old Jubal', false)],
        current: 2,
        rewards: { xp: 1450, money: 60, items: [{ id: 'tonic', count: 2 }], choice: ['knife_toothpick', 'charm_st_christopher'] },
      }),
      qv({
        id: 'sq_pelts', name: 'Pelts for the Mercantile', kind: 'side', level: 7, state: 'active', giver: 'odalys', turnIn: 'odalys',
        summary: 'Odalys Quint pays cash for coyote pelts, no questions asked. The canyon has plenty.',
        objectives: [ob('Skin coyotes on the Stage Road', false, 7, 8), ob('Bring the pelts to Odalys Quint', false)],
        rewards: { xp: 420, money: 35, items: [], choice: [] },
      }),
      qv({
        id: 'b_pete', name: 'Wanted: Rattlesnake Pete', kind: 'bounty', level: 9, state: 'active', giver: 'board', turnIn: 'larkin',
        summary: 'Fifty dollars for the man who poisoned the Lazy K well. Alive is preferred. Dead is accepted.',
        objectives: [ob('Track Pete to Rattlesnake Gulch', true), ob('Bring down Rattlesnake Pete', false), ob("Bring Pete's badge to Sheriff Larkin", false)],
        current: 1,
        rewards: { xp: 900, money: 120, items: [], choice: [] },
      }),
      qv({
        id: 'sq_wire', name: 'Dead Wire', kind: 'side', level: 6, state: 'ready', giver: 'wicks', turnIn: 'wicks',
        summary: 'Someone keeps cutting the telegraph line to the Halt. Emmett Wicks wants it spliced, and wants to know who.',
        objectives: [ob('Splice the cut telegraph line', true, 3, 3)],
        current: 1,
        rewards: { xp: 380, money: 25, items: [{ id: 'tonic', count: 3 }], choice: [] },
      }),
      qv({
        id: 'sq_spoor', name: 'Spoor Samples', kind: 'side', level: 8, state: 'ready', giver: 'jubal', turnIn: 'jubal',
        summary: 'Old Jubal reads wyrm spoor like a newspaper. Bring him three lumps and he will tell you what they say.',
        objectives: [ob('Gather wyrm spoor in the Sorrow', true, 3, 3)],
        current: 1,
        rewards: { xp: 600, money: 45, items: [], choice: ['knife_toothpick', 'charm_st_christopher'] },
      }),
      qv({
        id: 'sq_bell', name: 'The Bell Tolls Twice', kind: 'side', level: 9, state: 'available', giver: 'ignacio', turnIn: 'ignacio',
        summary: 'Brother Ignacio hears the mission bell at night. It has no clapper.',
        objectives: [ob('Climb the bell tower at night', false), ob('Find who rings the bell', false)],
        rewards: { xp: 820, money: 40, items: [], choice: [] },
      }),
      qv({
        id: 'sq_sorrow', name: 'Spoor and Sorrow', kind: 'side', level: 10, state: 'available', giver: 'jubal', turnIn: 'jubal',
        summary: 'The wyrms are moving upriver, toward the Halt. Jubal wants to know why before the section crew finds out the hard way.',
        objectives: [ob('Plant spoor bait at the Widow’s Needle', false), ob('Watch from the rocks until dark', false), ob('Kill the wyrm that takes the bait', false, 0, 1)],
        rewards: { xp: 1100, money: 70, items: [{ id: 'dynamite_stick', count: 5 }], choice: [] },
      }),
      qv({
        id: 'sq_powder', name: 'Dry Powder', kind: 'side', level: 8, state: 'available', giver: 'fitch', turnIn: 'fitch',
        summary: 'Fitch is out of blasting powder and the Consolidated is not selling.',
        objectives: [ob('Fetch a keg from the Pump House', false)],
        rewards: { xp: 500, money: 30, items: [], choice: [] },
      }),
      qv({
        id: 'sq_rails', name: 'Night Freight', kind: 'side', level: 13, state: 'available', giver: 'sato', turnIn: 'sato',
        summary: 'Something rides the night freight that is not on the manifest.',
        objectives: [ob('Ride the night freight', false)],
        rewards: { xp: 1500, money: 90, items: [], choice: [] },
      }),
      qv({
        id: 'b_ghost', name: 'Bounty: The Grey Ghost', kind: 'bounty', level: 11, state: 'available', giver: 'board', turnIn: 'larkin',
        summary: 'A cougar the size of a pony has taken six calves from the Lazy K. Kessler pays double for the hide.',
        objectives: [ob('Find the Grey Ghost on the East Mesa', false), ob('Kill the Grey Ghost', false)],
        rewards: { xp: 1300, money: 150, items: [], choice: [] },
      }),
      ...(
        [
          ['mq01', 'End of the Line', 'main', 1],
          ['mq02', 'A Dollar a Day', 'main', 2],
          ['mq03', 'The Lazy K', 'main', 4],
          ['mq04', 'Sundown on Main Street', 'main', 5],
          ['mq05', 'The Brass Bell', 'main', 6],
          ['act_bottles', "Bottles on Pruitt's Fence", 'activity', 2],
          ['sq_coyote', 'Coyote Trouble', 'side', 3],
        ] as const
      ).map(([id, name, kind, level]) =>
        qv({ id, name, kind, level, state: 'done', summary: 'Done and dusted.', objectives: [ob('Finished', true)], current: 1, rewards: { xp: 200 * level, money: 10 * level, items: [], choice: [] } }),
      ),
    ];
    for (const q of all) this.q.set(q.id, q);
  }

  view(id: string) {
    return this.q.get(id);
  }
  list(state: QuestState) {
    return [...this.q.values()].filter((q) => q.state === state).sort((a, b) => (a.kind === 'main' ? -1 : 0) - (b.kind === 'main' ? -1 : 0) || a.level - b.level);
  }
  tracked() {
    return this.list('active').slice(0, 3);
  }
  marker(npc: string): QuestMarker {
    const all = [...this.q.values()];
    if (all.some((q) => q.state === 'ready' && q.turnIn === npc)) return 'ready';
    const offers = all.filter((q) => q.state === 'available' && q.giver === npc);
    if (offers.some((q) => q.level <= state.level)) return 'available';
    return offers.length ? 'low' : 'none';
  }
  talk(npc: string): Conversation {
    return {
      npc,
      lines: [
        { who: 'jubal', text: 'Well now. You came back with your hide on, which is more than most can say this side of the Sorrow.' },
        { who: 'player', text: "Found your spoor. Three wyrms won't be bothering the Halt again." },
        { who: 'jubal', text: "Three! Then the Queen's stirring, sure as sunrise. Sit. Drink. And listen close, because I'll only say this sober once." },
      ],
      turnIns: [this.q.get('sq_spoor')!],
      offers: [this.q.get('sq_sorrow')!],
      shop: 'shop_jubal',
    };
  }
  accept(id: string) {
    const q = this.q.get(id);
    if (!q || q.state !== 'available') return false;
    q.state = 'active';
    this.revision++;
    bus.emit('quest:accepted', { questId: id });
    return true;
  }
  turnIn(id: string, choice?: string) {
    const q = this.q.get(id);
    if (!q || q.state !== 'ready') return false;
    q.state = 'done';
    state.gainXp(q.rewards.xp);
    state.addMoney(q.rewards.money);
    for (const i of q.rewards.items) state.giveItem(i.id, i.count);
    if (choice) state.giveItem(choice, 1);
    this.revision++;
    return true;
  }
  abandon(id: string) {
    const q = this.q.get(id);
    if (!q || q.kind === 'main' || (q.state !== 'active' && q.state !== 'ready')) return false;
    q.state = 'available';
    this.revision++;
    return true;
  }
  waypoints(): Waypoint[] {
    return [
      { questId: 'mq06', label: 'Hunt dust wyrms', x: 246, z: 250 },
      { questId: 'sq_pelts', label: 'Coyote pelts', x: 262, z: 30 },
      { questId: 'b_pete', label: 'Rattlesnake Pete', x: 356, z: 332, poi: 'gulch_mouth' },
    ];
  }
  board() {
    return this.list('available').filter((q) => q.giver === 'board');
  }
  update() {}
}

// ------------------------------------------------------------------ boot

const state = new PlayerState(midGameSave());
state.save.hp = Math.round(state.maxHp * 0.84);
const quests = new StubQuests();
const player = { pos: { x: 214, y: 123, z: 268 }, yaw: 2.3 };

const root = document.getElementById('ui')!;
const hud = new Hud(root);
root.querySelector('.boot')?.remove();
hud.bind({ cam: { fpTarget: 0 }, player: { stamina: 2.4 }, state, gfx: { camera: new THREE.PerspectiveCamera() } } as unknown as Game);

const forced = P.get('layout') as HudLayout | null;
function applyLayout(): void {
  if (forced) {
    root.classList.remove('portrait', 'landscape', 'desktop');
    root.classList.add(forced);
    hud.layoutKind = forced;
  } else hud.layout();
  if (P.get('safe') === '1') {
    const land = root.classList.contains('landscape');
    root.style.setProperty('--st', land ? '0px' : '59px');
    root.style.setProperty('--sb', land ? '21px' : '34px');
    root.style.setProperty('--sl', land ? '59px' : '0px');
    root.style.setProperty('--sr', land ? '59px' : '0px');
  }
}
applyLayout();
addEventListener('resize', applyLayout);

const heightAt = await loadHeights();
const panels = new Panels({
  root: hud.panels,
  state,
  quests,
  terrain: { heightAt },
  player,
  onOpenChange: (open) => console.debug('[harness] panels open:', open),
  travel: (id) => {
    const p = POIS.find((x) => x.id === id)!;
    player.pos.x = p.x;
    player.pos.z = p.z + 4;
    bus.emit('toast', { text: `Rode to ${p.name}`, kind: 'info' });
  },
  play: (sfx) => console.debug('[harness] sfx', sfx),
  onVolume: (m, mu, s) => console.debug('[harness] volume', m, mu, s),
});
(window as unknown as Record<string, unknown>).panels = panels;
(window as unknown as Record<string, unknown>).state = state;
(window as unknown as Record<string, unknown>).quests = quests;

// ------------------------------------------------------------------ open from params

function talk(): void {
  panels.openDialogue(quests.talk('jubal'), () => console.debug('[harness] dialogue done'));
}

function openFromParams(): void {
  const panel = P.get('panel');
  if (!panel) return;
  if (panel === 'shop') panels.openShop(P.get('shop') ?? 'shop_gunsmith', P.get('npc') ?? 'fitch');
  else if (panel === 'dialogue' || panel === 'talk') {
    talk();
    const want = P.get('dlg');
    const dlg = hud.panels.querySelector('.pn-dlg') as HTMLElement;
    for (let i = 0; want && want !== 'line' && i < 20 && !dlg.classList.contains(want); i++) {
      if (dlg.classList.contains('reward')) {
        (dlg.querySelector('[data-act="choose"]') as HTMLElement | null)?.click();
        (dlg.querySelector('[data-act="collect"]') as HTMLElement | null)?.click();
      } else dlg.click();
    }
    return;
  } else panels.open(panel as PanelName);
  const tab = P.get('tab');
  if (tab) panels.setTab(tab);
  const sel = P.get('sel');
  if (sel) panels.select(sel);
  const zoom = Number(P.get('zoom') ?? 0);
  if (zoom) setTimeout(() => {
    for (let i = 0; i < Math.abs(zoom); i++) (hud.panels.querySelector(`[data-act="${zoom > 0 ? 'zin' : 'zout'}"]`) as HTMLElement | null)?.click();
  }, 400);
}
openFromParams();

// ------------------------------------------------------------------ toolbar

if (!P.get('panel') || P.get('bar') === '1') {
  const bar = document.createElement('div');
  bar.className = 'hx';
  const add = (label: string, fn: () => void) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.addEventListener('click', fn);
    bar.append(b);
  };
  for (const p of ['map', 'quests', 'bags', 'character', 'pause'] as const) add(p, () => panels.open(p));
  add('shop', () => panels.openShop('shop_gunsmith', 'fitch'));
  add('general', () => panels.openShop('shop_general', 'odalys'));
  add('talk', talk);
  add('+loot', () => state.giveItem(['tonic', 'coyote_pelt', 'hat_vaquero', 'knife_toothpick', 'silver_nugget'][Math.floor(Math.random() * 5)]!, 1));
  add('+$100', () => state.addMoney(100));
  add('+xp', () => state.gainXp(600));
  document.body.append(bar);
}

// ------------------------------------------------------------------ frame loop

// tools/look.sh and tools/play.sh wait for `__bc.game.frames` before they shoot
const clock = { frames: 0 };
(window as unknown as Record<string, unknown>).__bc = { game: clock, bus, input };

const mini = hud.miniCanvas.getContext('2d')!;
let last = performance.now();
function frame(t: number): void {
  clock.frames++;
  const dt = Math.min(0.1, (t - last) / 1000);
  last = t;
  input.beginFrame(dt);
  panels.update(dt);
  state.update(dt);
  hud.update(dt);
  panels.drawMinimap(mini, hud.miniCanvas.width);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
