// Can every quest actually be finished with what the world holds today? Not
// "do the ids resolve" (quests.test.ts) but "is there something out there to
// kill, press, ride or hear for every objective": enough spawns where a kill
// is credited, a post or a system for every interact, an emitter for every
// event objective, and a writer for every flag a world system or a spawn
// gate reads.
//
// What is knowingly missing is listed in GAPS with the reason. A gap that
// gets filled must come off the list (the test says so), so the list stays
// the true to-do of what blocks a quest.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadHeightField } from '../../world/heightfield.node';
import { LIFTS } from '../ride-solids';
import { POIS } from '../../world/pois';
import type { QuestDef } from '../defs';
import { DUELS } from '../duel-logic';
import { QUEEN } from '../queen-logic';
import { downGuard } from '../extras/clearance';
import type { SpawnDef } from '../mobs/mobs';
import { EXTRA_ANCHORS, isRecordedScript, parseNpcScript, RegionMap } from '../rpg/logic';
import { CREW } from '../trainfight';
import { ACTIVITIES } from './activities';
import { DUNGEON_SPAWNS } from './dungeon-spawns';
import { getEnemy } from './enemies';
import { HAPPENINGS } from './happenings';
import { QUESTS, questScripts } from './quests';
import { SPAWNS } from './spawns';
import { SCENES } from '../../story/scenes';

// ------------------------------------------------------------------ the known gaps

interface Gap {
  why: string;
  /** Being built in another lane right now: may be filled or not, either is fine. */
  wip?: boolean;
}

/**
 * Objectives nothing in the game can satisfy yet, as `<quest> <what>` (the
 * same text the checks below produce). Main quest first.
 */
const GAPS: Readonly<Record<string, Gap>> = {
};

/** Recorded world scripts the quests fire that no system reads back yet. */
const UNREAD_SCRIPTS: Readonly<Record<string, string>> = {};

// ------------------------------------------------------------------ the world, read as data and as source

const SRC = fileURLToPath(new URL('../../', import.meta.url));

/** Every non-test source file (the quest catalogue itself excluded: it is what is being checked). */
const SOURCES: { path: string; text: string }[] = (() => {
  const out: { path: string; text: string }[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (p.endsWith('.ts') && !p.endsWith('.test.ts') && !p.endsWith('/data/quests.ts')) out.push({ path: relative(SRC, p), text: readFileSync(p, 'utf8') });
    }
  };
  walk(SRC);
  return out;
})();

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const emitters = (event: string) => SOURCES.filter((f) => new RegExp(`emit\\(\\s*'${esc(event)}'`).test(f.text));
const hasLiteral = (text: string, s: string) => text.includes(`'${s}'`) || text.includes(`"${s}"`) || text.includes(`\`${s}\``);

