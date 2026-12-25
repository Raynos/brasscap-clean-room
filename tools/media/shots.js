// The still shot list for docs/media (see the kit's shots template for the
// item fields). Runs in the page after runner.js and adapter.js; node reads
// it too, so nothing at the top level may touch the page.
//
// Positions are game metres (x east, z south, y up); see the conventions at
// the top of adapter.js. Places are from src/world/pois.ts and the first
// sights from src/game/data/vistas.ts.

/** staging helpers shared by shots.js and clips.js */
const MS = {
  /** a late save: the main quest done up to the Mother Lode, at level 16 */
  late(A) { A.story('mq12', 16, { take: true }); },
  /**
   * the drifter at `at` ([x, z] on the top surface, or [x, y, z] on the floor
   * under y) looking at `look` ([x, z]); the boom behind, held. o: pitch, boom,
   * turn (camera yaw offset), face (the drifter's own yaw), secs, clip
   */
  async spot(M, A, at, look, o = {}) {
    o = M.lens(o); at = o.at ?? at; look = o.look ?? look;
    const [x, y, z] = at.length === 3 ? at : [at[0], null, at[1]];
    const yaw = Math.atan2(look[0] - x, look[1] - z);
    await A.put(M, x, z, o.face ?? yaw, y);
    M.cam({ yaw: yaw + (o.turn ?? 0), pitch: o.pitch ?? -0.1, boom: o.boom ?? 8, clip: o.clip ?? false });
    await M.secs(o.secs ?? 1.6);
    A.hideClutter();
  },
  /**
   * the drifter `dist` m out from `c` ([x, z] or [x, y, z]) on the side the
   * compass bearing `deg` points to (0 = south, 90 = east), facing `c`; the
   * boom behind. o: dist, boom, pitch, turn, clip, secs
   */
  async orbit(M, A, c, deg, o = {}) {
    o = M.lens(o); deg = o.deg ?? deg;
    const [x, y, z] = c.length === 3 ? c : [c[0], null, c[1]];
    const r = (deg * Math.PI) / 180, d = o.dist ?? 7;
    const px = x + Math.sin(r) * d, pz = z + Math.cos(r) * d, yaw = Math.atan2(-Math.sin(r), -Math.cos(r));
    await A.put(M, px, pz, yaw, y);
    M.cam({ yaw: yaw + (o.turn ?? 0), pitch: o.pitch ?? -0.14, boom: o.boom ?? 9, clip: o.clip ?? false });
    await M.secs(o.secs ?? 1.6);
    A.hideClutter();
  },
  /**
   * Ma Hobb brought to her last blow, the way it goes in play: she chains a lit keg to the drifter,
   * who drags it to the rain butt and drowns the fuse, and only then can she be finished.
   */
  async hobbHeld(M, A) {
    const g = A.g, T = g.systems.find((s) => s.tricks !== undefined).tricks, id = 'boss_ma_hobb'; let on = true;
    A.after(() => {
      if (!on || T.now !== 'chained' || g.bossStage.active) return;
      const p = g.player.pos, t = T.butt, y = g.cam.yaw, dx = t.x - p.x, dz = t.z - p.z, n = Math.hypot(dx, dz) || 1;
      A.stick({ x: -(dx * Math.cos(y) - dz * Math.sin(y)) / n, y: (dx * Math.sin(y) + dz * Math.cos(y)) / n });
    });
    let was = false;
    const ok = await M.until(() => { if (T.now === 'chained') was = true; else if (was) { was = false; A.stick(null); } if (T.now === 'none' && !g.bossStage.active) A.hurt(id, 0); return A.piece() === 'hold'; }, 6000);
    on = false; A.stick(null); if (!ok) M.notes.push('hobb: not held');
  },
  /** a fixed lens from `from` at `at` (both [x, y, z]), the drifter parked at `park` ([x, z] or [x, y, z]) */
  async lens(M, A, from, at, o = {}) {
    o = M.lens(o); from = o.from ?? from; at = o.at ?? at;
    const p = o.park ?? [from[0], from[2]];
    const [x, y, z] = p.length === 3 ? p : [p[0], null, p[1]];
    await A.put(M, x, z, o.face ?? Math.atan2(at[0] - x, at[2] - z), y);
    M.cam({ pos: from, at, fov: o.fov ?? 50 });
    await M.secs(o.secs ?? 1.6);
    A.hideClutter();
  },
};

const MEDIA_SECTIONS = {
  zone: ['The zone, part by part', 'Every part of the map: the mesa tops, the canyon and the mines inside the rock. The HUD is on, as a player sees it. The sun never moves (the zone is one long sunset), so there is no night; the dust storm is the only weather. Most stills stand in a late save (the main quest done up to the Mother Lode, level 16); the few that do not say so.'],
  golden: ['Golden frames', 'Fixed lenses with the HUD off: the frames every change to the look is measured against. Each names its lens and save, so a re-shoot frames the same picture.'],
  hud: ['The HUD', 'The HUD in its contexts and every panel, in portrait and landscape (touch) and on desktop. Files end -p, -l or -d for the layout.'],
  combat: ['Combat', 'Weapons, skills, enemies, elites and bosses, staged with the drifter made invulnerable and the camera held.'],
  features: ['Features', 'One showcase per system.'],
  clips: ['Clips', 'Short gameplay videos, each 10 s or less, H.264 at 30 fps with no sound, frame-stepped on a fixed clock.'],
};

const Z = (id, title, setup, o = {}) => ({ id: 'zone/' + id, title, horse: false, ...o, setup });

