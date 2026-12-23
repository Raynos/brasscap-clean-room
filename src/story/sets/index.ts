// Which scene is played in which set. A scene that has none is shot where the
// player stands, by its marks alone.
import type { Game } from '../../game/game';
import type { Story } from '../story';
import { HandSet } from './hand';
import type { SceneSet } from './set';

const SETS: Record<string, new (g: Game, st: Story) => SceneSet> = {
  hand: HandSet,
};

export const makeSet = (id: string, g: Game, st: Story): SceneSet | null => (SETS[id] ? new SETS[id](g, st) : null);
