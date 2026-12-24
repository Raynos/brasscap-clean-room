import { describe, expect, it } from 'vitest';
import { extraSiteProblems, WalkPatches } from '../game/data/extras-sites';
import { npcSpot, SCRIPT_SPOTS } from '../game/rpg/logic';
import { getNpc } from '../game/data';
import { loadHeightField } from '../world/heightfield.node';
import { POIS } from '../world/pois';
import { atEnd, HOME_BY_THE_RIM as WAY, LEAD, length, nearestOn, pointAt, SAID_AT, startWalk, stepWalk, TOP } from './walk';

const DT = 1 / 30;
const spot = (place: string) => npcSpot(getNpc('amos')!, place, (id) => POIS.find((p) => p.id === id), ['amos'])!;

/** You, going along the way at `speed`; what he does. */
function together(speed: (t: number) => number, off = 0, secs = 200) {
  const w = startWalk(WAY, WAY[0]!);
  let s = 0, far = 0, back = 0, waits = 0, turned = 0;
  let last = pointAt(WAY, 0);
  for (let t = 0; t < secs; t += DT) {
    s = Math.min(length(WAY), s + speed(t) * DT);
    const p = pointAt(WAY, s);
    const you = { x: p.x + Math.cos(p.yaw) * off, z: p.z - Math.sin(p.yaw) * off };
    const at = stepWalk(w, you, DT, false);
    if (at.waits) waits++;
    if (Math.hypot(at.x - last.x, at.z - last.z) > TOP * DT * 1.01) turned++;
    last = { x: at.x, z: at.z, yaw: at.yaw };
    far = Math.max(far, Math.hypot(at.x - you.x, at.z - you.z));
    back = Math.max(back, s - w.s);
  }
  return { w, s, far, back, waits, jumps: turned };
}

