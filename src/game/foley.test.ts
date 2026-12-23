import { describe, expect, it } from 'vitest';
import { SFX_NAMES } from '../audio/types';
import { getScene } from '../story/scenes';
import { ABOARD, FALLS, HAND, WAKES } from '../story/sets/marks';
import { ENEMIES } from './data/enemies';
import { airIn, blowCues, cutShort, due, NO_MUSIC, PLATES, SCENE_CUES, stillIn, roomFor, worldIn } from './foley';

const SFX = new Set<string>(SFX_NAMES);

describe('the sounds of a scene', () => {
  it('names real scenes and real sounds, inside the scene', () => {
    for (const [id, cues] of Object.entries(SCENE_CUES)) {
      const s = getScene(id)!;
      expect(s, id).toBeTruthy();
      for (const c of cues) {
        expect(SFX.has(c.name), c.name).toBe(true);
        expect(c.t).toBeGreaterThanOrEqual(0);
        expect(c.t).toBeLessThanOrEqual(s.length);
      }
    }
    for (const id of NO_MUSIC) expect(getScene(id), id).toBeTruthy();
  });

  it('plays each once, whatever the frames are, on the frame it belongs to', () => {
    for (const fps of [60, 13]) {
      const got: string[] = [];
      let was = -1;
      for (let t = 0; t <= HAND.black + 0.1; t += 1 / fps) {
        for (const c of due('hand', was, t)) {
          got.push(c.name);
          expect(t - c.t).toBeLessThan(1 / fps + 1e-6);
        }
        was = t;
      }
      expect(got.sort()).toEqual(SCENE_CUES.hand!.map((c) => c.name).sort());
    }
  });

  it('has the maul land with the picture, and the water when it goes black', () => {
    const at = (n: string) => SCENE_CUES.hand!.find((c) => c.name === n)!.t;
    expect(at('swing_heavy')).toBeLessThan(at('maul_slam'));
    expect(at('maul_slam')).toBeCloseTo(HAND.blow + 0.34, 2);
    expect(at('plunge')).toBeCloseTo(getScene('hand')!.events!.find((e) => e.do === 'splash')!.t, 2);
  });

  it('is still when she looks at us, and changes place with the picture', () => {
    const at = (n: string) => SCENE_CUES.wakes!.find((c) => c.name === n)!.t;
    // the draught begins with the flames, and the plates are home before the pupil turns
    expect(Math.abs(at('wicks') - WAKES.wicks)).toBeLessThan(0.1);
    expect(at('plates_move') + PLATES).toBeLessThanOrEqual(WAKES.seen);
    const bar = getScene('wakes')!.shots.find((s) => s.frame.includes('glasses'))!.t;
    for (const c of SCENE_CUES.wakes!) expect(c.t < WAKES.seen || c.t >= bar, c.name).toBe(true);
    expect(airIn('wakes', WAKES.seen - 0.01)).toBeNull();
    expect(airIn('wakes', WAKES.seen)).toEqual({});
    expect(airIn('wakes', bar)?.town).toBeGreaterThan(0.5);
    expect(airIn('wakes', bar)?.cave ?? 0).toBe(0);
    expect(airIn('wakes', WAKES.mine)).toBeNull();
    expect(airIn('', -1)).toBeNull();
  });

  it('is next to nothing at the empty car, until the rock moves', () => {
    expect(airIn('aboard', ABOARD.rear - 0.01)).toBeNull();
    expect(Object.values(airIn('aboard', ABOARD.rear)!).every((v) => v < 0.2)).toBe(true);
    expect(worldIn('aboard', ABOARD.rear)).toBeLessThan(0.2);
    expect(airIn('aboard', ABOARD.wait)).toBeNull();
    expect(NO_MUSIC.has('aboard')).toBe(true);
    for (const c of SCENE_CUES.aboard!) expect(c.t < ABOARD.rear - 0.5 || c.t >= ABOARD.dust, c.name).toBe(true);
  });

  it('leaves the street without its bell, and nothing at all at the name in the book', () => {
    const [well, street, , page, sold] = getScene('ledger')!.shots.map((s) => s.t);
    expect(due('ledger', well! - 1, street!).map((c) => c.name)).toEqual(['bell_under', 'drip', 'drip']);
    expect(due('ledger', street!, page!).map((c) => c.name)).toEqual(['tack', 'tack']);
    expect(due('ledger', sold!, 99)).toEqual([]);
    expect(airIn('ledger', street!)?.town).toBeUndefined();
    expect(airIn('ledger', sold!)).toEqual({});
    expect(NO_MUSIC.has('ledger')).toBe(true);
  });

  it('has nothing to say over the dying eye, and the wave gone by when the river is alone', () => {
    expect(stillIn('falls', 0)).toBe(true);
    expect(stillIn('falls', FALLS.beams - 0.01)).toBe(true);
    expect(stillIn('falls', FALLS.beams)).toBe(false);
    expect(stillIn('hand', 0)).toBe(false);
    expect(stillIn('', -1)).toBe(false);
    for (const c of SCENE_CUES.falls!) expect(c.t, c.name).toBeGreaterThanOrEqual(FALLS.beams);
    // (it is over us 1.8 seconds into its sound, and comes on with its picture)
    expect(Math.abs(SCENE_CUES.falls!.find((c) => c.name === 'wave')!.t - FALLS.wave)).toBeLessThan(0.3);
  });

  it('makes room before each small sound, and until it has been heard', () => {
    for (const id of ['bess', 'hobb', 'crowe']) {
      let down = -1;
      let last = 0;
      for (let t = 0.03; t < getScene(id)!.length; t += 0.03) {
        const secs = roomFor(id, last || -1, t);
        if (secs > 0) down = t + secs;
        for (const c of due(id, last || -1, t)) expect(down, `${id} ${c.name} at ${c.t}`).toBeGreaterThan(t + 0.3);
        last = t;
      }
      expect(down).toBeGreaterThan(0);
    }
    expect(roomFor('hand', 0, 1)).toBe(0);
  });

  it('knows a scene that was skipped from one that ran out', () => {
    const { length } = getScene('hand')!;
    expect(cutShort('hand', 3)).toBe(true);
    expect(cutShort('hand', length - 0.1)).toBe(false);
  });
});

