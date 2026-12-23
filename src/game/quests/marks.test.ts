// A mark is on the thing its words ask for. A stranger spent 87 seconds at a
// hitching post in quest 1, looking for a lift that stood twenty metres off
// behind the station house; the bots never noticed, because they know the
// ground. So: for every step of every quest the mark is within 4 m of the
// thing, and where the thing has a prompt, standing on the mark shows it,
// whichever way the drifter looks. The prompts are the game's own (the lifts,
// the cart, the lariat, the quest posts, built here without a page); the marks
// are the quest log's.
import { beforeAll, describe, expect, it } from 'vitest';
import { POIS } from '../../world/pois';
import { LARIAT_POSTS } from '../../world/lariat';
import { arena, type Arena } from '../arena.node';
import { DUNGEON_SPAWNS } from '../data/dungeon-spawns';
import { raresOf } from '../data/enemies';
import { LOOT } from '../data/loot';
import { getNpc } from '../data/npcs';
import { QUESTS } from '../data/quests';
import { SPAWNS } from '../data/spawns';
import type { ObjectiveDef, QuestDef } from '../defs';
import { DUELS } from '../duel-logic';
import { Interactions, SCRIPT_SPOTS } from '../rpg/logic';
import { boardsAt, markFor } from './marks';
import { QuestLog } from './questlog';
import type { Waypoint } from './types';

const NEAR = 4;
const ALL = [...SPAWNS, ...DUNGEON_SPAWNS];

/** Steps with nothing to point at, and why. */
const NO_MARK: Record<string, string> = {
  'script opening:hand': 'you are on the roof, and the engine is ahead',
  'script train:engine': 'aboard: forward',
  'kill boss_bess': 'aboard: in the cab',
  'collect throttle_key': 'aboard: at your feet',
  'train:captured': 'aboard: the throttle is in the cab',
  'script scene:cord': 'aboard: the cord is in the cab',
  'collect switch_key': 'in the bags since Crowe',
  'collect engineers_spectacles': 'in the bags since Ma Hobb',
  'script queen:driven_off': 'aboard: she comes to you',
  'kill boss_silver_queen': 'aboard: she comes to you',
  'collect brass_cap': 'anywhere on the mesa: that is the job',
};
/** Steps whose mark is the place, and why that is right. */
const PLACE: Record<string, string> = {
  'script scene:ledger': 'it plays wherever the book is picked up',
  'script scene:count': 'the train brings you',
  'script foreman:caught': 'the foreman himself, once he runs (MarkWorld.running)',
  'happening:ended hap_stampede': 'the herd, once it runs (MarkWorld.running)',
  'happening:ended hap_raid': 'the street; then the raiders (MarkWorld.running)',
  'happening:ended hap_dust_storm': 'weather: it is wherever you are on the canyon floor',
};

const name = (o: ObjectiveDef): string => {
  if (o.type === 'event') return [o.event, o.key].filter(Boolean).join(' ');
  if (o.type === 'kill') return `kill ${Array.isArray(o.enemy) ? o.enemy[0] : o.enemy}`;
  if (o.type === 'collect') return `collect ${o.item}`;
  return o.type;
};

/** The prompt a step is done at, by id. */
function promptOf(q: QuestDef, o: ObjectiveDef, dropped: ReadonlySet<string>): RegExp | null {
  if (o.type === 'interact') return new RegExp(`^${o.id}$`);
  if (o.type === 'collect') return dropped.has(o.item) ? null : new RegExp(`^pickup:${q.id}:${o.item}$`);
  if (o.type !== 'event') return null;
  if (o.key === 'zipline') return /^zip:/;
  if (o.event === 'ride:ended') return o.key === 'ore_cart' ? /^cart:ore_line$/ : new RegExp(`^lift:${o.key}:(up|down)$`);
  if (o.key === 'lariat:anchor') return /^lariat:.*:foot$/;
  return null;
}

