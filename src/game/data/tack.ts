// What the mare wears: a saddle and a blanket to buy at Reed's, once the town has something to be proud
// of. It is seen all the time she is ridden, and changes no number in a fight. Fitting one gives the last
// one back, so nothing bought is lost. The colours are laid on her in src/chars/mareMesh.ts.
import type { SteedTack } from '../../chars/steed';
import type { Stage } from './town-stages';

export interface TackDef {
  id: string;
  /** The stage of the town it is first on Reed's rail in. */
  stage: Stage;
  tack: SteedTack;
}

export const TACK: readonly TackDef[] = [
  { id: 'tack_red', stage: 2, tack: { leather: 0x7a4a2a, blanket: [0x9a2f22, 0xe6d3a4, 0x2c6a66, 0x241a18], roll: 0x8a7a5a, hem: 0x2c6a66 } },
  { id: 'tack_line', stage: 3, tack: { leather: 0x2e2422, blanket: [0x2f5a48, 0xd9b45a, 0xe8dcc0, 0x1c1614], roll: 0x3a4a44, metal: 0xd9dcdf, hem: 0xe8dcc0 } },
  { id: 'tack_home', stage: 4, tack: { leather: 0xe0cfae, blanket: [0xd8a23a, 0x8e2a1e, 0xf2e8d2, 0x3a2418], roll: 0x8e2a1e, metal: 0xe4e7ea, hem: 0x8e2a1e } },
];
const BY_ID = new Map(TACK.map((t) => [t.id, t]));
export const tackOf = (id: unknown): TackDef | undefined => (typeof id === 'string' ? BY_ID.get(id) : undefined);

/** The save's flag that says which of them she has on. */
export const TACK_FLAG = 'tack';
