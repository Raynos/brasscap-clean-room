import { describe, expect, it } from 'vitest';
import { bootState, frontNext, isDirect, LOAD_STAGES, LoadProgress, type FrontEvent, type FrontState } from './front-logic';

const saved = { hasSave: true, direct: false };
const fresh = { hasSave: false, direct: false };

function run(events: FrontEvent[], f = saved, s: FrontState = 'loading'): FrontState {
  for (const e of events) s = frontNext(s, e, f);
  return s;
}

describe('the front door', () => {
  it('goes title, then continue or a new game, then play', () => {
    expect(run(['loaded'])).toBe('title');
    expect(run(['loaded', 'continue'])).toBe('play');
    expect(run(['loaded', 'new'])).toBe('ridein');
    expect(run(['loaded', 'new', 'skip'])).toBe('play');
    expect(run(['loaded', 'new', 'arrived'])).toBe('play');
    expect(run(['loaded', 'continue', 'quit'])).toBe('title');
  });

  it('cannot continue without a save, and a test URL goes straight in', () => {
    expect(run(['loaded', 'continue'], fresh)).toBe('title');
    expect(run(['loaded'], { hasSave: false, direct: true })).toBe('play');
    expect(isDirect('?new&peace&touch')).toBe(true);
    expect(isDirect('?lvl=4&gear')).toBe(true);
    expect(isDirect('?touch')).toBe(true);
    expect(isDirect('')).toBe(false);
    expect(isDirect('?title')).toBe(false);
    expect(isDirect('?title&touch')).toBe(false);
    expect(bootState('')).toBe('title');
    expect(bootState('?ride')).toBe('ridein');
    expect(bootState('?new&touch')).toBe('play');
  });

  it('ignores events that do not belong to a state', () => {
    expect(run(['skip'], saved, 'title')).toBe('title');
    expect(run(['new'], saved, 'play')).toBe('play');
    expect(run(['continue'], saved, 'loading')).toBe('loading');
  });

  it('tracks the load by stage: the bar follows what has really finished and never goes back', () => {
    const p = new LoadProgress();
    expect(p.fraction).toBe(0);
    expect(p.label).toBe(LOAD_STAGES[0]!.label);
    p.done('code');
    const a = p.fraction;
    p.set('fetch', 0.5);
    const b = p.fraction;
    expect(b).toBeGreaterThan(a);
    expect(p.label).toBe('Riding in the maps');
    // a stage reporting finishes the ones before it
    p.set('world', 0.1);
    expect(p.label).toBe('Raising Brasscap');
    const c = p.fraction;
    expect(c).toBeGreaterThan(b);
    // (but not one that comes beside them)
    expect(p.fraction).toBeCloseTo(0.4 + 0.16 + 0.06 + 0.016, 6);
    // a stage cannot run backwards
    p.set('world', 0);
    expect(p.fraction).toBe(c);
    for (const s of LOAD_STAGES) p.done(s.id);
    expect(p.fraction).toBeCloseTo(1, 6);
    expect(p.label).toBe('Ride out');
    expect(LOAD_STAGES.reduce((t, s) => t + s.weight, 0)).toBeCloseTo(1, 6);
  });
});