const MEDIA_SHOTS = [
  // ================================================================ zone: the mesa tops
  Z('arrival', 'Stepping off the stage at the North Trailhead', async (M, A) => { await MS.spot(M, A, [250, 14], [228, 84]); }, {
    what: 'A new save at level 1: the drifter on the stage road north of Brasscap, the water tower, the false fronts and two buttes ahead; the tracker says "Talk to Kenji Sato".',
    where: 'North Mesa, the North Trailhead.', why: 'The first frame a player sees; the only still at level 1.' }),
  Z('main-street', 'Main Street, Brasscap', async (M, A) => { MS.late(A); await MS.spot(M, A, [228, 46], [228, 100]); }, {
    what: 'Main street from its north end: the telegraph office, the bank and the Brass Bell on the left, the sheriff on the right, green and gold flags out on every front, people on the boardwalks and the buttes closing the far end.',
    where: 'North Mesa, Brasscap, at the north end of the street.', why: 'The hub town; every errand starts here.' }),
  Z('saloon', 'The Brass Bell Saloon', async (M, A) => { MS.late(A); await MS.spot(M, A, [230, 84], [242, 75], { boom: 7 }); }, {
    what: 'The Brass Bell with its red front, balcony and lamps, seen past the shingle roof of the town well.',
    where: 'Brasscap, the east side of main street, from beside the well.', why: 'The heart of the town: Big Mags Dolan keeps it, and the story keeps coming back to it.' }),
  Z('sheriff', "The sheriff's office and the bounty board", async (M, A) => { MS.late(A); await MS.orbit(M, A, [214, 62], 90); }, {
    what: 'The sheriff\'s office with its lamps lit, the wall of wanted posters beside it and its prompt, "Read the bounty board".',
    where: 'Brasscap, the west side of main street.', why: 'Bounties are the side-content loop; Sheriff Ada Larkin gives the main quest.' }),
  Z('gunsmith', "Fitch's Guns", async (M, A) => { MS.late(A); await MS.orbit(M, A, [212, 86], 90); }, {
    what: 'Fitch\'s Guns, one lamp on the porch, the water trough in front and the prompt to talk to Gideon Fitch; Mesa House, the hotel, on the right.',
    where: 'Brasscap, the west side of main street.', why: 'The weapon shop.' }),
  Z('store', 'Quint Mercantile', async (M, A) => { MS.late(A); await MS.orbit(M, A, [242, 98], 270); }, {
    what: 'The Quint Mercantile and, beside it, the green assay office; townsfolk in the road and the prompt to talk to Odalys Quint.',
    where: 'Brasscap, the east side of main street.', why: 'Tonics, dynamite and kit are bought here.' }),
  Z('livery', 'Reed Livery', async (M, A) => { MS.late(A); await MS.orbit(M, A, [200, 106], 90); }, { lens: { l: { boom: 6 }, d: { boom: 6 } },
    what: 'The big sliding door of the red livery barn, the miners\' tents beyond it and the prompt to talk to Tobias Reed.',
    where: 'Brasscap, the south-west corner of town.', why: 'Where the horse comes from.' }),
  Z('depot', 'Brasscap Depot', async (M, A) => { MS.late(A); await MS.orbit(M, A, [236, 126], 225, { dist: 9 }); }, {
    what: 'Brasscap Depot under its green sign, a covered wagon in front, in the dust that hangs over the south end of town.',
    where: 'Brasscap, the south end of main street.', why: 'The town end of the railroad business; the track itself runs down in the canyon.' }),
  Z('consolidated-head', 'Consolidated No. 1 Shaft', async (M, A) => { MS.late(A); await MS.spot(M, A, [200, 92], [186, 96]); }, {
    what: 'The Consolidated headframe against the low sun, miners\' tents and a blue pavilion round its foot.',
    where: 'North Mesa, west of town.', why: 'The lift here goes down into the mines inside the mesa (quest "Going Down").' }),
  Z('long-drop-top', 'The Long Drop, from the rim', async (M, A) => { MS.late(A); await MS.spot(M, A, [247, 250.6, 144], [258, 187], { boom: 10, pitch: -0.35 }); }, {
    what: 'The path to the head of the Long Drop: the winding gear and its fence at the rim, the canyon wall across the gap behind it.',
    where: 'North Mesa, the south rim behind the depot.', why: 'The Long Drop links the mesa top and the canyon (quest "The Long Drop").' }),
  Z('pruitt', 'Pruitt Homestead', async (M, A) => { MS.late(A); await MS.orbit(M, A, [142, 72], 180, { dist: 14, boom: 10, pitch: -0.1 }); }, {
    what: 'The Pruitt log cabin with its stone chimney, the vegetable garden and its fence, and two buttes behind.',
    where: 'North Mesa, on the way to Telegraph Hill.', why: 'An early quest giver; the bottle-shooting fence is here.' }),
  Z('telegraph-hill', 'Telegraph Hill', async (M, A) => { MS.late(A); await MS.orbit(M, A, [78, 32], 225, { dist: 16, boom: 10, pitch: -0.05 }); }, {
    what: 'Telegraph Hill at the edge of the mesa: the poles and their wires, broken rock underfoot, spires on the skyline.',
    where: 'North Mesa, the north-west corner.', why: 'The level 1-3 area.' }),
  Z('needles', 'The Needles', async (M, A) => { MS.late(A); await MS.spot(M, A, [437, 264, 52], [440, 80], { pitch: -0.08, boom: 6 }); }, {
    what: 'The camp at the Needles, up on the rock: a barrel, a signpost and a lean-to in hard gold light, a butte filling the gap ahead.',
    where: 'North Mesa, the north-east corner, on the rock at (437, 52).', why: 'A level 4-6 area of spires.' }),
  Z('coach-bridge', 'Coach Bridge over Stagecoach Draw', async (M, A) => { MS.late(A); await MS.spot(M, A, [150, 116], [138, 132]); }, {
    what: 'The road out of town to Coach Bridge, its tall timber frame and name board and the toll shed, the sun low to the west.',
    where: 'North Mesa, its south-west edge.', why: 'The road from town to the West Mesa crosses here.' }),
  Z('lazy-k', 'The Lazy K gate', async (M, A) => { MS.late(A); await MS.spot(M, A, [474, 254], [492, 248], { boom: 7 }); }, {
    what: 'The Lazy K gate with its board and steer skull, the trail through it and open range beyond.',
    where: 'East Mesa, the ranch.', why: 'Quest "The Lazy K", the horse race and the stampede happen here.' }),
  Z('lazy-k-barn', 'The Lazy K barn', async (M, A) => { MS.late(A); await MS.orbit(M, A, [430, 250], 180); }, {
    what: 'The yard of the Lazy K: the red barn, the ranch house on the left, wagons, hay and a saguaro under the cliff.',
    where: 'East Mesa, the ranch yard.', why: 'Walt Kessler\'s ranch, the heart of the East Mesa.' }),
  Z('anvil-butte', 'Anvil Butte', async (M, A) => { MS.late(A); await MS.orbit(M, A, [466, 296], 180, { dist: 12, boom: 10 }); }, {
    what: 'Cactus and scrub under Anvil Butte, whose broken red wall fills half the sky.',
    where: 'East Mesa, south of the ranch.', why: 'Open range between the ranch and the Sisters.' }),
  Z('boot-hill', 'Boot Hill', async (M, A) => { MS.late(A); await MS.spot(M, A, [160, 226], [128, 238]); }, {
    what: 'Boot Hill: crosses and headstones round an unroofed chapel, under the foot of Mission Butte.',
    where: 'West Mesa, Boot Hill.', why: 'Brother Ignacio is here; the way up to the mission starts here.' }),
  Z('mission-gate', 'The Mission Gate', async (M, A) => { MS.late(A); await MS.spot(M, A, [136, 238], [120, 238]); }, { horse: false,
    what: 'The long stair cut into Mission Butte, up to the lit iron gate.',
    where: 'West Mesa, the foot of Mission Butte.', why: 'The way into the first dungeon, the Mission of the Brass Bell.' }),
  Z('mission', 'Inside the Mission of the Brass Bell', async (M, A) => { MS.late(A); await MS.orbit(M, A, [92, 336, 236], 0); }, {
    what: 'The mission court on the top of the butte: the well, whitewashed arches, a dead tree and strings of lanterns, the desert far below.',
    where: 'West Mesa, the top of Mission Butte.', why: 'The first dungeon, where the Deacon is fought (here after he is beaten, with flags and lanterns up).' }),
  Z('preacher', 'The Preacher', async (M, A) => { MS.late(A); await MS.orbit(M, A, [30, 296], 180, { dist: 45, pitch: 0.15, clip: true }); }, {
    what: 'The foot of the Preacher, a red spire too tall for the frame, a line of grave markers and a vulture in front of it.',
    where: 'West Mesa, its far west edge.', why: 'A landmark seen from the mission.' }),
  Z('houses-rim', 'The Hanging Houses, from the rim', async (M, A) => { MS.late(A); await MS.spot(M, A, [103, 259.6, 276.5], [84, 277], { pitch: -0.1, boom: 5.5, clip: true }); }, {
    what: 'The way in to the Hanging Houses: a sign, "Come on down, mind the fourth rung", paper lanterns and a path between the butte and the drop.',
    where: 'West Mesa, the rim above the canyon wall.', why: 'The top of the outlaw hideout; quest "The Hanging Houses" climbs it. The sign and the lanterns are new since Ma Hobb was beaten.' }),
  Z('houses-yard', 'A yard in the Hanging Houses', async (M, A) => { MS.late(A); await MS.spot(M, A, [107, 212.5, 277], [96, 275], { pitch: -0.1, boom: 5, clip: true }); }, {
    what: 'A shelf of the Hanging Houses: adobe walls, a brazier, crates and a table with bottles, the canyon open on the left.', where: 'The canyon wall under the West Mesa rim, the upper decks of the Hanging Houses.', why: 'The outlaw hideout is a town on the wall, not one shack; its decks are walked in quest "The Hanging Houses".' }),
  Z('hollis', 'Hollis Homestead', async (M, A) => { MS.late(A); await MS.orbit(M, A, [300, 432], 0); }, { lens: { l: { dist: 12, boom: 6, pitch: -0.15 }, d: { dist: 12, boom: 6, pitch: -0.15 } },
    what: 'Hollis Homestead: a white picket fence, washing on the line, a windmill, and the sign of the old Hollis shaft on the right.',
    where: 'South Mesa.', why: 'The South Mesa homesteads, on the way to the High Rim.' }),
  Z('gallery', 'The shooting gallery', async (M, A) => { MS.late(A); await MS.spot(M, A, [195, 74], [180, 74], { pitch: -0.03, boom: 6 }); }, { horse: false,
    what: "The painted booth of the shooting gallery round the back of Fitch's Guns, red and white stripes and a rock cliff behind.", where: "Brasscap, west of main street, from beside the gunsmith's.",
    why: 'A place to play in town (src/game/extras/activities.ts); shooting it is in features/gallery.' }),
  Z('longrope-stand', 'The Longrope', async (M, A) => { MS.late(A); await MS.spot(M, A, [376, 262.1, 78], [421, 188], { pitch: -0.1, boom: 6 }); }, { horse: false,
    what: 'The top stand of the Longrope: a timber frame with a lamp, the bar on its wire and the rope bridge hanging away across the canyon.', where: 'North Mesa, the rim at the Needles, looking south to the East Mesa.',
    why: 'The long way across the canyon, by the bridge or down the wire (src/game/zipline.ts).' }),
  Z('devils-staircase', "Stagecoach Draw from the Devil's Staircase", async (M, A) => { MS.late(A); await MS.spot(M, A, [20, 238.3, 52], [60, 80], { pitch: -0.12, boom: 7 }); }, { horse: false,
    what: 'The head of Stagecoach Draw: red ledges stepping down between two walls, Coach Bridge a thin line across the gap ahead.', where: 'The north-west corner, at (20, 52), looking down the draw.',
    why: 'The walking way down from the North Mesa into the canyon.' }),
  Z('south-trailhead', 'The South Trailhead', async (M, A) => { MS.late(A); await MS.spot(M, A, [216, 496], [216, 470], { pitch: -0.02, boom: 7 }); }, { horse: false,
    what: 'The South Trailhead: a survey tripod, a tent and a rope fence under the spires of the High Rim.', where: 'South Mesa, the south edge of the map, looking north.',
    why: 'One of the four ways onto the mesa, and a place to travel to.' }),
  Z('long-drop-foot', 'The foot of the Long Drop', async (M, A) => { MS.late(A); await MS.spot(M, A, [258, 22.6, 187], [265, 207], { pitch: 0.15, boom: 6 }); }, { horse: false,
    what: "The landing at the foot of the Long Drop under its timber roof, the lift's name board and lever, Brasscap Halt's red roof beyond the rail.", where: "The canyon floor at Brasscap Halt, on the lift's landing.",
    why: 'Where the lift from the town comes down to the railroad (src/game/rides.ts).' }),
  Z('high-rim', 'The High Rim', async (M, A) => { MS.late(A); await MS.spot(M, A, [379, 372.3, 450], [330, 380], { pitch: -0.14, boom: 6.5 }); }, {
    what: 'The view north from the High Rim: two wind-bent junipers, red spires and the whole canyon country going off into haze.',
    where: 'South Mesa, the High Rim, at (379, 450).', why: 'The highest walkable ground, and Old Thunder\'s at the end.' }),
  Z('sentinels', 'The Sentinels', async (M, A) => { MS.late(A); await MS.orbit(M, A, [468, 482], 270, { dist: 45, pitch: 0.15, clip: true }); }, {
    what: 'The Sentinels, two tall red spires side by side, behind a boulder and dry grass.',
    where: 'South Mesa, the south-east corner.', why: 'A landmark at the edge of the zone.' }),
  // ================================================================ zone: the bench and the canyon
  Z('perdition', 'Perdition, the ghost town on the bench', async (M, A) => { MS.late(A); await MS.orbit(M, A, [178, 123, 279], 90); }, {
    what: 'Perdition from its well: the gallows stair, the church and a wall of wanted posters, one street under the canyon wall.',
    where: 'The canyon, the bench halfway down.', why: 'Old Jubal\'s ghost town; the duel at the gallows is here.' }),
  Z('perdition-street', 'Perdition main street', async (M, A) => { MS.late(A); await MS.orbit(M, A, [186, 123, 279], 270); }, { horse: false,
    what: 'The other way down Perdition\'s street: the undertaker\'s, a broken cart and an empty two-storey front with the sky in its windows.',
    where: 'The canyon, the bench; the drifter at the west end of the street.', why: 'The ghost town is the stop halfway down.' }),
  Z('houses-landing', 'The Hanging Houses from the landing', async (M, A) => { MS.late(A); await MS.spot(M, A, [86, 18.4, 340], [95, 298], { pitch: 0.3, boom: 7 }); }, {
    what: 'The landing below the Hanging Houses, dressed with bunting, lanterns and green flags, the canyon wall going up behind it. Weak: the landing\'s own rail runs across the drifter.', where: 'The canyon floor, Ma Hobb\'s landing on the Sorrow.', why: 'The whole wall of houses is seen from the river, top to bottom.' }),
  Z('gulch', 'Rattlesnake Gulch', async (M, A) => { MS.late(A); await MS.orbit(M, A, [356, 123, 332], 120, { boom: 7.5, turn: -0.12 }); }, {
    what: 'Rattlesnake Gulch: a steep orange slope down to the Sorrow, far below between two walls.',
    where: 'The canyon, the bench at Rattlesnake Gulch, looking west.', why: 'A level 7-9 area, where the bench drops toward the river.' }),
  Z('halt', 'Brasscap Halt', async (M, A) => { MS.late(A); await MS.orbit(M, A, [264, 19, 206], 0); }, {
    what: 'Brasscap Halt from the track: the depot building, its signs and lamps, people waiting on the platform.',
    where: 'The canyon floor at the foot of the Long Drop.', why: 'The train stops here; the handcar run starts here.' }),
  Z('perdition-sign', 'The trail sign to Perdition', async (M, A) => { MS.late(A); await MS.spot(M, A, [236, 20.1, 282], [227, 322], { pitch: 0.2, clip: true }); }, { lens: { p: { turn: -0.17 } },
    what: 'A lamplit signpost, "Perdition, 1 mile, no law", under the striped canyon wall.',
    where: 'The canyon floor by the trestle, below the bench.', why: 'The trail up to the ghost town starts here.' }),
  Z('bench-shelf', 'The canyon from the bench shelf', async (M, A) => { MS.late(A); await MS.spot(M, A, [226.6, 50, 277.15], [229, 318], { pitch: -0.3 }); }, {
    what: 'A timber gallery on the canyon wall with the trestle and the green river straight below it.',
    where: 'The canyon wall above the trestle.', why: 'A first-sight view: the river and the rail together.' }),
  Z('widows-needle', "The Widow's Needle", async (M, A) => { MS.late(A); await MS.spot(M, A, [346, 19, 306], [292, 250], { pitch: 0.12 }); }, {
    what: 'The Widow\'s Needle, a great pillar of banded rock standing out from the canyon wall, over Rosa\'s wagon and tents. Weak: in portrait it nearly fills the frame and stops reading as a pillar.',
    where: 'The canyon floor, by the Sorrow.', why: 'A landmark of the canyon and the place where the train is waited for in "Running the Gauntlet".' }),
  Z('rosa-camp', "Rosa's camp", async (M, A) => { MS.late(A); await MS.spot(M, A, [344, 19, 300], [330, 292]); }, {
    what: 'Rosa Vega\'s camp on the cracked river flat: her wagon, three canvas tents and a line of scrub under the wall.',
    where: 'The canyon floor, by the Sorrow.', why: 'Rosa teaches the lariat here (quest "Rope and Iron").' }),
  Z('camp-narrows', 'Tin Camp: The Narrows', async (M, A) => { MS.late(A); await MS.spot(M, A, [376, 19, 196], [392, 186]); }, {
    what: 'The stockade at the Narrows, sharpened logs with torches and a red banner, its gate hanging open.',
    where: 'The canyon floor, east of the halt.', why: 'The outlaws\' camps along the railroad are cleared one by one.' }),
  Z('camp-inside', 'Inside a Tin Hand camp', async (M, A) => { MS.late(A); await MS.orbit(M, A, [392, 19, 186], 0); }, {
    what: 'Inside the same stockade: a cookfire with a spit, a watchtower, chests along the wall and a Tin Hand banner over the gate.',
    where: 'The canyon floor, the same camp.', why: 'What a camp holds once it is cleared.' }),
  Z('camp-widows-bend', "Tin Camp: Widow's Bend", async (M, A) => { MS.late(A); await MS.spot(M, A, [250, 19, 252], [262, 262]); }, {
    what: 'The round stockade at Widow\'s Bend with its torches and banners, close by the railroad track.',
    where: 'The canyon floor, Widow\'s Bend.', why: 'A second Tin Hand camp, beside the track.' }),
  Z('east-portal', 'The East Portal', async (M, A) => { MS.late(A); await MS.orbit(M, A, [447, 20, 191], 180); }, {
    what: 'The East Portal, a stone arch with lamps, the track going into it and a semaphore at its side.',
    where: 'The canyon, the east end.', why: 'The track goes into the rock here and loops under the South Mesa.' }),
  Z('west-portal', 'The West Portal', async (M, A) => { MS.late(A); await MS.orbit(M, A, [97, 20, 396], 180); }, {
    what: 'The West Portal: the track running to the tunnel mouth, a camp and a water tank beside it.',
    where: 'The canyon, the west end.', why: 'The other mouth of the tunnel loop.' }),
  // ================================================================ zone: inside the mesas
  Z('hollow', 'The Hollow', async (M, A) => { MS.late(A); await MS.spot(M, A, [150, 120, 60], [132, 52]); }, {
    what: 'The Hollow: a town of galleries under strings of lanterns, a plank walk to the great stalagmite in the middle, Wen Li by it.',
    where: 'Inside the North Mesa, the Hollow.', why: 'The hub of the mines (quest "Going Down").' }),
  Z('candlewick', 'Candlewick camp', async (M, A) => { MS.late(A); await MS.spot(M, A, [140, 120, 58], [132, 52]); }, {
    what: 'Candlewick, the miners\' camp: the company store, tables with lanterns and candles, a chest to open by the stalagmite.',
    where: 'Inside the North Mesa, the Hollow.', why: 'Agnes Thorne\'s camp; the miners\' vendor.' }),
  Z('pump-house', 'The Pump House', async (M, A) => { MS.late(A); await MS.orbit(M, A, [300, 60, 60], 0); }, {
    what: 'The Pump House: the great flywheel over its brick bed, red steam pipes and a panel of gauges.',
    where: 'Inside the North Mesa, the Consolidated workings.', why: 'The upper mines, level 13-15.' }),
  Z('sump', 'The Sump', async (M, A) => { MS.late(A); await MS.spot(M, A, [162, 12, 84], [162, 60]); }, {
    what: 'The Sump: black water at the bottom of the mine, a half-sunk boat, a plank dock and one lamplit standpipe; the drifter is wading.',
    where: 'Inside the North Mesa, the lowest level.', why: 'The deepest part of the upper mines.' }),
  Z('underhalt', 'Underhalt station', async (M, A) => { MS.late(A); await MS.orbit(M, A, [330, 20, 470], 90); }, { lens: { l: { dist: 10, boom: 5 }, d: { dist: 10, boom: 5 } },
    what: 'The yard at Underhalt: a red caboose on the track, stacked rails and freight, the station lit at the back of the cavern. Weak: posts and wires cut across the frame.',
    where: 'Inside the South Mesa, on the tunnel loop.', why: 'Where the last train leaves from, in "The Silver Queen".' }),
  Z('deep-workings', 'The Deep Workings', async (M, A) => { MS.late(A); await MS.spot(M, A, [366, 160, 434], [380, 416]); }, {
    what: 'The Deep Workings: a brazier and an awning in the chamber, the crew\'s notice board beside a lamplit drift.',
    where: 'Inside the South Mesa.', why: 'The level 16-18 mines, on the way to the Mother Lode.' }),
  Z('mother-lode', 'The Mother Lode', async (M, A) => { MS.late(A); await MS.spot(M, A, [394, 7.2, 411], [394, 430], { pitch: 0.05 }); }, {
    what: 'The Mother Lode: blades of blue crystal, silver veins running light across the floor and Crowe\'s furnace platform at the back.',
    where: 'Inside the South Mesa, at the bottom.', why: 'The last dungeon, Tinplate Crowe\'s works.' }),
  // ================================================================ zone: the dust storm
  Z('storm-sorrow', 'A dust storm on the Sorrow', async (M, A) => { MS.late(A); await MS.spot(M, A, [346, 19, 306], [292, 250], { pitch: 0.12 }); }, {
    weather: 'storm', what: 'The dust storm on the river flat: the canyon wall gone, only the tents and the watchtower left.',
    where: 'The canyon floor, by the Sorrow.', why: 'The only weather; the same view as "The Widow\'s Needle" above.' }),
  Z('storm-camp', 'A dust storm over a Tin Hand camp', async (M, A) => { MS.late(A); await MS.spot(M, A, [250, 19, 252], [262, 262]); }, {
    weather: 'storm', what: 'The Widow\'s Bend stockade in the storm, its torches and the track lamp still showing.',
    where: 'The canyon floor, Widow\'s Bend.', why: 'The same camp as above, so the storm reads side by side.' }),
  Z('storm-sign', 'A dust storm at the Perdition sign', async (M, A) => { MS.late(A); await MS.spot(M, A, [236, 20.1, 282], [227, 322], { pitch: 0.2, clip: true }); }, { lens: { p: { turn: -0.17 } },
    weather: 'storm', what: 'The same signpost with the canyon wall gone into brown dust.',
    where: 'The canyon floor by the trestle.', why: 'The same view as "The trail sign to Perdition", so the storm reads side by side.' }),
  // ================================================================ golden: fixed lenses, HUD off, the late save
  ...GOLDEN(),
  // ================================================================ hud
  ...HUD(),
  // ================================================================ combat
  ...COMBAT(),
  // ================================================================ features
  ...FEATURES(),
];

