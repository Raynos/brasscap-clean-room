// The actual sets, actors and camera tracks, with an empty world behind them.
// Include everything visible in the set, even just outside the frustum.
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { buildHumanoid } from '../chars/humanoid';
import { load, rider } from '../chars/folk/rider.node';
import type { Folk } from '../chars/folk/folk';
import { lookFor } from '../chars/looks';
import type { Game } from '../game/game';
import { Actor, Cast } from './actors';
import { SceneDirector } from './director';
import { getScene } from './scenes';
import { makeSet } from './sets';
import './sets/rest';
import { stroke } from './sets/knock';
import { KNOCK, WAKES } from './sets/marks';
import type { Story } from './story';

const ids = ['deacon', 'bess', 'hobb', 'knock', 'scales', 'crowe', 'wakes', 'rises', 'falls'];
const noop = () => {};

function cost(scene: THREE.Scene) {
  let triangles = 0, draws = 0;
  scene.traverseVisible(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const g = m.geometry;
    const n = Math.min(g.drawRange.count, g.index?.count ?? g.attributes.position.count);
    const passes = [m.material].flat().reduce((sum, mat) => sum + (mat.transparent && mat.side === THREE.DoubleSide && !mat.forceSinglePass ? 2 : 1), 0);
    draws += passes;
    triangles += n / 3 * passes * (m instanceof THREE.InstancedMesh ? m.count : 1);
  });
  return { triangles, draws };
}

