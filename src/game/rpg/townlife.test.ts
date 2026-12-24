import { describe, expect, it } from 'vitest';
import { ROADS } from '../../world/roads';
import { NPCS } from '../data/npcs';
import { LOOKS } from '../../chars/looks';
import { TOWN_SPOTS } from './logic';
import {
  alongTrip,
  ATTEND,
  BECKON,
  chainRoads,
  lineFor,
  DOORS,
  DRIFTERS,
  drifterShown,
  LEASH,
  leash,
  lineLength,
  passesAt,
  MAIN_STREET,
  mayGoOut,
  PASS_ROOM,
  passBy,
  ringStations,
  turnStation,
  pickDoor,
  roundFor,
  startRound,
  stepRound,
  ROUND_WAGONS,
  streetPath,
  TOWNSFOLK,
  TOWNSFOLK_LOOKS,
  TOWNSFOLK_OUT,
  WALK,
  type RoundInput,
  type Station,
  apart,
  ELBOWS,
  giveWay,
  passDog,
  stepAside,
  BERTH,
} from './townlife-logic';

const fixed = (v: number) => () => v;
const calm = (over: Partial<RoundInput> = {}): RoundInput => ({ dt: 0.1, talking: false, playerDist: 80, beckon: false, fight: false, rand: fixed(0.5), ...over });

/** Run a round for `secs` from its first station; returns where they were each step. */
function walk(stations: Station[], secs: number, inp: (t: number) => Partial<RoundInput> = () => ({})) {
  const st = startRound(fixed(0.5), stations);
  let at = { x: stations[0]!.x, z: stations[0]!.z };
  const seen: { x: number; z: number; i: number; mode: string; speed: number }[] = [];
  for (let t = 0; t < secs; t += 0.1) {
    const s = stepRound(st, stations, at, calm(inp(t)));
    at = { x: s.x, z: s.z };
    seen.push({ ...at, i: st.i, mode: st.mode, speed: s.speed });
  }
  return { st, at, seen };
}

