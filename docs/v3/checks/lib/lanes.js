// The gap on the train from the coach's roof to the flat car, in seven lanes across the roof,
// by running straight on and by pressing the jump at the end. In a seat that stands on the train:
//   node docs/v3/checks/seat.mjs start phone new
//   node docs/v3/checks/seat.mjs do - < docs/v3/checks/lib/lanes.js
// Pass: all 14 land on the car ahead (3) and none is caught.
await P.eval(`(() => { for (const m of __bc.game.mobs.list) if (!m.dead && m.wpos.distanceTo(__bc.game.player.pos) < 200) __bc.game.mobs.dismiss(m); return 1; })()`);
const at = () => P.eval(`(() => { const g = __bc.game, o = g.story.opening, p = g.player, c = g.train.riding, v = g.train.vehicles[4]; const l = g.train.toLocal(v, p.pos, new __bc.THREE.Vector3()); return { on: c ? g.train.vehicles.indexOf(c) : null, x: +l.x.toFixed(2), y: +l.y.toFixed(2), z: +l.z.toFixed(2), caught: o.caught, gr: p.grounded, off: Math.atan2(Math.sin(v.yaw - g.cam.yaw), Math.cos(v.yaw - g.cam.yaw)) }; })()`);
for (const how of ['run on', 'press at the end']) {
  const out = [];
  for (const x of [-1, -0.7, -0.35, 0, 0.35, 0.7, 1]) {
    await H.stick(0, 0);
    await P.eval(`(() => { const g = __bc.game, v = g.train.vehicles[4]; g.story.opening.put(v, new __bc.THREE.Vector3(${x}, 4.07, 1.5)); return 1; })()`);
    await H.run(0.4);
    let a = await at();
    await H.turn(a.off, 0, 0.3); a = await at();
    if (Math.abs(a.off) > 0.05) await H.turn(a.off, 0, 0.2);
    const c0 = (await at()).caught;
    await H.stick(0, 1);
    let did = false, res = '? (on ' + (await at()).on + ')';
    for (let i = 0; i < 200; i++) {
      await P.step(1, 4); a = await at();
      if (how !== 'run on' && !did && a.z > 4.4) { did = true; await H.put(3, 105, 750); await P.step(4, 4); await H.lift(3); }
      if (a.caught > c0) { res = `caught, y ${a.y} z ${a.z}`; break; }
      if (a.on === 3 && a.gr) { res = `lands, y ${a.y} x ${a.x}`; break; }
    }
    out.push(`${x}: ${res}`);
  }
  say(`${how} -> ${out.join('; ')}`);
}
await H.stick(0, 0);