/** the features section: one showcase per system */
function FEATURES() {
  const F = (id, title, o) => ({ id: 'features/' + id, title, keep: true, horse: false, ...o });
  const L = 'the late save (level 16)';
  /** the drifter on an activity's start mark, the activity started the game's own way, then `then` */
  const act = (id, title, actId, at, yaw, what, why, o = {}) => F(id, title, {
    horse: o.horse ?? false, what, why, where: o.where ?? `The start mark of the activity; ${L}.`,
    async setup(M, A) {
      const q = M.lens(o);
      MS.late(A); A.god();
      const [x, y, z] = at.length === 3 ? at : [at[0], null, at[1]];
      await A.put(M, x, z, yaw, y); M.cam({ yaw: yaw + (q.turn ?? 0), pitch: q.pitch ?? -0.12, boom: q.boom ?? 6, clip: true }); await M.secs(0.3);
      if (q.before) await q.before(M, A);
      A.g.extras.activities.start(actId); await M.secs(q.wait ?? 4.2);
      if (q.then) await q.then(M, A);
    } });
  /** what is in the frame, for the items below that are made from a table */
  const WHAT = {
    'scene-rim': 'Amos Clay and the drifter leaning on the fence at the rim: "I stop here most nights. Rest my feet. Look at her."',
    'scene-dollar': 'Cards on the porch of the Brass Bell, Dandy Jim Pettibone\'s feather over the green table: "House takes the dollar."',
    'scene-ledger': 'Three of the town in the street in front of the Brass Bell, come to hear what is in the Deacon\'s ledger.',
    'scene-scales': 'A man with a caged lamp at a wall in the deep of the mine, and the wall is scales.',
    'scene-wakes': 'Six glasses on the bar of the Brass Bell shivering, main street behind them, as the Queen wakes.',
    'town-held': 'Main street early in the story, when the Company has the town: its board across the road, bare fronts, luggage left in the dust and few people.',
    'town-home': 'The same street from the same place at the end: "Welcome home", flags and bunting from front to front and a crowd.',
    'room-saloon': 'The Brass Bell inside: a two-storey room with a gallery and a wheel of lamps, the long bar with its bottles, a piano and cards on a table.',
    'room-hotel': 'The front room of Mesa House: the desk with its keys, a guest at breakfast, a rocker by the stove and the stair up.',
    'room-bank': 'The bank: the teller\'s cage, the safe behind it and a patterned runner to the counter.',
    'room-assay': 'Dorothea Quill\'s assay office: scales and samples on the counter, a wall of little drawers and a lit furnace.',
    'room-sheriff': 'The sheriff\'s office: two barred cells, wanted posters, the ledger on her desk, a stove and a rack of guns.',
    'room-store': 'The Mercantile: shelves to the ceiling, "Cash on the counter", harness and tools along the wall.',
    'room-guns': 'Fitch\'s Guns: Gideon Fitch behind his counter and a wall of rifles behind him.',
    'room-telegraph': 'The telegraph office: the grille, a green lamp and a slate that says the line is open, with the count for each stop.',
  };
  /** a happening started where the drifter stands, the camera turned to it */
  const hap = (id, title, hapId, at, look, what, why, o = {}) => F(id, title, {
    what, why, where: o.where,
    async setup(M, A) {
      const q = M.lens(o);
      MS.late(A); A.god(); await MS.spot(M, A, at, look, { secs: 0.3, boom: q.boom ?? 7, pitch: q.pitch ?? -0.1, clip: true });
      A.happening(hapId); await M.secs(0.2);
      const r = A.g.extras.happenings.run, p = A.g.player.pos;
      if (r && r.site && q.face !== false) M.cam({ yaw: Math.atan2(r.site.x - p.x, r.site.z - p.z) + (q.turn ?? 0), pitch: q.pitch ?? -0.1, boom: q.boom ?? 7, clip: true });
      await M.secs(q.wait ?? 2.5);
      if (q.then) await q.then(M, A);
    } });
  return [
    // ---------------------------------------------------------- the railroad
    F('train-roof', 'On the train roof over the trestle', {
      what: 'The drifter on a coach roof as the train runs along the Sorrow under the canyon wall.', why: 'The train runs its loop on its own; anyone can jump aboard and ride (src/game/train.ts).',
      where: `On the moving train in the Sorrow; ${L}.`,
      async setup(M, A) { MS.late(A); A.trainAt(110); await M.frames(3); await A.onRoof(M, 4, 0, 0); const v = A.g.train.vehicles[4]; M.cam({ yaw: v.yaw + 1.9, pitch: -0.12, boom: 11, clip: true }); await M.secs(1.2); } }),
    act('handcar', 'Pump in Rhythm', 'act_handcar', [264.2, 21.75, 205], 0.8,
      'The handcar run off the end of the platform at Brasscap Halt: the drifter bent to the pump, the first gate and the clock, and on touch the line that teaches the rhythm.', 'The handcar (src/game/handcar.ts) and its timed run.', { where: `Brasscap Halt, the handcar run started; ${L}.`, boom: 10, turn: 0.5, pitch: -0.2, wait: 7, d: { wait: 8 } }),
    // ---------------------------------------------------------- activities
    act('gallery', 'Fitch\'s Shooting Gallery', 'act_gallery', [190, 74], -Math.PI / 2,
      'The shooting gallery behind Fitch\'s Guns on "Go!": both guns out, a painted shed with tin ducks and bunting.', 'Activities have scores and bests (src/game/extras/activities.ts).',
      { where: `The gallery behind Fitch\'s Guns in Brasscap; ${L}.`, pitch: 0, before: async (M, A) => { A.g.combat.setStance('gun'); }, wait: 4.4 }),
    act('bottles', 'Pruitt\'s Fence', 'act_bottles', [150, 78], 0,
      'Pruitt\'s Fence on "Go!": bottles along the rail under a line of flags, both guns out.', 'A shooting activity on the homestead.',
      { where: `Pruitt Homestead; ${L}.`, pitch: 0, before: async (M, A) => { A.g.combat.setStance('gun'); }, wait: 4.4 }),
    act('powder-range', 'The Powder Range', 'act_dynamite', [276, 100], 0,
      'The powder range: a stick of dynamite going off by the marks, its ring on the ground, and what the throw was worth.', 'The dynamite activity.',
      { where: `The Powder Range east of town; ${L}.`, boom: 7, pitch: -0.18, wait: 3.9, then: async (M, A) => { A.tap('dynamite'); await M.secs(1.8); } }),
    act('rim-run', 'Rim Run', 'act_rim_run', [258, 146], 2.2565,
      'The Rim Run a few steps in, the drifter on foot through the sage with the first gate ahead.', 'A foot race course.', { where: `The Rim Run start on the North Mesa\'s south rim; ${L}.`, boom: 7, wait: 4.2, then: async (M, A) => { A.stick({ x: 0, y: 1 }); await M.secs(2.2); } }),
    act('horse-race', 'Round the Rim', 'act_horse_race', [413, 262], Math.PI / 2,
      'Round the Rim just after the start, the drifter on his horse going down the Lazy K yard past a steer.', 'The horse course (src/game/extras/activities.ts).',
      { where: `The Lazy K, the race start; ${L} (the horse owned).`, boom: 8, horse: true, before: async (M, A) => { const h = A.g.horse, p = A.g.player.pos; h.warp(p.x + 1.2, p.y, p.z, Math.PI / 2); await M.frames(3); h.mount(); await M.secs(0.5); }, wait: 4.2, then: async (M, A) => { A.stick({ x: 0, y: 1 }); await M.secs(2.2); } }),
    act('ore-cart', 'Faster Than a Fuse', 'act_ore_cart', [150, 120, 47.6], Math.PI / 2,
      'The ore-cart run in the Hollow, the drifter in the cart going into a timbered tunnel with a lamp in it.', 'The carts (src/game/carts.ts).',
      { where: `The Hollow, the ore-cart run; ${L}.`, boom: 6, before: async (M, A) => { A.g.carts.board(); await M.secs(0.4); }, then: async (M, A) => { A.stick({ x: 0, y: 1 }); await M.secs(1.2); } }),
    act('zipline', 'Down the Wire', 'act_zipline', [108, 60], Math.PI / 2,
      'Down the Wire: the drifter at the bar on Telegraph Hill, the wire running down to the roofs of the town.', 'The ziplines (src/game/zipline.ts).', { where: `Telegraph Hill, the zipline course start; ${L}.`, boom: 7, wait: 4.4, then: async (M, A) => { A.tap('interact'); await M.secs(2.4); } }),
    // ---------------------------------------------------------- happenings
    hap('raid', 'A Tin Hand raid', 'hap_raid', [228, 112], [228, 140],
      'A Tin Hand raid on Brasscap: cutthroats and a gunhand coming in past the depot through the dust, the card at wave 1 of 3 with its clock.', 'Happenings roll up on their own as the drifter roams (src/game/extras/happenings.ts).',
      { where: `Brasscap main street, the raid started; ${L}.`, face: false, boom: 6, pitch: -0.08, wait: 9.5 }),
    hap('stampede', 'A stampede', 'hap_stampede', [430, 255], [450, 240],
      '"Stampede! Turn the herd before it goes over the rim": a longhorn running straight past the drifter. Weak: in portrait no longhorn is in the frame.', 'The ranch\'s happening.', { where: `The Lazy K range, the stampede started; ${L}.`, boom: 9 }),
    hap('wyrm-sign', 'Wyrm sign', 'hap_wyrm_sign', [250, 19, 252], [262, 262],
      'Wyrm sign on the canyon floor: a wyrm up out of the ground in front of the drifter, "Drive off the silverback" and its clock.', 'A level 15 happening on the Sorrow.', { where: `The Sorrow at Widow\'s Bend, the happening started, the drifter 11 m from where they come up; ${L}.`, wait: 3.4, then: async (M, A) => {
        const p = A.g.player.pos, w = A.g.mobs.list.find((m) => m.def.id === 'silverback_wyrm'); await A.put(M, w.wpos.x + 8, w.wpos.z - 8);
        const aim = () => M.cam({ yaw: Math.atan2(w.wpos.x - p.x, w.wpos.z - p.z) + 0.2, pitch: 0.04, boom: 8, clip: true }); aim();
        if (!(await M.until(() => !w.burrowed, 1500))) M.notes.push('no wyrm up'); aim(); await M.secs(1); aim(); await M.frames(8); } }),
    hap('mail-sacks', 'Mail on the line', 'hap_mail_sacks', [250, 19, 252], [262, 262],
      '"Mail on the line. The mail car burst open: gather the sacks", on the track below Brasscap Halt. The red car it came off is in the portrait and desktop takes.', 'A happening along the railroad.', { where: `The canyon floor at Widow\'s Bend, the happening started; ${L}.` }),
    hap('stranded', 'A stranded stage', 'hap_stranded', [300, 36], [300, 60],
      '"Stranded stage. Drive off the beasts, free the driver", on the stage road under the headframe. Weak: the coach itself is too far off to see.', 'A rescue happening.', { where: `The stage road on the North Mesa, the happening started; ${L}.` }),
    hap('silver-strike', 'A silver strike', 'hap_silver_strike', [384, 60], [420, 60],
      '"Silver strike. Work the seam before the claim jumpers do", at the Needles. Weak: the seam is out of the frame.', 'A happening on the open mesa.', { where: `The Needles, the happening started; ${L}.` }),
    hap('wanted', 'A wanted man', 'hap_wanted', [330, 30], [300, 36],
      '"Wanted man. A price on his head, and he is close", on the stage road. Weak: he is not in the frame yet.', 'A bounty happening.', { where: `The stage road on the North Mesa, the happening started; ${L}.` }),
    // ---------------------------------------------------------- the drifter and the land
    F('whistle', 'Whistling for the horse', { horse: true,
      what: 'The drifter\'s horse come up beside them on the open range, saddled, and the button to mount.', why: 'She comes to a whistle from wherever she is (src/game/horse.ts).',
      where: `The Lazy K range, the horse called from 40 m off, three seconds after; ${L}.`,
      async setup(M, A) { MS.late(A); await MS.spot(M, A, [425, 300], [385, 300], { secs: 0.2, boom: 7, pitch: -0.08 }); const h = A.g.horse; h.warp(385, A.g.terrain.heightAt(385, 296), 296, Math.PI / 2); await M.frames(3); h.call(); await M.secs(3); } }),
    F('longrope', 'Riding the Longrope', { lens: { l: { dyaw: -0.3 }, d: { dyaw: -0.3 } },
      what: 'The drifter hanging from the trolley on the Longrope, high over the canyon.', why: 'The ziplines (src/game/zipline.ts) carry the drifter down from the heights.',
      where: `On the Longrope, taken from its top stand; ${L}. The landscape and desktop takes turn the camera off a red pennant on the wire.`,
      async setup(M, A) {
        MS.late(A); const zl = A.g.zipline, z = zl.lines.find((l) => l.def.id === 'longrope');
        await A.put(M, z.stand.x, z.stand.z, z.heading(), z.stand.y); M.cam({ yaw: z.heading(), pitch: -0.15, boom: 7, clip: true }); await M.secs(0.3);
        zl.take(z); await M.secs(3.2);
      } }),
    F('train-driving', 'Driving the train', {
      what: 'The locomotive opened up across the trestle over the green water, the drifter at the throttle.', why: 'Once Bess is down the train is the drifter\'s to drive (src/game/train.ts).',
      where: `In the locomotive cab, the stick held forward; ${L} (Bess beaten, so the train is owned).`,
      async setup(M, A) { MS.late(A); const t = A.g.train; A.trainAt(60); await M.frames(3); await A.onRoof(M, 0, 0, 0); await M.frames(5); t.setDriving(true); A.stick({ x: 0, y: 1 }); await M.secs(2.5); } }),
    F('long-drop-ride', 'Riding the Long Drop', {
      what: 'The cage of the Long Drop on its rope against the cliff, the drifter in it and the river a very long way below.', why: 'The lifts (src/game/rides.ts) link the mesa tops, the canyon and the mines.',
      where: `In the Long Drop's cage, sent down from the rim; ${L}.`,
      async setup(M, A) {
        MS.late(A); const lift = A.g.rides.lifts.find((l) => l.def.id === 'long_drop');
        lift.park(1); await M.frames(3);
        await A.put(M, lift.def.x, lift.def.z, Math.PI, 250.6); M.cam({ yaw: Math.PI - 0.9, pitch: -0.25, boom: 10, clip: false }); await M.secs(0.3);
        lift.send(0); await M.secs(5);
      } }),
    F('chest', 'Opening a chest', {
      what: 'Eighteen dollars out of a chest by the Lazy K bunkhouse, the coin going to the drifter. Weak: the chest itself is behind them.', why: 'Chests and strongboxes are scattered through every region (src/game/extras/containers.ts).',
      where: `The Lazy K bunkhouse chest; ${L}.`,
      async setup(M, A) { MS.late(A); await MS.spot(M, A, [442.5, 235], [445, 235], { secs: 0.3, boom: 4.5, pitch: -0.25 }); A.g.extras.containers.open('lazy_k_bunk'); await M.secs(1.0); } }),
    // ---------------------------------------------------------- the opening, on the train
    F('opening-roof', 'The opening: on the roof of the mine train', { opening: 'roof', what: 'The first thing a new game shows: the drifter on the roof of a running train in a dust storm, "Get to Sam on the engine", and the first spoken line.',
      where: 'A new game, three seconds in: the roof of the last car, the train running down the canyon in a dust storm.', why: 'The game starts in the middle of a rescue, with walking and jumping taught on the roofs (src/story/opening.ts).',
      async setup(M, A) { A.cameraFree(); await M.secs(3); } }),
    F('opening-storm', 'The opening: the storm and the lookout', { opening: 'roof', what: 'Further along the roofs, a semaphore going by and a lookout who has seen: "Hey! There\'s one on the roof!"',
      where: 'The same start, five seconds of running toward the engine.', why: 'The tunnel is coming: from the first step there are 36 s to reach the engine (src/story/opening.ts).',
      async setup(M, A) { A.cameraFree(); await M.secs(3); A.stick({ x: 0, y: 1 }); await M.secs(5); A.stick(null); } }),
    F('opening-ticket', 'The opening: Boiler Bess', { opening: 'roof', what: 'Boiler Bess at the end of the run, hammer on her shoulder: "Ticket!"',
      where: 'The scene "hand" (src/story/scenes.ts) at 6.8 s, straight after the run along the roofs.', why: 'She takes Sam, the drifter\'s partner, and the drifter goes off the trestle: the reason for everything after.',
      async setup(M, A) { A.cameraFree(); await M.secs(9); await A.scene(M, 'hand', 6.8); } }),
    F('opening-fall', 'The opening: off the trestle', { opening: 'roof', what: 'The trestle from the river below, the train on top of it and the drifter on the way down.',
      where: 'The same scene at 9.3 s, from the river.', why: 'The fall ends the ride; the next chapter begins on the river bank.',
      async setup(M, A) { A.cameraFree(); await M.secs(9); await A.scene(M, 'hand', 9.3); } }),
    F('opening-coach', 'The opening: nine on one chain', { opening: 'roof', what: 'Inside the coach that has Sam in it: people down both benches under the lamps, on one chain.',
      where: 'The scene "river" at 10.5 s, told on the bank to Kenji Sato.', why: 'The same lens on the same coach comes back twice: empty in the eighth chapter, and full with nobody chained at the end.',
      async setup(M, A) { A.cameraFree(); await M.secs(9); await A.scene(M, 'hand', 1); A.g.story.director.stop('end'); await M.secs(0.5); await A.scene(M, 'river', 10.5); } }),
    // ---------------------------------------------------------- the story's scenes, with voices and subtitles
    ...[
      ['scene-rim', 'A talk on the rim', 'mq02', 2, 'rim', 1.4, 'The rim of the North Mesa behind the depot; chapter two, level 2; the scene "rim" at 1.4 s.', 'Quiet scenes carry the people, not only the plot; every line is voiced, with its subtitle.'],
      ['scene-dollar', 'The dollar', 'mq04', 5, 'dollar', 2, 'The porch of the Brass Bell; chapter four, level 5; the scene "dollar" at 2 s.', 'Dandy Jim is met over cards before he is met in the street.'],
      ['scene-ledger', 'The ledger comes home', 'mq06', 9, 'ledger', 3, 'Brasscap main street; chapter six, level 9; the scene "ledger" at 3 s.', 'The Deacon\'s book has the names of everybody taken: what the last scene of the game reads out.'],
      ['scene-scales', 'What the wall is made of', 'mq11', 15, 'scales', 4, 'The deep of the mine; chapter eleven, level 15; the scene "scales" at 4 s.', 'The Silver Queen is seen before she is met.'],
      ['scene-wakes', 'Six glasses', 'mq13', 20, 'wakes', 10, 'The Brass Bell, looking out at main street; chapter thirteen, level 20; the scene "wakes" at 10 s.', 'She wakes, and the town above feels it.'],
    ].map(([id, title, mq, lv, sc, t, where, why]) => F(id, title, { what: WHAT[id], where, why: why.replace(/\.$/, '') + ' (src/story/scenes.ts).', async setup(M, A) { A.story(mq, lv, { take: true }); await A.scene(M, sc, t); } })),
    F('scene-knock', 'The knock', { what: 'The drifter alone in the mine cage, halfway down in the dark, listening: something is knocking on the rail.',
      where: 'The Consolidated cage on its way down; chapter ten, level 13; the scene "knock" at 4 s, begun by the ride itself.', why: 'A scene with one button in it, "Knock back" (src/story/scenes.ts, sets/knock.ts).',
      async setup(M, A) {
        A.story('mq10', 13, { take: true }); A.g.rpg.quests.advance('mq10'); const lift = A.g.rides.lifts.find((l) => l.def.id === 'consolidated_cage');
        delete A.g.state.save.flags['script:scene:knock'];
        lift.park(2); await M.frames(3); await A.put(M, lift.def.x, lift.def.z, 0, 250.6); await M.secs(0.6); lift.send(0);
        if (!(await M.until(() => A.g.story.director.scene, 1800))) M.notes.push('no knock: step ' + A.g.story.step?.('mq10'));
        await M.secs(4);
      } }),
    F('ending-count', 'The end: the count at the Halt', { what: 'The count at Brasscap Halt: the rescued standing in a row and "Josiah Pell, schoolteacher, 6 of 60", his hat held to his chest.',
      where: 'Brasscap Halt; the last chapter with the Queen dead, level 20; the scene "count" at 16 s.', why: 'Sixty people were taken; the sheriff reads every name and each answers (src/story/roll.ts, src/story/sets/count.ts).',
      async setup(M, A) { await A.hunt(M, 5); await A.scene(M, 'count', 16); } }),
    F('ending-places', 'The end: the empty places', { what: 'Later in the same count, the lanterns of those who will not answer: "Goro Tanaka. He sang. Badly. The rails went down straighter for it."',
      where: 'The same scene at 78 s.', why: 'Eleven do not answer; their lanterns stand in their places.',
      async setup(M, A) { await A.hunt(M, 5); await A.scene(M, 'count', 78); } }),
    F('ending-home', 'The end: everybody home', { what: 'Main street from a roof with everybody back in it, a man on a crate, couples dancing, children running.',
      where: 'Brasscap main street; every chapter done; the scene "homecoming" at 8 s.', why: 'The town at its last stage, with the people the drifter brought back in it.',
      async setup(M, A) { A.story('end', 20, { stage: 4 }); await A.put(M, 228, 110, Math.PI); await M.secs(3); await A.scene(M, 'homecoming', 8); } }),
    F('ending-walk', 'The end: the walk home', { what: 'The drifter back in the player\'s hands on the same street, "Welcome home" across it, a fiddler playing.',
      where: 'Brasscap main street, walking north, right after the last scene.', why: 'The last thing to do is to walk through it; the credits come once the street has been walked (src/story/credits.ts).',
      async setup(M, A) { A.story('end', 20, { stage: 4 }); await A.put(M, 228, 110, Math.PI); await M.secs(3); await A.scene(M, 'homecoming', 1); A.g.story.director.stop('end'); await M.secs(1); M.cam({ yaw: Math.PI, pitch: -0.08, boom: 7, clip: true }); A.stick({ x: 0, y: 1 }); await M.secs(2.6); } }),
    F('ending-credits', 'The end: the names over the roofs', { what: 'The credits over the roofs of Brasscap, beginning with the names of the people who came home.',
      where: 'The scene "credits" at 12 s.', why: 'The first names in the credits are the sixty who came home and the eleven who did not.',
      async setup(M, A) { A.story('end', 20, { stage: 4 }); await A.put(M, 228, 110, Math.PI); await M.secs(3); await A.scene(M, 'credits', 12); } }),
    // ---------------------------------------------------------- the town grows
    ...[['town-held', 'Brasscap at the start: held', 1, 'mq02', 2, 'The second chapter, level 2 (the town at the first of its four stages).'], ['town-home', 'Brasscap at the end: home', 4, 'end', 20, 'Every chapter done, level 20 (the town at the last of its four stages).']]
      .map(([id, title, n, mq, lv, where]) => F(id, title, { hud: false, what: WHAT[id], where: `Main street from (228, 254.2, 116) to the north, HUD off. ${where}`, why: 'The same lens at both ends of the story: the town is dressed again at each stage of it (src/game/town-stage.ts, src/game/data/town-stages.ts).',
        async setup(M, A) { A.story(mq, lv, { stage: n }); await MS.lens(M, A, [228, 254.2, 116], [228, 252, 86], { fov: 52, park: [226, 250.4, 101], secs: 3 }); A.g.rpg.town.peopled(7); await M.secs(1); } })),
    // ---------------------------------------------------------- the rooms off main street
    ...[
      ['room-saloon', 'Inside the Brass Bell', [244, 250.9, 73.5], [250, 78.5], { boom: 4 }, 'The bar where the story keeps coming back to.'],
      ['room-hotel', 'Inside Mesa House', [213.4, 250.9, 80.9], [210.4, 80.5], {}, 'A bath mends the drifter slowly for twenty minutes, a night\'s sleep pays more experience for thirty.'],
      ['room-bank', 'Inside the bank', [242.4, 250.9, 61.4], [244.6, 61], { boom: 3 }, 'Five debts of the town hang on its wall to be bought up; each owner then leaves the drifter something every day.'],
      ['room-assay', 'Inside the assay office', [242.4, 250.9, 110.2], [243.4, 108.1], { boom: 2.8 }, 'Sells the survey\'s sheets, which mark what is still to be found on the map.'],
      ['room-sheriff', 'Inside the sheriff\'s office', [213, 250.9, 58.6], [210, 60], { boom: 3.2 }, 'The cells, the wanted posters and the stove.'],
      ['room-store', 'Inside the Mercantile', [242, 250.9, 98.6], [247.5, 100], {}, 'The shop is a room to walk into, not only a panel.'],
      ['room-guns', 'Inside Fitch\'s Guns', [213.5, 250.9, 88], [209.6, 90], {}, 'The guns on the wall are the ones for sale.'],
      ['room-telegraph', 'Inside the telegraph office', [243.6, 250.9, 51], [240.5, 48.5], {}, 'News of the line comes in here as the story moves.'],
    ].map(([id, title, at, look, o, why]) => F(id, title, { keep: false, what: WHAT[id], where: `Brasscap, off main street; ${L}.`, why: why + ' (src/game/extras/rooms.ts, src/world/places/rooms.ts and held-rooms.ts).',
      async setup(M, A) { MS.late(A); await MS.spot(M, A, at, look, { pitch: -0.12, boom: 3.6, clip: true, ...o }); } })),
  ];
}

