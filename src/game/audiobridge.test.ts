import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SFX_NAMES } from '../audio/types';
import { packInfo } from '../audio/bank';
import { CUES, decideMusic, endingTheme, enemyVoice, missingCues, PIECES, piecesOf, pushOf, resolveCue, type MusicInputs } from './audiobridge';
import { ENEMIES } from './data/enemies';
import type { WeaponClass } from './defs';

const SFX = new Set<string>(SFX_NAMES);
const CLASSES: WeaponClass[] = ['knife', 'sabre', 'pick', 'maul', 'hatchet', 'revolvers', 'lever', 'coachgun', 'buffalo', 'crank', 'dynamite', 'lariat'];
const GUNS: WeaponClass[] = ['revolvers', 'lever', 'coachgun', 'buffalo', 'crank'];

function sources(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) sources(p, out);
    else if (/\.ts$/.test(f) && !/\.test\.ts$/.test(f)) out.push(p);
  }
  return out;
}

/** Every cue the game asks for: literal 'sfx' emits, template shot_ cues, panel ui sounds. */
function emittedCues(): string[] {
  const cues = new Set<string>();
  for (const f of sources(join(process.cwd(), 'src'))) {
    if (f.includes(`${join('src', 'audio')}`)) continue;
    const text = readFileSync(f, 'utf8');
    for (const m of text.matchAll(/emit\('sfx', \{ name: '([a-z_]+)'/g)) cues.add(m[1]!);
    // ternaries: name: cond ? 'a' : 'b'
    for (const m of text.matchAll(/emit\('sfx', \{ name: ([^'`][^}]*?)(?:, pos:|, vol:| \})/g)) {
      for (const s of m[1]!.matchAll(/[?:]\s*'([a-z_]+)'/g)) cues.add(s[1]!);
    }
    if (text.includes("emit('sfx', { name: `shot_${")) for (const c of GUNS) cues.add(`shot_${c}`);
    for (const m of text.matchAll(/deps\.play\('([a-z_]+)'\)/g)) cues.add(m[1]!);
  }
  return [...cues].sort();
}

describe('cue resolution', () => {
  it('a ball is heard to land after the shot, and the one that kills after that', () => {
    const [hit, head, kill] = ['hit_bullet', 'hit_head', 'kill_shot'].map((c) => resolveCue(c)!);
    expect(hit!.delay).toBeGreaterThan(0.04);
    expect(head!.delay).toBe(hit!.delay);
    expect(kill!.delay).toBeGreaterThan(hit!.delay!);
    expect(kill!.delay).toBeLessThan(0.15);
    // a blade is its own report: at once
    expect(resolveCue('hit_blade')!.delay).toBeUndefined();
  });

  it('finds the cues the game emits', () => {
    const cues = emittedCues();
    for (const c of ['draw', 'holster', 'swing', 'swing_heavy', 'hit_blade', 'hit_heavy', 'reload_open', 'load_round', 'shot_revolvers', 'coin', 'enemy_shot', 'explosion']) {
      expect(cues).toContain(c);
    }
  });

  it('maps every emitted cue to a real sound', () => {
    missingCues.clear();
    const bad: string[] = [];
    for (const c of emittedCues()) {
      const r = resolveCue(c);
      if (!r || !SFX.has(r.name)) bad.push(c);
    }
    expect(bad).toEqual([]);
    expect([...missingCues]).toEqual([]);
  });

  it('every CUES entry is a valid sound', () => {
    for (const [k, e] of Object.entries(CUES)) {
      const names = typeof e === 'string' ? [e] : Array.isArray(e) ? e : [e.name];
      for (const n of names) expect(SFX.has(n), `${k} -> ${n}`).toBe(true);
    }
  });

  it('weapon-dependent cues pick the class sound for every class', () => {
    for (const cls of [...CLASSES, null, undefined]) {
      for (const c of ['reload', 'reload_done', 'enemy_shot']) {
        const r = resolveCue(c, cls);
        expect(r && SFX.has(r.name), `${c} ${cls}`).toBe(true);
      }
    }
    expect(resolveCue('reload', 'revolvers')!.name).toBe('reload_revolver');
    expect(resolveCue('reload', 'coachgun')!.name).toBe('reload_coachgun');
    expect(resolveCue('reload_done', 'lever')!.name).toBe('lever_cycle');
    expect(resolveCue('enemy_shot', 'buffalo')!.name).toBe('shot_buffalo');
    expect(resolveCue('shot_revolvers')!.name).toBe('shot_revolver');
    expect(resolveCue('shot_lever')!.name).toBe('shot_lever');
  });

  it('a drum changed is heard as a drum, and no other gun with it', () => {
    const beats = ['reload_open', 'drum_off', 'load_round', 'drum_wind', 'reload_done'].map((c) => resolveCue(c, 'crank')!.name);
    expect(beats).toEqual(['drum_catch', 'drum_off', 'drum_seat', 'drum_wind', 'drum_catch']);
    expect(resolveCue('shot_crank', 'crank')!.name).toBe('shot_crank');
    for (const cls of ['revolvers', 'lever', 'coachgun', 'buffalo', null] as const) {
      for (const c of ['reload_open', 'load_round', 'reload_done']) expect(resolveCue(c, cls)!.name, `${c} ${cls}`).not.toMatch(/drum|crank/);
    }
  });

  it('passes real sound names through and ignores unknown cues', () => {
    expect(resolveCue('ui_click')).toEqual({ name: 'ui_click', vol: 1, pitch: 1 });
    missingCues.clear();
    expect(resolveCue('no_such_cue')).toBeNull();
    expect(missingCues.has('no_such_cue')).toBe(true);
    missingCues.clear();
  });

  it('every enemy has a valid aggro and death voice', () => {
    for (const d of ENEMIES) {
      const v = enemyVoice(d);
      expect(SFX.has(v.aggro.name), d.id).toBe(true);
      expect(SFX.has(v.death.name), d.id).toBe(true);
    }
    expect(enemyVoice(ENEMIES.find((e) => e.id === 'boss_silver_queen')!).aggro.name).toBe('queen_roar');
    expect(enemyVoice(ENEMIES.find((e) => e.id === 'cave_bat')!).aggro.name).toBe('bat_squeak');
  });
});

describe('music state', () => {
  const base: MusicInputs = { prev: 'explore', dead: false, victory: 0, boss: false, combat: false, sinceCombat: 99, overhead: 0, townDist: Infinity };
  const m = (o: Partial<MusicInputs>) => decideMusic({ ...base, ...o });

  it('picks by priority', () => {
    expect(m({})).toBe('explore');
    expect(m({ townDist: 40 })).toBe('town');
    expect(m({ overhead: 20 })).toBe('mine');
    expect(m({ combat: true, townDist: 40 })).toBe('combat');
    expect(m({ combat: true, boss: true })).toBe('boss');
    expect(m({ victory: 3, combat: true })).toBe('victory');
    expect(m({ dead: true, combat: true })).toBe('silence');
  });

  it('gives a place, a boss, the train and the story their own', () => {
    expect(m({ y: 20 })).toBe('canyon');
    expect(m({ y: 160 })).toBe('explore');
    expect(m({ prev: 'canyon', y: 160 })).toBe('canyon');
    expect(m({ gravesDist: 30 })).toBe('graves');
    expect(m({ combat: true, riding: true })).toBe('train');
    expect(m({ combat: true, boss: true, bossId: 'boss_deacon' })).toBe('flock');
    expect(m({ combat: true, boss: true, bossId: 'boss_silver_queen', story: 'count' })).toBe('queen');
    for (const bossId of ['boss_ma_hobb', 'boss_old_thunder', 'elite_lariat_lou']) expect(m({ combat: true, boss: true, bossId })).toBe('thunder_fight');
    expect(m({ combat: true, boss: true, bossId: 'boss_hanged_judge' })).toBe('boss');
    expect(m({ story: 'run', combat: true, overhead: 60 })).toBe('run');
    expect(m({ prev: 'queen', sinceCombat: 2 })).toBe('queen');
    // the main theme: over the place, under a fight
    expect(m({ story: 'theme', overhead: 60, y: 20 })).toBe('theme');
    expect(m({ story: 'theme', combat: true, riding: true })).toBe('train');
  });

  it('plays the theme over the ending as it happens, and not over a save made after it', () => {
    expect(endingTheme(null, 'done', 0)).toBe(0);
    expect(endingTheme(null, 'ready', 0)).toBe(0);
    expect(endingTheme('none', 'active', 0)).toBe(0);
    expect(endingTheme('active', 'active', 0)).toBe(0);
    expect(endingTheme('active', 'ready', 0)).toBeGreaterThan(60);
    expect(endingTheme('ready', 'done', 80)).toBe(45);
    expect(endingTheme('done', 'done', 12)).toBe(12);
  });

  it('brings the drums in with the danger', () => {
    expect(pushOf([], 1, false)).toBe(0);
    expect(pushOf([], 1, true)).toBe(1);
    expect(pushOf([{ d: 20, aware: false }], 1, false)).toBe(0);
    const one = pushOf([{ d: 40, aware: true }], 1, false);
    const three = pushOf([10, 20, 15].map((d) => ({ d, aware: true })), 1, false);
    expect(one).toBeGreaterThan(0.1);
    expect(one).toBeLessThan(0.5);
    expect(three).toBe(1);
    expect(pushOf([{ d: 40, aware: true }], 0.2, false)).toBeGreaterThan(one);
  });

  it('holds combat for a few seconds after the fight', () => {
    expect(m({ prev: 'combat', sinceCombat: 1 })).toBe('combat');
    expect(m({ prev: 'boss', sinceCombat: 3.9 })).toBe('boss');
    expect(m({ prev: 'combat', sinceCombat: 4.1 })).toBe('explore');
    expect(m({ prev: 'explore', sinceCombat: 1 })).toBe('explore');
  });

  it('has hysteresis at the mine and town edges', () => {
    expect(m({ prev: 'explore', overhead: 9 })).toBe('explore');
    expect(m({ prev: 'mine', overhead: 9 })).toBe('mine');
    expect(m({ prev: 'mine', overhead: 4 })).toBe('explore');
    expect(m({ prev: 'explore', townDist: 80 })).toBe('explore');
    expect(m({ prev: 'town', townDist: 80 })).toBe('town');
    expect(m({ prev: 'town', townDist: 95 })).toBe('explore');
  });
});

describe('the pieces over the turn and the end of a boss fight', () => {
  it('are fetched with a boss who is in the game, and hold a turn, a finish and the breath before it', () => {
    expect(Object.keys(PIECES).filter((id) => !ENEMIES.some((e) => e.id === id))).toEqual([]);
    for (const [id, pack] of Object.entries(PIECES)) {
      expect(piecesOf(id)).toEqual([pack, 'boss_hold']);
      const who = pack.slice('boss_'.length);
      expect(Object.keys(packInfo[pack]!.clips)).toEqual([`${who}_turn`, `${who}_finish`]);
      expect(statSync(new URL(`../../public/audio/${packInfo[pack]!.file}`, import.meta.url)).size).toBeLessThan(150_000);
    }
    expect(packInfo['boss_hold']!.clips['hold']![0]![1]).toBeGreaterThan(6);
    expect(piecesOf('coyote')).toEqual([]);
  });
});
