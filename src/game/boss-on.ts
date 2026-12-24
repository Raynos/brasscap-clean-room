// Which bosses have their big moment, each a switch of its own: one that is
// off is fought just as before. `?bosses=all` turns all of them on, for looking.
const all = typeof location !== 'undefined' && new URLSearchParams(location.search).get('bosses') === 'all';

export const BOSS_ON = {
  /** She tears the train in two (bess-cut.ts). */
  bess: true,
  /** And knocks him off her tender, to hang by his hands under the maul (bess-side.ts). */
  bessSide: all,
  /** He is ridden (thunder.ts). */
  thunder: all,
  /** Her wharf goes up in rows (hobb-wharf.ts). */
  hobb: all,
  /** His own bell comes down over him (deacon-last.ts). */
  deacon: true,
  /** The ring of fire (lou-ring.ts). */
  lou: all,
  /** She is seen whole by the river, and takes the coach (queen-sight.ts, queen-lift.ts). */
  queen: true,
  lou: true,
  /** He shuts his own valve, and the silver comes down (crowe-boil.ts). */
  crowe: true,
};
