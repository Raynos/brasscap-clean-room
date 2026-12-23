// The body's draw (body-draw.ts): the draw test's own checks, on the body the game uses.
import { Quaternion, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { HumanAnim } from '../chars/humanAnim';
import { B, buildHumanoid } from '../chars/humanoid';
import { lookFor } from '../chars/looks';
import { buildWeapon } from '../chars/weapons';
import { arena, type Arena } from './arena.node';
import { BodyDraw } from './body-draw';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const P = () => new Vector3();

describe('one body, standing', () => {
  for (const seed of [0, 30, 77]) for (const cls of ['revolvers', 'lever'] as const) {
    it(`${cls}, seed ${seed}: one gun, worn until the hand has it, boots planted, nothing jumps`, () => {
      const man = () => {
        const h = buildHumanoid(lookFor('drifter'), 1);
        h.root.position.set(2, 3, -5);
        h.root.rotation.y = 0.72;
        const a = new HumanAnim(h);
        a.seed = seed;
        const gun = buildWeapon(cls);
        a.weapon = gun;
        a.carry = cls === 'lever' ? 'rifle' : 'pistol';
        a.aim = 1;
        return { h, a, gun };
      };
      const { h, a, gun } = man();
      // (he shifts his weight as he stands, up to 33 mm of boot in this time: a twin who does not draw says how much of it is that)
      const twin = man();
      for (let i = 0; i < 90; i++) twin.a.update(1 / 60);
      const d = new BodyDraw(h, a);
      for (let i = 0; i < 90; i++) a.update(1 / 60);
      const worn = cls === 'lever' ? h.sockets.back : h.sockets.hip;
      const hand = h.sockets.handR;
      const feet = (of: typeof h) => [B.footL, B.footR].map((i) => of.rig.bones[i]!.getWorldPosition(P()));
      let slip = 0;
      d.draw(gun);
      let last = P();
      let swap = -1;
      for (let k = 0; k < 41 * 4; k++) {
        const was = gun.mesh.parent;
        a.update(1 / 240);
        h.root.updateMatrixWorld(true);
        const at = gun.mesh.getWorldPosition(P());
        if (was === worn && gun.mesh.parent === hand) {
          swap = d.frame;
          // the hand is on the grip as it takes it
          expect(at.distanceTo(last), 'the swap').toBeLessThan(0.02);
        } else if (k > 0) expect(at.distanceTo(last), `frame ${d.frame}`).toBeLessThan(0.04);
        last = at;
        twin.a.update(1 / 240);
        twin.h.root.updateMatrixWorld(true);
        const mark = feet(twin.h);
        feet(h).forEach((p, i) => (slip = Math.max(slip, p.distanceTo(mark[i]!))));
      }
      expect(slip, 'the draw moves no boot').toBeLessThan(0.0002);
      expect(swap).toBeGreaterThanOrEqual(8);
      expect(swap).toBeLessThan(8.6);
      // and home again
      let home = false;
      d.away(gun, () => (home = true));
      let seat = -1;
      last = P();
      for (let k = 0; k < 44 * 4 && !home; k++) {
        const was = gun.mesh.parent;
        a.update(1 / 240);
        h.root.updateMatrixWorld(true);
        const at = gun.mesh.getWorldPosition(P());
        if (was === hand && gun.mesh.parent === worn) {
          seat = d.t;
          expect(at.distanceTo(last), 'the seat').toBeLessThan(0.02);
        }
        last = at;
      }
      expect(seat).toBeGreaterThanOrEqual(71);
      expect(home).toBe(true);
    });
  }

  it('the revolver comes straight up the pouch', () => {
    const h = buildHumanoid(lookFor('drifter'), 1);
    const a = new HumanAnim(h);
    const d = new BodyDraw(h, a);
    const gun = buildWeapon('revolvers');
    for (let i = 0; i < 60; i++) a.update(1 / 60);
    for (let f = 8; f <= 15; f += 0.5) {
      d.at(gun, f);
      a.update(1 / 60);
      h.root.updateMatrixWorld(true);
      const l = h.sockets.hip.worldToLocal(gun.mesh.getWorldPosition(P()));
      expect(Math.hypot(l.x, l.y), `frame ${f}`).toBeLessThan(0.004);
      const q = h.sockets.hip.getWorldQuaternion(new Quaternion());
      expect(gun.mesh.getWorldQuaternion(new Quaternion()).angleTo(q)).toBeLessThan(0.02);
    }
  });
});

describe('in the game', () => {
  let a: Arena;
  beforeAll(async () => {
    a = await arena({ level: 20 });
  }, 900_000);

  it('one gun at a time, the maul never turns into it, and a blow does not wait for the holster', () => {
    const c = a.combat as Any;
    const give = (id: string) => (a.state.inv.has(id) || a.state.giveItem(id, 1), a.state.equip(id));
    give('rev_schofield');
    a.run(0.5);
    c.setStance('gun');
    a.run(0.05);
    const h = a.player.human;
    expect(c.held.cls).toBe('revolvers');
    expect(c.held.mesh.parent).toBe(h.sockets.hip);
    expect(c.blade).not.toBeNull();
    expect(c.blade.mesh.parent).not.toBe(h.sockets.handR);
    a.run(1);
    expect(c.held.mesh.parent).toBe(h.sockets.handR);
    expect(c.blade).toBeNull();
    c.setStance('melee');
    a.run(0.1);
    expect(c.bodyDraw.busy).toBe(true);
    a.tap('attack');
    a.run(0.05);
    expect(c.bodyDraw.busy).toBe(false);
    expect(c.held.mesh.parent).toBe(h.sockets.handR);
    expect(a.player.anim.weapon).toBe(c.held);
    expect(h.sockets.hip.children.length).toBe(0);
    a.run(1.5);
  });
});
