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

const Z = (id, title, setup, o = {}) => ({ id: 'zone/' + id, title, ...o, setup });

const MEDIA_SHOTS = [
  // ================================================================ zone: the mesa tops
  Z('arrival', 'Stepping off the stage at the North Trailhead', async (M, A) => { await MS.spot(M, A, [250, 14], [228, 84]); }, {
    what: 'A new save: level 1, the first quest "End of the Line" on the tracker, the stage road running south into Brasscap.',
    where: 'North Mesa, the North Trailhead.', why: 'The first frame a player sees; the only still at level 1.' }),
  Z('main-street', 'Main Street, Brasscap', async (M, A) => { MS.late(A); await MS.spot(M, A, [228, 46], [228, 100]); }, {
    what: 'Brasscap main street: false-front stores with lit windows, the boardwalks, buttes behind.',
    where: 'North Mesa, Brasscap, at the north end of the street.', why: 'The hub town; every errand starts here.' }),
  Z('saloon', 'The Brass Bell Saloon', async (M, A) => { MS.late(A); await MS.spot(M, A, [225, 80], [242, 74]); }, {
    what: 'The two-storey Brass Bell with its balcony, and Big Mags Dolan at the door.',
    where: 'Brasscap, the east side of main street.', why: 'The saloon keeper is a vendor and a quest giver.' }),
  Z('sheriff', "The sheriff's office and the bounty board", async (M, A) => { MS.late(A); await MS.orbit(M, A, [214, 62], 90); }, {
    what: 'The bounty board ("Wanted") outside the sheriff\'s office, with its read prompt on the HUD.',
    where: 'Brasscap, the west side of main street.', why: 'Bounties are the side-content loop; Sheriff Ada Larkin gives the main quest.' }),
  Z('gunsmith', "Fitch's Guns", async (M, A) => { MS.late(A); await MS.orbit(M, A, [212, 86], 90); }, {
    what: 'Gideon Fitch at the gunsmith\'s door, with the talk prompt up.',
    where: 'Brasscap, the west side of main street.', why: 'The weapon shop.' }),
  Z('store', 'Quint Mercantile', async (M, A) => { MS.late(A); await MS.orbit(M, A, [242, 98], 270); }, {
    what: 'The Quint Mercantile general store, Odalys Quint on the porch.',
    where: 'Brasscap, the east side of main street.', why: 'Tonics, dynamite and kit are bought here.' }),
  Z('livery', 'Reed Livery', async (M, A) => { MS.late(A); await MS.orbit(M, A, [200, 106], 90); }, { lens: { l: { boom: 6 }, d: { boom: 6 } },
    what: 'The red livery barn and Tobias Reed, the stable master.',
    where: 'Brasscap, the south-west corner of town.', why: 'Where the horse comes from.' }),
  Z('depot', 'Brasscap Depot', async (M, A) => { MS.late(A); await MS.orbit(M, A, [236, 126], 225, { dist: 9 }); }, {
    what: 'The depot at the south end of town, a wagon by the platform, spires on the skyline.',
    where: 'Brasscap, the south end of main street.', why: 'The town end of the railroad business; the track itself runs down in the canyon.' }),
  Z('consolidated-head', 'Consolidated No. 1 Shaft', async (M, A) => { MS.late(A); await MS.spot(M, A, [200, 92], [186, 96]); }, {
    what: 'The Consolidated headframe against the low sun.',
    where: 'North Mesa, west of town.', why: 'The lift here goes down into the mines inside the mesa (quest "Going Down").' }),
  Z('long-drop-top', 'The Long Drop, from the rim', async (M, A) => { MS.late(A); await MS.spot(M, A, [247, 250.6, 144], [258, 187], { boom: 10, pitch: -0.35 }); }, {
    what: 'The cliff-lift cables running off the rim and down to the canyon floor.',
    where: 'North Mesa, the south rim behind the depot.', why: 'The Long Drop links the mesa top and the canyon (quest "The Long Drop").' }),
  Z('pruitt', 'Pruitt Homestead', async (M, A) => { MS.late(A); await MS.orbit(M, A, [142, 72], 180, { dist: 14, boom: 10, pitch: -0.1 }); }, {
    what: 'Hester Pruitt\'s homestead: the cabin, fence and wagon, a spire behind.',
    where: 'North Mesa, on the way to Telegraph Hill.', why: 'An early quest giver; the bottle-shooting fence is here.' }),
  Z('telegraph-hill', 'Telegraph Hill', async (M, A) => { MS.late(A); await MS.orbit(M, A, [78, 32], 225, { dist: 16, boom: 10, pitch: -0.05 }); }, {
    what: 'The telegraph line on the hill among saguaros, spires far off.',
    where: 'North Mesa, the north-west corner.', why: 'The level 1-3 area.' }),
  Z('needles', 'The Needles', async (M, A) => { MS.late(A); await MS.orbit(M, A, [440, 44], 180); }, { lens: { l: { boom: 5, pitch: -0.2, turn: -0.12 }, d: { boom: 5, pitch: -0.2, turn: -0.12 } },
    what: 'From the Needles: a flat-topped butte and spires over the mesa.',
    where: 'North Mesa, the north-east corner.', why: 'A level 4-6 area of spires.' }),
  Z('coach-bridge', 'Coach Bridge over Stagecoach Draw', async (M, A) => { MS.late(A); await MS.spot(M, A, [150, 116], [138, 132]); }, {
    what: 'Coach Bridge, a timber bridge hung from a frame over Stagecoach Draw.',
    where: 'North Mesa, its south-west edge.', why: 'The road from town to the West Mesa crosses here.' }),
  Z('lazy-k', 'The Lazy K gate', async (M, A) => { MS.late(A); await MS.spot(M, A, [470, 250], [500, 250]); }, {
    what: 'The Lazy K ranch gate with its steer skull, the corral fence and saguaros.',
    where: 'East Mesa, the ranch.', why: 'Quest "The Lazy K", the horse race and the stampede happen here.' }),
  Z('lazy-k-barn', 'The Lazy K barn', async (M, A) => { MS.late(A); await MS.orbit(M, A, [430, 250], 180); }, {
    what: 'The red barn and yard of the Lazy K, spires behind.',
    where: 'East Mesa, the ranch yard.', why: 'Walt Kessler\'s ranch, the heart of the East Mesa.' }),
  Z('anvil-butte', 'Anvil Butte', async (M, A) => { MS.late(A); await MS.orbit(M, A, [466, 296], 180, { dist: 12, boom: 10 }); }, {
    what: 'A broad butte over a row of desert trees.',
    where: 'East Mesa, south of the ranch.', why: 'Open range between the ranch and the Sisters.' }),
  Z('boot-hill', 'Boot Hill', async (M, A) => { MS.late(A); await MS.spot(M, A, [160, 226], [128, 238]); }, {
    what: 'The graveyard of crosses and headstones, the mission high on its butte behind.',
    where: 'West Mesa, Boot Hill.', why: 'Brother Ignacio is here; the way up to the mission starts here.' }),
  Z('mission-gate', 'The Mission Gate', async (M, A) => { MS.late(A); await MS.spot(M, A, [136, 238], [120, 238]); }, { horse: false,
    what: 'The stair to the mission gate, iron gates open and torches lit.',
    where: 'West Mesa, the foot of Mission Butte.', why: 'The way into the first dungeon, the Mission of the Brass Bell.' }),
  Z('mission', 'Inside the Mission of the Brass Bell', async (M, A) => { MS.late(A); await MS.orbit(M, A, [92, 336, 236], 0); }, {
    what: 'The mission on top of the butte: broken adobe walls, a well, the desert far below.',
    where: 'West Mesa, the top of Mission Butte.', why: 'The first dungeon, where the Deacon is fought (here after he is beaten).' }),
  Z('preacher', 'The Preacher', async (M, A) => { MS.late(A); await MS.orbit(M, A, [30, 296], 180, { dist: 45, pitch: 0.15, clip: true }); }, {
    what: 'The Preacher, a lone red spire, over a scatter of grave markers.',
    where: 'West Mesa, its far west edge.', why: 'A landmark seen from the mission.' }),
  Z('houses-rim', 'The Hanging Houses, from the rim', async (M, A) => { MS.late(A); await MS.orbit(M, A, [96, 276], 0); }, {
    what: 'A shack on stilts at the top of the Hanging Houses.',
    where: 'West Mesa, the rim above the canyon wall.', why: 'The top of the outlaw hideout; quest "The Hanging Houses" climbs it ladder by ladder.' }),
  Z('hollis', 'Hollis Homestead', async (M, A) => { MS.late(A); await MS.orbit(M, A, [300, 432], 0); }, { lens: { l: { dist: 12, boom: 6, pitch: -0.15 }, d: { dist: 12, boom: 6, pitch: -0.15 } },
    what: 'A homestead with a windmill, a picket fence and a laundry line.',
    where: 'South Mesa.', why: 'The South Mesa homesteads, on the way to the High Rim.' }),
  Z('high-rim', 'The High Rim', async (M, A) => { MS.late(A); await MS.spot(M, A, [400, 372, 478], [300, 400], { pitch: -0.15 }); }, {
    what: 'From the High Rim, the highest ground: buttes and the canyon far below.',
    where: 'South Mesa, the High Rim.', why: 'The highest walkable ground, and Old Thunder\'s at the end.' }),
  Z('sentinels', 'The Sentinels', async (M, A) => { MS.late(A); await MS.orbit(M, A, [468, 482], 270, { dist: 45, pitch: 0.15, clip: true }); }, {
    what: 'Two tall red spires, the Sentinels.',
    where: 'South Mesa, the south-east corner.', why: 'A landmark at the edge of the zone.' }),
  // ================================================================ zone: the bench and the canyon
  Z('perdition', 'Perdition, the ghost town on the bench', async (M, A) => { MS.late(A); await MS.orbit(M, A, [178, 123, 279], 90); }, {
    what: 'Perdition\'s white church and the Hanging Houses in the canyon wall behind.',
    where: 'The canyon, the bench halfway down.', why: 'Old Jubal\'s ghost town; the duel at the gallows is here.' }),
  Z('perdition-street', 'Perdition main street', async (M, A) => { MS.late(A); await MS.orbit(M, A, [178, 123, 279], 270); }, { horse: false,
    what: 'The empty street of Perdition, a campfire and a wagon.',
    where: 'The canyon, the bench.', why: 'The ghost town is the stop halfway down.' }),
  Z('gulch', 'Rattlesnake Gulch', async (M, A) => { MS.late(A); await MS.orbit(M, A, [356, 123, 332], 90); }, {
    what: 'A slot of the gulch with the Sorrow running far below.',
    where: 'The canyon, the bench at Rattlesnake Gulch.', why: 'A level 7-9 area, where the bench drops toward the river.' }),
  Z('halt', 'Brasscap Halt', async (M, A) => { MS.late(A); await MS.orbit(M, A, [264, 19, 206], 0); }, {
    what: 'The halt platform and its sign, Kenji Sato the section boss on the boards.',
    where: 'The canyon floor at the foot of the Long Drop.', why: 'The train stops here; the handcar run starts here.' }),
  Z('perdition-sign', 'The trail sign to Perdition', async (M, A) => { MS.late(A); await MS.spot(M, A, [236, 20.1, 282], [227, 322], { pitch: 0.2, clip: true }); }, {
    what: 'A lamplit signpost: "Perdition, 1 mile, no law", under the striped canyon wall.',
    where: 'The canyon floor by the trestle, below the bench.', why: 'The trail up to the ghost town starts here.' }),
  Z('bench-shelf', 'The canyon from the bench shelf', async (M, A) => { MS.late(A); await MS.spot(M, A, [226.6, 50, 277.15], [229, 318], { pitch: -0.3 }); }, {
    what: 'Looking down on the trestle and the green river from a shelf in the wall.',
    where: 'The canyon wall above the trestle.', why: 'A first-sight view: the river and the rail together.' }),
  Z('widows-needle', "The Widow's Needle", async (M, A) => { MS.late(A); await MS.spot(M, A, [336, 16.8, 300], [292, 244], { pitch: 0.2 }); }, {
    what: 'The Widow\'s Needle rising over Rosa Vega\'s wagon on the river flat.',
    where: 'The canyon floor, by the Sorrow.', why: 'A landmark of the canyon, with Rosa\'s camp below it.' }),
  Z('rosa-camp', "Rosa's camp", async (M, A) => { MS.late(A); await MS.spot(M, A, [344, 19, 300], [330, 292]); }, {
    what: 'Rosa Vega\'s camp: wagon, laundry line and a tarp.',
    where: 'The canyon floor, by the Sorrow.', why: 'Rosa teaches the lariat here (quest "Rope and Iron").' }),
  Z('camp-narrows', 'Tin Camp: The Narrows', async (M, A) => { MS.late(A); await MS.spot(M, A, [376, 19, 196], [392, 186]); }, {
    what: 'A Tin Hand stockade of sharpened logs with a watchtower.',
    where: 'The canyon floor, east of the halt.', why: 'The outlaws\' camps along the railroad are cleared one by one.' }),
  Z('camp-inside', 'Inside a Tin Hand camp', async (M, A) => { MS.late(A); await MS.orbit(M, A, [392, 19, 186], 0); }, {
    what: 'Inside the stockade: a cookfire and a spit, the gate behind.',
    where: 'The canyon floor, the same camp.', why: 'What a camp holds once it is cleared.' }),
  Z('camp-widows-bend', "Tin Camp: Widow's Bend", async (M, A) => { MS.late(A); await MS.spot(M, A, [250, 19, 252], [262, 262]); }, {
    what: 'The Widow\'s Bend stockade with its red banners, the railroad in front.',
    where: 'The canyon floor, Widow\'s Bend.', why: 'A second Tin Hand camp, beside the track.' }),
  Z('east-portal', 'The East Portal', async (M, A) => { MS.late(A); await MS.orbit(M, A, [447, 20, 191], 180); }, {
    what: 'The railroad tunnel\'s stone portal in the canyon wall.',
    where: 'The canyon, the east end.', why: 'The track goes into the rock here and loops under the South Mesa.' }),
  Z('west-portal', 'The West Portal', async (M, A) => { MS.late(A); await MS.orbit(M, A, [97, 20, 396], 180); }, {
    what: 'The track curving into the West Portal.',
    where: 'The canyon, the west end.', why: 'The other mouth of the tunnel loop.' }),
  // ================================================================ zone: inside the mesas
  Z('hollow', 'The Hollow', async (M, A) => { MS.late(A); await MS.spot(M, A, [150, 120, 60], [132, 52]); }, {
    what: 'The underground town lit by strings of lanterns, Wen Li the mine engineer by the path.',
    where: 'Inside the North Mesa, the Hollow.', why: 'The hub of the mines (quest "Going Down").' }),
  Z('candlewick', 'Candlewick camp', async (M, A) => { MS.late(A); await MS.spot(M, A, [140, 120, 58], [132, 52]); }, {
    what: 'Candlewick camp and its company store under lantern strings.',
    where: 'Inside the North Mesa, the Hollow.', why: 'Agnes Thorne\'s camp; the miners\' vendor.' }),
  Z('pump-house', 'The Pump House', async (M, A) => { MS.late(A); await MS.orbit(M, A, [300, 60, 60], 0); }, {
    what: 'The pump engine\'s great flywheel in the dark.',
    where: 'Inside the North Mesa, the Consolidated workings.', why: 'The upper mines, level 13-15.' }),
  Z('sump', 'The Sump', async (M, A) => { MS.late(A); await MS.spot(M, A, [162, 10.4, 76], [163, 87]); }, {
    what: 'A plank dock over black water at the bottom of the mine. Weak: dark, and the figure on the dock reads small.',
    where: 'Inside the North Mesa, the lowest level.', why: 'The deepest part of the upper mines.' }),
  Z('underhalt', 'Underhalt station', async (M, A) => { MS.late(A); await MS.orbit(M, A, [330, 20, 470], 90); }, { lens: { l: { dist: 10, boom: 5 }, d: { dist: 10, boom: 5 } },
    what: 'Underhalt: the telegraph shack and platform in the cavern, stacked freight on the right; the wide takes stand the drifter further back, beside a red boxcar. Weak: in portrait a red post cuts across the drifter.',
    where: 'Inside the South Mesa, on the tunnel loop.', why: 'Where the train is driven to in "The Mother Lode".' }),
  Z('deep-workings', 'The Deep Workings', async (M, A) => { MS.late(A); await MS.spot(M, A, [366, 160, 434], [380, 416]); }, {
    what: 'The Deep Workings: a brazier, timbered drifts and a notice board.',
    where: 'Inside the South Mesa.', why: 'The level 16-18 mines, on the way to the Mother Lode.' }),
  Z('mother-lode', 'The Mother Lode', async (M, A) => { MS.late(A); await MS.spot(M, A, [395.5, 7.2, 402.5], [394, 422], { pitch: 0.15 }); }, {
    what: 'A cavern of blue crystal; the drifter dark against it.',
    where: 'Inside the South Mesa, at the bottom.', why: 'The last dungeon, Tinplate Crowe\'s works.' }),
  // ================================================================ zone: the dust storm
  Z('storm-sorrow', 'A dust storm on the Sorrow', async (M, A) => { MS.late(A); await MS.spot(M, A, [336, 16.8, 300], [292, 244], { pitch: 0.2 }); }, {
    weather: 'storm', what: 'The dust storm: the Widow\'s Needle gone to a shape in the haze, Rosa\'s wagon in front.',
    where: 'The canyon floor, by the Sorrow.', why: 'The only weather; the same view as "The Widow\'s Needle" above.' }),
  Z('storm-camp', 'A dust storm over a Tin Hand camp', async (M, A) => { MS.late(A); await MS.spot(M, A, [250, 19, 252], [262, 262]); }, {
    weather: 'storm', what: 'The Widow\'s Bend stockade in the storm, the far wall lost.',
    where: 'The canyon floor, Widow\'s Bend.', why: 'The same camp as above, so the storm reads side by side.' }),
  Z('storm-sign', 'A dust storm at the Perdition sign', async (M, A) => { MS.late(A); await MS.spot(M, A, [236, 20.1, 282], [227, 322], { pitch: 0.2, clip: true }); }, {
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
    } });
  return [
    // ---------------------------------------------------------- the railroad
    F('train-roof', 'On the train roof over the trestle', {
      what: 'The drifter riding a coach roof as the train runs down the Sorrow, the canyon walls either side.', why: 'The train runs its loop on its own; anyone can jump aboard and ride (src/game/train.ts).',
      where: `On the moving train in the Sorrow; ${L}.`,
      async setup(M, A) { MS.late(A); A.trainAt(110); await M.frames(3); await A.onRoof(M, 4, 0, 0); const v = A.g.train.vehicles[4]; M.cam({ yaw: v.yaw + 1.9, pitch: -0.12, boom: 11, clip: true }); await M.secs(1.2); } }),
    act('handcar', 'Pump in Rhythm', 'act_handcar', [264.2, 21.75, 205], 0.8,
      'The handcar run: the drifter on Kenji Sato\'s handcar at the halt, the course card up.', 'The handcar (src/game/handcar.ts) and its timed run.', { where: `Brasscap Halt, the handcar run started; ${L}.`, boom: 7 }),
    // ---------------------------------------------------------- activities
    act('gallery', 'Fitch\'s Shooting Gallery', 'act_gallery', [190, 74], -Math.PI / 2,
      'The shooting gallery: guns out, the tin targets popping up down the range, the score card on the HUD.', 'Activities have scores and bests (src/game/extras/activities.ts).',
      { where: `The gallery behind Fitch\'s Guns in Brasscap; ${L}.`, pitch: 0, before: async (M, A) => { A.g.combat.setStance('gun'); }, wait: 4.4 }),
    act('bottles', 'Pruitt\'s Fence', 'act_bottles', [150, 78], 0,
      'Bottles on Pruitt\'s fence to shoot, the run card up.', 'A shooting activity on the homestead.',
      { where: `Pruitt Homestead; ${L}.`, pitch: 0, before: async (M, A) => { A.g.combat.setStance('gun'); }, wait: 4.4 }),
    act('powder-range', 'The Powder Range', 'act_dynamite', [276, 100], 0,
      'The powder range: a stick of dynamite thrown at the targets, the run card up.', 'The dynamite activity.',
      { where: `The Powder Range east of town; ${L}.`, boom: 7, pitch: -0.18, wait: 3.9, then: async (M, A) => { A.tap('dynamite'); await M.secs(1.8); } }),
    act('rim-run', 'Rim Run', 'act_rim_run', [258, 146], 2.2565,
      'The Rim Run course: the gates marked along the mesa\'s edge, the clock card up.', 'A foot race course.', { where: `The Rim Run start on the North Mesa\'s south rim; ${L}.`, boom: 7 }),
    act('horse-race', 'Round the Rim', 'act_horse_race', [413, 262], Math.PI / 2,
      'The horse race round the Lazy K: mounted at the start, the gates ahead.', 'The horse course (src/game/extras/activities.ts).',
      { where: `The Lazy K, the race start; ${L} (the horse owned).`, boom: 8, horse: true, before: async (M, A) => { const h = A.g.horse, p = A.g.player.pos; h.warp(p.x + 1.2, p.y, p.z, Math.PI / 2); await M.frames(3); h.mount(); await M.secs(0.5); } }),
    act('ore-cart', 'Faster Than a Fuse', 'act_ore_cart', [150, 120, 47.6], Math.PI / 2,
      'The ore-cart run in the Hollow: the drifter in a mine cart on the rails, the run card up.', 'The carts (src/game/carts.ts).',
      { where: `The Hollow, the ore-cart run; ${L}.`, boom: 6, before: async (M, A) => { A.g.carts.board(); await M.secs(0.4); }, then: async (M, A) => { A.stick({ x: 0, y: 1 }); await M.secs(1.2); } }),
    act('zipline', 'Down the Wire', 'act_zipline', [108, 60], Math.PI / 2,
      'The zipline course: the drifter at the wire on Telegraph Hill, the course card up.', 'The ziplines (src/game/zipline.ts).', { where: `Telegraph Hill, the zipline course start; ${L}.`, boom: 7 }),
    // ---------------------------------------------------------- happenings
    hap('raid', 'A Tin Hand raid', 'hap_raid', [228, 90], [228, 130],
      'A Tin Hand raid on Brasscap: the raid card, wave 1 of 3 and its clock, over main street.', 'Happenings roll up on their own as the drifter roams (src/game/extras/happenings.ts).',
      { where: `Brasscap main street, the raid started; ${L}.` }),
    hap('stampede', 'A stampede', 'hap_stampede', [430, 255], [450, 240],
      'The stampede\'s card, "Stampede! Turn the herd before it goes over the rim", with its clock. Weak: the herd is not in the frame yet.', 'The ranch\'s happening.', { where: `The Lazy K range, the stampede started; ${L}.`, boom: 9 }),
    hap('wyrm-sign', 'Wyrm sign', 'hap_wyrm_sign', [250, 19, 252], [262, 262],
      'Wyrm sign on the canyon floor: something huge surfacing, the happening card and its clock on the HUD.', 'A level 15 happening on the Sorrow.', { where: `The Sorrow at Widow\'s Bend, the happening started; ${L}.`, wait: 3.4, boom: 9, pitch: 0.05 }),
    hap('mail-sacks', 'Mail on the line', 'hap_mail_sacks', [250, 19, 252], [262, 262],
      'Mail sacks thrown from the train along the line, the card on the HUD.', 'A happening along the railroad.', { where: `The canyon floor at Widow\'s Bend, the happening started; ${L}.` }),
    hap('stranded', 'A stranded stage', 'hap_stranded', [300, 36], [300, 60],
      'A stagecoach stranded on the road, the card on the HUD.', 'A rescue happening.', { where: `The stage road on the North Mesa, the happening started; ${L}.` }),
    hap('silver-strike', 'A silver strike', 'hap_silver_strike', [384, 60], [420, 60],
      'A silver strike: ore breaking the surface, the card on the HUD.', 'A happening on the open mesa.', { where: `The Needles, the happening started; ${L}.` }),
    hap('wanted', 'A wanted man', 'hap_wanted', [330, 30], [300, 36],
      'A wanted man loose on the road, his card on the HUD.', 'A bounty happening.', { where: `The stage road on the North Mesa, the happening started; ${L}.` }),
    // ---------------------------------------------------------- the drifter and the land
    F('longrope', 'Riding the Longrope', { lens: { l: { dyaw: -0.3 }, d: { dyaw: -0.3 } },
      what: 'The drifter hanging from the trolley, sliding down the Longrope wire over the canyon.', why: 'The ziplines (src/game/zipline.ts) carry the drifter down from the heights.',
      where: `On the Longrope, taken from its top stand; ${L}. The landscape and desktop takes turn the camera off a red pennant on the wire.`,
      async setup(M, A) {
        MS.late(A); const zl = A.g.zipline, z = zl.lines.find((l) => l.def.id === 'longrope');
        await A.put(M, z.stand.x, z.stand.z, z.heading(), z.stand.y); M.cam({ yaw: z.heading(), pitch: -0.15, boom: 7, clip: true }); await M.secs(0.3);
        zl.take(z); await M.secs(3.2);
      } }),
    F('train-driving', 'Driving the train', {
      what: 'The drifter at the throttle, the locomotive opened up across the trestle over the Sorrow.', why: 'Once Bess is down the train is the drifter\'s to drive (src/game/train.ts).',
      where: `In the locomotive cab, the stick held forward; ${L} (Bess beaten, so the train is owned).`,
      async setup(M, A) { MS.late(A); const t = A.g.train; A.trainAt(60); await M.frames(3); await A.onRoof(M, 0, 0, 0); await M.frames(5); t.setDriving(true); A.stick({ x: 0, y: 1 }); await M.secs(2.5); } }),
    F('long-drop-ride', 'Riding the Long Drop', {
      what: 'The cliff-lift cage on its way down the Long Drop with the drifter aboard, the canyon floor below.', why: 'The lifts (src/game/rides.ts) link the mesa tops, the canyon and the mines.',
      where: `In the Long Drop's cage, sent down from the rim; ${L}.`,
      async setup(M, A) {
        MS.late(A); const lift = A.g.rides.lifts.find((l) => l.def.id === 'long_drop');
        await A.put(M, lift.def.x, lift.def.z, Math.PI, lift.cy + 0.2); M.cam({ yaw: Math.PI - 0.9, pitch: -0.25, boom: 10, clip: false }); await M.secs(0.3);
        lift.send(0); await M.secs(3.5);
      } }),
    F('chest', 'Opening a chest', {
      what: 'A chest in the Lazy K bunkhouse opened, its loot spilling out.', why: 'Chests and strongboxes are scattered through every region (src/game/extras/containers.ts).',
      where: `The Lazy K bunkhouse chest; ${L}.`,
      async setup(M, A) { MS.late(A); await MS.spot(M, A, [442.5, 235], [445, 235], { secs: 0.3, boom: 4.5, pitch: -0.25 }); A.g.extras.containers.open('lazy_k_bunk'); await M.secs(1.0); } }),
  ];
}