function rehearsal(id: string, landed = false, packed?: { lead: Folk; wen?: Folk; early: boolean }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  const vehicles = [0, 1, 2].map(() => ({ node: new THREE.Group(), pos: new THREE.Vector3(), yaw: 0 }));
  for (const car of vehicles) scene.add(car.node);
  const pl = new Actor(lookFor('miner'), 80, new THREE.Group());
  const player = { human: pl.human, anim: pl.anim, pos: new THREE.Vector3(8, 9, 10), yaw: 1.1, teleport: noop, placeUnchecked: vi.fn(), platformVel: new THREE.Vector3() };
  const cast = new Cast();
  const st = { cast, npcAt: noop } as unknown as Story;
  const rope = Object.assign(new THREE.Group(), { hang: () => rope.position.setScalar(0) });
  const train = { vehicles, s: 388, quiet: false, scripted: false };
  const cage = { node: vehicles[0]!.node, lamp: { intensity: 1.1 }, at: landed ? 1 : -1 };
  const cue = vi.fn();
  const boss = new Map([['deacon', 'boss_deacon'], ['hobb', 'boss_ma_hobb'], ['crowe', 'boss_crowe'], ['bess', 'boss_bess']]).get(id);
  const resume = vi.fn();
  const resumeAcolyte = vi.fn();
  const acolyte = { camp: 'mission.nave', def: { id: 'acolyte' }, body: { root: new THREE.Group() }, waitForEntrance: vi.fn(() => resumeAcolyte) };
  const foe = { def: { id: boss }, pos: new THREE.Vector3(), body: { root: new THREE.Group() }, waitForEntrance: vi.fn(() => resume) };
  const g = {
    train, player, terrain: { heightAt: () => 245 }, mobs: { list: id === 'deacon' ? [acolyte, foe] : boss ? [foe] : [] }, cam: {}, queen: {}, sound: { cue },
    rides: { bellRope: rope, winch: { turn: -0.37 }, lift: () => cage },
    state: { getFlag: () => 0 },
    gfx: { scene, camera, fx: { exposure: 1, vignette: 0.3, bloom: 0.5, desat: 0 }, heldEye: null },
  };
  const def = getScene(id)!;
  const set = makeSet(def, g as unknown as Game, st)!;
  let dead = false, moved = false, held = false, commits = 0, cuts = 0, releases = 0;
  let maxTris = 0, maxDraws = 0;
  const d = new SceneDirector({
    show(pose, cut) {
      if (cut) cuts++;
      camera.position.copy(pose.pos);
      camera.lookAt(pose.look);
      expect(pose.pos.distanceTo(pose.look)).toBeGreaterThan(0.05);
    },
    clear: () => true, release: () => releases++,
  }, {
    seen: () => commits > 0, dead: () => dead, hold: on => { held = on; },
    commit: () => { commits++; set.strike(); }, act: (event) => { if (id === 'knock') set.act(event); }, say: noop, yaw: () => 0,
    reins: () => moved, taken: () => set.reins(), place: set.place.bind(set), mark: set.mark.bind(set),
  });
  Object.assign(st, { director: d });
  return (how: string, at: number) => {
    expect(d.play(def)).toBe(true);
    set.begin();
    if (packed) {
      cast.get(id)!.dress(packed.lead);
      if (packed.early) {
        cast.get(id)!.changeAtCut();
        expect(cast.get(id)!.human).toBe(packed.lead);
      }
      if (packed.wen) cast.get('wen')!.become(packed.wen);
    }
    if (id === 'deacon') {
      expect(acolyte.body.root.visible).toBe(false);
      expect(acolyte.waitForEntrance).toHaveBeenCalledOnce();
      expect(resumeAcolyte).not.toHaveBeenCalled();
    }
    if (boss) {
      expect(foe.waitForEntrance).toHaveBeenCalledOnce();
      expect(foe.body.root.visible).toBe(false);
      expect(resume).not.toHaveBeenCalled();
    }
    for (let frame = 0; d.scene && frame <= def.length * 10 + 2; frame++) {
      // A streamed body can arrive while the lamp is held up at the wall.
      const pim = id === 'scales' && frame === 70 ? cast.get('pim') : undefined;
      const bail = pim?.anim.acting?.marks.lantern?.getWorldPosition(new THREE.Vector3());
      if (pim) pim.become(buildHumanoid(lookFor('pim'), 126, true));
      cast.update(0.1);
      set.tick(d.t, 0.1);
      if (packed && d.t > (id === 'deacon' ? 2.6 : 5) && d.t < 5.8) {
        const actor = cast.get(id)!;
        expect(actor.human).toBe(packed.lead);
        expect(actor.anim.acting?.name).toBe(id === 'deacon' ? 'deacon_count' : 'hobb_fuse');
      }
      if (pim) {
        const after = pim.anim.acting?.marks.lantern?.getWorldPosition(new THREE.Vector3());
        expect(after?.distanceTo(bail!)).toBeLessThan(0.001);
      }
      d.update(0.1, 402 / 874);
      if (d.waiting) {
        // Even a long frame stopped at the prompt cannot make the reply.
        const count = cue.mock.calls.length;
        set.tick(d.t, 0.35);
        d.update(0.35, 402 / 874);
        expect(cue).toHaveBeenCalledTimes(count);
        expect(d.waiting).toBe(true);
        d.tap();
      }
      if (how === 'watch') {
        // Allow for an entire packed person and their shadow, even
        // when this offline rehearsal has only the fallback body.
        const actor = cast.get('pim');
        if (actor?.root.visible) {
          actor.root.visible = false;
          const setOnly = cost(scene);
          actor.root.visible = true;
          const body = d.t < def.shots[2]!.t ? 45_000 : 15_000;
          expect(setOnly.triangles + body + 2_500).toBeLessThanOrEqual(60_000);
          expect(setOnly.draws + 4).toBeLessThanOrEqual(15);
        }
        const { triangles, draws } = cost(scene);
        maxTris = Math.max(maxTris, triangles);
        maxDraws = Math.max(maxDraws, draws);
      }
      if (d.t < at || !d.scene) continue;
      if (how === 'skip') {
        if (def.free) moved = true;
        else d.hold(true, 0.9);
      }
      if (how === 'die') dead = true;
      if (how === 'strike') d.strike();
    }
    dead = false;
    if (id === 'deacon') {
      expect(acolyte.body.root.visible).toBe(true);
      expect(resumeAcolyte).toHaveBeenCalledOnce();
    }
    if (boss) {
      expect(resume).toHaveBeenCalledOnce();
      expect(foe.body.root.visible).toBe(true);
    }
    expect(held).toBe(false);
    expect(commits).toBe(1);
    expect(releases).toBe(1);
    expect(d.play(def)).toBe(false);
    expect(d.last?.why).toBe(how === 'strike' ? 'yield' : how === 'die' ? 'dead' : how === 'skip' && !def.free ? 'skip' : 'end');
    expect(d.taken).toBe(!!def.free && how === 'skip');
    expect(g.gfx.heldEye).toBeNull();
    expect(g.gfx.fx.exposure).toBe(1);
    expect(player.human.root.visible).toBe(true);
    expect(rope.position.length()).toBe(0);
    expect(g.rides.winch.turn).toBe(-0.37);
    expect(cage.lamp.intensity).toBe(1.1);
    if (id === 'knock') {
      expect(player.placeUnchecked).not.toHaveBeenCalled();
      expect(player.human.root.position).toEqual(player.pos);
      expect(player.human.root.rotation.y).toBeCloseTo(player.yaw);
      if (how === 'watch') {
        expect(cue.mock.calls.map(([name, , vol]) => [name, vol])).toEqual(
          [0.7, 1].flatMap(vol => KNOCK.hits.map(() => ['knock_iron', vol])),
        );
      }
    }
    expect(player.anim.after).toBeNull();
    expect(train.quiet || train.scripted).toBe(false);
    expect(scene.children.length).toBe(vehicles.length);
    expect(cost(scene)).toEqual({ triangles: 0, draws: 0 });
    pl.dispose();
    if (how === 'watch') {
      expect(cuts).toBe(def.shots.length);
      const why = id + ' ' + maxTris + ' triangles, ' + maxDraws + ' draws';
      expect(maxTris, why).toBeLessThanOrEqual(60_000);
      expect(maxDraws, why).toBeLessThanOrEqual(15);
    }
  };
}