describe('quest marks', () => {
  let a: Arena;
  let log: QuestLog;
  let interact: Interactions;
  let refresh: () => void;
  const dropped = new Set(LOOT.flatMap((t) => [...t.rolls, ...(t.oneOf ?? [])].map((e) => e.id)));

  beforeAll(async () => {
    a = await arena({ level: 20, gear: ['lariat_reata'] });
    const g = a.g as never as Record<string, unknown> & { rpg: Record<string, unknown> };
    interact = new Interactions();
    log = new QuestLog(a.state);
    g.rpg.interact = interact;
    g.rpg.quests = log;
    const [{ Rides }, { Carts }, { Lariat }, { RpgProps }, { Ziplines }, { Mission }] = await Promise.all([import('../rides'), import('../carts'), import('../lariat'), import('../rpg/props'), import('../zipline'), import('../mission')]);
    const rides = new Rides(g as never);
    g.rides = rides;
    new Carts(g as never);
    new Lariat(g as never);
    new Ziplines(g as never);
    new Mission(g as never);
    const props = new RpgProps(g as never, interact, log, () => {});
    refresh = () => props.refresh();
    parkAt = (id, y) => {
      const l = rides.lift(id);
      if (l) l.park(l.def.stops.findIndex((s) => Math.abs(s - y) < 1));
      rides.update(1 / 60);
    };
  });
  let parkAt: (id: string, y: number) => void = () => {};

  /** The mark the log puts up with a quest at step `i`. */
  const markAt = (q: QuestDef, i: number): Waypoint | undefined => {
    a.state.save.quests = { [q.id]: { state: 'active', objective: i, count: 0 } };
    refresh();
    return log.waypoints().find((w) => w.questId === q.id);
  };

  it('are on the thing the words ask for', () => {
    const off: string[] = [];
    for (const q of QUESTS) {
      q.objectives.forEach((o, i) => {
        const say = (s: string) => off.push(`${q.id}.${i} "${o.text}": ${s}`);
        const w = markAt(q, i);
        if (NO_MARK[name(o)]) return;
        if (!w) return void say('no mark');
        const gap = (x: number, z: number): number => Math.hypot(x - w.x, z - w.z);
        const far = (what: string, d: number) => d > NEAR && say(`${what} is ${d.toFixed(0)} m from the mark`);
        const place = POIS.find((p) => 'where' in o && p.id === o.where);

        const re = promptOf(q, o, dropped);
        if (re) {
          const its = interact.list.filter((x) => re.test(x.id));
          if (!its.length) return void say(`nothing answers to ${re}`);
          return void far(its[0]!.id, Math.min(...its.map((x) => gap(x.pos.x, x.pos.z))));
        }
        switch (o.type) {
          case 'reach':
            return void (w.poi === o.poi || say('not the place it names'));
          case 'talk':
            return void (w.npc === o.npc || say(`not ${o.npc}`));
          case 'interact':
            return;
          case 'collect':
          case 'kill': {
            const kinds = o.type === 'kill' ? [o.enemy].flat() : LOOT.filter((t) => [...t.rolls, ...(t.oneOf ?? [])].some((e) => e.id === o.item)).map((t) => t.id);
            const duel = DUELS.find((d) => kinds.includes(d.enemy));
            if (duel) return void far('who you call out', gap(duel.foe.x, duel.foe.z));
            const all = new Set(kinds.flatMap((k) => [k, ...raresOf(k).map((r) => r.id)]));
            const them = ALL.filter((s) => all.has(s.def) && (o.type !== 'kill' || !o.region || s.id.startsWith(o.region + '.')));
            return void far('the nearest of them', Math.min(...them.map((s) => gap(s.x, s.z))));
          }
          case 'event': {
            if (PLACE[name(o)]) return;
            if (o.event === 'duel:finished') return void far('the one you call out', gap(DUELS.find((d) => d.id === o.key)!.foe.x, DUELS.find((d) => d.id === o.key)!.foe.z));
            if (o.key === 'lariat:post') return void far('a post', Math.min(...LARIAT_POSTS.map((p) => gap(p.x, p.z))));
            if (o.key === 'lariat:unhorse') return void far('a rider', Math.min(...ALL.filter((s) => s.def === 'tin_rider').map((s) => gap(s.x, s.z))));
            const who = o.key === 'scene:rim' ? 'amos_rim' : o.key === 'scene:dollar' ? 'amos_porch' : '';
            if (who) {
              const s = SCRIPT_SPOTS[who]!;
              const p = POIS.find((x) => x.id === s.poi)!;
              return void far('Amos', gap(p.x + s.dx, p.z + s.dz));
            }
            if (o.key === 'scene:knock') return void far('the cage', gap(186, 96));
            if (o.event === 'activity:finished' || o.event === 'train:boarded') return; // the next two tests
            return void say(`${name(o)}: say here what its mark should be on (the mark is ${place ? gap(place.x, place.z).toFixed(0) + ' m from ' + place.id : 'nowhere named'})`);
          }
        }
      });
    }
    expect(off).toEqual([]);
  });

  it('show their prompt to whoever stands on them, whichever way they look', () => {
    const wrong: string[] = [];
    for (const q of QUESTS) {
      q.objectives.forEach((o, i) => {
        const re = promptOf(q, o, dropped);
        if (!re) return;
        const w = markAt(q, i);
        if (!w) return;
        const it0 = interact.list.filter((x) => re.test(x.id)).sort((p, r) => Math.hypot(p.pos.x - w.x, p.pos.z - w.z) - Math.hypot(r.pos.x - w.x, r.pos.z - w.z))[0]!;
        const y = w.y ?? it0.pos.y;
        if (o.type === 'event' && o.key) {
          a.state.setFlag('lift_long_drop', 1);
          a.state.setFlag('lift_consolidated', 1);
          parkAt(o.key, y);
        }
        a.player.teleport(w.x, y + 0.05, w.z, 0);
        a.player.grounded = true;
        for (let k = 0; k < 8; k++) {
          const yaw = (k * Math.PI) / 4;
          const got = interact.pick(w.x, y + 0.05, w.z, Math.sin(yaw), Math.cos(yaw));
          if (!got || !re.test(got.id)) return void wrong.push(`${q.id}.${i} "${o.text}": shows ${got?.label ?? 'nothing'} (${got?.id ?? '-'}) looking ${k * 45}°`);
        }
      });
    }
    expect(wrong).toEqual([]);
  });

  it('a lift lever answers from anywhere on the cage floor', () => {
    for (const x of [-1.1, 0, 1.1])
      for (const z of [-1.1, 0, 1.1]) {
        parkAt('long_drop', 22.6);
        a.player.teleport(258 + x, 22.65, 187 + z, 0);
        const got = interact.pick(258 + x, 22.65, 187 + z, 0, 1);
        expect(got?.id, `at ${x}, ${z}`).toBe('lift:long_drop:up');
      }
  });

  it('nobody a step sends you to is missing from the cast', () => {
    for (const q of QUESTS) for (const o of q.objectives) if (o.type === 'talk') expect(getNpc(o.npc), `${q.id} ${o.npc}`).toBeTruthy();
  });
});

it('a step done on the train points to where it is boarded, for whoever came off it', () => {
  const steps = ['mq08', 'mq13'].flatMap((id) => QUESTS.find((q) => q.id === id)!.objectives.map((o) => [id, o] as const)).filter(([, o]) => boardsAt(o));
  expect(steps.map(([id, o]) => `${id} ${name(o)}`)).toEqual([
    'mq08 script train:engine', 'mq08 kill boss_bess', 'mq08 collect throttle_key', 'mq08 train:captured', 'mq08 script scene:cord',
    'mq13 script queen:driven_off', 'mq13 kill boss_silver_queen',
  ]);
  for (const [id, o] of steps) {
    // (where the train eases through on every lap, or stands and waits)
    const p = POIS.find((x) => x.id === (id === 'mq08' ? 'brasscap_halt' : 'underhalt'))!;
    const m = markFor(o, { ashore: () => true })!;
    expect(Math.hypot(m.x - p.x, m.z - p.z), name(o)).toBeLessThan(25);
    expect(markFor(o, { ashore: () => false }), name(o)).toBeUndefined();
  }
});