/** the combat section: weapons and skills, enemies, elites and bosses */
function COMBAT() {
  const C = (id, title, o) => ({ id: 'combat/' + id, title, ...o });
  // the range: open flat ground on the Lazy K, the drifter facing west
  const RX = 425, RZ = 300;
  const arena = async (M, A, o = {}) => {
    if (o.story) A.story(o.story[0], o.story[1], { take: true }); else MS.late(A);
    A.god();
    await MS.spot(M, A, [RX, RZ], [RX - 40, RZ], { secs: 0.2, boom: o.boom ?? 5, pitch: o.pitch ?? -0.15, clip: true });
  };
  const arm = (A, id, slot) => { const st = A.g.state; st.giveItem(id, 1); st.equip(id, slot); if (slot === 'ranged') A.g.combat.gunSlot = 'ranged'; };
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
  /** enemies of a kind walking in on the drifter at the range */
  const pack = (id, title, list, what, why, o = {}) => C(id, title, {
    ...(o.horse === false ? { horse: false } : {}), what, why, where: o.where ?? `${W}; spawned ${o.dist ?? '6-9'} m ahead at level ${list[0][3] ?? 16}.`,
    async setup(M, A) {
      if (o.at) { MS.late(A); A.god(); await MS.spot(M, A, o.at, o.look, { secs: 0.2, boom: o.boom ?? 5.5, pitch: o.pitch ?? -0.12, clip: true }); const p = A.g.player.pos, yaw = Math.atan2(o.look[0] - p.x, o.look[1] - p.z);
        for (const [k, ahead, side, lv] of list) A.spawn(k, p.x + Math.sin(yaw) * ahead + Math.cos(yaw) * side, p.z + Math.cos(yaw) * ahead - Math.sin(yaw) * side, { level: lv ?? 16, aggro: o.aggro ?? true, y: o.at.length === 3 ? o.at[1] : undefined }); }
      else { await arena(M, A, { boom: o.boom ?? 5.5, pitch: o.pitch ?? -0.12 }); foes(A, list, o.aggro ?? true); }
      await M.secs(o.secs ?? 0.9);
    } });
  /** a boss in its own place, roused */
  const boss = (id, title, kind, story, at, look, foe, what, why, o = {}) => C(id, title, {
    what, why, shake: false,
    where: o.where,
    async setup(M, A) {
      A.story(story[0], story[1], { take: true }); A.god();
      await MS.spot(M, A, at, look, { secs: 0.2, boom: o.boom ?? 6.5, pitch: o.pitch ?? -0.05, clip: o.clip ?? true });
      A.spawn(kind, foe[0], foe[foe.length - 1], { y: foe.length === 3 ? foe[1] : undefined, level: o.level ?? story[1] + 2, aggro: true });
      await M.secs(o.secs ?? 1.6);
    } });
  return [
    // ---------------------------------------------------------- weapons and their skills
    melee('maul-quake', 'Quake Slam with the maul', 'maul_trestle', 'skill1', 0.55,
      'The Trestle Breaker maul brought down in Quake Slam: the ground bursts round the drifter, two outlaws caught in it.', 'The maul\'s area skill (src/game/combat.ts, the maul skills).'),
    melee('maul-spike', 'Spike Driver', 'maul_trestle', 'skill2', 0.45,
      'Spike Driver: the maul swung low and hard into the nearer outlaw.', 'The maul\'s second skill.'),
    melee('knife-lunge', 'A knife lunge', 'knife_last_rites', 'skill1', 0.3,
      'Last Rites, the legendary knife, in a lunge at an outlaw.', 'The knife\'s gap-closer.'),
    melee('sabre-whirl', 'The sabre\'s Whirl', 'sabre_lightning', 'skill1', 0.4,
      'The Lightning Brigade sabre in a whirl among the outlaws. Weak: the blade\'s arc does not read in a still.', 'The sabre\'s spin.'),
    melee('pick-cave-in', 'Cave-In with the pick', 'pick_silvertooth', 'skill2', 0.6,
      'Silvertooth, a miner\'s pick, driven down in Cave-In: rock bursts up under the outlaws.', 'The pick\'s slam.'),
    melee('hatchet-flurry', 'Kindling with the hatchets', 'hatchet_gallows', 'skill2', 0.45,
      'The Gallows Hatchet in Kindling, a flurry of chops.', 'The hatchet\'s flurry.'),
    gun('revolvers-fan', 'Fanning the hammer', 'rev_ash_and_ember', async (M, A) => { A.tap('skill1'); }, 0.35,
      'Ash and Ember, the legendary revolvers, in first person fanning the hammer at an outlaw.', 'Guns go first person; Fan the Hammer empties the pair (src/game/combat.ts).'),
    gun('lever-rifle', 'A lever-action rifle', 'lever_queensbane', async (M, A) => { A.hold('aim', true); await M.secs(0.4); A.tap('attack'); }, 0.15,
      'Queensbane, the legendary lever-action, aimed down the sights and fired.', 'Aiming and the rifle.'),
    gun('coach-gun', 'Both barrels', 'coach_boiler_double', async (M, A) => { A.tap('skill1'); }, 0.2,
      'Crowe\'s Boiler Double, a coach gun, letting go both barrels.', 'The coach gun\'s skill.'),
    gun('buffalo-rifle', 'Aiming the buffalo rifle', 'buffalo_thunderclap', async (M, A) => { A.hold('aim', true); }, 0.8,
      'Thunderclap, the buffalo rifle, aimed down its sights at an outlaw.', 'The long gun, aimed.'),
    C('dynamite', 'A stick of dynamite', {
      what: 'A thrown stick of Ma\'s Wedding Powder going off among three outlaws.', why: 'Dynamite, the throwable (src/game/combat.ts).',
      where: `${W}; three level 16 Tin Hands spawned 8-10 m ahead.`,
      async setup(M, A) { await arena(M, A, { boom: 6, pitch: -0.2 }); foes(A, [['tin_cutthroat', 9, -1], ['tin_bruiser', 10, 1.5], ['tin_gunhand', 8.5, 2.5]], false); await M.secs(0.4); A.tap('dynamite'); await M.secs(1.7); } }),
    C('dodge', 'A dodge roll', {
      what: 'The drifter rolling clear as an outlaw swings.', why: 'The dodge (src/game/player.ts).',
      where: `${W}; a level 16 Tin Hand bruiser 2 m ahead.`,
      async setup(M, A) { await arena(M, A); foes(A, [['tin_bruiser', 2.2, 0]]); await M.secs(0.6); A.stick({ x: 1, y: 0 }); A.tap('dodge'); await M.secs(0.22); A.stick(null); } }),
    // ---------------------------------------------------------- enemies
    pack('coyotes', 'Coyotes and a rattler', [['coyote', 6, -1.5, 3], ['coyote', 7.5, 1.5, 3], ['rattler', 4, 0.5, 3]],
      'A pair of coyotes and a rattlesnake: the first things that bite on the mesa.', 'The level 1-3 animals (src/game/data/enemies.ts).'),
    pack('rustlers', 'Rustlers', [['rustler', 6, -1.2, 5], ['rustler_gun', 8, 1.5, 5]],
      'Rustlers, one with a knife and one with a pistol, coming in.', 'The first outlaws, on the stage road and the range.'),
    pack('tin-hand', 'The Tin Hand gang', [['tin_rifleman', 8, -2.5], ['tin_dynamiter', 7, 2.5], ['tin_shotgunner', 5.5, 0.5], ['tin_lookout', 9, 0]],
      'Tin Hand outlaws in hammered tin plate: rifleman, dynamiter, shotgunner and lookout.', 'The main enemy of the zone and its camps.'),
    pack('tin-rider', 'A Tin Hand rider', [['tin_rider', 9, 0]],
      'A Tin Hand outlaw on horseback, riding in.', 'Riders patrol the canyon floor.', { secs: 1.1 }),
    pack('beasts', 'A cougar and a scorpion', [['cougar', 6, -1, 8], ['scorpion', 4.5, 1.2, 8]],
      'A cougar and a giant scorpion from the draw.', 'The level 7-9 beasts.'),
    pack('grave-robbers', 'Grave robbers', [['grave_robber', 6, -1, 5], ['grave_robber', 7, 1.4, 5]],
      'Grave robbers with their shovels.', 'Boot Hill\'s enemies.'),
    pack('wyrms', 'Dust wyrms', [['dust_wyrm', 8, -1.5], ['canyon_wyrm', 7, 2]],
      'Burrowing wyrms breaking up out of the sand, the HUD calling "Get clear". Weak: the nearer wyrm stands in front of the drifter and hides the second.', 'The wyrms that rise as Crowe digs (src/game/mobs/brains.ts).', { secs: 3.4, horse: false }),
    pack('acolytes', 'The Deacon\'s acolytes', [['acolyte', 6, -1.2, 8], ['acolyte', 7, 1.2, 8]],
      'Hooded acolytes with their hatchets in the mission courtyard.', 'The Deacon\'s flock, only in the mission.',
      { at: [92, 337, 243], look: [92, 225], where: 'The mission on top of Mission Butte; two level 8 acolytes spawned 6-7 m ahead; the late save, the drifter invulnerable.' }),
    pack('mine-crew', 'Claim jumpers and a blast sapper', [['claim_jumper', 6, -1.2, 14], ['blast_sapper', 7, 1.3, 14], ['cave_bat', 5, 0, 14]],
      'Claim jumpers, a blast sapper and a cave bat in the lantern light.', 'The upper mines\' enemies.',
      { at: [150, 120, 60], look: [132, 52], where: 'The Hollow; level 14 enemies spawned 5-7 m ahead; the late save, the drifter invulnerable.' }),
    pack('tinplate-guards', 'Tinplate guards', [['tinplate_guard', 6, -1.2, 17], ['tinplate_marksman', 8, 1.4, 17]],
      'Crowe\'s tinplate guards in heavy plate at Underhalt.', 'The level 16-18 guards.',
      { at: [330, 20, 470], look: [330, 448], where: 'Underhalt; two level 17 guards spawned 6-8 m ahead; the late save, the drifter invulnerable.' }),
    pack('deep-wyrms', 'The deep\'s crawlers', [['deep_crawler', 6, -1.2, 17], ['silverback_wyrm', 9, 1.5, 17]],
      'A deep crawler and a silverback wyrm in the Deep Workings.', 'The last mine\'s beasts.',
      { at: [366, 160, 434], look: [380, 416], secs: 3.4, where: 'The Deep Workings; level 17 beasts spawned 6-9 m ahead; the late save, the drifter invulnerable.' }),
    // ---------------------------------------------------------- elites
    pack('elite-lariat-lou', 'Lariat Lou', [['elite_lariat_lou', 5, 0, 12]],
      'Lariat Lou, an elite outlaw of the Sorrow, coming in with her rope.', 'Elites are named and tougher, with their own loot.', { secs: 1.0, dist: '5' }),
    pack('elite-whitlocks', 'The Whitlock brothers', [['elite_whitlock_cain', 6, -1.2, 9], ['elite_whitlock_abel', 6.5, 1.2, 9]],
      'Cain and Abel Whitlock, a pair of elite brothers who fight together.', 'The gulch\'s elite pair.', { dist: '6' }),
    pack('elite-iron-voss', 'Iron Voss', [['elite_iron_voss', 6, 0, 17]],
      'Iron Voss in tin armour, an elite of Underhalt.', 'The elite guarding the station.', { dist: '6' }),
    // ---------------------------------------------------------- bosses
    boss('boss-deacon', 'The Deacon', 'boss_deacon', ['mq05', 8], [92, 337, 236], [93, 225], [93, 337, 229],
      'The Deacon, Silas Mourn, in his red coat among the mission ruins with his twin revolvers, barking "Kneel, sinner, and be counted"; the boss bar across the top.', 'The first dungeon\'s boss.',
      { boom: 7, pitch: -0.08, secs: 1.4, where: 'The mission on Mission Butte; the save at "The Brass Bell" (level 8), the Deacon spawned 7 m ahead at level 10 and roused; the drifter invulnerable.' }),
    boss('boss-ma-hobb', 'Black-Powder Ma Hobb', 'boss_ma_hobb', ['mq09', 12], [84.6, 18.3, 342], [84.6, 330], [82.4, 18.3, 336.5],
      'Black-Powder Ma Hobb by her powder kegs on the river landing, Wen Li caged behind her.', 'The Hanging Houses\' boss.',
      { boom: 7, pitch: -0.1, secs: 1.4, where: 'Hanging Houses Landing; the save at "The Hanging Houses" (level 12), Ma Hobb spawned 7 m ahead at level 14 and roused; the drifter invulnerable.' }),
    boss('boss-crowe', 'Tinplate Crowe', 'boss_crowe', ['mq12', 16], [395.5, 7.2, 402.5], [394, 422], [394.5, 7, 411.5],
      'Tinplate Crowe in steam-driven tin armour among the crystals of the Mother Lode. Weak: the cavern is dark and Crowe reads as a silhouette.', 'The last dungeon\'s boss, with maul and coach gun.',
      { where: 'The Mother Lode; the late save (level 16), Crowe spawned 9 m ahead at level 18 and roused; the drifter invulnerable.' }),
    C('boss-bess', 'Boiler Bess on the train', {
      what: 'Boiler Bess Maddox on the tender of her runaway train, "You ain\'t touchin\' my footplate!", a Tin Hand shotgunner beside her; the boss bar across the top.',
      why: 'The train fight (src/game/trainfight.ts): Bess and her crew ride the cars.',
      where: 'The railroad in the canyon, on a boxcar roof of the moving train; the save at "Running the Gauntlet" (level 11); the drifter invulnerable.',
      async setup(M, A) { A.story('mq08', 11, { take: true }); A.god(); A.trainAt(60); await M.frames(3); await A.onRoof(M, 2, 2, 0); const v = A.g.train.vehicles[2]; M.cam({ yaw: v.yaw, pitch: -0.12, boom: 6, clip: true }); await M.secs(1.5); } }),
    C('boss-silver-queen', 'The Silver Queen', {
      what: 'The Silver Queen, a great silver serpent, pacing the train beside the line; the boss bar across the top.',
      why: 'The finale (src/game/queen.ts): she hunts the train from the ground beside it.',
      where: 'Riding the coach roof of the moving train; the save at "The Silver Queen" (level 20) with the points thrown; the drifter invulnerable.',
      async setup(M, A) {
        A.story('mq13', 20, { take: true }); const Q = A.g.rpg.quests; Q.advance('mq13'); Q.advance('mq13'); A.god();
        A.trainAt(60); await M.frames(3); await A.onRoof(M, 3, 0, 0); await M.secs(2.5);
        const q = A.g.queen.mob, p = A.g.player.pos; const yaw = q ? Math.atan2(q.wpos.x - p.x, q.wpos.z - p.z) : A.g.train.vehicles[3].yaw;
        M.cam({ yaw, pitch: 0.05, boom: 7, clip: true }); await M.secs(0.5);
      } }),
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
  const panel = (name) => async (M, A) => { MS.late(A); await MS.spot(M, A, [228, 46], [228, 100], { secs: 0.3 }); A.openPanel(name); await M.secs(0.8); };
  return [
    { id: 'hud/exploring', views: V, title: 'Walking down main street',
      what: 'The resting HUD: level badge, health and the money count, the minimap with its place name, the tracked quests, the menu buttons and, on touch, the stick and the action buttons.',
      where: 'Brasscap main street, walking south; the late save.', why: 'What a player looks at most of the time (src/ui/hud.ts).',
      async setup(M, A) { MS.late(A); await MS.spot(M, A, [228, 40], [228, 100], { secs: 0.3, boom: 5.5, pitch: -0.12 }); A.stick({ x: 0, y: 1 }); await M.secs(1.2); A.stick(null); await M.secs(0.3); } },
    { id: 'hud/fight', views: V, title: 'In a fight',
      what: 'Two Tin Hand outlaws close in, their names, levels and health over their heads; the drifter swings the maul.',
      where: 'The Lazy K range on the East Mesa, two level 16 Tin Hands spawned 4-5 m ahead; the late save, the drifter made invulnerable.', why: 'Enemy tags and the fight HUD (src/ui/hud.ts).',
      async setup(M, A) {
        MS.late(A); A.god(); await MS.spot(M, A, [425, 300], [380, 300], { secs: 0.2, boom: 5.5, pitch: -0.18, clip: true });
        A.spawn('tin_cutthroat', 420.5, 298.8, { level: 16, aggro: true }); A.spawn('tin_gunhand', 421, 302.6, { level: 16, aggro: true });
        await M.secs(0.8); for (let i = 0; i < 3; i++) { A.tap('attack'); await M.secs(0.35); } await M.secs(0.3);
      } },
    { id: 'hud/target', views: V, title: 'An elite in the target frame',
      what: 'Three-Finger Hale, an elite outlaw, struck: his name, level and health in the target frame, the elite mark on his plate.',
      where: 'The Lazy K range on the East Mesa, Hale spawned 3 m ahead at level 16 and hit twice; the late save, the drifter invulnerable.', why: 'The target frame follows what was last hit (src/game/mobs/mobs.ts, hud.setTarget); only bosses get the bar across the top.',
      async setup(M, A) {
        MS.late(A); A.god(); await MS.spot(M, A, [425, 300], [380, 300], { secs: 0.2, boom: 5, pitch: -0.15, clip: true });
        A.spawn('elite_three_finger_hale', 422.3, 300, { level: 16, aggro: true }); await M.secs(0.3); for (let i = 0; i < 2; i++) { A.tap('attack'); await M.secs(0.4); } await M.secs(0.4);
      } },
    { id: 'hud/boss-bar', views: V, title: 'A boss bar',
      what: 'Tinplate Crowe in his steam armour, the boss bar with his name across the top.',
      where: 'The Mother Lode, Crowe spawned 9 m ahead at level 18; the late save (the quest to fight him taken), the drifter invulnerable.', why: 'The boss bar (src/ui/hud.ts), shown for the nearest boss in the fight.',
      async setup(M, A) {
        MS.late(A); A.god(); await MS.spot(M, A, [395.5, 7.2, 402.5], [394, 422], { secs: 0.2, boom: 6, pitch: -0.05 });
        A.spawn('boss_crowe', 394.5, 411.5, { y: 7, level: 18, aggro: true }); await M.secs(1.6);
      } },
    { id: 'hud/aiming', views: V, title: 'Aiming down the sights',
      what: 'Guns out and aiming: the view goes first person down the revolvers\' sights, the reticle on an outlaw ahead.',
      where: 'The Lazy K range on the East Mesa, a level 16 Tin Hand rifleman 12 m ahead; the late save.', why: 'The gun stance and aim (src/game/combat.ts).',
      async setup(M, A) {
        MS.late(A); A.god(); await MS.spot(M, A, [425, 300], [380, 300], { secs: 0.2, pitch: 0, clip: true });
        A.spawn('tin_rifleman', 413, 300, { level: 16 }); A.g.combat.setStance('gun'); await M.secs(0.6);
        A.hold('aim', true); await M.secs(1.0);
      } },
    { id: 'hud/riding', views: V, title: 'On horseback',
      what: 'The drifter at a gallop on the bay mare across the open range, a butte ahead.',
      where: 'The Lazy K range on the East Mesa, riding west; the late save (the horse owned).', why: 'Riding (src/game/horse.ts).',
      async setup(M, A) {
        MS.late(A); await MS.spot(M, A, [420, 300], [380, 300], { secs: 0.2, boom: 7, pitch: -0.12, clip: true });
        const h = A.g.horse, p = A.g.player.pos; h.warp(p.x + 1.2, p.y, p.z, -Math.PI / 2); await M.frames(3); h.mount(); await M.secs(0.4);
        A.stick({ x: 0, y: 1 }); await M.secs(1.6);
      } },
    { id: 'hud/train', views: V, title: 'Driving the train',
      what: 'At the locomotive\'s throttle: the camera up over the cab roof, the line ahead, the driving hint on the HUD.',
      where: 'The railroad on the canyon floor east of Brasscap Halt; the late save (the train is the drifter\'s).', why: 'Driving the train (src/game/train.ts).', keep: true,
      async setup(M, A) {
        MS.late(A); A.trainAt(10); await M.frames(4);
        const t = A.g.train, loco = t.vehicles[0], p = A.onCar(0, 2.6, 0, 0);
        await A.put(M, p.x, p.z, loco.yaw, p.y); t.hopAboard(loco); await M.secs(0.6);
        t.setDriving(true); A.stick({ x: 0, y: 1 }); await M.secs(1.6);
      } },
    { id: 'hud/talk', views: V, title: 'Talking to the sheriff',
      what: 'A conversation with Sheriff Ada Larkin: her line and the answers to pick.',
      where: 'The sheriff\'s office in Brasscap; the late save.', why: 'Dialogue (src/ui/panels.ts, openDialogue).',
      async setup(M, A) { MS.late(A); const n = await nearNpc(M, A, 'larkin'); A.g.rpg.talkTo(n); await M.secs(1.0); } },
    { id: 'hud/shop', views: V, title: 'Fitch\'s Guns',
      what: 'Gideon Fitch\'s shop: guns for sale with their prices and stats.',
      where: 'Brasscap, the gunsmith\'s shop open; the late save.', why: 'Shops (src/ui/panels.ts, openShop).',
      async setup(M, A) { MS.late(A); await nearNpc(M, A, 'fitch'); A.openPanel('shop:shop_gunsmith:fitch'); await M.secs(0.8); } },
    { id: 'hud/bags', views: V, title: 'Saddlebags', setup: panel('bags'),
      what: 'The saddlebags: a grid of weapons, clothes, tonics and dynamite, 20 slots, the money count.', where: 'The bags panel, standing on main street; the late save.', why: 'Inventory (src/ui/panels.ts).' },
    { id: 'hud/quests', views: V, title: 'The journal', setup: panel('quests'),
      what: 'The journal: the active chapter of the main quest ("The Mother Lode") and the bounty on Tinplate Crowe, with tabs for what is available and done.', where: 'The quest panel, standing on main street; the late save.', why: 'Quests (src/ui/panels.ts).' },
    { id: 'hud/map', views: V, title: 'The map', setup: panel('map'),
      what: 'The painted map of Brasscap Mesa with every place found, the drifter\'s marker in town and the tracked objectives.', where: 'The map panel, standing on main street; the late save (every place discovered).', why: 'The map (src/ui/panels.ts, src/ui/mappins.ts).' },
    { id: 'hud/character', views: V, title: 'The rider sheet', setup: panel('character'),
      what: 'The rider sheet: the outfit slots (hat, coat, boots, charm) round the drifter, and the melee, ranged, throwable and lariat slots.', where: 'The character panel, standing on main street; the late save.', why: 'Gear and stats (src/ui/panels.ts).' },
    { id: 'hud/pause', views: V, title: 'The pause menu', setup: panel('pause'),
      what: 'The pause menu: resume, settings, controls and save and quit (the wide layouts open the settings beside it).', where: 'Standing on main street; the late save.', why: 'Settings and the way out (src/ui/panels.ts).' },
    { id: 'hud/duel', views: V, title: 'A duel', keep: true,
      what: 'The duel\'s opening card: Dandy Jim Pettibone in close-up, "Sundown on Main Street"; the HUD steps aside.',
      where: 'Brasscap main street, the Dandy Jim Pettibone duel called; the late save.', why: 'Duels (src/game/duels.ts).',
      async setup(M, A) { MS.late(A); await MS.spot(M, A, [228, 76], [228, 59], { secs: 0.3 }); A.cameraFree(); A.g.duels.start('act_duel_dandy_jim'); await M.secs(2.5); } },
    { id: 'hud/level-up', title: 'Level up', keep: true,
      what: 'The level-up banner as the drifter reaches level 17.',
      where: 'Brasscap main street; the late save at level 16, then enough XP for one level.', why: 'The level-up card (src/ui/hud.ts).',
      async setup(M, A) { MS.late(A); await MS.spot(M, A, [228, 46], [228, 100], { secs: 0.3 }); const st = A.g.state, L = st.level; while (st.level === L) st.gainXp(25); await M.secs(0.9); } },
    { id: 'hud/storm-card', title: 'A happening: the dust storm', keep: true,
      what: 'The dust storm rolling in on the canyon floor, its happening card on the HUD.',
      where: 'The Sorrow by Rosa\'s camp, the dust storm happening started; the late save.', why: 'Happenings come with a card (src/game/extras/happenings.ts).',
      async setup(M, A) { MS.late(A); await MS.spot(M, A, [336, 16.8, 300], [292, 244], { secs: 0.3, pitch: 0.15 }); A.happening('hap_dust_storm'); await M.secs(2.5); } },
    { id: 'hud/dead', title: 'Down in the dirt', keep: true,
      what: 'The death card, "Gone to Boot Hill: the mesa keeps what it takes", over the drifter down at 0 health.',
      where: 'The stage road; the late save, a blow larger than the drifter\'s health.', why: 'Dying and getting back up (src/ui/hud.ts).',
      async setup(M, A) { MS.late(A); await MS.spot(M, A, [262, 34], [262, 0], { secs: 0.3 }); A.g.state.damage(1e6); await M.secs(2.0); } },
  ];
}

/** golden frames: [id, title, from, at, fov, park, what, why, extra] — every one in the late save */
function GOLDEN() {
  const L = [
    ['main-street', 'Main Street', [228, 257, 28], [228, 250, 100], 55, [228, 250.4, 50], 'Main street end to end: false fronts, lamps and boardwalks, the drifter in the road, buttes beyond the far end.', 'The town at eye height; the street\'s colours and lamps.'],
    ['town-from-above', 'Brasscap from above', [276, 290, 152], [224, 250, 82], 50, [236, 250.4, 110], 'The whole town from high over the south-east rim: roofs, street and the mesa around it.', 'The town\'s layout and roof colours in one frame.'],
    ['saloon', 'The Brass Bell', [221, 254, 87], [242, 255, 74], 55, [229, 250.4, 82.3], 'The Brass Bell saloon front across the street, lit windows and balcony, Big Mags Dolan at the door.', 'The most detailed building front in town.'],
    ['depot', 'The depot', [221, 255.5, 110], [262, 249, 152], 55, [229.6, 250.4, 119.6], 'The depot and the south end of town from the street.', 'The town\'s south edge against the open sky.'],
    ['long-drop', 'The Long Drop', [244, 258, 130], [258, 228, 200], 60, [247, 250.5, 144], 'The head of the Long Drop on the rim: the cable frame and the lift line running out over the canyon, the drifter on the track down to it.', 'The drop from mesa top to canyon: the zone\'s height in one frame.'],
    ['needles', 'The Needles', [440.2, 315, 24], [440, 300, 100], 55, [440.4, 309.8, 37.9], 'Over the drifter\'s shoulder from the Needles, buttes and spires to the south.', 'The spire skyline and the low sun on rock.', { wide: 'the landscape and desktop takes aim at (418, 300, 100) with fov 42, off a spire beside the lens', lens: { l: { at: [418, 300, 100], fov: 42 }, d: { at: [418, 300, 100], fov: 42 } } }],
    ['lazy-k', 'The Lazy K', [430, 256.5, 228], [430, 250, 290], 55, [430, 250.6, 243], 'The Lazy K yard and red barn, the drifter in the yard.', 'The ranch, the East Mesa\'s colours.'],
    ['mission-from-boot-hill', 'Mission Butte from Boot Hill', [192, 276, 214], [92, 318, 236], 55, [160, 250.5, 226], 'Mission Butte\'s sheer striped face, the mission\'s bell tower on its top.', 'The West Mesa\'s landmark and the climb to the first dungeon.'],
    ['mission', 'The mission courtyard', [92.2, 342, 257], [92, 330, 190], 55, [92, 337, 243], 'The mission\'s broken walls and well on the butte top, the plain far below.', 'Adobe and height together.'],
    ['high-rim', 'From the High Rim', [411, 341, 489], [330, 300, 420], 55, [400, 334.8, 478], 'The view north from the highest rim: buttes, the canyon and the far mesas.', 'The widest view in the zone; distance haze and colour.'],
    ['perdition', 'Perdition', [197, 128, 279], [135, 125, 279], 55, [185, 122.8, 279], 'Perdition\'s street and church on the bench, the Hanging Houses in the wall behind.', 'The ghost town and the canyon wall.'],
    ['canyon', 'The trestle from the shelf', [225.9, 57, 265], [229.3, 30, 326], 55, [226.6, 50, 277.1], 'The railroad trestle and the green river from a shelf high in the canyon wall.', 'The canyon floor, river and rail from above.'],
    ['widows-needle', 'The Widow\'s Needle', [343, 20.5, 309], [300, 40, 255], 55, [336, 19.2, 300], 'Rosa\'s wagon on the river flat, the Widow\'s Needle over it.', 'The canyon floor at eye height; the clear twin of "golden/storm".'],
    ['camp', 'A Tin Hand stockade', [365, 22.5, 203], [419, 15, 169], 55, [376, 18, 196], 'A Tin Hand stockade and watchtower on the canyon floor.', 'The outlaws\' camps, wood against the red wall.'],
    ['west-portal', 'The West Portal', [96.8, 24, 374], [96.8, 16, 438], 55, [97, 20.1, 389], 'The track curving into the tunnel mouth.', 'Rail, rock and the stone portal.'],
    ['hollow', 'The Hollow', [160, 124, 65], [103.4, 116.6, 39.1], 55, [150, 120, 60], 'The Hollow under its lantern strings.', 'The mines\' warm lantern light, the zone\'s other palette.'],
    ['pump-house', 'The Pump House', [308, 62.4, 68.5], [297, 59.6, 48], 55, [300, 60, 67], 'The pump engine\'s flywheel in the dark of the upper mines.', 'Machinery under low light.', { wide: 'the landscape and desktop takes narrow to fov 40, so the cave around it fills the frame', lens: { l: { fov: 40 }, d: { fov: 40 } } }],
    ['mother-lode', 'The Mother Lode', [396.5, 9.6, 404], [391.4, 14, 452.8], 55, [395.5, 7.7, 402.5], 'The blue crystal cavern of the Mother Lode.', 'The last dungeon\'s cold light, the far end of the palette.', { wide: 'the landscape and desktop takes narrow to fov 40, so the cave around it fills the frame', lens: { l: { fov: 40 }, d: { fov: 40 } } }],
    ['storm', 'The dust storm', [343, 20.5, 309], [300, 40, 255], 55, [336, 19.2, 300], 'The same lens as "golden/widows-needle" in the dust storm.', 'The only weather, against its clear twin.', { weather: 'storm' }],
  ];
  return L.map(([id, title, from, at, fov, park, what, why, extra]) => ({
    id: 'golden/' + id, title, hud: false, horse: false, what, why, ...(extra || {}),
    where: `Lens from (${from.join(', ')}) at (${at.join(', ')}), fov ${fov}${extra && extra.wide ? ' (' + extra.wide + ')' : ''}; the drifter parked at (${park.join(', ')}); the late save (main quest done to the Mother Lode, level 16).`,
    async setup(M, A) { MS.late(A); await MS.lens(M, A, from, at, { fov, park }); },
  }));
}
