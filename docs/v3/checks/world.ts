// The section 4 checks that need no browser: the game's own code in the baked
// world, on a fixed clock, so a busy machine cannot change a number. Prints one
// JSON line a check and keeps them in .shots/checks/world.json.
//   node_modules/.bin/tsx docs/v3/checks/world.ts [runs|mare|wyrms|warn|blows|guns|lens|talk ...]
import './stub.ts';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const ROOT = new URL('../../../', import.meta.url);
const S = (p: string): Promise<Any> => import(new URL('src/' + p, ROOT).href);
const OUT = fileURLToPath(new URL('.shots/checks/', ROOT));
mkdirSync(OUT, { recursive: true });
const file = OUT + 'world.json';
const all: Any = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
const put = (id: string, v: Any): void => {
  all[id] = v;
  writeFileSync(file, JSON.stringify(all, null, 1));
  console.log(id, JSON.stringify(v).slice(0, 1600));
};
const want = process.argv.slice(2);
const PARTS = ['spots', 'runs', 'mare', 'wyrms', 'warn', 'blows', 'guns', 'lens'];
for (const w of want) if (!PARTS.includes(w)) throw new Error(`no such part: ${w} (there are: ${PARTS.join(', ')})`);
const on = (id: string) => !want.length || want.includes(id);
const DEG = 180 / Math.PI;

const THREE = await import('three');
const { RAPIER, Physics, QUERY_SOLID } = await S('physics/physics.ts');
const { hasBake, headlessWorld } = await S('world/headless.node.ts');
if (!hasBake()) throw new Error('no bake: npm run bake first');
await RAPIER.init();
const w = await headlessWorld();
const { arena: arenaOf, watchBlows } = await S('game/arena.node.ts');
// (something above leaves half a page behind; the arena brings its own)
const arena = (o: Any): Promise<Any> => { delete (globalThis as Any).document; return arenaOf(o); };

// where each run starts, and which runs stopped, for stops.mjs to go and look at
if (on('spots')) {
  const { straightRuns } = await S('game/runs.node.ts');
  const { POSTS, travelSpotAt } = await S('game/rpg/posts.ts');
  const { footRunner } = await S('game/footrunner.node.ts');
  const { mareRunner } = await S('game/marerunner.node.ts');
  const { writeFileSync } = await import('node:fs');
  const { fileURLToPath } = await import('node:url');
  const spots = Object.fromEntries(POSTS.map((p: Any) => { const s = travelSpotAt(p.id, w.heightAt); return [p.id, s ? [s.x, s.y, s.z] : null]; }));
  const foot = straightRuns(w.physics, w.heightAt, footRunner(w.physics)).stops;
  const mare = straightRuns(w.physics, w.heightAt, mareRunner(w.physics, w.heightAt)).stops;
  writeFileSync(fileURLToPath(new URL('../../../.shots/stops.json', import.meta.url)), JSON.stringify({ spots, foot, mare }));
  console.log('spots', Object.keys(spots).length, 'foot', foot.length, 'mare', mare.length);
}

if (on('runs') || on('mare')) {
  const { straightRuns, say } = await S('game/runs.node.ts');
  const sum = (r: Any) => ({ asked: r.asked, missing: r.missing.length, stopped: r.stops.length, snags: r.stops.filter((s: Any) => s.kind === 'snag').length, barriers: r.stops.filter((s: Any) => s.kind === 'barrier').length, stops: r.stops.map(say) });
  if (on('runs')) {
    const { footRunner } = await S('game/footrunner.node.ts');
    const body = footRunner(w.physics);
    put('runs', sum(straightRuns(w.physics, w.heightAt, body)));
    // headings nobody tuned on
    put('runs_other', [0.02, 0.27, 0.52].map((k) => sum(straightRuns(w.physics, w.heightAt, body, undefined, k))));
  }
  if (on('mare')) {
    const { mareRunner } = await S('game/marerunner.node.ts');
    put('mare', sum(straightRuns(w.physics, w.heightAt, mareRunner(w.physics, w.heightAt))));
    put('mare_other', [0.02, 0.27, 0.52].map((k) => sum(straightRuns(w.physics, w.heightAt, mareRunner(w.physics, w.heightAt), undefined, k))));
  }
}