it.each(['deacon', 'hobb'].flatMap(id => [true, false].map(early => ({ id, early }))))(
  '$id fits the phone budget with the packed cast, ready on entry $early', async ({ id, early }) => {
    const lead = await rider(id + '-h');
    const { info, data } = await load(id + '-h', '.near');
    lead['build']({ ...lead.file, info: { ...lead.file.info, pieces: info.pieces }, data });
    lead['near'] = 'here';
    lead.pin = 'near';
    const camera = new THREE.PerspectiveCamera();
    camera.position.z = 6;
    lead.update(0, camera);
    expect(lead.level).toBe('near');
    const wen = id === 'hobb' ? await rider('wen-h') : undefined;
    wen?.update(0, camera);
    rehearsal(id, false, { lead, wen, early })('watch', Infinity);
  },
);

it('can answer after the cage has landed without pulling a restored player into the shaft', () => {
  rehearsal('knock', true)('watch', Infinity);
});

it('answers the five blows heard again under the glove, lifting the fist between blows', () => {
  KNOCK.hits.forEach((hit, i) => {
    expect(WAKES.knocks[i]! - WAKES.knocks[0]).toBeCloseTo(hit);
    expect(stroke(hit)).toBe(1);
    expect(stroke(hit + 0.26)).toBe(0);
  });
});

describe.each(ids)('%s', id => {
  const def = getScene(id)!;
  it('has a full second for every shot and stays inside the phone budget', () => {
    def.shots.forEach((s, i) => expect((def.shots[i + 1]?.t ?? def.length) - s.t).toBeGreaterThanOrEqual(1));
    rehearsal(id)('watch', Infinity);
  });
  it.each([0.1, def.length * 0.5, def.length - 1])('leaves no trace after giving up the lens at %s', t => rehearsal(id)('skip', t));
  it('is over after death and revival', () => rehearsal(id)('die', def.length * 0.4));
  if (def.yields) it('yields to a blow', () => rehearsal(id)('strike', 0.9));
});
