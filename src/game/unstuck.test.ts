// Never stuck in the terrain (docs/SAVES.md). A small world of real Rapier
// geometry (a floor, a block of baked-style rock wound face-out, a prop, a
// V-notch) and the real drifter (player.ts) walking in it: every load-time and
// run-time case the unstuck facility answers, end to end.
import * as THREE from 'three';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { input } from '../input';
import { checkSpot, nearestOpen, OPEN, placeLoaded, SafeSpot, type GroundProbe } from '../physics/open-ground';
import { Physics, RAPIER } from '../physics/physics';
import type { TerrainChunk } from '../world/terrain';
import type { Game } from './game';
import { Player } from './player';
import { Unstuck } from './unstuck';
import { RIDER, RiderWatch, STUCK, type StuckSample, StuckWatch } from './unstuck-logic';

const DT = 1 / 60;
/** Ground level of the little world: well over the river (layout RIVER_Y), so no spot is under water. */
const G = 30;

/** A closed box of triangles wound face-out, as the bake winds the rock. */
function rockChunk(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): TerrainChunk {
  const positions = new Float32Array([x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1, x0, y1, z0, x1, y1, z0, x1, y1, z1, x0, y1, z1]);
  // each face's corners counter-clockwise seen from outside
  const indices = new Uint16Array([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 5, 1, 0, 4, 5, 1, 6, 2, 1, 5, 6, 2, 7, 3, 2, 6, 7, 3, 4, 0, 3, 7, 4]);
  const min = new THREE.Vector3(x0, y0, z0);
  const max = new THREE.Vector3(x1, y1, z1);
  return { mesh: null as unknown as THREE.Mesh, interior: false, positions, indices, center: min.clone().add(max).multiplyScalar(0.5), radius: min.distanceTo(max) / 2 };
}

interface Rig {
  ph: Physics;
  probe: GroundProbe;
}

/**
 * The floor (a slab of rock, top at G) from x -40..40, z -40..40; a block of
 * rock 10 m tall at x 10..20; a prop (a crate 2 m a side) at (-10, -10); a
 * V-notch of two steep slabs at z 20, its throat 1.5 m over the floor.
 */
async function world(): Promise<Rig> {
  const ph = await Physics.create();
  ph.setTerrain([rockChunk(-40, G - 4, -40, 40, G, 40), rockChunk(10, G - 1, -5, 20, G + 10, 5)]);
  ph.streamTerrain(new THREE.Vector3(0, G, 0), true, 200, 300);
  ph.addBox(new THREE.Vector3(-10, G + 1, -10), new THREE.Vector3(1, 1, 1));
  const tilt = (s: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), s * 1.15);
  ph.addBox(new THREE.Vector3(0, G + 4, 20 - 1.4), new THREE.Vector3(3, 0.3, 3), tilt(1));
  ph.addBox(new THREE.Vector3(0, G + 4, 20 + 1.4), new THREE.Vector3(3, 0.3, 3), tilt(-1));
  ph.step();
  return { ph, probe: { physics: ph, heightAt: () => G + 20 } };
}

const POST = { x: -20, y: G, z: -20, yaw: 0, post: { x: -21, z: -20 } };

/** Just enough of the game for the unstuck facility: the physics, the drifter, a post. */
function game(r: Rig): { g: Game; u: Unstuck; pl: Player } {
  const pl = new Player(r.ph, new THREE.Scene());
  const g = {
    physics: r.ph,
    terrain: { heightAt: r.probe.heightAt },
    player: pl,
    state: { dead: false, save: { discovered: [], quests: {} } },
    cam: { yaw: 0, arrive() {}, director: { cutTo() {} } },
  } as unknown as Game;
  const u = new Unstuck(g);
  u.posts = () => POST;
  return { g, u, pl };
}

/** Play `seconds`: the drifter moves, the facility watches, the world steps. */
function run(u: Unstuck, pl: Player, ph: Physics, seconds: number): void {
  for (let t = 0; t < seconds; t += DT) {
    input.beginFrame(DT);
    pl.update(DT, 0);
    u.update(DT);
    ph.step();
    input.endFrame();
  }
}