describe('Amos walks you home by the rim', () => {
  const end = length(WAY);

  it('sets off from where he stands at the fence and stops at his place on the rim', () => {
    const [a, b] = [spot('amos_home'), spot('amos_rim')];
    expect(Math.hypot(a.x - WAY[0]!.x, a.z - WAY[0]!.z)).toBeLessThan(0.1);
    expect(Math.hypot(b.x - WAY.at(-1)!.x, b.z - WAY.at(-1)!.z)).toBeLessThan(0.1);
    expect(SCRIPT_SPOTS.amos_home).toEqual(SCRIPT_SPOTS.amos_fence);
    expect(SAID_AT.at(-1)!).toBeLessThan(end - 25);
  });

  it('has the talk at the rim begin at the rim, not in the yard he sets out from', () => {
    // (it began in Hester's garden for anyone who stood by him when the last rustler fell)
    expect(atEnd(WAY, spot('amos_home'))).toBe(false);
    for (const s of SAID_AT) expect(atEnd(WAY, pointAt(WAY, s))).toBe(false);
    expect(atEnd(WAY, spot('amos_rim'))).toBe(true);
    // and it does begin: walked to his side there, he has arrived, at a stroll or at a run
    for (const v of [1.5, 5.6]) {
      const { w } = together(() => v);
      expect(atEnd(WAY, pointAt(WAY, w.s))).toBe(true);
    }
  });

  const hf = loadHeightField();
  it.skipIf(!hf)('goes over open, level ground', () => {
    const patches = new WalkPatches(hf!);
    const bad: string[] = [];
    let was = hf!.heightAt(WAY[0]!.x, WAY[0]!.z);
    for (let s = 0; s <= end; s += 1) {
      const p = pointAt(WAY, s);
      const y = hf!.heightAt(p.x, p.z);
      if (Math.abs(y - was) > 0.6) bad.push(`${p.x.toFixed(0)},${p.z.toFixed(0)}: a step of ${(y - was).toFixed(1)} m`);
      was = y;
      if (s > 4 && s < end - 4) for (const q of extraSiteProblems(hf!, patches, p)) bad.push(`${p.x.toFixed(0)},${p.z.toFixed(0)}: ${q}`);
    }
    expect(bad).toEqual([]);
  });

  it.each([['a walk', 2.1], ['a run', 5], ['a sprint', 7.9]])('keeps with you at %s, and is there when you are', (_n, v) => {
    const r = together(() => v);
    expect(r.w.s).toBeCloseTo(end, 1);
    expect(r.jumps).toBe(0);
    expect(r.waits).toBe(0);
    expect(r.far).toBeLessThan(v > TOP ? 45 : 8);
  });

  it('leads on a few steps when you stop, waits there, and says he will wait, once, when you wander off', () => {
    const r = together((t) => (t < 10 ? 4 : 0));
    expect(r.w.speed).toBe(0);
    // (he stopped at 2.5 m, and who followed him stopped too: nobody ever got to the rim)
    expect(r.w.s).toBeGreaterThan(r.s + LEAD - 1);
    expect(r.w.s).toBeLessThan(r.s + LEAD + 1);
    const w = r.w;
    let said = 0;
    const p = pointAt(WAY, w.s);
    for (let t = 0; t < 20; t += DT) if (stepWalk(w, { x: p.x - 30, z: p.z + 30 }, DT, false).waits) said++;
    for (let t = 0; t < 5; t += DT) if (stepWalk(w, p, DT, false).waits) said++;
    for (let t = 0; t < 20; t += DT) if (stepWalk(w, { x: p.x - 30, z: p.z + 30 }, DT, false).waits) said++;
    expect(said).toBe(1);
  });

  it.each([2.5, 3.5, 4.5, 6])('gets there with somebody who only ever walks up to %f m from him and stops', (near) => {
    const w = startWalk(WAY, WAY[0]!);
    const you = { ...WAY[0]! };
    for (let t = 0; t < 200; t += DT) {
      const at = stepWalk(w, you, DT, false);
      const d = Math.hypot(at.x - you.x, at.z - you.z);
      if (d > near) (you.x += ((at.x - you.x) / d) * 4 * DT), (you.z += ((at.z - you.z) / d) * 4 * DT);
    }
    expect(w.s).toBe(length(WAY));
  });

  // (at 60 frames a second one frame's worth of a stroll was under what counted as standing: once stopped he never set off again)
  it.each([20, 30, 60, 120, 240])('sets off again from where he stopped, with you two metres off, at %i frames a second', (fps) => {
    const w = startWalk(WAY, WAY[0]!);
    w.s = 38.6;
    const you = { x: 147.1, z: 99 };
    for (let i = 0; i < 2 * fps; i++) stepWalk(w, you, 1 / fps, false);
    expect(w.s).toBeGreaterThan(40.5);
    // and stands, not creeping, once he is as far ahead as he goes
    for (let i = 0; i < 20 * fps; i++) stepWalk(w, you, 1 / fps, false);
    expect(w.speed).toBe(0);
  });

  it('is beside you when the game is opened again half way, and at the end', () => {
    const half = pointAt(WAY, end / 2);
    expect(Math.abs(startWalk(WAY, half).s - end / 2)).toBeLessThan(4);
    expect(startWalk(WAY, WAY.at(-1)!).s).toBeGreaterThan(end - 4);
    expect(startWalk(WAY, { x: 30, z: 20 }).s).toBe(0);
  });

  it('if you went another way round, he comes along where you do not see it', () => {
    const w = startWalk(WAY, WAY[0]!);
    const rim = WAY.at(-1)!;
    stepWalk(w, rim, DT, false);
    expect(w.s).toBeLessThan(1);
    stepWalk(w, rim, DT, true);
    expect(end - w.s).toBeLessThan(13);
    for (let t = 0; t < 10; t += DT) stepWalk(w, rim, DT, false);
    expect(w.s).toBeCloseTo(end, 1);
    expect(nearestOn(WAY, rim).s).toBeCloseTo(end, 3);
  });
});
