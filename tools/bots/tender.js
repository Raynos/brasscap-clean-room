// Paste first, then boss.js with __BOSS__ = boss_bess (and trainwatch.js to count
// the foes on the ground that join in). Sets the drifter down on the tender's
// coal behind Boiler Bess, in the car's own frame, so a moving train does not
// leave them a car behind. window.__BEFORE = 1 first turns off the rule that the
// ground ignores a drifter aboard (Mobs.lineBlind), to see the fight as it was.
(() => {
  const g = __bc.game;
  g.sound.setVolumes(0, 0, 0);
  g.mobs.lineBlind = !window.__BEFORE;
  const v = g.train.vehicles[1];
  const deck = v.model.decks[0];
  const w = g.train.toWorld(v, new __bc.THREE.Vector3(0.3, deck.y + 0.05, Math.max(deck.minZ + 0.6, -1.2)), new __bc.THREE.Vector3());
  g.player.teleport(w.x, w.y, w.z, v.yaw);
  g.cam.yaw = v.yaw;
  return 'tender deck ' + deck.y.toFixed(2) + ' z ' + deck.minZ.toFixed(1) + '..' + deck.maxZ.toFixed(1) + ' lineBlind ' + g.mobs.lineBlind;
})()
