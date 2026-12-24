// The country a first ride set out without comes in under a game that is already going: every place in it at its own stage.
import { expect, it } from 'vitest';
import { STAGE_PLACES, stageAt } from './data/town-stages';
import type { Game } from './game';
import { TownStage } from './town-stage';

it('sets every place again in a new world, each to what the quests have brought it to', () => {
  const set: [string, unknown][] = [];
  const g = {
    state: { save: { quests: {} } },
    physics: {},
    world: { stage: (p: string, s: unknown) => void set.push([p, s]) },
    gfx: { shadows: { farDirty: false } },
    cam: { director: { drawn: null } },
  } as unknown as Game;
  const stage = new TownStage(g);
  const places = Object.keys(STAGE_PLACES) as (keyof typeof STAGE_PLACES)[];
  const due = places.map((p) => [p, stageAt(p, g.state.save.quests)]);
  expect(set).toEqual(due);
  set.length = 0;
  stage.again();
  expect(set).toEqual(due);
  expect(g.gfx.shadows.farDirty).toBe(true);
});
