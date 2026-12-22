// The real Mobs system (slots, brains, bombs, spit) round a real drifter in the real world, with the HUD stubbed.
const fakeEl: any = new Proxy(function () {}, {
  get: (_t, k) => {
    if (k === 'getContext') return () => ctx;
    if (k === 'width' || k === 'height' || k === 'offsetWidth' || k === 'offsetHeight' || k === 'clientWidth') return 10;
    if (k === 'classList') return { toggle() {}, add() {}, remove() {}, contains: () => false };
    if (k === 'style') return { setProperty() {}, removeProperty() {} };
    if (k === 'toDataURL') return () => '';
    if (k === Symbol.toPrimitive) return () => '';
    if (k === 'dataset') return {};
    return () => fakeEl;
  },
  set: () => true,
  apply: () => fakeEl,
});
const ctx: any = new Proxy({}, { get: (t: any, k) => {
  if (k in t) return t[k];
  if (k === 'getImageData' || k === 'createImageData') return (a: any, b: any, c: any, d: any) => { const ww = Math.max(1, (c ?? a) | 0), hh = Math.max(1, (d ?? b) | 0); return { data: new Uint8ClampedArray(ww * hh * 4), width: ww, height: hh }; };
  if (k === 'measureText') return () => ({ width: 10 });
  if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') return () => ({ addColorStop() {} });
  return () => {};
}, set: (t: any, k, v) => ((t[k] = v), true) });
(globalThis as any).document = { createElement: () => fakeEl, body: fakeEl, getElementById: () => null, addEventListener() {} };
await import('./stub.ts');
const THREE = await import('three');
const root = new URL('../../../src', import.meta.url).pathname;
const { RAPIER } = await import(root + '/physics/physics.ts');
const { headlessWorld } = await import(root + '/world/headless.node.ts');
const { Player } = await import(root + '/game/player.ts');
const { Mobs } = await import(root + '/game/mobs/mobs.ts');
const { input } = await import(root + '/input/index.ts');
await RAPIER.init();
const w = await headlessWorld();
const ph = w.physics;
const DT = 1 / 30;
const noop = () => {};
const soft: any = new Proxy({}, { get: () => noop });
const scene = new THREE.Scene();
const pl = new Player(ph, scene);

function scenario(name: string, x: number, z: number, y: number | null, camp: string[], event: string[], level: number, how: 'still' | 'circle', secs = 60, seed = 1) {
  const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 500);
  const g: any = { gfx: { scene, camera: cam }, physics: ph, vfx: soft, sound: soft, player: pl, time: 0, terrain: { heightAt: w.heightAt }, hitstop: noop,
    cam: { yaw: 0, shake: noop, fpTarget: 0 }, state: { dead: false, level, maxHp: 1e9, hp: 1e9, armor: 0, damage: noop, getFlag: () => 0, gainXp: noop },
    hud: { root: fakeEl, layoutKind: 'desktop', number: noop, setTarget: noop }, rpg: { daily: null, interact: { list: [] } }, trainFight: null };
  const mobs: any = new Mobs(g);
  mobs.atPost = () => false; // (as anywhere away from a hitching post)
  mobs.rng.s = seed;
  ph.ensureTerrain({ x, y: y ?? w.heightAt(x, z), z });
  const gy = ph.groundY(x, (y ?? w.heightAt(x, z)) + 3, z, 20);
  pl.teleport(x, gy + 0.02, z, 0, false);
  const put = (id: string, i: number, n: number, r: number, c: string) => {
    const a = (i / n) * Math.PI * 2 + seed;
    const mx = x + Math.sin(a) * r, mz = z + Math.cos(a) * r;
    const m = mobs.spawn(id, mx, ph.groundY(mx, gy + 6, mz, 20), mz, 0, { camp: c, level, rare: false });
    m.setAggro(true); m.alerted = true;
  };
  camp.forEach((id, i) => put(id, i, camp.length, 7, 'camp'));
  event.forEach((id, i) => put(id, i, event.length, 12, 'hap'));
  const blows: { t: number; who: number }[] = [];
  let src = -1;
  const h0 = mobs.hurtPlayer.bind(mobs), e0 = mobs.explode.bind(mobs);
  mobs.hurtPlayer = (m: any, ...r: any[]) => { blows.push({ t: g.time, who: m.uid }); return true; };
  mobs.explode = (p: any, rad: number, owner: any, ...r: any[]) => { src = owner?.uid ?? -1; e0(p, rad, owner, ...r); src = -1; };
  mobs.hurtPlayerRaw = () => { if (src >= 0) blows.push({ t: g.time, who: src }); return true; };
  let over = 0, n = 0, peak = 0;
  for (let t = 0; t < secs; t += DT) {
    g.time = t;
    if (how === 'circle') { input.inject.move(0, 1); } else input.inject.move(0, 0);
    input.beginFrame(DT); pl.update(DT, t * 0.55); input.endFrame();
    ph.ensureTerrain(pl.pos);
    mobs.update(DT); ph.step();
    // everyone with harm on its way: a blow wound up and not yet landed, a stick burning, spit in the air
    const live = new Set<number>();
    for (const m of mobs.list) if (!m.dead && m.landsIn() < 1.5 && m.landsIn() > -0.05) live.add(m.uid);
    for (const b of mobs.bombs) if (b.live && b.owner) live.add(b.owner.uid);
    for (const s of mobs.spits) if (s.live) live.add(s.owner.uid);
    n++; if (live.size > 2) over++; peak = Math.max(peak, live.size);
  }
  let most = 0, trip = 0, last = -9;
  for (let i = 0; i < blows.length; i++) {
    const set = new Set<number>();
    for (let j = i; j < blows.length && blows[j]!.t - blows[i]!.t < 1; j++) set.add(blows[j]!.who);
    most = Math.max(most, set.size);
    if (set.size > 2 && blows[i]!.t - last > 1) { trip++; last = blows[i]!.t; }
  }
  console.log(`${name} [${how}] roused ${mobs.fight.peakRoused} slots ${mobs.fight.peakSlotted} | harm coming from 3+ at once: ${((over / n) * 100).toFixed(0)}% of the time, most ${peak} | blows landed ${blows.length}, most attackers landing in 1 s ${most}, times 3+ did ${trip}`);
  for (const m of [...mobs.list]) mobs.remove(m);
}
const RIF = 'tin_rifleman', DYN = 'tin_dynamiter', CUT = 'tin_cutthroat', GUN = 'tin_gunhand';
for (const how of ['still', 'circle'] as const) for (const seed of [1, 2]) {
  scenario('camp alone: 2 cutthroats, 2 gunhands', 420, 300, null, [CUT, GUN, CUT, GUN], [], 6, how, 60, seed);
  scenario('camp alone: 2 riflemen, dynamiter', 270, 410, null, [RIF, RIF, DYN], [], 8, how, 60, seed);
  scenario('that camp + a raid wave of 4', 270, 410, null, [RIF, RIF, DYN], [DYN, RIF, DYN, CUT], 8, how, 60, seed);
  scenario('siege camp + 3 robbed-stage gang', 420, 300, null, [CUT, GUN, CUT, GUN], [CUT, GUN, DYN], 6, how, 60, seed);
}
process.exit(0);
