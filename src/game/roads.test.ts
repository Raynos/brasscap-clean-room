// No dead air: on no road of the main quest does anybody walk or ride for more
// than LONGEST seconds with nothing new to see, hear, fight, find or decide
// (the Judge timed 186 on the walk with Amos). And what was put there is sound:
// it stands on ground one can stand on, begins only where it may, and no two
// of a kind follow one another.
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { floorUnder } from '../world/footing';
import { loadHeightField } from '../world/heightfield.node';
import { scriptLine } from '../story/script';
import { getContainer } from './data/containers';
import { getEnemy } from './data/enemies';
import { getDef } from './data/index';
import { extraSiteProblems, WalkPatches } from './data/extras-sites';
import { QUESTS } from './data/quests';
import { begins, has, orderOf, ROADSIDE, stepNow, type RoadKind } from './data/roadside';
import { VISTAS } from './data/vistas';
import { along } from './extras/road';
import { legs, LONGEST, place } from './roads.node';

const hf = loadHeightField();
const ready = !!hf && existsSync(new URL('../../public/map/routes.bin', import.meta.url));
const KINDS: RoadKind[] = ['ambush', 'wreck', 'wildlife', 'stranger', 'view', 'loot'];
/** The six the Judge timed, by the steps they lie on. */
const SIX = ['mq02.5', 'mq03.0', 'mq05.4', 'mq05.5', 'mq05.back', 'mq06.3', 'mq06.4'];
/** On a train, in a chase, at a siege or a duel, in a talk before a table: nothing of ours. */
const KEPT = /^mq(01\..*|02\.[0-4]|03\.[23]|04\.[12]|08\.[1-6]|09\.1|12\.([27]|10)|13\..*)$/;

describe.skipIf(!ready)('the roads of the main quest', () => {
  const all = ready ? legs() : [];
  it(`never go over ${LONGEST} s with nothing new`, () => {
    expect(all.length).toBeGreaterThan(60);
    const long = all.filter((l) => l.gap.secs > LONGEST).map((l) => `${l.key} ${l.gap.secs.toFixed(0)} s, ${place(l.gap.at)} to ${place(l.gap.to)} (${l.gap.after} ... ${l.gap.before})`);
    expect(long).toEqual([]);
  });
  it('meet everything that was put there, no two of a kind in a row', () => {
    const met = all.flatMap((l) => l.met.filter((m) => m.kind).map((m) => ({ ...m, key: l.key })));
    expect(ROADSIDE.map((r) => `road ${r.id}`).filter((id) => !met.some((m) => m.what === id))).toEqual([]);
    const twice = met.flatMap((m, i) => (i && met[i - 1]!.kind === m.kind && met[i - 1]!.key === m.key ? [`${met[i - 1]!.what}, ${m.what}`] : []));
    expect(twice).toEqual([]);
  });
  it('have two of each kind over the six gaps', () => {
    for (const k of KINDS) expect(ROADSIDE.filter((r) => r.kind === k && r.on.some((o) => SIX.includes(o.replace('+', '')))).length, k).toBeGreaterThanOrEqual(2);
  });
});