beforeAll(async () => {
  await RAPIER.init();
});
afterEach(() => input.inject.move(0, 0));

describe('the rock: inside or not', () => {
  it('knows the inside of the rock from the air over it and a cave in it', async () => {
    const { ph } = await world();
    expect(ph.rock.inside(15, G + 5, 0)).toBe(true); // in the block
    expect(ph.rock.inside(15, G + 11, 0)).toBe(false); // over it
    expect(ph.rock.inside(0, G - 2, 0)).toBe(true); // in the floor slab
    expect(ph.rock.inside(0, G + 1, 0)).toBe(false); // on the floor
  });
});

describe('open ground', () => {
  it('is the floor, and not the rock, a prop, the air, NaN or the world edge', async () => {
    const r = await world();
    expect(checkSpot(r.probe, 0, G, 0)).toEqual({ ok: true, y: expect.closeTo(G, 2) });
    expect(checkSpot(r.probe, 15, G + 5, 0)).toEqual({ ok: false, why: 'buried' }); // inside the rock block
    expect(checkSpot(r.probe, -10, G, -10)).toEqual({ ok: false, why: 'buried' }); // inside the crate
    expect(checkSpot(r.probe, 0, G + 6, 0)).toEqual({ ok: false, why: 'no-ground' });
    expect(checkSpot(r.probe, NaN, G, 0)).toEqual({ ok: false, why: 'nan' });
    expect(checkSpot(r.probe, OPEN.max + 5, G, 0)).toEqual({ ok: false, why: 'bounds' });
    expect(checkSpot(r.probe, 0, G + 2.6, 20).ok).toBe(false); // the V-notch's faces are too steep to stand on
  });

  it('the nearest open ground to a spot in a solid is open, and near', async () => {
    const r = await world();
    const n = nearestOpen(r.probe, -10, G, -10)!;
    expect(n).not.toBeNull();
    expect(checkSpot(r.probe, n.x, n.y, n.z).ok).toBe(true);
    expect(Math.hypot(n.x + 10, n.z + 10)).toBeLessThan(3);
  });
});

describe('a loaded save', () => {
  it('whose spot is inside a solid loads onto open ground beside it', async () => {
    const r = await world();
    const p = placeLoaded(r.probe, [15, G + 5, 0]); // in the rock block
    expect(p.how).toBe('nearby');
    expect(checkSpot(r.probe, p.at!.x, p.at!.y, p.at!.z).ok).toBe(true);
    expect(placeLoaded(r.probe, [-10, G, -10]).how).toBe('nearby'); // in the crate
  });

  it('whose spot is open loads there; from another world (no spot) or NaN, at the post', async () => {
    const r = await world();
    expect(placeLoaded(r.probe, [3, G, 3])).toEqual({ at: { x: 3, y: expect.closeTo(G, 2), z: 3 }, how: 'saved' });
    expect(placeLoaded(r.probe, null)).toEqual({ at: null, how: 'post' });
    expect(placeLoaded(r.probe, [NaN, G, 0])).toEqual({ at: null, how: 'post' });
  });

  it('in the game: stale world wakes at the post, a buried spot on open ground', async () => {
    const r = await world();
    const { u, pl } = game(r);
    expect(u.placeLoaded(null, [15, G + 5, 0])).toBe('post');
    expect(pl.pos.x).toBeCloseTo(POST.x, 0);
    expect(u.placeLoaded([15, G + 5, 0], [15, G + 5, 0])).toBe('nearby');
    expect(checkSpot(r.probe, pl.pos.x, pl.pos.y, pl.pos.z).ok).toBe(true);
  });
});