/** `const NAME = 'value'` in one file. */
function consts(text: string): Map<string, string> {
  return new Map([...text.matchAll(/const ([A-Z_][A-Z0-9_]*)\s*=\s*'([^']+)'/g)].map((m) => [m[1]!, m[2]!]));
}

const hf = loadHeightField();
const regions = hf ? RegionMap.fromPois(POIS, EXTRA_ANCHORS, (x, z) => hf.heightAt(x, z)) : null;
const POI_REGION = new Map(POIS.map((p) => [p.id, p.region]));

/** Where an enemy can come from: placed spawns (with the region they resolve to), the train crew, the duellists, the Queen's hunt. */
interface Source {
  def: string;
  region: string | null;
  spawn?: SpawnDef;
}
const SOURCES_OF_ENEMIES: Source[] = [
  ...[...SPAWNS, ...DUNGEON_SPAWNS].map((s) => ({
    def: s.def,
    region: regions ? regions.at({ x: s.x, y: s.y ?? hf!.heightAt(s.x, s.z), z: s.z }) : null,
    spawn: s,
  })),
  ...CREW.map((c) => ({ def: c.def, region: null })),
  ...DUELS.map((d) => ({ def: d.enemy, region: null })),
  // the Silver Queen comes up beside the train (game/queen.ts)
  { def: QUEEN, region: null },
];

const list = (e: string | string[]) => (Array.isArray(e) ? e : [e]);
const named = (id: string) => !!(getEnemy(id)?.boss || getEnemy(id)?.elite);
const scriptKeys = questScripts;

// ------------------------------------------------------------------ flags: who writes them

/** Every flag something sets: quest `flag:`, recorded quest scripts, setFlag in the code, scripts the code emits. */
const WRITTEN: ReadonlySet<string> = (() => {
  const out = new Set<string>();
  for (const q of QUESTS) {
    for (const k of scriptKeys(q)) {
      if (k.startsWith('flag:')) out.add(k.slice(5).split('=')[0]!);
      else if (isRecordedScript(k)) out.add(`script:${k}`);
    }
  }
  for (const f of SOURCES) {
    const c = consts(f.text);
    for (const m of f.text.matchAll(/setFlag\(\s*'([^']+)'/g)) out.add(m[1]!);
    for (const m of f.text.matchAll(/setFlag\(\s*([A-Z_][A-Z0-9_]*)\s*,/g)) if (c.has(m[1]!)) out.add(c.get(m[1]!)!);
    if (!/emit\(\s*'script'/.test(f.text)) continue;
    for (const m of f.text.matchAll(/emit\(\s*'script',\s*\{\s*key:\s*'([^']+)'/g)) if (isRecordedScript(m[1]!)) out.add(`script:${m[1]!}`);
    for (const m of f.text.matchAll(/emit\(\s*'script',\s*\{\s*key:\s*([A-Z_][A-Z0-9_]*)/g)) {
      const v = c.get(m[1]!);
      if (v && isRecordedScript(v)) out.add(`script:${v}`);
    }
  }
  // the railway's guards: what killing each of them writes (extras/railway.ts calls it on a kill)
  const killed: Record<string, number> = {};
  for (const s of SPAWNS) downGuard(killed, s.id);
  for (const k of Object.keys(killed)) out.add(k);
  return out;
})();

/** Flags a world system reads with a fixed key: literal getFlag('…'), getFlag(CONST) and getFlag(`script:${CONST}`). */
const READ: readonly { flag: string; by: string }[] = (() => {
  const out: { flag: string; by: string }[] = [];
  for (const f of SOURCES) {
    const c = consts(f.text);
    for (const m of f.text.matchAll(/getFlag\(\s*'([^']+)'\s*\)/g)) out.push({ flag: m[1]!, by: f.path });
    for (const m of f.text.matchAll(/getFlag\(\s*([A-Z_][A-Z0-9_]*)\s*\)/g)) if (c.has(m[1]!)) out.push({ flag: c.get(m[1]!)!, by: f.path });
    for (const m of f.text.matchAll(/getFlag\(\s*`script:\$\{([A-Z_][A-Z0-9_]*)\}`\s*\)/g)) if (c.has(m[1]!)) out.push({ flag: `script:${c.get(m[1]!)!}`, by: f.path });
  }
  // the chained cage (rides.ts `lock`)
  for (const m of SOURCES.find((f) => f.path.endsWith('game/rides.ts'))!.text.matchAll(/lock:[^,\n]*'([a-z_]+)'/g)) out.push({ flag: m[1]!, by: 'game/rides.ts lock' });
  return out;
})();

// ------------------------------------------------------------------ what each objective is missing

/** `<quest> <what>` for every objective nothing in the world satisfies. */
function problems(): Map<string, string> {
  const out = new Map<string, string>();
  const gameText = SOURCES.find((f) => f.path.endsWith('game/game.ts'))!.text;
  const propsText = SOURCES.find((f) => f.path.endsWith('rpg/props.ts'))!.text;  const postsText = SOURCES.find((f) => f.path.endsWith('rpg/posts.ts'))!.text;
  const postsBlock = /const QUEST_POSTS[^{]*\{([\s\S]*?)\n\};/.exec(postsText)?.[1] ?? '';
  const posts = new Set([...postsBlock.matchAll(/^\s+([a-z0-9_]+):/gm)].map((m) => m[1]!));
  const built = new Set([.../const BUILT = new Set\(\[([^\]]*)\]/.exec(propsText)?.[1]?.matchAll(/'([^']+)'/g) ?? []].map((m) => m[1]!));

  for (const q of QUESTS) {
    for (const o of q.objectives) {
      const add = (what: string, why: string) => out.set(`${q.id} ${what}`, why);
      switch (o.type) {
        case 'kill': {
          const ids = list(o.enemy);
          const from = SOURCES_OF_ENEMIES.filter((s) => ids.includes(s.def));
          if (ids.some(named)) {
            if (from.length !== 1) add(`kill ${ids[0]}`, `${from.length} spawns of a named target (want exactly 1)`);
          } else if (o.region) {
            if (!regions) break;
            const there = from.filter((s) => s.region === o.region).length;
            if (there < o.count) add(`kill ${ids[0]}`, `${there} placed in ${o.region}, wants ${o.count}`);
          } else if (from.length < o.count) add(`kill ${ids[0]}`, `${from.length} placed anywhere, wants ${o.count}`);
          break;
        }
        case 'interact': {
          if (posts.has(o.id)) break;
          const system = built.has(o.id) && SOURCES.some((f) => !f.path.endsWith('rpg/props.ts') && emitters('interact').includes(f) && hasLiteral(f.text, o.id));
          if (!system) add(`interact ${o.id}`, 'no placed post (rpg/posts.ts QUEST_POSTS) and no system emits it');
          break;
        }
        case 'event': {
          const ems = emitters(o.event);
          if (!ems.length) {
            add(`${o.event}${o.key ? ` ${o.key}` : ''}`, `nothing emits ${o.event}`);
            break;
          }
          if (o.key === undefined) break;
          const key = o.key;
          let ok: boolean;
          if (o.event === 'activity:finished') {
            const a = ACTIVITIES.find((x) => x.id === key);
            ok = !!a && (!a.needs || new RegExp(`^\\s+${a.needs}[!?]?:`, 'm').test(gameText));
          } else if (o.event === 'duel:finished') ok = DUELS.some((d) => d.id === key);
          else if (o.event === 'happening:ended') ok = HAPPENINGS.some((h) => h.id === key);
          else if (o.event === 'ride:ended') ok = LIFTS.some((l) => l.id === key) || ems.some((f) => hasLiteral(f.text, key));
          // a scene: written (story/scenes.ts) and played by name (story/story.ts commits `scene:<id>` when it is over)
          else if (key.startsWith('scene:')) {
            const id = key.slice(6);
            ok = SCENES.some((x) => x.id === id) && SOURCES.some((f) => f.path.startsWith('story/') && new RegExp(`this\\.(?:play|fadeTo)\\('${esc(id)}'(?:\\)|,)`).test(f.text));
          }
          // a boss brain sends its scripts through the mob: m.script('key') (mobs/mobs.ts emits it)
          else ok = ems.some((f) => hasLiteral(f.text, key)) || (o.event === 'script' && SOURCES.some((f) => new RegExp(`\\.script\\(\\s*'${esc(key)}'`).test(f.text)));
          if (!ok) add(`${o.event} ${key}`, `nothing emits ${o.event} with ${key}`);
          break;
        }
        default:
          break;
      }
    }
  }
  return out;
}

// ------------------------------------------------------------------ the checks

describe('quests can be completed', () => {
  const found = problems();

  it('has something in the world for every objective, apart from the known gaps', () => {
    const unknown = [...found].filter(([k]) => !(k in GAPS)).map(([k, why]) => `${k}: ${why}`);
    expect(unknown).toEqual([]);
  });

  it('lists only gaps that are still gaps (take a filled one off GAPS)', () => {
    const filled = Object.entries(GAPS).filter(([k, g]) => !g.wip && !found.has(k)).map(([k]) => k);
    expect(filled).toEqual([]);
  });

  it.skipIf(!regions)('points each regional kill at a place inside that region', () => {
    const bad: string[] = [];
    for (const q of QUESTS) {
      for (const o of q.objectives) {
        if (o.type === 'kill' && o.region && o.where && POI_REGION.get(o.where) !== o.region) bad.push(`${q.id}: ${o.where} is in ${POI_REGION.get(o.where)}, the kill counts in ${o.region}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('gates every placed boss on a flag the quest that kills it sets on completion', () => {
    const bosses = [...SPAWNS, ...DUNGEON_SPAWNS].filter((s) => getEnemy(s.def)?.boss);
    // the story's four and Old Thunder (a side quest's)
    expect(bosses.map((s) => s.def).sort()).toEqual(['boss_crowe', 'boss_deacon', 'boss_ma_hobb', 'boss_old_thunder']);
    for (const s of bosses) {
      expect(s.respawn, `${s.id} never comes back`).toBe(0);
      expect(s.unlessFlag, `${s.id} has a gate`).toMatch(/^script:/);
      const key = s.unlessFlag!.slice('script:'.length);
      expect(isRecordedScript(key), `${key} is stored as a flag`).toBe(true);
      // exactly one quest, main or side, sends you to kill it, and that quest closes the gate behind it
      const kills = QUESTS.filter((q) => q.objectives.some((o) => o.type === 'kill' && list(o.enemy).includes(s.def)));
      const killer = kills.filter((q) => q.kind === 'main' || q.kind === 'side');
      expect(killer.map((q) => q.id), `${s.def} is killed by one main or side quest`).toHaveLength(1);
      expect(killer[0]!.onComplete ?? [], `${killer[0]!.id} sets ${key} when done`).toContain(key);
      // a bounty on it is taken with that quest, so the one kill pays both
      for (const b of kills.filter((q) => q.kind === 'bounty')) expect(scriptKeys(killer[0]!), `${b.id} comes with ${killer[0]!.id}`).toContain(`accept:${b.id}`);
      // and it is out there while that quest can be taken: no ifFlag, or one set by a quest the killer requires
      if (s.ifFlag) {
        const opener = s.ifFlag.slice('script:'.length);
        const before = QUESTS.filter((q) => (q.onComplete ?? []).includes(opener)).map((q) => q.id);
        expect(before.some((id) => killer[0]!.requires.includes(id)), `${s.id} is up (${s.ifFlag}) once ${killer[0]!.id} can be taken`).toBe(true);
      }
    }
  });

  it('only gates spawns on flags something writes', () => {
    const bad: string[] = [];
    for (const s of [...SPAWNS, ...DUNGEON_SPAWNS]) {
      for (const f of [s.ifFlag, s.unlessFlag]) if (f && !WRITTEN.has(f)) bad.push(`${s.id}: ${f}`);
    }
    expect(bad).toEqual([]);
  });

  it('only has world systems read flags something writes', () => {
    expect(READ.length).toBeGreaterThan(5);
    const bad = READ.filter((r) => !WRITTEN.has(r.flag)).map((r) => `${r.by} reads ${r.flag}`);
    expect(bad).toEqual([]);
  });

  it('opens every duel from a quest, and reads it back with the script: prefix', () => {
    const duels = SOURCES.find((f) => f.path.endsWith('game/duels.ts'))!.text;
    expect(duels).toContain('getFlag(`script:duel:open:');
    for (const d of DUELS) expect(QUESTS.some((q) => scriptKeys(q).includes(`duel:open:${d.id}`)), d.id).toBe(true);
  });

  it('acts on every quest script key: engine ops, NPC moves, or recorded scripts something reads', () => {
    const duels = SOURCES.find((f) => f.path.endsWith('game/duels.ts'))!.text;
    const happenings = SOURCES.find((f) => f.path.endsWith('extras/happenings.ts'))!.text;
    const gates = new Set([...SPAWNS, ...DUNGEON_SPAWNS].flatMap((s) => [s.ifFlag, s.unlessFlag]).filter(Boolean));
    const awaited = (id: string) => QUESTS.some((x) => x.objectives.some((o) => o.type === 'event' && o.event === 'happening:ended' && o.key === id));
    const bad: string[] = [];
    const unread = new Set<string>();
    for (const q of QUESTS) {
      for (const k of scriptKeys(q)) {
        const op = k.slice(0, k.indexOf(':'));
        if (['give', 'take', 'flag', 'accept'].includes(op) || parseNpcScript(k)) continue;
        if (!isRecordedScript(k)) {
          bad.push(`${q.id} ${k}: neither an engine op nor a recorded script`);
          continue;
        }
        // read back by a fixed key or a spawn gate; duels by their prefix; a happening by the quest
        // objective that waits on it (extras/happenings.ts queues those) or by name in the happenings
        const flag = `script:${k}`;
        const hap = k.startsWith('happening:') ? k.slice('happening:'.length) : null;
        const read =
          READ.some((r) => r.flag === flag) ||
          gates.has(flag) ||
          // or heard as it is fired: a system listening on the bus for that key
          SOURCES.some((f) => /on\(\s*'script'/.test(f.text) && hasLiteral(f.text, k)) ||
          (k.startsWith('duel:open:') && duels.includes('`script:duel:open:${')) ||
          (hap !== null && HAPPENINGS.some((h) => h.id === hap) && (awaited(hap) || hasLiteral(happenings, hap)));
        if (!read) unread.add(k);
      }
    }
    expect(bad).toEqual([]);
    expect([...unread].sort()).toEqual(Object.keys(UNREAD_SCRIPTS).sort());
  });
});
