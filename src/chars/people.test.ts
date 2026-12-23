// The people's triangle budgets: what a body may cost on the phone tier.
// Set PEOPLE_COUNTS=<file> to write every count out.
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../game/data/enemies';
import { NPC_LOOKS } from '../game/rpg/looks';
import { buildHumanoid, type HumanLook } from './humanoid';
import { LOOKS, lookFor, lookForEnemy } from './looks';

const HERO = 7000;
const NAMED = 5000;
const ENEMY = 3500;

const tris = (look: HumanLook, seed = 7): number => {
  const g = buildHumanoid(look, seed).mesh.geometry;
  return (g.index ? g.index.count : g.getAttribute('position').count) / 3;
};

describe('people budgets', () => {
  const out: string[] = [];
  const foes = ENEMIES.filter((e) => e.rig === 'humanoid');
  const foeIds = new Set(foes.flatMap((e) => [e.id, e.look]));

  it('softens the lamp across Agnes’s cheeks without adding a second mesh or more faces', () => {
    const look = NPC_LOOKS.agnes!;
    const before = buildHumanoid({ ...look, softLight: false }, 7);
    const after = buildHumanoid(look, 7);
    const g = after.mesh.geometry;
    expect(g.index!.count).toBe(before.mesh.geometry.index!.count);
    expect(g.getAttribute('normal').count).toBe(g.getAttribute('position').count);
    expect(after.material.uniforms.uRim!.value).toBeLessThan(before.material.uniforms.uRim!.value);
  });

  it('the drifter fits the hero budget', () => {
    const n = tris(lookFor('drifter'), 1);
    out.push(`hero drifter ${n}`);
    expect(n).toBeLessThanOrEqual(HERO);
  });

  it('every townsperson fits the named budget', () => {
    const all: [string, HumanLook][] = [...Object.entries(NPC_LOOKS), ...Object.entries(LOOKS).filter(([k]) => !foeIds.has(k) && k !== 'drifter')];
    const over: string[] = [];
    for (const [k, look] of all) {
      const n = tris(look);
      out.push(`named ${k} ${n}`);
      if (n > NAMED) over.push(`${k} ${n}`);
    }
    expect(over).toEqual([]);
  });

  it('every outlaw fits the enemy budget, and a boss the named one', () => {
    const over: string[] = [];
    for (const def of foes) {
      const n = tris(lookForEnemy(def));
      const boss = def.id.startsWith('boss_');
      out.push(`${boss ? 'boss' : 'enemy'} ${def.id} ${n}`);
      if (n > (boss ? NAMED : ENEMY)) over.push(`${def.id} ${n}`);
    }
    if (process.env.PEOPLE_COUNTS) writeFileSync(process.env.PEOPLE_COUNTS, out.join('\n'));
    expect(over).toEqual([]);
  });

  it('two bodies of one look and different seeds differ, and the same seed repeats', () => {
    const a = buildHumanoid(lookFor('townsman_a'), 3).mesh.geometry.getAttribute('position').array;
    const b = buildHumanoid(lookFor('townsman_a'), 4).mesh.geometry.getAttribute('position').array;
    const c = buildHumanoid(lookFor('townsman_a'), 3).mesh.geometry.getAttribute('position').array;
    expect(Array.from(a)).toEqual(Array.from(c));
    expect(Array.from(a)).not.toEqual(Array.from(b));
  });
});