/** the combat section: weapons and skills, enemies, elites and bosses */
function COMBAT() {
  const C = (id, title, o) => ({ id: 'combat/' + id, title, horse: false, ...o });
  // the range: open flat ground on the Lazy K, the drifter facing west
  const RX = 425, RZ = 300;
  const arena = async (M, A, o = {}) => {
    if (o.story) A.story(o.story[0], o.story[1], { take: true }); else MS.late(A);
    A.god();
    await MS.spot(M, A, [RX, RZ], [RX - 40, RZ], { secs: 0.2, boom: o.boom ?? 5, pitch: o.pitch ?? -0.15, clip: true });
  };
  const arm = (A, id, slot) => A.arm(id, slot);
  /** foes [kind, metres ahead, metres to the side, level] around the drifter at the range */
  const foes = (A, list, aggro = true) => list.map(([k, ahead, side, lv]) => A.spawn(k, RX - ahead, RZ + side, { level: lv ?? 16, aggro }));
  const W = 'The Lazy K range on the East Mesa; the late save at level 16, the drifter made invulnerable';
  /** a melee weapon's skill against two outlaws */
  const melee = (id, title, weapon, skill, wait, what, why) => C(id, title, {
    what, why, where: `${W}; two level 16 Tin Hands spawned 3 m ahead.`,
    async setup(M, A) {
      await arena(M, A); arm(A, weapon, 'melee'); A.g.combat.setStance('melee');
      foes(A, [['tin_cutthroat', 3, -0.8], ['tin_bruiser', 3.4, 1.2]]); await M.secs(0.5);
      A.tap(skill); await M.secs(wait);
    } });
  /** a gun's shot or skill at an outlaw, first person */
  const gun = (id, title, weapon, act, wait, what, why) => C(id, title, {
    what, why, where: `${W}; a level 16 Tin Hand spawned 9 m ahead.`,
    async setup(M, A) {
      await arena(M, A, { pitch: -0.03 }); arm(A, weapon, 'ranged');
      foes(A, [['tin_gunhand', 9, 0.5]]); A.g.combat.setStance('gun'); await M.secs(0.7);
      await act(M, A); await M.secs(wait);
    } });
  /** a pack's place, brought in close and spread, so each one reads past the drifter */
  const near = (M) => ([k, ahead, side, lv]) => [k, ahead * (M.v === 'p' ? 0.8 : 0.66), side * (M.v === 'p' ? 0.95 : 1.5) + (Math.abs(side) < 0.3 ? 1.3 : 0), lv];
  /** enemies of a kind walking in on the drifter at the range */
  const pack = (id, title, list, what, why, o = {}) => C(id, title, {
    ...(o.horse === false ? { horse: false } : {}), what, why, where: o.where ?? `${W}; spawned ${o.dist ?? '4-6'} m ahead at level ${list[0][3] ?? 16}.`,
    async setup(M, A) {
      o = M.lens(o);
      if (o.at) { MS.late(A); A.god(); await MS.spot(M, A, o.at, o.look, { secs: 0.2, boom: o.boom ?? 5.5, pitch: o.pitch ?? -0.12, clip: true }); const p = A.g.player.pos, yaw = Math.atan2(o.look[0] - p.x, o.look[1] - p.z);
        for (const [k, ahead, side, lv] of list.map(near(M))) A.spawn(k, p.x + Math.sin(yaw) * ahead + Math.cos(yaw) * side, p.z + Math.cos(yaw) * ahead - Math.sin(yaw) * side, { level: lv ?? 16, aggro: o.aggro ?? true, y: o.at.length === 3 ? o.at[1] : undefined }); }
      else { await arena(M, A, { boom: o.boom ?? 4.6, pitch: o.pitch ?? -0.1 }); foes(A, list.map(near(M)), o.aggro ?? true); }
      await M.secs(o.secs ?? 0.6);
    } });
  return [
    // ---------------------------------------------------------- weapons and their skills
    melee('maul-quake', 'Quake Slam with the maul', 'maul_trestle', 'skill1', 0.55,
      'The maul brought down in Quake Slam: the ring running out over the ground, 167 and 211 of damage, and the bruiser staggered.', 'The maul\'s area skill (src/game/combat.ts, the maul skills).'),
    melee('maul-spike', 'Spike Driver', 'maul_trestle', 'skill2', 0.45,
      'Spike Driver landing on both outlaws at once, 347 and 387, and the first of them paid out in experience.', 'The maul\'s second skill.'),
    melee('knife-lunge', 'A knife lunge', 'knife_last_rites', 'skill1', 0.3,
      'Last Rites, the legendary knife, just after its lunge: the drifter has gone past the bruiser and left him bleeding. Weak: the knife itself is too small to make out.', 'The knife\'s gap-closer.'),
    melee('sabre-whirl', 'The sabre\'s Whirl', 'sabre_lightning', 'skill1', 0.4,
      'The Lightning Brigade sabre going round in its whirl, the blade\'s arc behind it, both outlaws hit.', 'The sabre\'s spin.'),
    melee('pick-cave-in', 'Cave-In with the pick', 'pick_silvertooth', 'skill2', 0.6,
      'Silvertooth, a miner\'s pick, driven down in Cave-In: a ring on the ground and the bruiser staggered under it.', 'The pick\'s slam.'),
    melee('hatchet-flurry', 'Kindling with the hatchets', 'hatchet_gallows', 'skill1', 0.2,
      'The Gallows Hatchets in the first chops of a flurry, 146 off the nearer outlaw. Weak: the hatchets are hidden by the drifter\'s own back.', 'The hatchet\'s flurry.'),
    gun('revolvers-fan', 'Fanning the hammer', 'rev_ash_and_ember', async (M, A) => { A.tap('skill1'); }, 0.35,
      'Ash and Ember, the legendary pair of revolvers, in first person: the hammer fanned, two hits of 305 and 300 and a shot still in the air.', 'Guns go first person; Fan the Hammer empties the pair (src/game/combat.ts).'),
    gun('lever-rifle', 'A lever-action rifle', 'lever_queensbane', async (M, A) => { A.hold('aim', true); await M.secs(0.4); A.tap('attack'); }, 0.15,
      'Queensbane, the legendary lever-action, a moment after its shot, 13 of 14 left, the smoke at the sights.', 'Aiming and the rifle.'),
    gun('coach-gun', 'Both barrels', 'coach_boiler_double', async (M, A) => { A.tap('skill1'); }, 0.2,
      'Crowe\'s Boiler Double, a coach gun, both barrels gone at once: a spread of small hits and an empty gun.', 'The coach gun\'s skill.'),
    gun('buffalo-rifle', 'Aiming the buffalo rifle', 'buffalo_thunderclap', async (M, A) => { A.hold('aim', true); }, 0.8,
      'Thunderclap, the buffalo rifle, held up on a Tin Hand gunhand: the tall ladder sight and two rounds.', 'The long gun, aimed.'),
    C('dynamite', 'A stick of dynamite', {
      what: 'A stick of Ma\'s Wedding Powder going off among three outlaws, the numbers coming off them.', why: 'Dynamite, the throwable (src/game/combat.ts).',
      where: `${W}; three level 16 Tin Hands spawned 8-10 m ahead.`,
      async setup(M, A) { await arena(M, A, { boom: 6, pitch: -0.2 }); foes(A, [['tin_cutthroat', 9, -1], ['tin_bruiser', 10, 1.5], ['tin_gunhand', 8.5, 2.5]], false); await M.secs(0.4); A.tap('dynamite'); await M.secs(1.7); } }),
    C('dodge', 'A dodge roll', {
      what: 'The drifter tucked into a roll across the front of a bruiser.', why: 'The dodge (src/game/player.ts).',
      where: `${W}; a level 16 Tin Hand bruiser 2 m ahead.`,
      async setup(M, A) { await arena(M, A); foes(A, [['tin_bruiser', 2.2, 0]]); await M.secs(0.6); A.stick({ x: 1, y: 0 }); A.tap('dodge'); await M.secs(0.22); A.stick(null); } }),
    // ---------------------------------------------------------- enemies
    pack('coyotes', 'Coyotes and a rattler', [['coyote', 6, -1.5, 3], ['coyote', 7.5, 1.5, 3], ['rattler', 4, 0.5, 3]],
      'Two coyotes and a rattlesnake in the sage, the snake saying *rattle*. Weak: small against the brush.', 'The level 1-3 animals (src/game/data/enemies.ts).'),
    pack('rustlers', 'Rustlers', [['rustler', 6, -1.2, 5], ['rustler_gun', 8, 1.5, 5]],
      'Two rustlers closing on the drifter, the nearer one marked as the target.', 'The first outlaws, on the stage road and the range.'),
    pack('tin-hand', 'The Tin Hand gang', [['tin_rifleman', 8, -2.5], ['tin_dynamiter', 7, 2.5], ['tin_shotgunner', 5.5, 0.5], ['tin_lookout', 9, 0]],
      'The Tin Hand gang in hammered plate, a dynamiter, a shotgunner and a rifleman, calling to each other.', 'The main enemy of the zone and its camps.'),
    pack('tin-rider', 'A Tin Hand rider', [['tin_rider', 9, 0]],
      'A Tin Hand outlaw coming in on horseback.', 'Riders patrol the canyon floor.', { secs: 1.1 }),
    pack('beasts', 'A cougar and a scorpion', [['cougar', 6, -1, 8], ['scorpion', 4.5, 1.2, 8]],
      'A giant scorpion low in the sage and a cougar behind it.', 'The level 7-9 beasts.'),
    pack('grave-robbers', 'Grave robbers', [['grave_robber', 6, -1, 5], ['grave_robber', 7, 1.4, 5]],
      'Two grave robbers with their shovels.', 'Boot Hill\'s enemies.'),
    C('wyrms', 'A canyon wyrm', { what: 'A canyon wyrm reared up out of the range over the drifter, taller than the barn behind it.', why: 'The wyrms that rise as Crowe digs (src/game/mobs/brains.ts).', where: `${W}; a level 16 canyon wyrm spawned 9 m ahead, just up out of the ground.`,
      async setup(M, A) { await arena(M, A, { boom: 7 }); const [m] = foes(A, [['canyon_wyrm', 9, 0]]); await M.secs(0.5); await M.until(() => !m.burrowed, 1200); const p = A.g.player.pos; M.cam({ yaw: Math.atan2(m.wpos.x - p.x, m.wpos.z - p.z) + 0.25, pitch: 0.02, boom: 7, clip: true }); await M.secs(1.1); } }),
    pack('acolytes', 'The Deacon\'s acolytes', [['acolyte', 6, -1.2, 8], ['acolyte', 7, 1.2, 8]],
      'Two hooded acolytes on either side of the drifter among the mission\'s broken arches.', 'The Deacon\'s flock, only in the mission.',
      { at: [98, 336.5, 234], look: [96, 216], p: { at: [95, 336.5, 233], look: [95, 215] }, where: 'The mission on top of Mission Butte; two level 8 acolytes spawned 4-5 m ahead; the late save, the drifter invulnerable.' }),
    pack('mine-crew', 'Claim jumpers and a blast sapper', [['claim_jumper', 6, -1.2, 14], ['blast_sapper', 7, 1.3, 14], ['cave_bat', 5, 0, 14]],
      'A blast sapper and a cave bat on the plank walk in the Hollow, a claim jumper by the stalagmite, under the lanterns.', 'The upper mines\' enemies.',
      { at: [150, 120, 60], look: [132, 52], where: 'The Hollow; level 14 enemies spawned 3-5 m ahead; the late save, the drifter invulnerable.' }),
    pack('tinplate-guards', 'Tinplate guards', [['tinplate_guard', 6, -1.2, 17], ['tinplate_marksman', 8, 1.4, 17]],
      'Crowe\'s tinplate guards at Underhalt, one up on the powder crates with his pick, one below. The hanging lamps and freight are the station\'s.', 'The level 16-18 guards.',
      { at: [330, 20, 470], look: [330, 448], where: 'Underhalt; two level 17 guards spawned 4-5 m ahead; the late save, the drifter invulnerable.' }),
    pack('deep-wyrms', 'The deep\'s crawlers', [['deep_crawler', 6, -1.2, 17], ['silverback_wyrm', 9, 1.5, 17]],
      'A silverback wyrm up through the floor of the Deep Workings, its pale plates close enough to touch, and a deep crawler with blue crystal in its back.', 'The last mine\'s beasts.',
      { at: [366, 160, 434], look: [380, 416], secs: 3.4, where: 'The Deep Workings; level 17 beasts spawned 6-9 m ahead; the late save, the drifter invulnerable.' }),
    // ---------------------------------------------------------- elites
    pack('elite-whitlocks', 'The Whitlock brothers', [['elite_whitlock_cain', 6, -1.2, 9], ['elite_whitlock_abel', 6.5, 1.2, 9]],
      'Cain and Abel Whitlock, two elite brothers, side by side with their own names over them.', 'The gulch\'s elite pair.', { dist: '4' }),
    pack('elite-iron-voss', 'Iron Voss', [['elite_iron_voss', 6, 0, 17]],
      'Iron Voss, a head taller than the drifter, in tin armour with a maul of his own.', 'The elite guarding the station.', { dist: '4' }),
    // ---------------------------------------------------------- bosses, each in its own place and at its own level
    ...BOSSES(),
  ];
}