describe('the last safe spot (what a save writes)', () => {
  it('is never a buried spot', async () => {
    const r = await world();
    const s = new SafeSpot(r.probe);
    expect(s.record(15, G + 5, 0)).toBe(false); // rock
    expect(s.record(-10, G, -10)).toBe(false); // crate
    expect(s.toSave(POST)).toEqual([POST.x, POST.y, POST.z]); // nothing open yet: the post
    expect(s.record(2, G, 2)).toBe(true);
    expect(s.record(15, G + 5, 0)).toBe(false);
    const [x, y, z] = s.toSave(POST);
    expect([x, z]).toEqual([2, 2]);
    expect(checkSpot(r.probe, x, y, z).ok).toBe(true);
  });

  it('in the game: walking into a crate never makes the save spot the crate', async () => {
    const r = await world();
    const { u, pl } = game(r);
    pl.teleport(0, G, 0, 0, false);
    run(u, pl, r.ph, 0.5);
    pl.placeUnchecked(-10, G + 0.2, -10); // a crate grown round him
    run(u, pl, r.ph, 0.15);
    const [x, y, z] = u.spotToSave();
    expect(checkSpot(r.probe, x, y, z).ok).toBe(true);
  });

  it('set down by a teleport and standing still: where he stands, not the post; but the post out of a trap', async () => {
    const r = await world();
    const { u, pl } = game(r);
    pl.teleport(0, G, 0, 0, false);
    run(u, pl, r.ph, 0.5);
    pl.teleport(5, G, -8, 0, false); // (the line of the bottles; he shoots from it, and a raid begins)
    run(u, pl, r.ph, 3);
    const [x, , z] = u.spotToSave();
    expect(Math.hypot(x - 5, z + 8)).toBeLessThan(0.1);
    // walls all round, higher than he jumps: standing in there he would wake in there
    for (const [cx, cz, hx, hz] of [[-25, 8, 2.2, 0.2], [-25, 12, 2.2, 0.2], [-27, 10, 0.2, 2.2], [-23, 10, 0.2, 2.2]] as const) r.ph.addBox(new THREE.Vector3(cx, G + 3, cz), new THREE.Vector3(hx, 3, hz));
    r.ph.step();
    pl.teleport(-25, G, 10, 0, false);
    run(u, pl, r.ph, 0.5);
    expect(checkSpot(r.probe, -25, G, 10).ok).toBe(true);
    expect(u.spotToSave()).toEqual([POST.x, POST.y, POST.z]);
  });
});

describe('the stuck watch at run time (the real drifter)', () => {
  it('buried in the rock: out onto open ground in about half a second', async () => {
    const r = await world();
    const { u, pl } = game(r);
    pl.placeUnchecked(15, G + 4, 0); // (a teleport would set him on open ground at once: below)
    run(u, pl, r.ph, 1);
    expect(u.last?.kind).toBe('buried');
    expect(checkSpot(r.probe, pl.pos.x, pl.pos.y, pl.pos.z).ok).toBe(true);
  });

  it('buried in a prop: out onto open ground', async () => {
    const r = await world();
    const { u, pl } = game(r);
    pl.placeUnchecked(-10, G + 0.2, -10);
    run(u, pl, r.ph, 1);
    expect(u.last?.kind).toBe('buried');
    expect(checkSpot(r.probe, pl.pos.x, pl.pos.y, pl.pos.z).ok).toBe(true);
  });

  it('in a V-notch, held by two faces too steep to stand on: out, pushing or not', async () => {
    for (const push of [0, 1]) {
      const r = await world();
      const { u, pl } = game(r);
      pl.teleport(0, G + 3.2, 20, 0, false);
      input.inject.move(0, push);
      run(u, pl, r.ph, 3);
      input.inject.move(0, 0);
      expect(u.last?.kind, `push ${push}`).toBe(push ? 'wedged' : 'crease');
      expect(checkSpot(r.probe, pl.pos.x, pl.pos.y, pl.pos.z).ok, `push ${push}`).toBe(true);
    }
  });

  it('out of the world, or fallen under it: back to the last safe spot (open ground he walked off)', async () => {
    for (const [x, y] of [[OPEN.max + 50, G], [0, -60]] as const) {
      const r = await world();
      const { u, pl } = game(r);
      pl.teleport(4, G, 4, 0, false);
      input.inject.move(0, 1);
      run(u, pl, r.ph, 1.5);
      input.inject.move(0, 0);
      run(u, pl, r.ph, 0.4);
      const safe = u.safe.get()!;
      expect(safe).not.toBeNull();
      pl.placeUnchecked(x, y, 4); // (not a teleport: a teleport forgets the safe spot)
      run(u, pl, r.ph, 0.1);
      expect(u.last?.kind).toBe(y < 0 ? 'fallen' : 'bounds');
      expect(u.last?.how).toBe('safe');
      expect(pl.pos.x).toBeCloseTo(safe.x, 0);
      expect(pl.pos.z).toBeCloseTo(safe.z, 0);
      expect(pl.pos.y).toBeCloseTo(G, 0);
    }
  });

  it('a NaN position: at the post', async () => {
    const r = await world();
    const { u, pl } = game(r);
    pl.teleport(0, G, 0, 0, false);
    pl.pos.x = NaN;
    // (the watch runs after the drifter moves: it has him before the next move feeds the NaN to Rapier)
    u.update(DT);
    expect(u.last?.kind).toBe('nan');
    expect(pl.pos.x).toBeCloseTo(POST.x, 0);
  });

  it('pushing into a wall on open ground is not stuck', async () => {
    const r = await world();
    const { u, pl } = game(r);
    pl.teleport(15, G, -8, 0, false); // the rock block's face is 3 m on (the stick pushes along +z), at z -5
    input.inject.move(0, 1);
    run(u, pl, r.ph, 3);
    expect(pl.pos.z).toBeGreaterThan(-5.5);
    expect(u.last).toBeNull();
  });
});

