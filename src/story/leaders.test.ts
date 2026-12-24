import { Group, PerspectiveCamera, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { bodyOf } from '../chars/folk/cast';
import { LEADERS } from '../chars/folk/leaders';
import { load, rider } from '../chars/folk/rider.node';
import { lookFor } from '../chars/looks';
import { B } from '../chars/skeleton';
import { getEnemy } from '../game/data/enemies';
import { HumanBody } from '../game/mobs/body';
import { Actor, Cast } from './actors';
import { bellGloves } from './props/bell-gloves';
import { portrait } from './props/portrait';

const roles = [
  ['boss_deacon', 'deacon', 'deacon_count', 'rope'],
  ['boss_ma_hobb', 'hobb', 'hobb_fuse', 'cigar'],
] as const;

// (they are painted from the first frame now: what was made for the old body's face threw on them, and the Deacon's count was never seen)
it.each(roles)('%s has a face of their own, and the old one’s paint is not put on it', async (_id, name) => {
  const h = await rider(name + '-h');
  expect(() => portrait(h)(0.5)).not.toThrow();
  h.dispose();
});

it('fits the bell gloves to the rope without cutting the fighter’s hands out of the shared file', async () => {
  const fighter = await rider('deacon-h');
  const actor = fighter.forStage({});
  const gloves = bellGloves();
  const before = fighter.cost('mid').tris;
  try {
    gloves.fit(actor);
    const after = actor.cost('mid').tris;
    expect(after).toBeLessThan(before);
    gloves.fit(actor);
    expect(actor.cost('mid').tris).toBe(after);
    expect(fighter.cost('mid').tris).toBe(before);
    for (const side of ['handL', 'handR'] as const) {
      expect(actor.sockets[side].children).toHaveLength(1);
      expect(fighter.sockets[side].children).toHaveLength(0);
    }
  } finally {
    gloves.dispose();
    actor.dispose();
    fighter.dispose();
  }
});

it.each(roles)('%s keeps the two grips and the moving prop through the cut', async (id, name, clip, prop) => {
  expect(LEADERS[id]).toBe(name);
  expect(bodyOf(name)).toBe(name + '-h');
  const h = await rider(name + '-h');
  // The nave and chair sets are authored at unit scale. Combat uses lookFor(id).height below.
  const a = new Actor({ ...lookFor(id), height: 1 }, 51, new Group());
  const p = new Vector3(), q = new Vector3();
  a.stage(clip, .36);
  a.dress(h);
  const before = a.anim.acting!.marks[prop]!.getWorldPosition(p);
  a.changeAtCut();
  try {
    expect(a.human).toBe(h);
    expect(a.anim.acting!.marks[prop]!.getWorldPosition(q).distanceTo(before)).toBeLessThan(.01);
    let gap = 0;
    for (let frame = 0; frame < 180; ++frame) {
      a.stage(clip, frame / 180);
      a.update(0);
      for (const hold of [a.anim['holdL'], a.anim['holdR']]) {
        const grip = hold!.grip!;
        gap = Math.max(gap, grip.marker.getWorldPosition(p).distanceTo(grip.handle.getWorldPosition(q)));
      }
      if (frame === 65 && name === 'hobb') {
        const { cigar, fuse } = a.anim.acting!.marks;
        expect(cigar!.localToWorld(p.set(0, .097, 0)).distanceTo(fuse!.getWorldPosition(q))).toBeLessThan(.001);
      }
    }
    expect(gap).toBeLessThan(.01);
  } finally {
    a.dispose();
  }
});

it.each(roles)('%s keeps the fight capsule, height and weapon when dressed', async (id, name, clip) => {
  const file = await load(name + '-h', '.near');
  expect(Object.values(file.info.pieces).reduce((n, piece) => n + piece.points, 0)).toBeLessThanOrEqual(45_000);
  const def = getEnemy(id)!;
  const body = new HumanBody(def, 51);
  const before = [body.height, body.radius, body.root.scale.y];
  const weapon = body.anim.weapon!.mesh;
  const source = await rider(name + '-h');
  const h = source.forStage({ look: lookFor(id), seed: 51 });
  source.dispose();
  h.who = name;
  body['own'] = h;
  const cast = new Cast(() => ({ camera: new PerspectiveCamera(), renderer: {}, tier: { name: 'phone' } }));
  const actor = cast.bring(name, { ...lookFor(id), height: 1, pack: undefined }, 51, new Group(), body.speaker());
  actor.stage(clip, .36);
  expect('forStage' in actor.human, 'the fighter already has the file').toBe(true);
  expect(actor.human.rig).not.toBe(h.rig);
  expect(actor.root.scale.y).toBe(1);
  if (name === 'hobb') {
    expect(h.rig.bones[B.scarf]!.scale.x).toBe(1);
    expect(actor.human.rig.bones[B.scarf]!.scale.x).toBeLessThan(.001);
  }
  cast.clear();
  body.change();
  try {
    expect([body.height, body.radius, body.root.scale.y]).toEqual(before);
    expect(weapon.parent).toBe(h.sockets.handR);
  } finally {
    body.dispose();
  }
});