/** the seven bosses: how each is met, and the thing each does that no other does (A.meet, A.turn, A.lastBlow, A.hunt in adapter.js) */
function BOSSES() {
  const B = (id, title, what, where, why, setup, o = {}) => ({ id: 'combat/' + id, title, keep: true, horse: false, natural: true, what, where: where + ' The drifter is made invulnerable.', why, setup, ...o });
  const LOU = 'elite_lariat_lou', DEACON = 'boss_deacon', HOBB = 'boss_ma_hobb', BESS = 'boss_bess', CROWE = 'boss_crowe', THUNDER = 'boss_old_thunder';
  const ring = (A) => A.g.systems.find((s) => s.lane && s.way !== undefined);
  const lou = async (M, A, state) => { await A.meet(M, 'lou'); await M.until(() => !A.g.bossStage.active && !A.g.state.sceneHeld, 1200); const R = ring(A); await M.until(() => { A.hurt(LOU, 0); return R.state === state; }, 5400); return R; };
  /** Bess on her tender, the drifter behind her, her crew gone */
  const bess = async (M, A) => {
    const g = A.g; A.story('mq08', 11, { take: true }); A.god(); for (let i = 0; i < 3; i++) g.rpg.quests.advance('mq08');
    g.state.setFlag('script:scene:bess', 1); A.cameraFree(); g.train.jump(120); await M.frames(3); await A.onRoof(M, 1, 0, 0); g.cam.yaw = g.train.vehicles[1].yaw;
    await M.until(() => A.foe(BESS), 600); for (const m of [...g.mobs.list]) if (m.def.id !== BESS && g.trainFight.isCrew(m)) g.mobs.despawn(m);
    A.foe(BESS).setAggro(true); await M.until(() => !g.state.sceneHeld, 900); A.hurt(BESS, 0.55); await M.until(() => A.foe(BESS).mem.perch === 1, 400); await M.secs(1.0); A.hideClutter(); await M.secs(0.2);
  };
  /** and the train uncoupled by her on the long trestle */
  const apart = async (M, A) => { await bess(M, A); const g = A.g; g.train.jump(255); await M.frames(3); await A.onRoof(M, 2, 0, 0); g.cam.yaw = g.train.vehicles[2].yaw; await M.secs(0.6); await M.until(() => { A.hurt(BESS, 0); return g.trainFight.cut.state === 'turn'; }, 800); };
  const hobbT = (A) => A.g.systems.find((s) => s.tricks !== undefined).tricks;
  const aim = (M, A, id, o = {}) => { const m = A.foe(id), p = A.g.player.pos; M.cam({ yaw: Math.atan2(m.wpos.x - p.x, m.wpos.z - p.z) + (o.turn ?? 0), pitch: o.pitch ?? 0, boom: o.boom ?? 7, clip: true }); };
  const S = 'The Sorrow below the Narrows (370, 226), level 13.', D = 'The Mission of the Brass Bell on its butte, level 8.', H = 'Hanging Houses Landing on the Sorrow, level 12.', T = 'The railroad on the canyon floor, level 11.', C = 'The Mother Lode, level 16.', R = 'The High Rim, level 20.', Q = 'The railroad on the canyon floor, the drifter on the roofs of the moving train, level 20.';
  return [
    B('boss-lou', 'Lariat Lou', 'Lariat Lou\'s entrance: rope over his head on a white horse, his name and "Never thrown, never dropped" under him, black bars above and below.',
      S + ' His entrance, 1.8 s in.', 'Every boss has an entrance with a name card (src/game/boss-stage.ts).', async (M, A) => { await A.meet(M, 'lou'); await M.until(() => A.piece() === 'intro', 600); await M.secs(1.8); }),
    B('boss-lou-leap', 'Lariat Lou rides through the fire', 'Lariat Lou\'s horse rearing up in front of a wall of fire, the drifter beside it.',
      S + ' His last part, 0.3 s in.', 'He ropes you into fire: he sets a ring of it round the drifter and comes through it on his horse (src/game/lou-ring.ts).', async (M, A) => { await lou(M, A, 'over'); await M.secs(0.3); }),
    B('boss-lou-rope', 'Lariat Lou has a rope on you', 'The rope on the drifter, fire on both sides, and the line on the HUD that says what to do: "He has a rope on you! Roll twice, or shoot him".',
      S + ' The same part, a second into the pull.', 'The rope works both ways: he uses the drifter\'s own tool on them.', async (M, A) => { const r = await lou(M, A, 'over'); await M.until(() => r.doing === 'held', 1500); await M.secs(1); }),
    B('boss-deacon', 'The Deacon breaks the bell', 'The Deacon hung on his bell rope, his bell broken loose beside him: "Fort Mercy. Forty dollars. I never forget a signature."',
      D + ' The turn of the fight, 2.5 s in; 1.2 s in portrait, where he leaves the frame after.', 'His bell breaks the floor: he hangs on it until the beam goes, and it takes the well and both of them down (src/game/deacon-fall.ts).', async (M, A) => { await A.meet(M, 'deacon'); await A.turn(M, DEACON, 0.3, M.v === 'p' ? 1.2 : 2.5); }),
    B('boss-deacon-cistern', 'The Deacon in the cistern', 'Under the mission: the fallen bell lying in green water, the Deacon in his yellow coat, two acolytes and torchlight; "The bell still rings. Shoot it, and he stops to listen".',
      'The cistern under the mission, level 8, three seconds after the climb down the well.', 'The second half of the fight is under the first (src/game/deacon-fall.ts): the bell he answers to lies in the water.', async (M, A) => { await A.meet(M, 'deacon'); await A.turn(M, DEACON, 0.3, 2.5); const it = A.g.rpg.interact.get('deacon_well'); await M.until(() => it.enabled(), 900); it.use(); await M.until(() => A.foe(DEACON).mem.met === 1, 900); await M.secs(3); }),
    B('boss-deacon-last', 'The last shot at the Deacon', 'The Deacon under his bell after the last shot, the drifter waist-deep in the water with a gun still smoking.',
      'The cistern under the mission, level 8, 0.2 s after the last shot.', 'Every boss ends on one blow the player strikes (src/game/boss-stage.ts).', async (M, A) => { await A.meet(M, 'deacon'); await A.turn(M, DEACON, 0.3, 2.5); const it = A.g.rpg.interact.get('deacon_well'); await M.until(() => it.enabled(), 900); it.use(); await M.until(() => A.foe(DEACON).mem.met === 1, 900); await A.lastBlow(M, DEACON, 0.2); }),
    B('boss-bess', 'Boiler Bess on her train', 'Boiler Bess\'s train from the car behind, the drifter in front, a crewman on the red caboose and her line: "Feel that? Ninety pounds of steam! I built that up for you!"',
      T + ' On the tender, half her health gone.', 'The fight is on the cars of a running train (src/game/trainfight.ts).', async (M, A) => { await bess(M, A); }),
    B('boss-bess-apart', 'Boiler Bess tears the train apart', 'Boiler Bess on her tender, drawing away over the green river with the engine: "This half is mine!" Weak: in landscape and on desktop the top bar cuts her off at the shoulders; that is how the game frames it.',
      T + ' The turn of the fight, 2.3 s in, on the long trestle.', 'She tears the train apart: she uncouples the engine and leaves the drifter on the half with no engine (src/game/bess-cut.ts).', async (M, A) => { await apart(M, A); await M.secs(2.3); }),
    B('boss-bess-rope', 'Roping the tender', 'The drifter in the air on the lariat, swinging from the cut cars to the tender over the trestle.',
      T + ' The same fight, 0.8 s after the throw.', 'The way back to her is the lariat, or a jump while the gap is small.', async (M, A) => { await apart(M, A); await M.until(() => A.g.trainFight.cut.state === 'apart', 900); const it = A.g.rpg.interact.get('bess:rope'); await M.until(() => it.enabled(), 900); it.use(); await M.secs(0.85); }),
    B('boss-ma-hobb', 'Black-Powder Ma Hobb', 'Black-Powder Ma Hobb on her wharf in a red dress, a lit keg behind her and people in the cages: "Honey, you come to the wrong house."',
      H + ' The turn of the fight, 1.6 s in.', 'She blows up her wharf: a row of her powder at a time, with everybody on it (src/game/data/kegs.ts and her own system).', async (M, A) => { await A.meet(M, 'hobb'); await A.turn(M, HOBB, 0, 1.6); }),
    B('boss-ma-hobb-wharf', 'What is left of the wharf', 'The wharf burning where the first row of powder went up, a prisoner in the cage beside the drifter, Ma Hobb at the far end laying the next row.',
      H + ' The fight after it, 1.2 s in.', 'The floor of the fight gets smaller, and what burnt stays burnt.', async (M, A) => { await A.meet(M, 'hobb'); await A.turn(M, HOBB, 0, 1.6); await M.until(() => !A.g.bossStage.active, 900); await M.secs(1.2); }),
    B('boss-ma-hobb-last', 'Ma Hobb and her own powder', 'The keg in Ma Hobb\'s arms going up: fire across the whole wharf and barrels in the air.',
      H + ' 2.1 s after the last shot.', 'The last shot is at the keg in her arms.', async (M, A) => { await A.meet(M, 'hobb'); await MS.hobbHeld(M, A); await M.secs(1.6); A.tap('attack'); await M.secs(2.15); }),
    B('boss-crowe', 'Tinplate Crowe', 'Tinplate Crowe bringing his hammer down, "Get clear" on the ring round the drifter, the furnace and the blue crystal of the Mother Lode behind him.',
      C + ' The start of the fight.', 'The owner of the mine, in steam-driven tin plate, with his guards round him.', async (M, A) => { await A.meet(M, 'crowe'); await M.until(() => !A.g.bossStage.active, 1500); await M.until(() => A.foe(CROWE).wpos.distanceTo(A.g.player.pos) < 6, 900); await M.secs(2.6); aim(M, A, CROWE, { turn: -0.3, pitch: -0.02, boom: 6 }); await M.secs(0.3); }),
    B('boss-crowe-steam', 'Crowe lets the steam go', 'Crowe with his boiler running over, rings of steam round him, and the HUD asking for five pipes to be hit from behind.',
      C + ' Late in the fight, his guards down.', 'His plate is run by a boiler, and the boiler is the way to beat him: the pipes on his back are shot off one at a time.', async (M, A) => {
      const g = A.g; await A.meet(M, 'crowe'); await M.until(() => !g.bossStage.active, 1500);
      const ok = await M.until(() => { const b = A.foe(CROWE), k = b.mem; if ((k.phase ?? 1) >= 5) return true; k.vent = k.shut = k.men = 0; b.openT = 0; A.hurt(CROWE, 0); return false; }, 3600); if (!ok) M.notes.push('crowe: phase ' + A.foe(CROWE).mem.phase);
      for (const m of [...g.mobs.list]) if (m.def.id !== CROWE) g.mobs.despawn(m);
      await M.until(() => !g.bossStage.active, 900); await M.secs(1.4); aim(M, A, CROWE, { turn: 0.25, pitch: -0.04, boom: 6 }); await M.secs(0.4); }),
    B('boss-old-thunder', 'Old Thunder', 'Old Thunder, the elder wyrm, reared up over the drifter out on the High Rim.',
      R + ' A wild fight: he is met by walking there.', 'The elder wyrm, the one boss no chapter sends the drifter to (src/game/mobs/brains.ts).', async (M, A) => { await A.meet(M, 'thunder'); await M.secs(4); const b = A.foe(THUNDER); await M.until(() => !b.burrowed && !A.g.bossStage.active, 1800); {
        const p = A.g.player.pos, w = b.wpos, n = Math.hypot(p.x - w.x, p.z - w.z) || 1, ux = (p.x - w.x) / n, uz = (p.z - w.z) / n, far = { p: 17, l: 21, d: 19 }[M.v];
        M.cam({ pos: [p.x + ux * far - uz * 6, p.y + 2.2, p.z + uz * far + ux * 6], at: [(p.x + w.x) / 2, p.y + (M.v === 'p' ? 8.5 : 6.6), (p.z + w.z) / 2], fov: M.v === 'p' ? 62 : 56 });
      } await M.secs(1.5); }),
    B('boss-silver-queen', 'The Silver Queen', 'The Silver Queen\'s name put up when she has been seen whole: a blue-plated wyrm with her mouth open over the railroad, "As long as the train".',
      Q + ' The end of the first full sight of her, 16 s in.', 'The last boss, "as long as the train": her name comes only when she has been seen whole (src/game/queen-sight.ts).', async (M, A) => { await A.hunt(M, 3, 400); await M.secs(16); }),
    B('boss-silver-queen-sight', 'The Queen comes up beside the coach', 'The Queen\'s head coming up out of the river beside the coach and its passengers, as big as the coach.',
      Q + ' The same picture, 7 s in.', 'The people in the coach see her before the drifter does.', async (M, A) => { await A.hunt(M, 3, 400); await M.secs(7); }),
    B('boss-silver-queen-hunt', 'The Queen hunts the train', 'The Queen\'s coil across the river and her mark on the car roof: "Get off the mark", and Sam shouting to hit the brass on the empty side.',
      Q + ' The fight right after that.', 'She strikes where the brass rings, so a shot at a gong moves her (src/game/queen.ts).', async (M, A) => { await A.hunt(M, 3, 400); await M.secs(16); await M.until(() => !A.g.bossStage.active && !A.g.state.sceneHeld, 1500); await M.secs(1.5); const q = A.g.queen.mob, p = A.g.player.pos; if (q) A.g.cam.yaw = Math.atan2(q.wpos.x - p.x, q.wpos.z - p.z); await M.secs(0.3); }),
    B('boss-silver-queen-coach', 'The Queen takes the coach', 'The Queen lifting the coach off the train on the trestle, its lit windows full of people, Sato and the others on the cars either side.',
      Q + ' The turn of the hunt on the second trestle, 8 s in.', 'She steals a full coach: twenty-one people are in it, and the fight becomes getting it back (src/game/queen-lift.ts).', async (M, A) => { await A.hunt(M, 4, 340); await M.until(() => A.g.queen.lift.state === 'turn', 3000); await M.secs(8); }),
    B('boss-silver-queen-coil', 'Shooting the coil off the coach', 'Up close: a rifle on the glowing turn of her tail, the coach held in it, and Josiah Pell keeping the children\'s eyes on him.',
      Q + ' The fight for the coach, 1.5 s in.', 'Each place that glows is a turn of her tail to be shot loose.', async (M, A) => { await A.hunt(M, 4, 340); await M.until(() => A.g.queen.lift.state === 'held', 3600); A.g.combat.setStance('gun'); await M.secs(1.5); }),
  ];
}

