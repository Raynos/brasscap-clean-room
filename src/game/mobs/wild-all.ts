// Every beast's body, and the Queen's (wild.ts).
import { buildCreature, Wyrm } from '../../chars/creatures';
import { tailCrosses } from '../../chars/queenMoves';
import { QueenFoe } from './queen-foe';
import { setWild } from './wild';

setWild({ creature: buildCreature, wyrm: (c) => (c instanceof Wyrm ? c : null), queen: () => new QueenFoe(), tailCrosses });