if (on('wyrms')) {
  const a = await arena({ level: 12, physics: w.physics, heightAt: w.heightAt });
  const up = new RAPIER.Cylinder(0.5, 1.95); // (a solid within about two metres, as the first audit counted it)
  const { SPAWNS } = await S('game/data/index.ts').catch(() => ({ SPAWNS: null }));
  const spawns = SPAWNS ?? (await S('game/data/spawns.ts')).SPAWNS;
  // where the game itself puts wyrms, and the four places the audit used
  const homes = spawns.filter((s: Any) => /wyrm/.test(s.def)).map((s: Any) => [s.x, s.z, s.y ?? null, s.def]);
  const step = Math.max(1, Math.floor(homes.length / 14));
  const places = [...homes.filter((_: Any, i: number) => i % step === 0), [388, 92, null, 'wyrmling'], [420, 300, null, 'canyon_wyrm'], [270, 410, null, 'canyon_wyrm'], [250, 60, null, 'wyrmling']];
  let risings = 0, near = 0, short = 0;
  const bad: string[] = [];
  const worst = { warn: 9 };
  for (let k = 0; k < places.length * 2; k++) {
    const [px, pz, py, id] = places[k % places.length];
    a.clear();
    const x = px + Math.sin(k * 2.4) * (2 + (k % 4) * 3), z = pz + Math.cos(k * 2.4) * (2 + (k % 4) * 3);
    const y0 = py ?? w.heightAt(x, z);
    w.physics.ensureTerrain({ x, y: y0, z });
    const gy = w.physics.groundY(x, y0 + 3, z, 30);
    if (!(gy > -1e6)) continue;
    a.player.teleport(x, gy + 0.3, z, 0);
    const m = a.foe(id, x + 6, z + 2);
    const rings: { x: number; z: number; t: number }[] = [];
    const mobs = a.mobs as Any;
    delete mobs.warn;
    const warn = Object.getPrototypeOf(a.mobs).warn;
    mobs.warn = (...r: Any[]) => { rings.push({ x: r[0], z: r[2], t: a.g.time }); warn.apply(a.mobs, r); };
    a.state.damage = () => 0;
    let was = m.burrowed;
    a.run(40, () => {
      if (was && !m.burrowed) {
        risings++;
        const ring = rings.filter((q) => Math.hypot(q.x - m.pos.x, q.z - m.pos.z) < 0.5).at(-1);
        const told = ring ? a.g.time - ring.t : 0;
        worst.warn = Math.min(worst.warn, told);
        if (told < 0.97) short++;
        let hit = false;
        w.physics.world.intersectionsWithShape({ x: m.pos.x, y: m.pos.y + 1.6, z: m.pos.z }, { x: 0, y: 0, z: 0, w: 1 }, up, () => ((hit = true), false), undefined, QUERY_SOLID, undefined, undefined, (c: Any) => c.shapeType() !== RAPIER.ShapeType.TriMesh);
        if (hit) { near++; bad.push(`${id} at ${m.pos.x.toFixed(0)},${m.pos.y.toFixed(0)},${m.pos.z.toFixed(0)}`); }
      }
      was = m.burrowed;
    });
  }
  put('wyrms', { places: places.length, risings, nearSolid: near, shortWarning: short, shortest: +worst.warn.toFixed(2), bad: bad.slice(0, 12) });
}

if (on('warn') || on('blows')) {
  const { ENEMIES } = await S('game/data/index.ts');
  const a = await arena({ level: 10 });
  const log = watchBlows(a);
  if (on('warn')) {
    const by: Any = {};
    let blows = 0, short = 0;
    const quiet: string[] = [], bad: string[] = [];
    for (const d of ENEMIES) {
      if (d.id === 'boss_silver_queen') continue;
      for (const how of ['still', 'strafe', 'back']) {
        a.clear();
        a.mobs.blows.free = -Infinity;
        a.player.teleport(0, 0, 0, 0);
        log.length = 0;
        a.foe(d.id, 0, Math.min(6, d.range * 0.8 + 1.5));
        const { input } = await S('input/index.ts');
        a.run(d.boss ? 40 : 20, () => input.inject.move(how === 'strafe' ? 0.8 : 0, how === 'back' ? -0.6 : 0));
        blows += log.length;
        for (const b of log) { by[d.id] = Math.min(by[d.id] ?? 9, +b.warning.toFixed(2)); if (b.warning < 0.97) { short++; bad.push(`${d.id} ${b.kind} ${b.warning.toFixed(2)} (${how})`); } }
        if (how === 'still' && !log.length) quiet.push(d.id);
      }
    }
    put('warn', { kinds: Object.keys(by).length, blows, short, quiet, bad: bad.slice(0, 20), least: by });
  }
  if (on('blows')) {
    const CROWDS: [string, number, string[]][] = [
      ['2 cutthroats, 2 gunhands', 6, ['tin_cutthroat', 'tin_gunhand', 'tin_cutthroat', 'tin_gunhand']],
      ['rifles, dynamite, cougar', 8, ['tin_rifleman', 'tin_rifleman', 'tin_dynamiter', 'tin_dynamiter', 'tin_cutthroat', 'cougar']],
      ['rustlers, coyote, L2', 2, ['rustler', 'rustler', 'rustler_gun', 'coyote']],
      ['the deep, L16', 16, ['deep_crawler', 'deep_crawler', 'silverback_wyrm', 'tinplate_guard']],
      ['eight at once', 10, ['tin_cutthroat', 'tin_cutthroat', 'tin_gunhand', 'tin_gunhand', 'tin_rifleman', 'coyote', 'coyote', 'cougar']],
    ];
    const rows: Any = {};
    for (const [name, level, ids] of CROWDS) {
      a.clear();
      a.state.save.level = level;
      a.player.teleport(0, 0, 0, 0);
      ids.forEach((id, i) => a.foe(id, Math.sin(i * 1.7) * 7, Math.cos(i * 1.7) * 7, { level }));
      const t0 = a.g.time;
      log.length = 0;
      a.run(60);
      rows[name] = log.filter((b: Any) => b.t >= t0).length;
    }
    for (const id of ENEMIES.filter((d: Any) => d.boss && d.id !== 'boss_silver_queen').map((d: Any) => d.id)) {
      a.clear();
      a.state.save.level = 18;
      a.player.teleport(0, 0, 0, 0);
      const m = a.foe(id, 0, 6);
      m.hp = Math.round(m.maxHp * 0.25);
      log.length = 0;
      a.run(60);
      rows[id] = log.length;
    }
    put('blows', { most: Math.max(...(Object.values(rows) as number[])), rows });
  }
}