/** the HUD section: every context and panel, p / l / d unless an item says otherwise */
function HUD() {
  const V = ['p', 'l', 'd'];
  /** the drifter a few metres off an NPC, facing them */
  const nearNpc = async (M, A, id, d = 2.6) => {
    const n = A.g.rpg.npcs.get(id), p = n.pos;
    const yaw = (n.yaw ?? 0);
    const x = p.x + Math.sin(yaw) * d, z = p.z + Math.cos(yaw) * d;
    await MS.spot(M, A, [x, p.y, z], [p.x, p.z], { secs: 0.3, boom: 4.5, pitch: -0.12 });
    return n;
  };
  const panel = (name, o = {}) => async (M, A) => { MS.late(A); await MS.spot(M, A, [228, 46], [228, 100], { secs: 0.3 }); A.openPanel(name); await M.secs(o.secs ?? 0.8); };
  return [
    { id: 'hud/exploring', views: V, horse: false, title: 'Walking down main street',
      what: 'The resting HUD on main street: a health bar and the one thing to do next beside the round map, on touch a stick and three buttons, no more, and on desktop the row of moves over their keys.',
      where: 'Brasscap main street, walking south; the late save.', why: 'What a player looks at most of the time (src/ui/hud.ts).',
      async setup(M, A) { MS.late(A); await MS.spot(M, A, [228, 40], [228, 100], { secs: 0.3, boom: 5.5, pitch: -0.12 }); A.stick({ x: 0, y: 1 }); await M.secs(1.2); A.stick(null); await M.secs(0.3); } },
    { id: 'hud/fight', views: V, title: 'In a fight',
      what: 'In a fight the HUD fills out: tonic, weapon, skills and dynamite, round the attack button on touch and in one row on desktop, the target\'s name and health at the top.',
      where: 'The Lazy K range on the East Mesa, two level 16 Tin Hands spawned 4-5 m ahead; the late save, the drifter made invulnerable.', why: 'Enemy tags and the fight HUD (src/ui/hud.ts).',
      async setup(M, A) {
        MS.late(A); A.god(); await MS.spot(M, A, [425, 300], [380, 300], { secs: 0.2, boom: 5.5, pitch: -0.18, clip: true });
        A.spawn('tin_cutthroat', 420.5, 298.8, { level: 16, aggro: true }); A.spawn('tin_gunhand', 421, 302.6, { level: 16, aggro: true });
        await M.secs(0.8); for (let i = 0; i < 3; i++) { A.tap('attack'); await M.secs(0.35); } await M.secs(0.3);
      } },
    { id: 'hud/target', views: V, title: 'An elite in the target frame',
      what: 'Three-Finger Hale, an elite outlaw, struck for 129: his level, name and health in the target frame.',
      where: 'The Lazy K range on the East Mesa, Hale spawned 3 m ahead at level 16 and hit twice; the late save, the drifter invulnerable.', why: 'The target frame follows what was last hit (src/game/mobs/mobs.ts, hud.setTarget); only bosses get the bar across the top.',
      async setup(M, A) {
        MS.late(A); A.god(); await MS.spot(M, A, [425, 300], [380, 300], { secs: 0.2, boom: 5, pitch: -0.15, clip: true });
        A.spawn('elite_three_finger_hale', 422.3, 300, { level: 16, aggro: true }); await M.secs(0.3); for (let i = 0; i < 2; i++) { A.tap('attack'); await M.secs(0.4); } await M.secs(0.4);
      } },
    { id: 'hud/boss-bar', views: V, title: 'A boss bar',
      what: 'Tinplate Crowe in the mouth of the Mother Lode: his name and health across the top, what the fight asks for beside the map, his own line below. In landscape his title is cut short ("Boss of th...").',
      where: 'The Mother Lode, Crowe spawned 9 m ahead at level 18; the late save (the quest to fight him taken), the drifter invulnerable.', why: 'The boss bar (src/ui/hud.ts), shown for the nearest boss in the fight.',
      async setup(M, A) {
        MS.late(A); A.god(); await MS.spot(M, A, [395.5, 7.2, 402.5], [394, 422], { secs: 0.2, boom: 6, pitch: -0.05 });
        A.spawn('boss_crowe', 394.5, 411.5, { y: 7, level: 18, aggro: true }); await M.secs(1.6);
      } },
    { id: 'hud/aiming', views: V, title: 'Aiming down the sights',
      what: 'Aiming a rifle at a Tin Hand rifleman: the sights, the round count, and the buttons turned over to the gun; on touch the map gives way to an arrow and a distance.',
      where: 'The Lazy K range on the East Mesa, a level 16 Tin Hand rifleman 12 m ahead; the late save.', why: 'The gun stance and aim (src/game/combat.ts).',
      async setup(M, A) {
        MS.late(A); A.god(); await MS.spot(M, A, [425, 300], [380, 300], { secs: 0.2, pitch: 0, clip: true });
        A.spawn('tin_rifleman', 413, 300, { level: 16 }); A.g.combat.setStance('gun'); await M.secs(0.6);
        A.hold('aim', true); await M.secs(1.0);
      } },
    { id: 'hud/riding', views: V, title: 'On horseback',
      what: 'The drifter on his horse on the open range between the buttes; the action button is the horse\'s.',
      where: 'The Lazy K range on the East Mesa, riding west; the late save (the horse owned).', why: 'Riding (src/game/horse.ts).',
      async setup(M, A) {
        MS.late(A); await MS.spot(M, A, [420, 300], [380, 300], { secs: 0.2, boom: 7, pitch: -0.12, clip: true });
        const h = A.g.horse, p = A.g.player.pos; h.warp(p.x + 1.2, p.y, p.z, -Math.PI / 2); await M.frames(3); h.mount(); await M.secs(0.4);
        A.stick({ x: 0, y: 1 }); await M.secs(1.6);
      } },
    { id: 'hud/train', views: V, title: 'Driving the train',
      what: 'Driving the locomotive along the canyon floor, the line running on ahead.',
      where: 'The railroad on the canyon floor east of Brasscap Halt; the late save (the train is the drifter\'s).', why: 'Driving the train (src/game/train.ts).', keep: true,
      async setup(M, A) {
        MS.late(A); A.trainAt(10); await M.frames(4);
        const t = A.g.train, loco = t.vehicles[0], p = A.onCar(0, 2.6, 0, 0);
        await A.put(M, p.x, p.z, loco.yaw, p.y); t.hopAboard(loco); await M.secs(0.6);
        t.setDriving(true); A.stick({ x: 0, y: 1 }); await M.secs(1.2); A.hideClutter(); await M.secs(0.4);
      } },
    { id: 'hud/talk', views: V, title: 'Talking to the sheriff',
      what: 'Sheriff Ada Larkin in close-up, her line in a box with her name and trade; she has more than one, so the three takes need not say the same.',
      where: 'The sheriff\'s office in Brasscap; the late save.', why: 'Dialogue (src/ui/panels.ts, openDialogue).',
      async setup(M, A) { MS.late(A); const n = await nearNpc(M, A, 'larkin'); A.g.rpg.talkTo(n); await M.secs(4.0); } },
    { id: 'hud/shop', views: V, title: 'Fitch\'s Guns',
      what: 'Gideon Fitch\'s shop: buy, sell and fit a gun, what is under the glass with its price and what it would add, slots and money at the top.',
      where: 'Brasscap, the gunsmith\'s shop open; the late save.', why: 'Shops (src/ui/panels.ts, openShop).',
      async setup(M, A) { MS.late(A); await nearNpc(M, A, 'fitch'); A.openPanel('shop:shop_gunsmith:fitch'); await M.secs(0.8); } },
    { id: 'hud/bags', views: V, title: 'Saddlebags', setup: panel('bags'),
      what: 'The saddlebags: twenty slots of tonics, weapons, clothes and dynamite, sorted with one button; the wide layouts keep a page beside them for the thing picked.', where: 'The bags panel, standing on main street; the late save.', why: 'Inventory (src/ui/panels.ts).' },
    { id: 'hud/quests', views: V, title: 'The journal', setup: panel('quests'),
      what: 'The journal as an open book: "The Mother Lode" on the left page with the bounties, the chapter told on the right.', where: 'The quest panel, standing on main street; the late save.', why: 'Quests (src/ui/panels.ts).' },
    { id: 'hud/map', views: V, title: 'The map', setup: panel('map'),
      what: 'The painted map: rim, ledges, floor and below on their own tabs, places, traders and work marked, what is tracked down the side.', where: 'The map panel, standing on main street; the late save (every place discovered).', why: 'The map (src/ui/panels.ts, src/ui/mappins.ts).' },
    { id: 'hud/character', views: V, title: 'The rider sheet', setup: panel('character', { secs: 4 }),
      what: 'The rider sheet: every slot of the outfit, and the drifter with his horse on a turning stand.', where: 'The character panel, standing on main street; the late save.', why: 'Gear and stats (src/ui/panels.ts).' },
    { id: 'hud/pause', views: V, title: 'The pause menu', setup: panel('pause'),
      what: 'The pause menu: resume, settings, controls, "Unstuck" and save and quit; the wide layouts open the settings beside it.', where: 'Standing on main street; the late save.', why: 'Settings and the way out (src/ui/panels.ts).' },
    { id: 'hud/duel', views: V, title: 'A duel', keep: true,
      what: 'A duel called on main street: Dandy Jim Pettibone in his feathered hat, his name and "Sundown on Main Street" under him, the HUD gone.',
      where: 'Brasscap main street, the Dandy Jim Pettibone duel called; the late save.', why: 'Duels (src/game/duels.ts).',
      async setup(M, A) { MS.late(A); await MS.spot(M, A, [228, 76], [228, 59], { secs: 0.3 }); A.cameraFree(); A.g.duels.start('act_duel_dandy_jim'); await M.secs(2.5); } },
    { id: 'hud/level-up', title: 'Level up', keep: true,
      what: 'The level card on main street, "Level 17. You feel the mesa give a little".',
      where: 'Brasscap main street; the late save at level 16, then enough XP for one level.', why: 'The level-up card (src/ui/hud.ts).',
      async setup(M, A) { MS.late(A); await MS.spot(M, A, [228, 46], [228, 100], { secs: 0.3 }); const st = A.g.state, L = st.level; while (st.level === L) st.gainXp(25); await M.secs(0.9); } },
    { id: 'hud/storm-card', title: 'A happening: the dust storm', keep: true,
      what: 'The dust storm come down on the canyon floor, its card counting the time to ride it out, the horse waiting.',
      where: 'The Sorrow by Rosa\'s camp, the dust storm happening started; the late save.', why: 'Happenings come with a card (src/game/extras/happenings.ts).',
      async setup(M, A) { MS.late(A); await MS.spot(M, A, [346, 19, 306], [292, 250], { secs: 1.2, pitch: 0.05, boom: 7 }); A.happening('hap_dust_storm'); await M.secs(7); A.hideClutter(); await M.secs(0.3); } },
    { id: 'hud/chapter', title: 'The page between two chapters', keep: true,
      what: 'The page between two chapters: a woodcut from the town\'s newspaper, "Going Down", over the darkened street.',
      where: 'Brasscap main street; the late save, the page for "Going Down" put up.', why: 'Each chapter opens on a cut from the town\'s newspaper, the Bugle, for three seconds or a tap (src/game/extras/bugle.ts, editions.ts).',
      async setup(M, A) { MS.late(A); await MS.spot(M, A, [228, 46], [228, 100], { secs: 0.3 }); const b = A.g.extras.bugle; b.pending = 5; await M.until(() => b.card, 120); await M.secs(1.2); } },
    { id: 'hud/dead', title: 'Down in the dirt', keep: true,
      what: '"Gone to Boot Hill. The mesa keeps what it takes", over the drifter lying on the stage road.',
      where: 'The stage road; the late save, a blow larger than the drifter\'s health.', why: 'Dying and getting back up (src/ui/hud.ts).',
      async setup(M, A) { MS.late(A); await MS.spot(M, A, [262, 34], [262, 0], { secs: 0.3 }); A.g.state.damage(1e6); await M.secs(2.0); } },
  ];
}

