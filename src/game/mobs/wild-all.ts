// Every beast's body, and the Queen's (wild.ts).
import { buildCreature, Wyrm } from '../../chars/creatures';
import { QueenFoe } from './queen-foe';
import { setWild } from './wild';

setWild({ creature: buildCreature, wyrm: (c) => (c instanceof Wyrm ? c : null), queen: () => new QueenFoe() });