/** A ring of thin posts round (x, z), too close for the drifter to pass, too far for any body test to touch: a trap nothing sees. */
function postCage(ph: Physics, x: number, z: number, r = 0.42, n = 10): void {
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    ph.addCylinder(new THREE.Vector3(x + Math.sin(a) * r, G + 1.25, z + Math.cos(a) * r), 1.25, 0.06);
  }
  ph.step();
}

/** Push the stick (x, y) for `seconds`, the watch running; true if anything moved him by itself (a rescue). */
function push(u: Unstuck, pl: Player, ph: Physics, x: number, y: number, seconds: number, jumpEvery = 0): void {
  input.inject.move(x, y);
  let jt = 0;
  for (let t = 0; t < seconds; t += DT) {
    if (jumpEvery && (jt += DT) >= jumpEvery) {
      jt = 0;
      input.inject.tap('jump');
    }
    input.beginFrame(DT);
    pl.update(DT, 0);
    u.update(DT);
    ph.step();
    input.endFrame();
  }
  input.inject.move(0, 0);
}

describe('every spot he is put on goes through open ground', () => {
  it('a teleport into the rock or a crate sets him on open ground at once', async () => {
    const r = await world();
    const { u, pl } = game(r);
    for (const [x, y, z] of [[15, G + 4, 0], [-10, G + 0.2, -10]] as const) {
      pl.teleport(x, y, z, 0, false);
      expect(checkSpot(r.probe, pl.pos.x, pl.pos.y, pl.pos.z).ok, `${x},${y},${z}`).toBe(true);
      expect(Math.abs(checkSpot(r.probe, pl.pos.x, pl.pos.y, pl.pos.z).ok ? 0 : 1)).toBe(0);
    }
    expect(u.last).toBeNull(); // (no rescue needed: the teleport itself put him right)
  });

  it('the end of a ride (a horse, a ladder, a zipline) that leaves him in a crate: open ground the same frame', async () => {
    const r = await world();
    const { u, pl } = game(r);
    pl.teleport(0, G, 0, 0, false);
    pl.mode = 'ride';
    run(u, pl, r.ph, 0.1);
    pl.placeUnchecked(-10, G + 0.3, -10);
    pl.mode = 'move';
    u.update(DT);
    expect(checkSpot(r.probe, pl.pos.x, pl.pos.y, pl.pos.z).ok).toBe(true);
  });

  it('a teleport forgets the last safe spot (it may be a world away): the spot he lands on waits to be walked off', async () => {
    const r = await world();
    const { u, pl } = game(r);
    pl.teleport(0, G, -25, 0, false);
    push(u, pl, r.ph, 0, 1, 1.5);
    run(u, pl, r.ph, 0.4);
    expect(u.safe.get()).not.toBeNull();
    pl.teleport(-25, G, 0, 0, false);
    expect(u.safe.get()).toBeNull();
    expect(u.safe.pending()).toMatchObject({ x: -25, z: 0 });
  });
});

