// Counts, while the drifter is aboard the train, the foes on the ground that
// take up the fight (peak at once, how many woke, from which camps) and the
// crew roused on the cars. Read it with window.__tws().
(() => {
  const g = __bc.game;
  const W = (window.__tw = { peak: 0, woke: new Set(), crewPeak: 0, aboardS: 0, samples: 0, camps: new Set() });
  clearInterval(window.__twi);
  window.__twi = setInterval(() => {
    const aboard = g.trainFight.aboard;
    if (!aboard) return;
    W.aboardS += 0.25;
    let n = 0;
    let c = 0;
    for (const m of g.mobs.list) {
      if (m.dead || !m.aggro) continue;
      if (m.frame) c++;
      else {
        n++;
        W.woke.add(m.uid);
        W.camps.add(m.camp);
      }
    }
    W.peak = Math.max(W.peak, n);
    W.crewPeak = Math.max(W.crewPeak, c);
  }, 250);
  window.__tws = () => {
    const ground = g.mobs.list.filter((m) => !m.frame && m.aggro && !m.dead).length;
    return `aboard ${g.trainFight.aboard} ${W.aboardS.toFixed(0)}s train s ${g.train.s.toFixed(0)} speed ${g.train.speed.toFixed(1)} | ground aggro now ${ground} peak ${W.peak} woke ${W.woke.size} camps ${[...W.camps].join(',')} | crew aggro peak ${W.crewPeak} | lineBlind ${g.mobs.lineBlind}`;
  };
  return 'watching';
})()