describe('a town with hours: work rounds', () => {
  it('gives every named person a round of 2 to 4 stations, every one inside 25 m of where their pin is', () => {
    for (const npc of NPCS) {
      const home = TOWN_SPOTS[npc.id] ?? { x: 0, z: 0, yaw: 0 };
      const r = roundFor(npc.id, home);
      expect(r.length, npc.id).toBeGreaterThanOrEqual(2);
      expect(r.length, npc.id).toBeLessThanOrEqual(4);
      expect(r[0]!.x).toBeCloseTo(home.x, 6);
      expect(r[0]!.z).toBeCloseTo(home.z, 6);
      for (const s of r) {
        expect(Math.hypot(s.x - home.x, s.z - home.z), `${npc.id} ${s.label}`).toBeLessThanOrEqual(LEASH + 1e-9);
        expect(s.label.length).toBeGreaterThan(3);
        expect(s.dwell[1]).toBeGreaterThanOrEqual(s.dwell[0]);
      }
    }
  });

  it('has spare stops a few steps out, all inside the leash, and an on-the-spot round as the last resort', () => {
    const home = { x: 100, z: 50, yaw: 1 };
    const ring = ringStations(home);
    expect(ring.length).toBeGreaterThanOrEqual(8);
    for (const s of ring) {
      const d = Math.hypot(s.x - home.x, s.z - home.z);
      expect(d).toBeGreaterThan(2);
      expect(d).toBeLessThanOrEqual(LEASH);
    }
    // nearest first
    expect(Math.hypot(ring[0]!.x - home.x, ring[0]!.z - home.z)).toBeLessThan(Math.hypot(ring.at(-1)!.x - home.x, ring.at(-1)!.z - home.z));
    const t = turnStation(home);
    expect([t.x, t.z]).toEqual([home.x, home.z]);
    expect(t.act).not.toBe('idle');
    // a round of home and the turn still works through both
    const r: Station[] = [{ x: 100, z: 50, yaw: 1, act: 'lean', label: 'at home', dwell: [3, 3] }, t];
    const { seen } = walk(r, 20);
    expect(new Set(seen.filter((s) => s.mode === 'dwell').map((s) => s.i))).toEqual(new Set([0, 1]));
  });

  it('leashes a far point back to 25 m and leaves a near one alone', () => {
    expect(leash({ x: 0, z: 0 }, { x: 60, z: 0 })).toEqual({ x: LEASH, z: 0 });
    expect(leash({ x: 0, z: 0 }, { x: 3, z: 4 })).toEqual({ x: 3, z: 4 });
  });

  it('works through the stations in turn, walking between them, and never strays past the leash', () => {
    const r = roundFor('larkin', TOWN_SPOTS.larkin!);
    const { seen } = walk(r, 240);
    const visited = new Set(seen.filter((s) => s.mode === 'dwell').map((s) => s.i));
    expect([...visited].sort()).toEqual([0, 1, 2]);
    expect(seen.some((s) => s.speed === WALK)).toBe(true);
    for (const s of seen) expect(Math.hypot(s.x - r[0]!.x, s.z - r[0]!.z)).toBeLessThanOrEqual(LEASH);
  });

  it('stops for the drifter: close by, in talk, or further off with a quest to give', () => {
    const r = roundFor('fitch', TOWN_SPOTS.fitch!);
    // let him set off for his next station, then come up to him
    const { seen } = walk(r, 40, (t) => (t > 25 ? { playerDist: ATTEND - 1 } : {}));
    const last = seen[seen.length - 1]!;
    expect(last.mode).toBe('attend');
    expect(last.speed).toBe(0);
    const still = seen.slice(-50);
    expect(Math.hypot(still[0]!.x - last.x, still[0]!.z - last.z)).toBeLessThan(1e-9);
    // a "!" brings him to a stop from further off; without one he walks on
    expect(walk(r, 40, (t) => (t > 25 ? { playerDist: BECKON - 1, beckon: true } : {})).seen.at(-1)!.mode).toBe('attend');
    expect(walk(r, 40, (t) => (t > 25 ? { playerDist: BECKON - 1 } : {})).seen.at(-1)!.mode).not.toBe('attend');
    expect(walk(r, 40, (t) => (t > 25 ? { talking: true, playerDist: 2 } : {})).seen.at(-1)!.mode).toBe('attend');
  });

  it('picks the round up again where it left off once the drifter moves on', () => {
    const r = roundFor('mags', TOWN_SPOTS.mags!);
    const { seen } = walk(r, 80, (t) => (t > 20 && t < 30 ? { playerDist: 2 } : {}));
    const after = seen.slice(310);
    expect(after.some((s) => s.mode === 'walk' || s.mode === 'dwell')).toBe(true);
    expect(after.every((s) => s.mode !== 'attend')).toBe(true);
  });

  it('goes home and stays there while a fight is on', () => {
    const r = roundFor('odalys', TOWN_SPOTS.odalys!);
    const { at, st } = walk(r, 120, (t) => (t > 22 ? { fight: true } : {}));
    expect(st.mode).toBe('shelter');
    expect(Math.hypot(at.x - r[0]!.x, at.z - r[0]!.z)).toBeLessThan(0.01);
  });
});