describe('what lies by the road', () => {
  it('begins on a step there is, and never on one that has the stage to itself', () => {
    const steps = new Set(QUESTS.filter((q) => q.kind === 'main').flatMap((q) => ['to', 'back', ...q.objectives.keys()].map((k) => `${q.id}.${k}`)));
    expect(new Set(ROADSIDE.map((r) => r.id)).size).toBe(ROADSIDE.length);
    for (const r of ROADSIDE) for (const o of r.on) {
      expect(steps.has(o.replace('+', '')), `${r.id} ${o}`).toBe(true);
      expect(KEPT.test(o.replace('+', '')), `${r.id} ${o}`).toBe(false);
      // (only what lies still, or stands and waits to be spoken to, may be there from then on)
      if (o.endsWith('+')) expect(['read', 'stranger', 'view', 'loot'], r.id).toContain(r.play.t);
    }
  });
  it('is made of what there is', () => {
    for (const r of ROADSIDE) {
      const p = r.play;
      if (p.t === 'view') expect(VISTAS.some((v) => v.id === p.vista), r.id).toBe(true);
      if (p.t === 'loot') expect(getContainer(p.box), r.id).toBeDefined();
      if (p.t === 'feed') expect(getEnemy(p.def), r.id).toBeDefined();
      if (p.t === 'ambush') for (const f of p.foes) expect(getEnemy(f), r.id).toBeDefined();
      const said = [r.amos?.say, r.amos?.after, ...(p.t === 'stranger' ? [p.hail, ...Object.values(p.lines).flat()] : []), ...(p.t === 'read' || p.t === 'stranger' ? p.choices.map((c) => c.say) : [])];
      for (const id of said) if (id) expect(() => scriptLine(id), `${r.id} ${id}`).not.toThrow();
      if (p.t !== 'read' && p.t !== 'stranger') continue;
      expect(p.choices.length, r.id).toBeGreaterThanOrEqual(p.t === 'read' && p.choices.length === 1 ? 1 : 2);
      expect(new Set(p.choices.map((c) => c.value)).size, r.id).toBe(p.choices.length);
      for (const c of p.choices) for (const i of c.reward?.items ?? []) expect(getDef(i.id), `${r.id} ${i.id}`).toBeDefined();
      // whoever is broke and has seen nothing can still answer
      if (p.t === 'stranger') expect(p.choices.some((c) => !c.cost && !c.needs), r.id).toBe(true);
    }
  });
  it('comes four at most, so early', () => {
    for (const r of ROADSIDE) if (r.play.t === 'ambush') expect(r.play.foes.length, r.id).toBeLessThanOrEqual(3);
  });
  it.skipIf(!hf)('stands on ground one can stand on', () => {
    const patches = new WalkPatches(hf!);
    const bad: string[] = [];
    for (const r of ROADSIDE) {
      const spots: [number, number][] = [[r.x, r.z], ...(r.props ?? []).map((p): [number, number] => [p[1], p[2]])];
      if (r.play.t === 'ambush') spots.push(...r.play.posts.map((p): [number, number] => [p[0], p[1]]));
      for (const [x, z] of spots) {
        if (r.y === undefined) for (const w of extraSiteProblems(hf!, patches, { x, z })) bad.push(`${r.id} ${x}, ${z}: ${w}`);
        // (the trail's towers and the bridge are carpentry, not rock)
        else if (!['bench_powder', 'tower_swifts', 'perdition_under'].includes(r.id)) {
          const f = floorUnder(x, z, r.y + 1.6, 4);
          if (f === null || Math.abs(f - r.y) > 1.3) bad.push(`${r.id} ${x}, ${z}: floor ${f} under ${r.y}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('knows which step the story is on, and what may begin there', () => {
    const at = (states: Record<string, string>, i = -1) => stepNow({ stateOf: (id) => states[id] ?? 'locked', objectiveIndex: () => i });
    expect(at({})).toBe('mq01.to');
    expect(at({ mq01: 'done', mq02: 'active' }, 5)).toBe('mq02.5');
    expect(at({ mq01: 'done', mq02: 'ready' })).toBe('mq02.back');
    expect(orderOf('mq02.back')).toBeGreaterThan(orderOf('mq02.12'));
    expect(orderOf('mq03.to')).toBeGreaterThan(orderOf('mq02.back'));
    expect(begins({ on: ['mq02.5'] }, 'mq02.back')).toBe(false);
    expect(begins({ on: ['mq02.5+'] }, 'mq14.to')).toBe(true);
    expect(begins({ on: ['mq02.5+'] }, 'mq02.4')).toBe(false);
  });
  it('remembers what was decided', () => {
    expect(has({ 'road:mission_novice': 'freed' }, 'road:mission_novice=freed')).toBe(true);
    expect(has({ 'road:mission_novice': 'key' }, 'road:mission_novice=freed')).toBe(false);
    expect(has({ 'road:amos_cart': 'left' }, 'road:amos_cart')).toBe(true);
    expect(has({}, 'road:amos_cart')).toBe(false);
  });
  it('runs along a path to its end', () => {
    const path = [[0, 0], [0, 10], [10, 10]] as const;
    expect(along(path, 5)).toMatchObject({ x: 0, z: 5, yaw: 0, end: false });
    expect(along(path, 15)).toMatchObject({ x: 5, z: 10, end: false });
    expect(along(path, 25)).toMatchObject({ x: 10, z: 10, end: true });
  });
});
