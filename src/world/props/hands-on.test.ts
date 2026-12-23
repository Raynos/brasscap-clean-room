import { existsSync, readFileSync } from 'node:fs';
import { Group, Quaternion, Texture, Vector3, type Object3D } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { unpack } from '../../chars/folk/file';
import { HumanAnim } from '../../chars/humanAnim';
import { SCRIPT_SPOTS, npcSpot } from '../../game/rpg/logic';
import type { NpcDef } from '../../game/defs';
import { POIS } from '../pois';
import { BELL_ROPE, SAM_WINCH, WINCH } from './hands-on';
import { BellRope, WinchDrum } from './held';
import { shapeOf } from './packs';
import { loadPacksFromDisk } from './packs.node';

beforeAll(loadPacksFromDisk);

async function actor(file: string) {
  const { Folk } = await import('../../chars/folk/folk');
  const f = readFileSync(`public/people/${file}.bin`);
  const h = new Folk({ ...(await unpack(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength))), base: '', astc: false, color: new Texture(), detail: new Texture(), locks: new Texture() });
  h.pin = 'mid';
  return h;
}

const at = (o: Object3D) => o.getWorldPosition(new Vector3());
const along = (o: Object3D) => new Vector3(0, 1, 0).applyQuaternion(o.getWorldQuaternion(new Quaternion()));

/** The corners of a piece near a line through `p` along `axis`: how far along it, and how far out. */
function round(piece: string, p: Vector3, axis: 'x' | 'y', reach: number): { t: number; r: number }[] {
  const pos = shapeOf(piece, 0)!.getAttribute('position');
  const out: { t: number; r: number }[] = [];
  const v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).sub(p);
    const t = v[axis];
    v[axis] = 0;
    if (Math.abs(t) < reach && v.length() < 0.12) out.push({ t, r: v.length() });
  }
  return out;
}

describe('the winch in the Mother Lode', () => {
  it('stands where the quest puts Sam, turned as Sam is', () => {
    const s = SCRIPT_SPOTS.sam_winch!;
    const spot = npcSpot({ id: 'sam', poi: 'brasscap_halt' } as NpcDef, 'sam_winch', (id) => POIS.find((p) => p.id === id), ['sam'])!;
    expect(s.poi).toBe('mother_lode');
    expect([spot.x, spot.y, spot.z, spot.yaw]).toEqual([SAM_WINCH.x, SAM_WINCH.y, SAM_WINCH.z, SAM_WINCH.yaw]);
  });

  it('has its bar in both of Sam’s hands, all the way through the clip', { timeout: 120000 }, async () => {
    const file = existsSync('public/people/sam-h.bin') ? 'sam-h' : 'drifter-h';
    const h = await actor(file);
    const a = new HumanAnim(h);
    const stage = new Group();
    const drum = new WinchDrum();
    stage.add(h.root);
    h.root.position.set(SAM_WINCH.x, SAM_WINCH.y, SAM_WINCH.z);
    h.root.rotation.y = SAM_WINCH.yaw;
    a.loose = 1;
    a.play('sam_winch');
    let worst = 0;
    let seen = 0;
    let askew = 0;
    for (let i = 0; i <= 12 * 10; i++) {
      a.update(i ? 0.1 : 0);
      const marks = a.acting?.marks;
      if (!marks) break;
      seen++;
      drum.turn = marks.winch!.rotation.x;
      stage.updateMatrixWorld(true);
      drum.updateMatrixWorld(true);
      for (const [mark, grip] of [[marks.right!, drum.gripR], [marks.left!, drum.gripL]] as const) {
        worst = Math.max(worst, at(mark).distanceTo(at(grip)));
        askew = Math.max(askew, along(mark).angleTo(along(grip)));
      }
    }
    expect(seen).toBeGreaterThan(80); // (the clip played, and was compared)
    expect(worst).toBeLessThan(0.004);
    expect(askew).toBeLessThan(0.01);
  });

  it('is a bar a hand closes on, with nothing else in the way', () => {
    for (const s of [-1, 1]) {
      const near = round('winch_drum', new Vector3(-WINCH.hold + s * WINCH.hand, WINCH.bar.y, WINCH.bar.z), 'x', 0.05);
      for (const c of near) expect(c.r).toBeLessThan(0.024);
    }
    const bar = round('winch_drum', new Vector3(-WINCH.hold, WINCH.bar.y, WINCH.bar.z), 'x', 0.26);
    expect(Math.min(...bar.map((c) => c.t))).toBeLessThan(-0.2);
    expect(Math.max(...bar.map((c) => c.t))).toBeGreaterThan(0.1);
  });
});

describe('the rope of the mission’s bell', () => {
  it('is in both hands when its middle is put on the clip’s mark', { timeout: 120000 }, async () => {
    const h = await actor('larkin-h');
    const a = new HumanAnim(h);
    const rope = new BellRope();
    const home = rope.position.clone();
    // whoever pulls it stands with the rope before them
    h.root.position.set(home.x, home.y - BELL_ROPE.rest, home.z - 0.355);
    a.loose = 1;
    a.play('deacon_count');
    let worst = 0;
    let seen = 0;
    for (let i = 0; i <= 60; i++) {
      a.update(i ? 0.1 : 0);
      const marks = a.acting?.marks;
      if (!marks) break;
      seen++;
      h.root.updateMatrixWorld(true);
      rope.position.copy(at(marks.rope!));
      rope.see(rope.position, 1);
      rope.updateMatrixWorld(true);
      worst = Math.max(worst, at(marks.upper!).distanceTo(at(rope.gripL)), at(marks.lower!).distanceTo(at(rope.gripR)));
    }
    expect(seen).toBeGreaterThan(20);
    expect(worst).toBeLessThan(0.005);
    rope.hang();
    expect(rope.position.distanceTo(home)).toBe(0);
  });

  it('has no knot in either hand, and one just over each', () => {
    for (const s of [-1, 1]) {
      const near = round('bell_rope', new Vector3(0, s * BELL_ROPE.hand, 0), 'y', 0.12);
      expect(near.length).toBeGreaterThan(20);
      for (const c of near) if (Math.abs(c.t) < 0.035) expect(c.r).toBeLessThan(0.03);
      expect(near.some((c) => c.r > 0.035 && c.t > 0.06 && c.t < 0.12)).toBe(true);
    }
  });
});