if (on('guns')) {
  const a = await arena({ level: 20 });
  a.state.inv.capacity = 60;
  a.state.damage = () => 0;
  const rows: Any = {};
  let hip = 0, ads = 0;
  const { ITEMS } = await S('game/data/index.ts');
  const guns = (Array.isArray(ITEMS) ? ITEMS : Object.values(ITEMS)).filter((i: Any) => i.slot === 'ranged' || i.kind === 'ranged' || i.weapon?.kind === 'ranged').map((i: Any) => i.id);
  const list = guns.length ? guns : ['rev_schofield', 'lever_express', 'coach_messenger', 'buffalo_creedmoor'];
  for (const [n, W, H] of [['phone', 402, 874], ['phone wide', 874, 402], ['desktop', 1440, 900]] as const) {
    a.g.gfx.camera.aspect = W / H;
    a.g.gfx.camera.updateProjectionMatrix();
    for (const id of list) {
      if (!a.state.inv.has(id)) a.state.giveItem(id, 1);
      a.state.equip(id);
      (a.combat as Any).clips = {};
      a.combat.setStance('gun');
      a.run(1.2);
      const c = a.combat as Any;
      const at = [0, 0];
      a.run(0.6, () => (at[0] = Math.max(at[0]!, c.vm.offMark(c.far) * DEG)));
      a.tap('aim');
      a.run(1);
      a.run(0.6, () => (at[1] = Math.max(at[1]!, c.vm.offMark(c.far) * DEG)));
      a.tap('aim');
      a.combat.setStance('melee');
      a.run(0.3);
      hip = Math.max(hip, at[0]!);
      ads = Math.max(ads, at[1]!);
      if (at[0]! > 1 || at[1]! > 1) rows[`${n} ${id}`] = at.map((v) => +v.toFixed(2));
    }
  }
  put('guns', { guns: list.length, hipWorstDeg: +hip.toFixed(2), aimedWorstDeg: +ads.toFixed(2), over1: rows });
}

if (on('lens')) {
  const { buildWorld } = await S('world/world.ts');
  const { built, DrawnNear } = await S('game/drawn.ts');
  const { lensRuns } = await S('game/lensruns.node.ts');
  const { Player } = await S('game/player.ts');
  await arena({}); // (its stub of a page: buildWorld asks for canvases)
  const cw = console.warn;
  console.warn = () => {};
  const world = buildWorld({ heightAt: w.heightAt, setRoadMask() {}, skyAt: () => 1 }, await Physics.create(), () => {});
  console.warn = cw;
  world.group.updateMatrixWorld(true);
  const drawn = new DrawnNear();
  drawn.add(world.group, built);
  const lw = { physics: w.physics, heightAt: w.heightAt, group: world.group, drawn };
  const { POSTS } = await S('game/rpg/posts.ts');
  const { travelSpotAt } = await S('game/rpg/posts.ts');
  // the builder's six places, and then ten it was not tuned on: every hitching post
  const posts = POSTS.map((p: Any) => { const s = travelSpotAt(p.id, w.heightAt); return s && [p.id, s.x, s.z, 12]; }).filter(Boolean);
  for (const [n, asp] of [['phone', 402 / 874], ['desktop', 1440 / 900]] as const) {
    const pl = new Player(w.physics, new THREE.Scene());
    const r = lensRuns(lw, pl, asp);
    const o = lensRuns(lw, pl, asp, posts);
    const k = (q: Any) => ({ frames: q.frames, over15: q.filled, ofThemRock: q.rock, worst: +(q.worst * 100).toFixed(0) + '%', hiddenFrames: q.hidden, longestHidden: +q.longest.toFixed(2), lost: q.lost, bad: q.bad.slice(0, 6) });
    put('lens_' + n, { theirs: k(r), posts: k(o) });
  }
}
process.exit(0);
