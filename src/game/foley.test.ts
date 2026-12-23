import { describe, expect, it } from 'vitest';
import { SFX_NAMES } from '../audio/types';
import { getScene } from '../story/scenes';
import { HAND } from '../story/sets/marks';
import { ENEMIES } from './data/enemies';
import { blowCues, due, NO_MUSIC, SCENE_CUES } from './foley';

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
