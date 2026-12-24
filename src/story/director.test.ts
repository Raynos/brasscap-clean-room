import { Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { SKIP_HOLD, SceneDirector, type Lens, type Stage, YIELD_AFTER } from './director';
import { fits, type Pose } from './frame';
import type { SceneDef } from './scene-def';
import { getScene, SCENES } from './scenes';
import { lineSecs, scriptLine } from './script';

const DEF: SceneDef = {
  id: 'test',
  length: 6,
  shots: [
    { t: 0, frame: ['a+1.5', 'b+1.5'], az: 0, el: 5, fov: 40 },
    { t: 3, frame: ['b+1.5'], az: 90, el: 0, fov: 30, push: 0.8 },
  ],
  lines: [{ t: 1, id: '4.12' }],
  events: [{ t: 2, do: 'shot' }, { t: 5, do: 'fall' }],
};

class Fake implements Lens, Stage {
  log: string[] = [];
  flags = new Set<string>();
  held = 0;
  poses: { pose: Pose; cut: boolean }[] = [];
  isDead = false;
  open = true;
  show(pose: Pose, cut: boolean) { this.poses.push({ pose, cut }); }
  release(cut: boolean) { this.log.push(`release ${cut}`); }
  clear() { return this.open; }
  hold(on: boolean) { this.held += on ? 1 : -1; }
  mark(name: string, out: Vector3) { return name === 'nobody' ? null : out.set(name === 'a' ? -1 : 1, 0, 0); }
  yaw() { return 0; }
  act(e: string) { this.log.push(e); }
  say(id: string | null) { this.log.push(`say ${id}`); }
  seen(id: string) { return this.flags.has(id); }
  commit(id: string) { this.flags.add(id); this.log.push(`commit ${id}`); }
  dead() { return this.isDead; }
}

let f: Fake;
let d: SceneDirector;
const run = (secs: number, dt = 1 / 30) => { for (let t = 0; t < secs; t += dt) d.update(dt, 1.8); };
const happened = () => f.log.filter((x) => ['shot', 'fall', 'commit test'].includes(x));
beforeEach(() => { f = new Fake(); d = new SceneDirector(f, f); });

describe('the scene director', () => {
  it('leaves the same behind watched, skipped, struck out of or died in, and only once', () => {
    const ways: Record<string, () => void> = {
      watched: () => run(7),
      skipped: () => { run(1); d.hold(true, SKIP_HOLD); },
      struck: () => { run(1); d.strike(); },
      died: () => { run(2.5); f.isDead = true; run(0.1); f.isDead = false; },
    };
    for (const [name, way] of Object.entries(ways)) {
      f = new Fake();
      d = new SceneDirector(f, f);
      expect(d.play({ ...DEF, yields: true }), name).toBe(true);
      expect(f.held, name).toBe(1);
      way();
      run(8);
      expect(d.scene, name).toBeNull();
      expect(happened(), name).toEqual(['shot', 'fall', 'commit test']);
      expect(f.held, name).toBe(0);
      // and it never plays again
      expect(d.play(DEF), name).toBe(false);
    }
  });

  it('a skip wants a hold, not a press, and a blow wants a moment', () => {
    d.play({ ...DEF, yields: true });
    d.hold(true, SKIP_HOLD / 2);
    d.hold(false, 0.1);
    d.hold(true, SKIP_HOLD / 2);
    expect(d.scene).not.toBeNull();
    d.strike();
    expect(d.scene).not.toBeNull();
    run(YIELD_AFTER + 0.1);
    d.strike();
    expect(d.last).toEqual({ id: 'test', why: 'yield' });
  });

  it('says each line for as long as it takes to say, and falls quiet at the end', () => {
    d.play({ ...DEF, length: 12 });
    run(0.9);
    expect(d.line).toBeNull();
    run(0.3);
    expect(d.line).toBe('4.12');
    run(lineSecs('4.12') + 0.1);
    expect(d.line).toBeNull();
    d.stop('end');
    expect(f.log.filter((x) => x.startsWith('say')).at(-1)).toBe('say null');
  });

  it('a tap without a timeout waits for ever, and a skip only brings you to the tap', () => {
    d.play({ ...DEF, tap: { t: 4, label: 'Here.' } });
    d.hold(true, SKIP_HOLD);
    expect(d.scene).not.toBeNull();
    run(60);
    expect(d.waiting).toBe(true);
    expect(f.flags.size).toBe(0);
    d.hold(true, SKIP_HOLD);
    expect(d.scene).not.toBeNull();
    d.tap();
    // what comes after the tap still comes
    expect(d.scene).not.toBeNull();
    run(3);
    expect(d.scene).toBeNull();
    expect(happened()).toEqual(['shot', 'fall', 'commit test']);
  });

  it.each(['watch', 'hold'])('the drifter answers once after six seconds of silence (%s)', how => {
    const knock = getScene('knock')!;
    d.play(knock);
    if (how === 'hold') d.hold(true, SKIP_HOLD);
    d.update(knock.tap!.t, 1);
    expect(d.waiting).toBe(true);
    d.update(5.99, 1);
    expect(d.waiting).toBe(true);
    expect(f.log).not.toContain('knock_back');
    d.update(0.01, 1);
    expect(d.tapped).toBe(true);
    expect(d.waiting).toBe(false);
    d.tap(); // a simultaneous button press cannot repeat the answer
    run(6);
    expect(f.log.filter(e => e === 'knock_back')).toHaveLength(1);
    expect(d.last).toEqual({ id: 'knock', why: 'end' });
    expect(f.held).toBe(0);
  });

  it('only the cage can answer for the player at the shared tap mark', () => {
    expect(getScene('count')!.tap!.autoAfter).toBeUndefined();
    d.play(getScene('knock')!);
    d.update(7.6, 1);
    d.update(5.9, 1);
    d.tap();
    d.update(0.2, 1);
    expect(f.log.filter(e => e === 'knock_back')).toHaveLength(1);
    run(6);
    expect(f.flags.has('knock')).toBe(true);
  });

  it('a free scene never takes the player, and gives up the lens at the first step or look', () => {
    d.play({ ...DEF, free: true, shots: [] });
    run(7);
    expect(f.poses.length).toBe(0);
    expect(f.held).toBe(0);
    expect(happened()).toEqual(['shot', 'fall', 'commit test']);

    f = new Fake();
    d = new SceneDirector(f, f);
    let moved = false;
    let told = 0;
    Object.assign(f, { reins: () => moved, taken: () => told++ });
    d.play({ ...DEF, free: true });
    run(1);
    expect(d.filming).toBe(true);
    const n = f.poses.length;
    expect(n).toBeGreaterThan(20);
    // (holding a skip does nothing: there is nothing to skip)
    d.hold(true, SKIP_HOLD);
    expect(d.scene).not.toBeNull();
    moved = true;
    run(0.1);
    moved = false;
    run(7);
    expect(d.filming).toBe(false);
    expect(f.poses.length).toBe(n);
    expect(told).toBe(1);
    expect(f.log.filter((x) => x.startsWith('release'))).toEqual(['release false']);
    expect(f.held).toBe(0);
    expect(happened()).toEqual(['shot', 'fall', 'commit test']);
  });

  it('a stretch of a free scene can be the player\'s own, and the lens comes back after it', () => {
    d.play({ ...DEF, free: true, shots: [DEF.shots[0]!, { t: 2, frame: ['a'], own: true, fov: 40 }, { ...DEF.shots[1]!, t: 4 }] });
    run(2.5);
    const n = f.poses.length;
    expect(d.filming).toBe(false);
    run(1);
    expect(f.poses.length).toBe(n);
    expect(f.log.filter((x) => x.startsWith('release')).length).toBe(1);
    run(1);
    expect(f.poses.length).toBeGreaterThan(n);
    expect(f.poses.filter((p) => p.cut).length).toBe(2);
  });

  it('cuts between shots, and holds the last when nobody is there to look at', () => {
    d.play({ ...DEF, shots: [DEF.shots[0]!, { t: 3, frame: ['nobody'], az: 0, el: 0, fov: 40 }] });
    run(7);
    expect(f.poses.filter((p) => p.cut).length).toBe(1);
    expect(d.last?.why).toBe('end');
  });

  it('lets go of the player even if the game breaks under an event', () => {
    f.act = () => { throw new Error('boom'); };
    d.play(DEF);
    expect(() => run(3)).toThrow('boom');
    expect(() => d.stop('end')).toThrow('boom');
    expect(f.held).toBe(0);
    expect(f.flags.has('test')).toBe(true);
  });
});

describe('the scenes', () => {
  it('are whole: shots in order from the first moment, every line said to its end, events inside', () => {
    expect(new Set(SCENES.map((s) => s.id)).size).toBe(SCENES.length);
    for (const s of SCENES) {
      if (!s.free) expect(s.shots[0]?.t, s.id).toBe(0);
      s.shots.forEach((x, i) => { if (i) expect(x.t, s.id).toBeGreaterThan(s.shots[i - 1]!.t); expect(x.t, s.id).toBeLessThan(s.length); });
      let end = 0;
      for (const l of s.lines ?? []) {
        expect(scriptLine(l.id), s.id).toBeTruthy();
        expect(l.t, `${s.id} ${l.id} talks over the line before`).toBeGreaterThanOrEqual(end - 0.01);
        end = l.t + lineSecs(l.id);
        // (what is said before the tap is finished before it; the answer comes after)
        if (s.tap && l.t < s.tap.t) expect(end, `${s.id} ${l.id}: it asks before the line is out`).toBeLessThanOrEqual(s.tap.t + 0.01);
      }
      expect(end, `${s.id}: the last line is cut off`).toBeLessThanOrEqual(s.length + 0.01);
      for (const e of s.events ?? []) expect(e.t, s.id).toBeLessThanOrEqual(s.length);
      expect(getScene(s.id)).toBe(s);
    }
  });

  // (The lens of nearly every shot is laid by hand now, and this stage has no places to lay it in: until 24 Dec 2026 nothing was
  // shown here and nothing asked. So it is asked of the director's own framing, with the people of every scene. Whether a shot
  // laid by hand has its people in the picture no test says: that takes eyes.)
  it('would have everyone in the picture if the director framed them, on a wide screen and on a phone held upright', () => {
    let asked = 0;
    for (const own of SCENES) {
      const s: SceneDef = { ...own, shots: own.shots.map((x) => ({ ...x, laid: undefined, focus: undefined, tall: x.tall && { ...x.tall, laid: undefined, focus: undefined } })) };
      for (const aspect of [16 / 9, 402 / 874]) {
        const g = new Fake();
        const at: Record<string, Vector3> = {};
        const names = [...new Set(s.shots.flatMap((x) => [...x.frame, ...(x.tall?.frame ?? []), ...(x.from ? [x.from] : [])]).map((m) => m.split('+')[0]!))];
        names.forEach((n, i) => (at[n] = new Vector3((i - (names.length - 1) / 2) * 1.4, 0, i % 2 ? 0.6 : 0)));
        g.mark = (n, out) => out.copy(at[n]!);
        const dir = new SceneDirector(g, g);
        dir.play(s);
        for (let t = 0; t < s.length && dir.scene; t += 0.25) {
          dir.update(0.25, aspect);
          const p = g.poses.at(-1);
          if (dir.waiting) dir.tap();
          if (!p || !dir.scene || !p.cut) continue;
          let i = 0;
          while (i + 1 < s.shots.length && dir.t >= s.shots[i + 1]!.t) i++;
          const shot = { ...s.shots[i]!, ...(aspect < 1 ? s.shots[i]!.tall : null) };
          const subs = shot.frame.map((m) => ({ at: at[m.split('+')[0]!]!.clone().setY(Number(m.split('+')[1] ?? 0)), r: shot.room ?? 0.35 }));
          if (shot.from) continue;
          asked++;
          expect(fits(p.pose, subs, aspect), `${s.id} shot ${i} at ${aspect.toFixed(2)}`).toBe(true);
        }
      }
    }
    expect(asked).toBeGreaterThan(SCENES.length);
  });
});
