import { describe, expect, it } from 'vitest';
import { SCENES } from '../story/scenes';
import { QUESTS } from './data/quests';
import { NEEDS, scenesDue } from './samples';

/** A save with one quest under way, at this step. */
const at = (quest: string, step: number) => (q: string) => (q === quest ? step : -1);

describe('what the scenes are made of', () => {
  it('is asked for a step before the scene, and only then', () => {
    expect(scenesDue(at('mq01', 0), () => false)).toEqual(['hand', 'river']);
    expect(scenesDue(at('mq11', 3), () => false)).toEqual([]);
    expect(scenesDue(at('mq11', 4), () => false)).toEqual(['scales']);
    expect(scenesDue(at('mq11', 5), () => false)).toEqual(['scales']);
    expect(scenesDue(at('mq11', 6), () => false)).toEqual([]);
    expect(scenesDue(at('mq11', 5), (id) => id === 'scales')).toEqual([]);
    expect(scenesDue(() => -1, () => false)).toEqual([]);
  });
  it('names every scene there is, but the two that have nothing of their own', () => {
    expect(SCENES.map((s) => s.id).filter((id) => !NEEDS[id]).sort()).toEqual(['catch', 'deed']);
  });
  it('has each at the step its quest asks for it', () => {
    for (const q of QUESTS)
      q.objectives.forEach((o, i) => {
        const id = 'key' in o && o.key?.startsWith('scene:') ? o.key.slice(6) : null;
        if (!id) return;
        const [quest, from, to] = NEEDS[id]!;
        expect([id, quest]).toEqual([id, q.id]);
        expect(i, id).toBeGreaterThanOrEqual(from);
        expect(i, id).toBeLessThanOrEqual(to);
      });
  });
});