describe('a creature that attacks', () => {
  const kinds = ['melee', 'leap', 'charge', 'aoe', 'erupt', 'swoop', 'spit'] as const;
  const of = (id: string, kind: (typeof kinds)[number]) => blowCues(ENEMIES.find((e) => e.id === id)!, { kind, air: 0.5 } as never).map((c) => c.name);

  it('is known for every creature there is, in order, with real sounds', () => {
    for (const d of ENEMIES) {
      for (const kind of kinds) {
        const cues = blowCues(d, { kind, air: 0.5 } as never);
        for (const c of cues) expect(SFX.has(c.name), `${d.id} ${c.name}`).toBe(true);
        expect(cues.map((c) => c.t)).toEqual([...cues.map((c) => c.t)].sort((a, b) => a - b));
      }
      if (d.rig === 'serpent' && !d.id.includes('silver_queen')) expect(blowCues(d, { kind: 'melee' }).length, d.id).toBeGreaterThan(0);
      if (d.rig === 'crawler' || d.rig === 'quadruped') expect(blowCues(d, { kind: 'melee' }).length, d.id).toBeGreaterThan(0);
    }
  });

  it('is the stones, then the mouth, for a wyrm', () => {
    expect(of('wyrmling', 'erupt')).toEqual(['wyrm_stones', 'wyrm_roar']);
    expect(of('wyrmling', 'melee')).toEqual(['wyrm_gape', 'wyrm_snap']);
    expect(of('lode_crawler', 'melee')).toEqual(['crawler_chitter', 'claw_snap']);
    expect(of('coyote', 'leap')).toEqual(['growl', 'bite_snap']);
  });
});
