// The clip list for docs/media/clips: frame-stepped, 30 fps of 60 Hz game
// time. shots.js is loaded first in the same scope, so MS is here.

const MEDIA_CLIPS = (() => {
  const L = 'the late save (main quest done to the Mother Lode, level 16)';
  // the combat range: open flat ground on the Lazy K, the drifter facing west
  const RX = 425, RZ = 300;
  const W = 'The Lazy K range on the East Mesa; the late save at level 16, the drifter made invulnerable';
  const arena = async (M, A, o = {}) => {
    MS.late(A); A.god();
    await MS.spot(M, A, [RX, RZ], [RX - 40, RZ], { secs: 0.2, boom: o.boom ?? 5.5, pitch: o.pitch ?? -0.15, clip: true });
  };
  const arm = (A, id, slot) => { const st = A.g.state; st.giveItem(id, 1); st.equip(id, slot); if (slot === 'ranged') A.g.combat.gunSlot = 'ranged'; };
  const foes = (A, list, aggro = true) => list.map(([k, ahead, side, lv]) => A.spawn(k, RX - ahead, RZ + side, { level: lv ?? 16, aggro }));
  const K = (id, title, o) => ({ id: 'clips/' + id, title, horse: false, ...o });
  return [
    // ---------------------------------------------------------- the land and its rides
    K('main-street', 'Walking Brasscap\'s main street', { secs: 8,
      what: 'The drifter walks down Brasscap\'s main street at sunset, past the saloon and the false fronts.',
      where: `Brasscap, from the south end of main street heading north; ${L}.`,
      why: 'The town the zone grows out of, at walking pace.',
      async setup(M, A) { MS.late(A); await MS.spot(M, A, [228, 140], [228, 60], { secs: 0.3, boom: 6, pitch: -0.08 }); },
      async act(M, A) { A.stick({ x: 0, y: 1 }); await M.secs(8); } }),
    K('horse-gallop', 'A gallop across the Lazy K', { secs: 7, horse: true, views: ['l'],
      what: 'The drifter at a gallop on the bay mare across the open range, the buttes going by.',
      where: `The Lazy K range on the East Mesa, heading west; ${L}.`,
      why: 'The horse (src/game/horse.ts) is how the mesa tops are crossed.',
      async setup(M, A) { MS.late(A); await A.put(M, 455, 320, -Math.PI / 2); M.cam({ yaw: -Math.PI / 2, pitch: -0.12, boom: 7, clip: true }); const h = A.g.horse, p = A.g.player.pos; h.warp(p.x + 1.2, p.y, p.z, -Math.PI / 2); await M.frames(3); h.mount(); await M.secs(0.4); },
      async act(M, A) { A.stick({ x: 0, y: 1 }); await M.secs(7); } }),
    K('train-ride', 'Riding the train roof', { secs: 8, views: ['l'],
      what: 'The drifter on a coach roof as the train runs down the Sorrow, the canyon walls sliding by.',
      where: `On the moving train in the Sorrow; ${L}.`,
      why: 'The train runs its loop on its own; anyone can jump aboard (src/game/train.ts).',
      async setup(M, A) { MS.late(A); A.trainAt(110); await M.frames(3); await A.onRoof(M, 4, 0, 0); const v = A.g.train.vehicles[4]; M.cam({ yaw: v.yaw + 1.9, pitch: -0.12, boom: 11, clip: true }); await M.secs(0.5); },
      async act(M, A) { await M.secs(8); } }),
    K('train-driving', 'Driving the train', { secs: 8,
      what: 'The drifter at the throttle, opening the locomotive up across the trestle over the Sorrow.',
      where: `In the locomotive cab, the stick held forward; ${L} (Bess beaten, so the train is owned).`,
      why: 'Once Bess is down the train is the drifter\'s to drive.',
      async setup(M, A) { MS.late(A); const t = A.g.train; A.trainAt(60); await M.frames(3); await A.onRoof(M, 0, 0, 0); await M.frames(5); t.setDriving(true); await M.secs(0.3); },
      async act(M, A) { A.stick({ x: 0, y: 1 }); await M.secs(8); } }),
    K('longrope', 'Down the Longrope', { secs: 7,
      what: 'The drifter takes the bar and slides the Longrope wire down over the canyon toward the Needles.',
      where: `The Longrope, from its top stand; ${L}.`,
      why: 'The ziplines (src/game/zipline.ts) carry the drifter down from the heights.',
      async setup(M, A) { MS.late(A); const z = A.g.zipline.lines.find((l) => l.def.id === 'longrope'); await A.put(M, z.stand.x, z.stand.z, z.heading(), z.stand.y); M.cam({ yaw: z.heading(), pitch: -0.15, boom: 7, clip: true }); await M.secs(0.3); },
      async act(M, A) { const zl = A.g.zipline; zl.take(zl.lines.find((l) => l.def.id === 'longrope')); await M.secs(7); } }),
    K('long-drop', 'Down the Long Drop', { secs: 7,
      what: 'The Long Drop\'s cage sent down the cliff with the drifter aboard, the canyon floor coming up.',
      where: `In the Long Drop's cage, sent down from the rim; ${L}.`,
      why: 'The lifts (src/game/rides.ts) link the mesa tops and the canyon floor.',
      async setup(M, A) { MS.late(A); const lift = A.g.rides.lifts.find((l) => l.def.id === 'long_drop'); await A.put(M, lift.def.x, lift.def.z, Math.PI, lift.cy + 0.2); M.cam({ yaw: Math.PI - 0.9, pitch: -0.25, boom: 10, clip: false }); await M.secs(0.3); },
      async act(M, A) { A.g.rides.lifts.find((l) => l.def.id === 'long_drop').send(0); await M.secs(7); } }),
    K('ore-cart', 'Faster Than a Fuse', { secs: 8,
      what: 'The ore-cart run in the Hollow: the drifter rides a mine cart down the rails through the workings.',
      where: `The Hollow, the ore-cart run started; ${L}.`,
      why: 'The carts (src/game/carts.ts) and their timed run.',
      async setup(M, A) { MS.late(A); A.god(); await A.put(M, 150, 47.6, Math.PI / 2, 120); M.cam({ yaw: Math.PI / 2, pitch: -0.12, boom: 6, clip: true }); await M.secs(0.3); A.g.carts.board(); await M.secs(0.3); A.g.extras.activities.start('act_ore_cart'); await M.secs(3.6); },
      async act(M, A) { A.stick({ x: 0, y: 1 }); await M.secs(8); } }),
    K('dust-storm', 'The dust storm', { secs: 8, weather: 'storm',
      what: 'The dust storm over Rosa\'s camp on the river flat: the drifter by the wagons, the canyon walls and the Widow\'s Needle gone to haze, the dust blowing through.',
      where: `The Sorrow by Rosa's camp, in the dust storm; ${L}.`,
      why: 'The zone\'s only weather (the sun never moves, so there is no night).',
      async setup(M, A) { MS.late(A); await MS.spot(M, A, [336, 16.8, 300], [292, 244], { secs: 0.3, pitch: 0.15 }); },
      async act(M, A) { A.stick({ x: 0, y: 1 }); await M.secs(8); } }),
    // ---------------------------------------------------------- the fight
    K('maul-quake', 'The maul against a gang', { secs: 6,
      what: 'The Trestle Breaker maul against three outlaws: swings, then Quake Slam bursting the ground round the drifter.',
      where: `${W}; three level 16 Tin Hands spawned close.`,
      why: 'Melee and its skills (src/game/combat.ts).',
      async setup(M, A) { await arena(M, A); arm(A, 'maul_trestle', 'melee'); A.g.combat.setStance('melee'); foes(A, [['tin_cutthroat', 3, -0.8], ['tin_bruiser', 3.4, 1.2], ['tin_cutthroat', 4, 2.2]]); await M.secs(0.3); },
      async act(M, A) { for (let i = 0; i < 3; i++) { A.tap('attack'); await M.secs(0.55); } A.tap('skill1'); await M.secs(1.6); A.tap('skill2'); await M.secs(2.3); } }),
    K('revolvers', 'Fanning the hammer', { secs: 6,
      what: 'Ash and Ember, the twin revolvers: shots at outlaws walking in, then the hammer fanned.',
      where: `${W}; three level 16 Tin Hands spawned 8-10 m ahead.`,
      why: 'The gun stance and its skills.',
      async setup(M, A) { await arena(M, A, { pitch: -0.03 }); arm(A, 'rev_ash_and_ember', 'ranged'); A.g.combat.setStance('gun'); foes(A, [['tin_gunhand', 9, 0.5], ['tin_cutthroat', 10, -2], ['tin_bruiser', 8, 2.5]]); await M.secs(0.4); },
      async act(M, A) { for (let i = 0; i < 4; i++) { A.tap('attack'); await M.secs(0.45); } A.tap('skill1'); await M.secs(4); } }),
    K('dynamite', 'Dynamite into a gang', { secs: 5,
      what: 'A stick of dynamite lobbed into three outlaws, the blast throwing them.',
      where: `${W}; three level 16 Tin Hands spawned 8-10 m ahead.`,
      why: 'Thrown dynamite, the drifter\'s area attack.',
      async setup(M, A) { await arena(M, A, { boom: 6, pitch: -0.2 }); foes(A, [['tin_cutthroat', 9, -1], ['tin_bruiser', 10, 1.5], ['tin_gunhand', 8.5, 2.5]], false); await M.secs(0.3); },
      async act(M, A) { await M.secs(0.5); A.tap('dynamite'); await M.secs(4.5); } }),
    K('fight-desktop', 'A fight on desktop', { secs: 7, views: ['d'],
      what: 'The same range fight on the desktop HUD: the maul through a gang of rustlers and gunhands.',
      where: `${W}; four level 16 Tin Hands spawned close; desktop 1440x900.`,
      why: 'The desktop layout of the same HUD.',
      async setup(M, A) { await arena(M, A); arm(A, 'maul_trestle', 'melee'); A.g.combat.setStance('melee'); foes(A, [['tin_cutthroat', 3, -0.8], ['tin_bruiser', 3.4, 1.2], ['tin_gunhand', 7, 3], ['tin_cutthroat', 5, -3]]); await M.secs(0.3); },
      async act(M, A) { for (let i = 0; i < 4; i++) { A.tap('attack'); await M.secs(0.5); } A.tap('skill1'); await M.secs(1.5); A.stick({ x: 1, y: 0 }); A.tap('dodge'); await M.secs(0.3); A.stick(null); A.tap('skill2'); await M.secs(3.2); } }),
    K('duel', 'A duel on main street', { secs: 10,
      what: 'A duel with Dandy Jim Pettibone on main street: his introduction, the stand-off, "Draw!", and the drifter\'s shot between the eyes.',
      where: `Brasscap main street, the duel with Dandy Jim started; ${L}.`,
      why: 'Duels are their own fight (src/game/duels.ts).',
      async setup(M, A) { MS.late(A); await MS.spot(M, A, [228, 76], [228, 59], { secs: 0.3 }); A.cameraFree(); },
      async act(M, A) { const d = A.g.duels; d.start('act_duel_dandy_jim'); for (let i = 0; i < 540 && !(d.run && d.run.phase === 'draw'); i++) await M.frames(1); await M.secs(0.12); A.tap('attack'); for (let k = 0; k < 8 && d.run && d.run.phase === 'draw'; k++) { await M.secs(0.12); A.tap('attack'); } } }),
    K('boss-bess', 'Boiler Bess on her train', { secs: 8,
      what: 'Boiler Bess Maddox and her Tin Hand crew on the cars of the runaway train, fighting the drifter on the roofs.',
      where: 'The railroad in the canyon, on a boxcar roof of the moving train; the save at "Running the Gauntlet" (level 11); the drifter invulnerable.',
      why: 'The train fight: Bess and her crew ride the cars.',
      async setup(M, A) { A.story('mq08', 11, { take: true }); A.god(); A.trainAt(60); await M.frames(3); await A.onRoof(M, 2, 2, 0); const v = A.g.train.vehicles[2]; M.cam({ yaw: v.yaw, pitch: -0.12, boom: 6, clip: true }); await M.secs(1.0); },
      async act(M, A) { A.g.combat.setStance('gun'); for (let i = 0; i < 10; i++) { A.tap('attack'); await M.secs(0.6); } A.tap('dynamite'); await M.secs(2); } }),
    K('silver-queen', 'The Silver Queen hunts the train', { secs: 8, views: ['l'],
      what: 'The Silver Queen, the great silver serpent, pacing the train beside the line while the drifter rides the roof.',
      where: 'Riding the coach roof of the moving train; the save at "The Silver Queen" (level 20) with the points thrown; the drifter invulnerable.',
      why: 'The finale: she hunts the train from the ground beside it.',
      async setup(M, A) {
        A.story('mq13', 20, { take: true }); const Q = A.g.rpg.quests; Q.advance('mq13'); Q.advance('mq13'); A.god();
        A.trainAt(60); await M.frames(3); await A.onRoof(M, 3, 0, 0); await M.secs(2.5);
        const q = A.g.queen.mob, p = A.g.player.pos; const yaw = q ? Math.atan2(q.wpos.x - p.x, q.wpos.z - p.z) : A.g.train.vehicles[3].yaw;
        M.cam({ yaw, pitch: 0.05, boom: 7, clip: true }); await M.secs(0.3);
      },
      each(M, A) { const q = A.g.queen.mob, p = A.g.player.pos; if (q) M.cam({ yaw: Math.atan2(q.wpos.x - p.x, q.wpos.z - p.z), pitch: 0.05, boom: 7, clip: true }); },
      async act(M, A) { A.g.combat.setStance('gun'); for (let i = 0; i < 12; i++) { A.tap('attack'); await M.secs(0.65); } } }),
    K('raid', 'A Tin Hand raid', { secs: 8,
      what: 'A Tin Hand raid on Brasscap: the outlaws come down main street and the drifter wades in with the maul.',
      where: `Brasscap main street, the raid happening started; ${L}; the drifter invulnerable.`,
      why: 'Happenings roll up on their own as the drifter roams (src/game/extras/happenings.ts).',
      async setup(M, A) { MS.late(A); A.god(); arm(A, 'maul_trestle', 'melee'); A.g.combat.setStance('melee'); await MS.spot(M, A, [226, 124], [226, 140], { secs: 0.3, boom: 7, pitch: -0.1, clip: true }); A.happening('hap_raid'); await M.secs(3.5); const r = A.g.extras.happenings.run; MEDIA.notes.push('raid mobs ' + (r ? r.mobs.length + ' site ' + Math.round(r.site.x) + ',' + Math.round(r.site.z) : 'none')); },
      each(M, A) { const r = A.g.extras.happenings.run, p = A.g.player.pos; const m = r && r.mobs.filter((x) => !x.dead).sort((a, b) => a.wpos.distanceTo(p) - b.wpos.distanceTo(p))[0]; if (m) { const yaw = Math.atan2(m.wpos.x - p.x, m.wpos.z - p.z); M.cam({ yaw, pitch: -0.1, boom: 7, clip: true }); A.stick(m.wpos.distanceTo(p) > 2.5 ? { x: 0, y: 1 } : null); } },
      async act(M, A) { for (let i = 0; i < 14; i++) { await M.secs(0.55); A.tap(i % 5 === 4 ? 'skill1' : 'attack'); } } }),
  ];
})();