describe('feet sunk, the chest clear (a crate top grown round the feet)', () => {
  it('is buried: freed onto open ground, standing still', async () => {
    for (const d of [0.1, 0.2, 0.27]) {
      const r = await world();
      const { u, pl } = game(r);
      pl.placeUnchecked(-10, G + 2 - d, -10); // the crate's top is at G + 2
      run(u, pl, r.ph, 1.2);
      expect(u.last?.kind, `sunk ${d}`).toBe('buried');
      expect(checkSpot(r.probe, pl.pos.x, pl.pos.y, pl.pos.z).ok, `sunk ${d}`).toBe(true);
    }
  });
});

describe('the no-progress watch: a trap no test sees is freed, a wall never is', () => {
  it('a cage of thin posts: freed when the stick swings back, onto open ground outside it', async () => {
    const r = await world();
    const { u, pl } = game(r);
    postCage(r.ph, -25, 10);
    pl.teleport(-25, G, 10, 0, false);
    // nothing geometric sees it: the spot reads as open ground
    expect(checkSpot(r.probe, -25, G, 10).ok).toBe(true);
    push(u, pl, r.ph, 0, 1, 1.0);
    expect(u.last).toBeNull(); // one way, held: could be a wall
    // a spot going nowhere is not kept as safe nor saved
    expect(u.spotToSave()).toEqual([POST.x, POST.y, POST.z]);
    push(u, pl, r.ph, 0, -1, 1.5);
    expect(u.last?.kind).toBe('trapped');
    expect(Math.hypot(pl.pos.x + 25, pl.pos.z - 10)).toBeGreaterThan(0.6);
    expect(checkSpot(r.probe, pl.pos.x, pl.pos.y, pl.pos.z).ok).toBe(true);
  });

  it('10 s pushing into a wall: never moved', async () => {
    const r = await world();
    const { u, pl } = game(r);
    pl.teleport(15, G, -8, 0, false); // the rock block's face at z -5
    push(u, pl, r.ph, 0, 1, 10);
    expect(u.last).toBeNull();
    expect(pl.pos.z).toBeGreaterThan(-5.5);
    expect(Math.abs(pl.pos.x - 15)).toBeLessThan(0.5);
  });

  it('a corner, pushed into both ways and between, again and again: never moved', async () => {
    const r = await world();
    const { u, pl } = game(r);
    r.ph.addBox(new THREE.Vector3(26, G + 1.5, 27.2), new THREE.Vector3(2, 1.5, 0.2)); // a wall along x
    r.ph.addBox(new THREE.Vector3(27.2, G + 1.5, 26), new THREE.Vector3(0.2, 1.5, 2)); // a wall along z
    r.ph.step();
    pl.teleport(26.5, G, 26.5, 0, false);
    for (let k = 0; k < 3; k++) {
      push(u, pl, r.ph, -0.7, 0.7, 1.2); // into the corner (stick x is the camera's right: -x pushes +x)
      push(u, pl, r.ph, 0, 1, 1.2); // along x's wall
      push(u, pl, r.ph, -1, 0, 1.2); // into the other wall
    }
    expect(u.last).toBeNull();
    expect(Math.hypot(pl.pos.x - 26.7, pl.pos.z - 26.7)).toBeLessThan(0.3); // in the corner still
  });

  it('jumping at a wall, pushing into it: never moved', async () => {
    const r = await world();
    const { u, pl } = game(r);
    pl.teleport(15, G, -8, 0, false);
    push(u, pl, r.ph, 0, 1, 6, 0.6);
    expect(u.last).toBeNull();
  });
});

