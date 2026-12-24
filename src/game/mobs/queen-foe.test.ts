// The Queen's bite: a full second of warning, her teeth there when it hurts,
// and stopped by the car, not through it.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { QUEEN_SIZE } from '../../chars/queenBody';
import { BORE, boreRoom, boreRound } from '../queen-logic';
import { QUEEN_MOVES } from '../../chars/queenMoves';
import { LUNGE, QueenFoe, actAt, biteAt } from './queen-foe';
import { SWEEP } from './sweep';
import type { Attack } from './types';

const BITE: Attack = { kind: 'aoe', anim: 'bite', windup: 1.5, recover: 2.2, radius: 2.3, mult: 1.6, at: 'player' };
const v = new THREE.Vector3();

/** Every vertex of her as posed, in the frame she stands in. */
function skin(f: QueenFoe): THREE.Vector3[] {
  f.root.updateMatrixWorld(true);
  const m = f.body.mesh;
  m.skeleton.update();
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < m.geometry.attributes.position!.count; i++) out.push(m.localToWorld(m.getVertexPosition(i, new THREE.Vector3())));
  return out;
}

const run = (f: QueenFoe, seconds: number): void => {
  for (let t = 0; t < seconds - 1e-6; t += 1 / 60) f.update(1 / 60);
};

describe('the Queen bites', () => {
  it('is seen coming for a second and more: open-mouthed long before her head moves, and there exactly when it hurts', () => {
    let gaped = Infinity;
    for (let t = 0; t < 1.5; t += 0.01) {
      const b = biteAt(t, 1.5, 2.2, 1, 0);
      if (b.jaw > 0.5) gaped = Math.min(gaped, t);
      if (t < 1.5 - LUNGE) expect(b.lunge).toBeLessThanOrEqual(0);
    }
    expect(1.5 - gaped).toBeGreaterThan(0.9);
    expect(biteAt(1.5, 1.5, 2.2, 1, 0).lunge).toBeCloseTo(1);
    // and stays there to be hit
    expect(biteAt(1.5 + 1.3, 1.5, 2.2, 1, 0).lunge).toBeCloseTo(1);
    expect(biteAt(1.5 + 2.2 + 0.4, 1.5, 2.2, 1, 0).lunge).toBeCloseTo(0);
  });

  // a boxcar: its roof 4.07 over the rail and its side 1.47 out, she 19 m off with her feet 2 m under the rail
  for (const across of [-0.8, 0, 0.8])
    it(`from beside the train, at ${across} m across the roof: her teeth are in it, and nothing of her is through it`, () => {
      const f = new QueenFoe();
      f.setSunk(0);
      run(f, 2);
      f.wall = 19 - 1.47;
      const roof = 6.07;
      f.strikeAt(new THREE.Vector3(0, roof, 19 + across), v.set(0, 0, 0), 0);
      f.attack({ ...BITE });
      run(f, 1.5 + 0.12);
      expect(f.bites).toBe(1);
      let deep = 0;
      let low = Infinity;
      for (const p of skin(f)) {
        if (p.z < f.wall) continue;
        if (p.z > 19 + 1.47) continue;
        low = Math.min(low, p.y - roof);
        // inside the car: how far in from the nearer of its roof and its side
        if (p.y < roof && p.y > roof - 3) deep = Math.max(deep, Math.min(roof - p.y, p.z - f.wall));
      }
      expect(low).toBeLessThan(0.05);
      expect(deep).toBeLessThan(0.45);
      f.dispose();
    });

  it('down the roofs in the tunnel: her chin rides on the roof, and she fits under the rock', () => {
    const f = new QueenFoe();
    f.bore(true);
    f.p.end = 30;
    f.strikeAt(new THREE.Vector3(0, 4.07, 0), v.set(0, 4.07, -12), 0);
    f.root.position.set(0, 4.07, 0);
    f.attack({ ...BITE });
    let top = 0;
    let jaw = 0;
    let throat = 0;
    const at = f.body.mesh.geometry.attributes;
    const bone = (i: number): number => (at.skinWeight!.getX(i) >= 0.5 ? at.skinIndex!.getX(i) : at.skinIndex!.getY(i));
    for (const t of [0.5, 0.6, 0.38, 0.3]) {
      run(f, t);
      // (her head: the neck behind it lies round the car)
      skin(f).forEach((p, i) => {
        if (p.z < -QUEEN_SIZE.mouth * QUEEN_SIZE.bore) return;
        top = Math.max(top, p.y);
        if (bone(i) === f.body.spine.length) jaw = Math.max(jaw, 4.07 - p.y);
        else throat = Math.max(throat, 4.07 - p.y);
      });
    }
    expect(f.bites).toBe(1);
    // (the bore is 8.6 over the rail)
    expect(top).toBeLessThan(8.5);
    expect(jaw).toBeLessThan(0.2);
    // her throat is a soft thing with her weight on it, and presses down over the roof behind her jaw
    expect(throat).toBeLessThan(0.7);
    f.dispose();
  });

  it('is under the ground, and not drawn, until she is called up', () => {
    const f = new QueenFoe();
    run(f, 1);
    expect(f.body.mesh.visible).toBe(false);
    f.setSunk(0);
    run(f, 1.6);
    expect(f.head(v).y).toBeGreaterThan(18);
    f.setSunk(1);
    run(f, 1.1);
    expect(f.body.mesh.visible).toBe(false);
    f.dispose();
  });
});