/** golden frames: [id, title, from, at, fov, park, what, why, extra] — every one in the late save */
function GOLDEN() {
  const L = [
    ['main-street', 'Main Street', [228, 257, 28], [228, 250, 100], 55, [228, 250.4, 50], 'Main street end to end: false fronts, green and gold flags, lamps and boardwalks, the drifter in the road and buttes beyond the far end.', 'The town at eye height; the street\'s colours and lamps.'],
    ['town-from-above', 'Brasscap from above', [276, 290, 152], [224, 250, 82], 50, [236, 250.4, 110], 'The whole town from high over its south-east corner: roofs, the street and the red mesa going off to the edge.', 'The town\'s layout and roof colours in one frame.'],
    ['saloon', 'The Brass Bell', [221, 254, 87], [242, 255, 74], 55, [229, 250.4, 82.3], 'The Brass Bell across the street: the red front with its balcony and lit windows, the bank beside it, the water tower and a butte behind.', 'The most detailed building front in town.'],
    ['depot', 'The depot', [221, 255.5, 110], [262, 249, 152], 55, [229.6, 250.4, 119.6], 'The depot and a covered wagon at the south end of town, dust hanging over the open ground.', 'The town\'s south edge against the open sky.'],
    ['long-drop', 'The Long Drop', [244, 258, 130], [258, 228, 200], 60, [247, 250.5, 144], 'The track down to the Long Drop: its winding gear and fence at the rim, the canyon wall across the gap.', 'The drop from mesa top to canyon: the zone\'s height in one frame.'],
    ['needles', 'The Needles', [440.2, 315, 24], [440, 300, 100], 55, [440.4, 309.8, 37.9], 'The drifter on a point of rock at the Needles, the whole canyon open to the left and right and a rope line running out over it.', 'The spire skyline and the low sun on rock.', { wide: 'the landscape and desktop takes aim at (418, 300, 100) with fov 42, off a spire beside the lens', lens: { l: { at: [418, 300, 100], fov: 42 }, d: { at: [418, 300, 100], fov: 42 } } }],
    ['lazy-k', 'The Lazy K', [430, 256.5, 228], [430, 250, 290], 55, [430, 250.6, 243], 'The Lazy K yard: the red barn, the ranch house, a saguaro and the cliff glowing behind them.', 'The ranch, the East Mesa\'s colours.'],
    ['mission-from-boot-hill', 'Mission Butte from Boot Hill', [192, 276, 214], [92, 318, 236], 55, [160, 250.5, 226], 'Mission Butte from Boot Hill, dark against the sky, the mission\'s tower on its top. Weak: the drifter is not in the landscape and desktop takes.', 'The West Mesa\'s landmark and the climb to the first dungeon.'],
    ['mission', 'The mission courtyard', [92.2, 342, 257], [92, 330, 190], 55, [97, 337, 241], 'The mission court from its wall: the well, a dead tree, broken adobe, lanterns strung to the tower, the desert far below.', 'Adobe and height together.'],
    ['high-rim', 'From the High Rim', [383, 377.2, 457], [330, 345, 380], 55, [379, 372.3, 450], 'North from the highest rim: twisted trees, red spires and the canyon country fading into haze.', 'The widest view in the zone; distance haze and colour.', { lens: { l: { fov: 60 }, d: { fov: 60 } } }],
    ['perdition', 'Perdition', [195, 127, 281], [135, 125, 276], 50, [184, 122.8, 279], 'Perdition from the gallows side: nooses, the church, a stone jail and the sun low over the canyon wall.', 'The ghost town and the canyon wall.'],
    ['canyon', 'The trestle from the shelf', [225.9, 57, 265], [229.3, 30, 326], 55, [226.6, 50, 277.1], 'The timber shelf on the canyon wall with the trestle and the green river under it.', 'The canyon floor, river and rail from above.'],
    ['widows-needle', 'The Widow\'s Needle', [350, 21.5, 312], [300, 31, 255], 55, [344, 19, 304], 'Rosa\'s wagon and tents and a watchtower on the cracked river flat, the Widow\'s Needle standing out of the wall over them.', 'The canyon floor at eye height; the clear twin of "golden/storm".'],
    ['camp', 'A Tin Hand stockade', [368, 23.5, 205], [415, 16, 172], 55, [378, 18, 196], 'A Tin Hand stockade on the canyon floor with its watchtower and torches, a barred wagon outside.', 'The outlaws\' camps, wood against the red wall.'],
    ['west-portal', 'The West Portal', [96.8, 24, 374], [96.8, 16, 438], 55, [97, 20.1, 389], 'The track curving into the lamplit mouth of the West Portal.', 'Rail, rock and the stone portal.'],
    ['hollow', 'The Hollow', [160, 124, 65], [103.4, 116.6, 39.1], 55, [150, 120, 60], 'The Hollow under its lantern strings: galleries, plank walk and the great stalagmite.', 'The mines\' warm lantern light, the zone\'s other palette.'],
    ['pump-house', 'The Pump House', [305.6, 62.5, 69.2], [297, 62.5, 50], 55, [299.5, 60, 61], 'The Pump House: the green flywheel, its beam and the red steam pipes in violet light.', 'Machinery under low light.', { wide: 'the landscape and desktop takes widen to fov 68: the whole flywheel, its lamps and the drifter beside it', lens: { l: { fov: 68 }, d: { fov: 68 } } }],
    ['mother-lode', 'The Mother Lode', [399.5, 10, 409], [386, 8, 450], 55, [396.5, 7.7, 415], 'The Mother Lode: blue crystal to the roof, veins of light in the floor, lamp posts and the drifter small in front.', 'The last dungeon\'s cold light, the far end of the palette.'],
    ['storm', 'The dust storm', [350, 21.5, 312], [300, 31, 255], 55, [344, 19, 304], 'The same lens as "golden/widows-needle" in the dust storm: the wall gone, the watchtower and tents still there.', 'The only weather, against its clear twin.', { weather: 'storm' }],
  ];
  return L.map(([id, title, from, at, fov, park, what, why, extra]) => ({
    id: 'golden/' + id, title, hud: false, horse: false, what, why, ...(extra || {}),
    where: `Lens from (${from.join(', ')}) at (${at.join(', ')}), fov ${fov}${extra && extra.wide ? ' (' + extra.wide + ')' : ''}; the drifter parked at (${park.join(', ')}); the late save (main quest done to the Mother Lode, level 16).`,
    async setup(M, A) { MS.late(A); await MS.lens(M, A, from, at, { fov, park }); },
  }));
}
