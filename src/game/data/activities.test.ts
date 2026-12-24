import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadHeightField } from '../../world/heightfield.node';
import { ACTIVITIES, getActivity } from './activities';
import { extraSiteProblems, WalkPatches } from './extras-sites';
import { QUESTS } from './quests';
import { railDist } from './spawn-sites';

const design = readFileSync(new URL('../../../docs/DESIGN.md', import.meta.url), 'utf8');
const hf = loadHeightField();
const patches = hf ? new WalkPatches(hf) : null;
const dupes = (ids: string[]) => ids.filter((id, i) => ids.indexOf(id) !== i);
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('activities: data', () => {
  it('has unique ids, every DESIGN.md activity (bar the duels) and every quest key', () => {
    expect(dupes(ACTIVITIES.map((a) => a.id))).toEqual([]);
    const acts = [...design.slice(design.indexOf('## Activities'), design.indexOf('## Happenings')).matchAll(/`(act_[a-z_]+)`/g)].map((m) => m[1]!);
    expect(acts.length, 'activities named in DESIGN.md').toBeGreaterThanOrEqual(5);
    for (const a of acts) if (!a.startsWith('act_duel')) expect(getActivity(a), a).toBeDefined();
    for (const q of QUESTS) {
      for (const o of q.objectives) if (o.type === 'event' && o.event === 'activity:finished' && o.key) expect(getActivity(o.key), `${q.id} ${o.key}`).toBeDefined();
    }
  });

  it('has at least five that work today, and the rest wait on a named system', () => {
    expect(ACTIVITIES.filter((a) => !a.needs).length).toBeGreaterThanOrEqual(5);
    for (const id of ['act_horse_race', 'act_handcar', 'act_ore_cart']) expect(getActivity(id)!.needs, id).toBeDefined();
  });

  it('orders its medals the way the score runs, and gives each kind what it needs', () => {
    for (const a of ACTIVITIES) {
      const [b, s, g] = a.medals;
      if (a.higherIsBetter) expect(b < s && s < g, a.id).toBe(true);
      else expect(b > s && s > g, a.id).toBe(true);
      expect(a.higherIsBetter, a.id).toBe(a.score !== 'time');
      if (a.kind === 'course') expect(a.checkpoints?.length ?? 0, a.id).toBeGreaterThan(0);
      if (a.kind === 'gallery' || a.kind === 'bottles' || a.kind === 'dynamite' || a.kind === 'train_bottles') expect(a.targets?.length ?? 0, a.id).toBeGreaterThan(3);
      if (a.score === 'time') expect(a.medals[0], a.id).toBeLessThan(a.limit);
    }
  });

  it('keeps targets in reach of the firing line, and course gates within sight of each other', () => {
    const range: Record<string, [number, number]> = { gallery: [10, 22], bottles: [8, 16], dynamite: [10, 25] };
    for (const a of ACTIVITIES) {
      const r = range[a.kind];
      if (r) for (const t of a.targets!) expect(dist(t, a.start), `${a.id} target (${t.x}, ${t.z})`).toBeGreaterThanOrEqual(r[0]);
      if (r) for (const t of a.targets!) expect(dist(t, a.start), `${a.id} target (${t.x}, ${t.z})`).toBeLessThanOrEqual(r[1]);
      if (a.kind === 'course' && !a.needs) {
        let prev = a.start as { x: number; z: number };
        for (const c of a.checkpoints!) {
          expect(dist(prev, c), `${a.id} gate (${c.x}, ${c.z})`).toBeLessThan(60);
          prev = c;
        }
      }
    }
    expect(getActivity('act_train_bottles')!.targets!.length).toBeGreaterThanOrEqual(10);
  });
});

describe('activities: placement', () => {
  it.skipIf(!hf)('stands every start, target and gate on reachable, open, dry ground (baked heightmap)', () => {
    const bad: string[] = [];
    for (const a of ACTIVITIES) {
      const check = (what: string, s: { x: number; z: number; y?: number }, trackside = false) => {
        for (const p of extraSiteProblems(hf!, patches, s, { trackside })) bad.push(`${a.id} ${what} (${s.x}, ${s.z}): ${p}`);
      };
      if (a.onHalt) {
        // on the Halt's platform deck: beside the line, inside the Halt
        const d = railDist(a.start.x, a.start.z);
        if (d < 2.2 || d > 6.5) bad.push(`${a.id} start ${d.toFixed(1)} m from the rails, off the platform`);
        if (Math.hypot(a.start.x - 264, a.start.z - 206) > 16) bad.push(`${a.id} start is not at the Halt`);
      } else if (a.needs !== 'carts') check('start', a.start);
      for (const t of a.targets ?? []) check('target', t, a.kind === 'train_bottles');
      for (const c of a.checkpoints ?? []) {
        if (c.under) continue;
        if (c.onTrack) {
          if (railDist(c.x, c.z) > 4) bad.push(`${a.id} gate (${c.x}, ${c.z}) is off the track`);
        } else check('gate', c);
      }
    }
    expect(bad).toEqual([]);
  });
});
