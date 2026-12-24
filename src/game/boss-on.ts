// Which bosses have their big moment, each a switch of its own: one that is
// off is fought just as before. `?bosses=all` turns all of them on, for looking.
const all = typeof location !== 'undefined' && new URLSearchParams(location.search).get('bosses') === 'all';

export const BOSS_ON = {
  /** She tears the train in two (bess-cut.ts). */
  bess: true,
  /** He is ridden (thunder.ts). */
  thunder: all,
  /** Her wharf goes up in rows (hobb-wharf.ts). */
  hobb: all,
  /** The ring of fire (lou-ring.ts). */
  lou: all,
  /** She is seen whole by the river, and takes the coach (queen-sight.ts, queen-lift.ts). */
  queen: true,
};