describe('the lens under the rock', () => {
  it('stands as far round as the timbers allow, wherever they are on the roof', () => {
    for (let x = -1.4; x <= BORE.cross; x += 0.1) {
      const a = boreRound(x);
      expect(x + Math.sin(a) * BORE.arm * 1.08).toBeLessThanOrEqual(BORE.elbow + 1e-6);
      // (the longer the arm the less far round it can go: her head is turned to make up for it, BORE.look)
      expect(a + BORE.look).toBeGreaterThan(1);
    }
  });
  it('sees her teeth come down in front of whoever stood still, and inside the mark', () => {
    const f = new QueenFoe();
    f.bore(true);
    f.strikeAt(new THREE.Vector3(0, 4.07, 0), v.set(0, 4.07, -12), 0);
    expect(f.mark.z).toBeLessThan(-0.8);
    expect(-f.mark.z).toBeLessThan(BITE.kind === 'aoe' ? BITE.radius : 0);
    f.dispose();
  });
});

describe('room for her in the tunnel', () => {
  const L = 1150;
  const tunnels = [{ s0: 532, s1: 1174 }];
  it('only well inside, and not with the way out near', () => {
    expect(boreRoom(tunnels, 500, L).in).toBe(false);
    expect(boreRoom(tunnels, 532 + BORE.into - 1, L).in).toBe(false);
    expect(boreRoom(tunnels, 700, L).in).toBe(true);
    expect(boreRoom(tunnels, 1149, L).in).toBe(false);
  });
  it('knows a tunnel that runs through the start of the line', () => {
    expect(boreRoom(tunnels, 10, L).left).toBeCloseTo(14);
  });
});

describe('her other moves in the open', () => {
  it('lands every one when its warning is up, and is on its way or done by the end of it', () => {
    for (const m of QUEEN_MOVES) {
      expect(actAt(m, 0.8, 2), m).toBe(0);
      if (m === 'sweep') expect(actAt(m, 2, 2)).toBeCloseTo(0.5);
      if (m === 'coil' || m === 'below') expect(actAt(m, 2, 2), m).toBeCloseTo(1);
    }
    expect(SWEEP / 2).toBeLessThan(0.5);
  });

  const deck = (move: 'sweep' | 'coil' | 'breath'): Attack => ({ kind: 'deck', move, windup: move === 'coil' ? 3.2 : 2.26, recover: 2.4, mult: 1, at: { x: 0, y: 0, z: 0 }, half: 6 });
  it('goes into the shape and out of it again without a jump, counts the blow once, and can be shot where she is', () => {
    for (const a of [deck('sweep'), deck('coil'), deck('breath'), { kind: 'spit', windup: 2, recover: 1, speed: 20, radius: 1.5, mult: 1 } as Attack]) {
      const f = new QueenFoe();
      f.bore(true);
      f.bore(false);
      f.setSunk(0);
      run(f, 3);
      expect(f.balls()).toBeNull();
      f.strikeAt(new THREE.Vector3(0, 5, 19), v.set(0, 0, 0), 0);
      f.attack(a);
      const name = a.kind === 'deck' ? a.move : a.kind;
      let shown = 0;
      const was = f.body.spine.map((b) => b.position.clone());
      for (let t = 0; t < 6.2; t += 1 / 60) {
        f.update(1 / 60);
        f.body.spine.forEach((b, i) => {
          // (where it is under the ground nobody sees it go)
          if (b.position.y > -2.5 || was[i]!.y > -2.5) expect(b.position.distanceTo(was[i]!) * 60, `${name} bone ${i} at ${t.toFixed(2)}`).toBeLessThan(90);
          was[i]!.copy(b.position);
        });
        if (t < a.windup && f.p.into > 0.95 && f.p.dip < 0.8) shown += 1 / 60;
        if (Math.abs(t - a.windup + 0.4) < 1 / 120) {
          const balls = f.balls()!;
          expect(balls.length).toBe(28);
          const at = new THREE.Vector3();
          expect(f.mass(at)).toBe(true);
          expect(Math.min(...balls.map((q) => q.at.distanceTo(at)))).toBeLessThan(0.1);
        }
      }
      // the outline of it is held for a second
      expect(shown, name).toBeGreaterThan(1);
      expect(f.struck.n).toBe(1);
      expect(f.p.move).toBeNull();
      expect(f.body.spine.every((b) => b.scale.x === 1)).toBe(true);
    }
  });
});