describe('the Unstuck button', () => {
  it('first press: the nearest open ground, a step away; again soon after: the post', async () => {
    const r = await world();
    const { u, pl } = game(r);
    pl.teleport(0, G, 0, 0, false);
    expect(u.press(100)).toBe('nearby');
    expect(Math.hypot(pl.pos.x, pl.pos.z)).toBeGreaterThan(0.5);
    expect(checkSpot(r.probe, pl.pos.x, pl.pos.y, pl.pos.z).ok).toBe(true);
    expect(u.press(104)).toBe('post');
    expect(pl.pos.x).toBeCloseTo(POST.x, 0);
    expect(u.press(200)).toBe('nearby'); // long after: nearby again
  });
});

describe('StuckWatch (pure)', () => {
  const at = (o: Partial<StuckSample> = {}): StuckSample => ({
    x: 0, y: 10, z: 0, vx: 0, vy: 0, vz: 0, owned: false, grounded: true, footing: true, push: 0, buried: false, ...o,
  });
  const feed = (w: StuckWatch, s: StuckSample, seconds: number) => {
    let k = null;
    for (let t = 0; t < seconds && !k; t += DT) k = w.feed(s, DT);
    return k;
  };

  it('judges each case, and leaves the rest alone', () => {
    expect(feed(new StuckWatch(), at({ vx: NaN }), DT)).toBe('nan');
    expect(feed(new StuckWatch(), at({ x: OPEN.max + 1 }), DT)).toBe('bounds');
    expect(feed(new StuckWatch(), at({ y: STUCK.killY - 1 }), DT)).toBe('fallen');
    expect(feed(new StuckWatch(), at({ buried: true }), 0.4)).toBeNull();
    expect(feed(new StuckWatch(), at({ buried: true }), 0.7)).toBe('buried');
    expect(feed(new StuckWatch(), at({ grounded: false, push: 1 }), 0.8)).toBe('wedged');
    expect(feed(new StuckWatch(), at({ footing: false }), 1.2)).toBe('crease');
    expect(feed(new StuckWatch(), at({ push: 1 }), 5)).toBeNull(); // pushing on open ground
    expect(feed(new StuckWatch(), at({ owned: true, buried: true, grounded: false }), 5)).toBeNull(); // on a horse, a ladder
  });

  it('a drifter in the air who moves (a jump, a fall) is not stuck', () => {
    const w = new StuckWatch();
    let k = null;
    for (let t = 0; t < 3 && !k; t += DT) k = w.feed(at({ grounded: false, footing: false, y: 10 + Math.sin(t * 3) * 2, push: 1 }), DT);
    expect(k).toBeNull();
  });
});

describe('a rider going nowhere', () => {
  const dt = 1 / 60;
  /** Seconds until it first asks, riding `step` metres a frame round a middle. */
  const asks = (w: RiderWatch, push: number, at: (t: number) => [number, number], secs = 12): number[] => {
    const out: number[] = [];
    for (let t = 0; t < secs; t += dt) if (w.feed(...at(t), push, dt)) out.push(t);
    return out;
  };
  it('asks when she has been pushed a while and is still where she was, and again later, not every frame', () => {
    const a = asks(new RiderWatch(), 1, (t) => [Math.sin(t * 3) * 0.6, Math.cos(t * 3) * 0.6]);
    expect(a[0]).toBeGreaterThan(RIDER.hold - 0.1);
    expect(a[0]).toBeLessThan(RIDER.hold + 0.2);
    expect(a.length).toBeLessThanOrEqual(4);
    expect(a[1]! - a[0]!).toBeGreaterThan(RIDER.again - 0.2);
  });
  it('asks nothing of one who gets along, or of one who stands and looks about', () => {
    expect(asks(new RiderWatch(), 1, (t) => [t * 1.2, 0])).toEqual([]);
    expect(asks(new RiderWatch(), 0, () => [0, 0])).toEqual([]);
  });
});