describe('a town with hours: townsfolk on Main Street', () => {
  it('has 10 to 14 townsfolk in looks that exist, fewer out at once', () => {
    expect(TOWNSFOLK).toBeGreaterThanOrEqual(10);
    expect(TOWNSFOLK).toBeLessThanOrEqual(14);
    expect(TOWNSFOLK_OUT).toBeLessThan(TOWNSFOLK);
    for (const l of TOWNSFOLK_LOOKS) expect(LOOKS[l], l).toBeDefined();
    expect(mayGoOut(TOWNSFOLK_OUT - 1, false)).toBe(true);
    expect(mayGoOut(TOWNSFOLK_OUT, false)).toBe(false);
    expect(mayGoOut(0, true)).toBe(false);
  });

  it('walks door to door along the street, keeping right, and never through the well', () => {
    for (let a = 0; a < DOORS.length; a++) {
      for (let b = 0; b < DOORS.length; b++) {
        if (a === b) continue;
        const p = streetPath(DOORS[a]!, DOORS[b]!);
        expect(p[0]).toEqual({ x: DOORS[a]!.x, z: DOORS[a]!.z });
        expect(p.at(-1)).toEqual({ x: DOORS[b]!.x, z: DOORS[b]!.z });
        // along the street on a lane
        const lane = p.slice(1, -1);
        const wagon = ROUND_WAGONS.map((o) => o.x as number);
        for (const q of lane) expect([MAIN_STREET.laneW, MAIN_STREET.laneE, ...wagon]).toContain(q.x);
        // and round the two wagons that stand in the lanes, with their men (brasscap.ts)
        for (let i = 1; i < p.length; i++) {
          for (let u = 0; u <= 1; u += 0.02) {
            const x = p[i - 1]!.x + (p[i]!.x - p[i - 1]!.x) * u, z = p[i - 1]!.z + (p[i]!.z - p[i - 1]!.z) * u;
            for (const [wx, wz, yaw] of [[224.2, 100.5, 0.25], [232.6, 117, -0.15]] as const) {
              const dx = x - wx, dz = z - wz;
              const side = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)), along = Math.abs(dx * Math.sin(yaw) + dz * Math.cos(yaw));
              expect(side > 0.95 + 0.35 || along > 1.8 + 0.35, `${a} to ${b} at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(true);
            }
          }
        }
        if (lane.length === 2 && !wagon.includes(lane[0]!.x)) expect(lane[0]!.x).toBe(DOORS[b]!.z < DOORS[a]!.z ? MAIN_STREET.laneE : MAIN_STREET.laneW);
        // the well stands at (228, 88), 1.1 m round: a lane passes it with room for a body
        for (const q of lane) if (Math.abs(q.z - 88) < 6) expect(Math.abs(q.x - 228)).toBeGreaterThan(1.1 + 0.6);
      }
    }
  });

  it('never walks back into the door it came out of', () => {
    for (let from = 0; from < DOORS.length; from++) {
      for (const r of [0, 0.3, 0.6, 0.999]) {
        const j = pickDoor(DOORS, from, fixed(r));
        expect(j).not.toBe(from);
        expect(j).toBeGreaterThanOrEqual(0);
        expect(j).toBeLessThan(DOORS.length);
      }
    }
  });
});

describe('a town with hours: drifters on the roads', () => {
  it('has five to eight named drifters with levels, in looks that exist, some riding', () => {
    expect(DRIFTERS.length).toBeGreaterThanOrEqual(5);
    expect(DRIFTERS.length).toBeLessThanOrEqual(8);
    expect(DRIFTERS.some((d) => d.ride)).toBe(true);
    expect(DRIFTERS.some((d) => !d.ride)).toBe(true);
    expect(new Set(DRIFTERS.map((d) => d.name)).size).toBe(DRIFTERS.length);
    for (const d of DRIFTERS) {
      expect(LOOKS[d.look], d.look).toBeDefined();
      expect(d.level).toBeGreaterThanOrEqual(1);
      expect(d.level).toBeLessThanOrEqual(20);
    }
  });

  it('chains each route from real roads into one unbroken line', () => {
    for (const d of DRIFTERS) {
      for (const id of d.route) expect(ROADS.find((r) => r.id === id), id).toBeDefined();
      const line = lineFor(d, ROADS);
      expect(line.length).toBeGreaterThan(2);
      // every leg is a leg of one of its roads, or a short join between two
      const legs = new Set<string>();
      for (const id of d.route) {
        const pts = ROADS.find((r) => r.id === id)!.pts;
        for (let i = 1; i < pts.length; i++) {
          legs.add(`${pts[i - 1]}|${pts[i]}`);
          legs.add(`${pts[i]}|${pts[i - 1]}`);
        }
      }
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1]!;
        const b = line[i]!;
        if (legs.has(`${a.x},${a.z}|${b.x},${b.z}`)) continue;
        expect(Math.hypot(b.x - a.x, b.z - a.z), `${d.id} join at leg ${i}`).toBeLessThan(8);
      }
      expect(lineLength(line)).toBeGreaterThan(40);
    }
  });

  it('takes nobody up a Needle, or over the well on Main Street', () => {
    for (const d of DRIFTERS) {
      const line = lineFor(d, ROADS);
      const L = lineLength(line);
      for (let s = 0; s < L; s += 0.5) {
        const p = alongTrip(line, L, s);
        expect(Math.hypot(p.x - 400, p.z - 47), `${d.id} at the Needle`).toBeGreaterThan(18);
        expect(Math.hypot(p.x - 228, p.z - 88), `${d.id} at the well`).toBeGreaterThan(1.8);
      }
    }
  });

  it('goes out along the line and comes back, facing the way it goes', () => {
    const line = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }];
    const L = lineLength(line);
    expect(L).toBe(20);
    expect(alongTrip(line, L, 5)).toMatchObject({ x: 5, z: 0 });
    expect(alongTrip(line, L, 5).yaw).toBeCloseTo(Math.PI / 2);
    expect(alongTrip(line, L, 15)).toMatchObject({ x: 10, z: 5 });
    // on the way back
    const back = alongTrip(line, L, 25);
    expect(back).toMatchObject({ x: 10, z: 5 });
    expect(Math.cos(back.yaw)).toBeCloseTo(-1);
    expect(alongTrip(line, L, 40 + 5)).toMatchObject({ x: 5, z: 0 });
  });

  it('steps round the drifter standing in the road instead of walking into them, then back to the line', () => {
    // dead ahead: passes a full body's width to one side
    expect(Math.abs(passBy(5, 0, 0))).toBeCloseTo(PASS_ROOM);
    // a little to the left of the line: passes on the right, and the other way round
    expect(passBy(5, 0.5, 0)).toBeLessThan(0);
    expect(passBy(5, -0.5, 0)).toBeGreaterThan(0);
    // well clear, or behind, or far ahead: back on the line or as they are
    expect(passBy(5, 3, 0)).toBe(0);
    expect(passBy(-4, 0, 1)).toBe(0);
    expect(passBy(20, 0, 1)).toBe(0);
    // already stepped aside with room: keeps the offset it has
    expect(passBy(2, 0, -PASS_ROOM - 0.1)).toBe(-PASS_ROOM - 0.1);
  });

  it('gives bodies only to the nearest few in range', () => {
    expect(drifterShown([10, 500, 20, 30, 40, 50], 4, 130)).toEqual([true, false, true, true, true, false]);
    expect(drifterShown([200, 300], 4, 130)).toEqual([false, false]);
  });
});

describe('a town with hours: giving the drifter room', () => {
  /** A walker from (0, 0) to (0, 20) at walking pace, the drifter standing at (sx, sz). */
  function pass(sx: number, sz: number, dog = false) {
    let x = 0;
    let z = 0;
    let near = Infinity;
    let t = 0;
    const dt = 1 / 30;
    for (; t < 40 && Math.hypot(x, 20 - z) > 0.1; t += dt) {
      const d = Math.hypot(-x, 20 - z);
      const w = dog
        ? passDog({ x: -x / d, z: (20 - z) / d, wait: false }, { x, z }, { x: sx, z: sz })
        : giveWay(-x / d, (20 - z) / d, sx - x, sz - z);
      if (!w.wait) {
        x += w.x * WALK * dt;
        z += w.z * WALK * dt;
      }
      near = Math.min(near, Math.hypot(sx - x, sz - z));
    }
    return { t, near, x, z };
  }

  it('steps clear of the dog on either side and rejoins the street', () => {
    for (const sx of [0, 0.3, -0.5, 0.9]) {
      const r = pass(sx, 8, true);
      expect(r.near).toBeGreaterThan(0.75);
      expect(r.t).toBeLessThan(20 / WALK + 3);
    }
  });

  it('walks round someone standing square in the way, never up to his nose', () => {
    for (const sx of [0, 0.3, -0.5, 0.9]) {
      const r = pass(sx, 8);
      expect(r.near).toBeGreaterThan(BERTH.stop + 0.2);
      // and still gets there, not long after
      expect(r.t).toBeLessThan(20 / WALK + 4);
    }
  });

  it('goes round a talk, never between the drifter and whoever he is talking to', () => {
    // the drifter at (-0.8, 8) talking to someone at (0.8, 8): the walker's line runs between them
    let x = 0;
    let z = 0;
    let near = Infinity;
    let t = 0;
    const dt = 1 / 30;
    const room = BERTH.room + 0.8 + 0.6;
    for (; t < 40 && Math.hypot(x, 20 - z) > 0.1; t += dt) {
      const d = Math.hypot(-x, 20 - z);
      const w = giveWay(-x / d, (20 - z) / d, 0 - x, 8 - z, room);
      if (!w.wait) {
        x += w.x * WALK * dt;
        z += w.z * WALK * dt;
      }
      // how near the walker comes to the line between the two
      const cx = Math.max(-0.8, Math.min(0.8, x));
      near = Math.min(near, Math.hypot(x - cx, z - 8));
    }
    expect(near).toBeGreaterThan(0.9);
    expect(t).toBeLessThan(20 / WALK + 6);
  });

  it('steps out from behind somebody who does not move, and goes on', () => {
    for (const lean of [0, 0.2, -0.3]) {
      let x = lean, z = 7.5, held = 0, t = 0;
      const dt = 1 / 30;
      for (; t < 60 && z < 19.9; t += dt) {
        const d = Math.hypot(x, 20 - z);
        let w = giveWay(-x / d, (20 - z) / d, -x, 8 - z);
        if (w.wait) {
          held += dt;
          if (held > 2) w = stepAside(-x / d, (20 - z) / d, -x, 8 - z);
        }
        if (!w.wait) {
          x += w.x * WALK * dt;
          z += w.z * WALK * dt;
        }
      }
      expect(t).toBeLessThan(12.5 / WALK + 6);
    }
  });

  it('two held up in the same place do not stand one inside the other', () => {
    for (const gap of [0, 0.01, 0.2]) {
      const two = [{ x: 0, z: 0 }, { x: gap, z: 0 }, { x: 5, z: 0 }];
      let most = 0;
      for (let t = 0; t < 3; t += 1 / 30) {
        const by = two.map((_, i) => apart(two, i, 1 / 30));
        for (const [i, b] of by.entries()) {
          two[i]!.x += b.x;
          two[i]!.z += b.z;
          most = Math.max(most, Math.hypot(b.x, b.z) * 30);
        }
      }
      expect(Math.hypot(two[0]!.x - two[1]!.x, two[0]!.z - two[1]!.z)).toBeGreaterThan(0.6);
      expect(most).toBeLessThanOrEqual(ELBOWS.speed + 1e-6);
      expect(two[2]).toEqual({ x: 5, z: 0 });
    }
  });

  it('keeps a straight line past someone off to the side or behind', () => {
    expect(giveWay(0, 1, 2, 3)).toEqual({ x: 0, z: 1, wait: false });
    expect(giveWay(0, 1, 0, -2)).toEqual({ x: 0, z: 1, wait: false });
  });
});

it('knows how near a walker will come, from the way still to go and not from the way behind', () => {
  const line = [{ x: 0, z: 0 }, { x: 0, z: 10 }, { x: 10, z: 10 }];
  expect(passesAt({ x: 0, z: 2 }, line, 1, { x: 3, z: 5 })).toBeCloseTo(3);
  expect(passesAt({ x: 6, z: 10 }, line, 2, { x: 0, z: 5 })).toBeCloseTo(Math.hypot(6, 5));
  expect(passesAt({ x: 6, z: 10 }, line, 3, { x: 6, z: 14 })).toBeCloseTo(4);
});
