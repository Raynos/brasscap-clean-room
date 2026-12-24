// Everybody who starts out under the ground, where it really lies: whoever stands on it gets to fight it.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { input } from '../../input';
import { hasBake, headlessWorld } from '../../world/headless.node';
import { arena } from '../arena.node';
import { DUNGEON_SPAWNS } from '../data/dungeon-spawns';
import { ENEMY_BY_ID } from '../data/enemies';
import { QUESTS } from '../data/quests';
import { SPAWNS } from '../data/spawns';
import { underRock } from './clear-ground';

describe.skipIf(!hasBake())('whoever sleeps in the ground', () => {
  it('is awake and out of it within 25 s of somebody standing there', async () => {
    await arena({ level: 20 }); // (the browser's stand-ins, before the world asks for them)
    const w = await headlessWorld();
    const a = await arena({ level: 20, physics: w.physics, heightAt: w.heightAt });
    const asleep = [...DUNGEON_SPAWNS, ...SPAWNS].filter((s) => ENEMY_BY_ID.get(s.def)?.brain === 'wyrm');
    expect(asleep.length).toBeGreaterThan(8);
    const never: string[] = [];
    const slow: string[] = [];
    const through: string[] = [];
    const v = new THREE.Vector3();
    const UP = new THREE.Vector3(0, 1, 0);
    for (const s of asleep) {
      a.clear();
      const y = s.y ?? w.heightAt(s.x, s.z);
      w.physics.ensureTerrain({ x: s.x, y, z: s.z });
      a.player.teleport(s.x, y + 0.3, s.z, 0);
      const m = a.foe(s.def, s.x, s.z);
      // (the arena drops a foe from six metres up, which is over the roof of a shaft)
      m.pos.set(s.x, y, s.z);
      m.home.copy(m.pos);
      m.setAggro(false);
      m.alerted = false;
      let up = -1;
      for (let i = 0; i < 25 && up < 0; i++) {
        a.run(1, () => {
          a.state.save.hp = a.state.maxHp;
          if (up < 0 && m.state !== 'idle' && !m.burrowed) up = i;
        });
      }
      const at = `${s.id} ${s.def} ${m.state} at ${m.pos.x.toFixed(1)},${m.pos.y.toFixed(1)},${m.pos.z.toFixed(1)}`;
      if (up < 0) never.push(at);
      else if (up > 11) slow.push(`${at}: ${up} s`);
      // and with its head under the roof
      const over = w.physics.raycast(v.set(m.pos.x, m.pos.y + 0.3, m.pos.z), UP, m.height);
      if (up >= 0 && over) through.push(`${at}: ${(over.dist + 0.3).toFixed(1)} m of room for ${m.height.toFixed(1)}`);
    }
    console.log(`${asleep.length} buried; only on any floor: ${slow.join('; ') || 'none'}`);
    expect(never).toEqual([]);
    expect(through).toEqual([]);
  }, 900_000);

  // The test above passed while quest 12 could not be finished: it asks for a beast that is up and has room over its
  // head, and there is all the room one likes in the rock. It climbed a gallery's wall from inside the rock, or came up on the upper side of its roof (a
  // mesh is hollow, no wall was met there), and lay four metres over the floor, where no tread and no shot reached it.
  it('is never in the rock while the drifter runs about, and is up again within 25 s of them standing at its place', async () => {
    await arena({ level: 20 });
    const w = await headlessWorld();
    const a = await arena({ level: 20, physics: w.physics, heightAt: w.heightAt });
    const ph = w.physics;
    const o = new THREE.Vector3();
    const to = new THREE.Vector3();
    const inRock: string[] = [];
    const lost: string[] = [];
    let tried = 0;
    const all = DUNGEON_SPAWNS.filter((x) => ENEMY_BY_ID.get(x.def)?.brain === 'wyrm' && !ENEMY_BY_ID.get(x.def)?.boss);
    // (and the one quest 12 stopped on, too tall for its gallery: a crawler has its place now)
    for (const s of [...all, { ...DUNGEON_SPAWNS.find((x) => x.id === 'deep_workings.winze_one.0')!, def: 'silverback_wyrm' }]) {
      const y = s.y!;
      ph.ensureTerrain({ x: s.x, y, z: s.z });
      if (!underRock(ph, s.x, y, s.z)) continue;
      // floors round it that it is seen from: where a fight goes
      const round: [number, number, number][] = [];
      for (let k = 0; k < 24; k++) {
        const [x, z] = [s.x + Math.sin(k * 2.4) * (3 + (k % 4) * 2), s.z + Math.cos(k * 2.4) * (3 + (k % 4) * 2)];
        const g = ph.groundY(x, y + 2.5, z, 6);
        if (g > -Infinity && !ph.rock.inside(x, g + 0.4, z) && ph.lineOfSight(o.set(s.x, y + 1.2, s.z), to.set(x, g + 1.2, z))) round.push([x, g, z]);
      }
      if (round.length < 2) continue;
      tried++;
      for (const turn of [0, 1]) {
        a.clear();
        a.player.teleport(s.x, y + 0.3, s.z, 0);
        const m = a.foe(s.def, s.x, s.z);
        m.pos.set(s.x, y, s.z);
        m.home.copy(m.pos);
        let bad = '';
        const each = () => {
          a.state.save.hp = a.state.maxHp;
          if (!bad && ph.rock.inside(m.pos.x, m.pos.y + 0.4, m.pos.z)) bad = `${s.id} ${m.state} at ${m.pos.toArray().map((v) => v.toFixed(1))}`;
        };
        for (let i = 0; i < 4; i++) {
          const [x, g, z] = round[(i * 5 + turn * 3) % round.length]!;
          a.player.teleport(x, g + 0.2, z, 0);
          a.run(6, each);
        }
        if (bad) inRock.push(bad);
        a.player.teleport(s.x, y + 0.3, s.z, 0);
        let up = false;
        for (let i = 0; i < 25 && !up; i++) a.run(1, () => (each(), (up ||= !m.burrowed && Math.abs(m.pos.y - a.player.pos.y) < 6)));
        if (!up) lost.push(`${s.id} ${m.state} at ${m.pos.toArray().map((v) => v.toFixed(1))}`);
      }
    }
    expect(tried).toBeGreaterThan(5);
    expect(inRock).toEqual([]);
    expect(lost).toEqual([]);
  }, 900_000);

  // Quest 6: with the drifter running along the bank by the gallows, a dust wyrm climbed the wall under the overhang from
  // inside the rock and lay on the ledge on top, eight metres over the street: one night, one bot of five got no further.
  it.each([60, 120])('stays off the ledge over the gallows while he runs along the bank, at %i frames a second', async (fps) => {
    await arena({ level: 9 });
    const w = await headlessWorld();
    const ph = w.physics;
    ph.ensureTerrain({ x: 183, y: 124, z: 272 }, 60);
    const a = await arena({ level: 9, physics: ph, heightAt: w.heightAt, fps });
    const beds = SPAWNS.filter((q) => q.id.startsWith('perdition.bench_wyrms'));
    let seed = 3;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const up: string[] = [];
    for (let k = 0; k < (fps > 60 ? 6 : 10); k++) {
      a.clear();
      a.player.teleport(190, 123.5, 279, 0);
      const ms = beds.map((s) => {
        const m = a.foe(s.def, s.x, s.z);
        m.pos.set(s.x, s.y!, s.z);
        m.home.copy(m.pos);
        m.setAggro(false);
        m.alerted = false;
        return m;
      });
      const out = new Set<number>();
      let to = [190, 270];
      let t = 9;
      a.run(40, () => {
        a.state.save.hp = a.state.maxHp;
        const p = a.player.pos;
        if ((t += 1 / fps) > 4 || Math.hypot(to[0]! - p.x, to[1]! - p.z) < 1) {
          t = 0;
          // (more often than not along the foot of the wall)
          to = [171 + rnd() * 27, rnd() < 0.65 ? 260 + rnd() * 7 : 267 + rnd() * 15];
        }
        a.g.cam.yaw = Math.atan2(to[0]! - p.x, to[1]! - p.z);
        input.inject.move(0, 1);
        if (p.y < 118) a.player.teleport(190, 123.5, 279, 0);
        ms.forEach((m, i) => {
          if (m.pos.y < 131 || out.has(i)) return;
          out.add(i);
          up.push(`fight ${k}: ${m.state} at ${m.pos.toArray().map((v) => v.toFixed(1))}`);
        });
      });
    }
    a.clear();
    expect(up).toEqual([]);
  }, 600_000);

  it('comes up by itself after a minute if a quest counts it, wherever it has got to', async () => {
    await arena({ level: 20 });
    const w = await headlessWorld();
    const a = await arena({ level: 20, physics: w.physics, heightAt: w.heightAt });
    const s = { ...DUNGEON_SPAWNS.find((x) => x.id === 'deep_workings.winze_one.0')!, def: 'silverback_wyrm' };
    const on = [{ id: 'mq12', current: 5 }];
    for (const counts of [true, false]) {
      a.clear();
      const b = await arena({ level: 20, physics: w.physics, heightAt: w.heightAt });
      b.g.rpg.quests = { revision: 1, past: () => false, list: (k: string) => (k === 'active' && counts ? on : []), def: () => QUESTS.find((q) => q.id === 'mq12') };
      w.physics.ensureTerrain({ x: s.x, y: s.y!, z: s.z });
      b.player.teleport(s.x - 1.5, s.y! + 0.2, s.z - 0.5, 0);
      b.mobs.addSpawns([s]);
      const keep = () => void (b.state.save.hp = b.state.maxHp);
      b.run(0.6, keep);
      const m = b.mobs.list.find((x) => x.def.id === s.def)!;
      // (where it lay in quest 12: on the upper side of the gallery's roof, asleep)
      const lie = () => (m.pos.set(359.5, 135.44, 467.2), m.setAggro(false), m.setState('idle'));
      lie();
      let at = -1;
      let t = 0;
      b.run(90, () => {
        keep();
        t += 1 / 60;
        if (t < 55) lie();
        if (at < 0 && !m.burrowed) at = t;
      });
      if (counts) expect(at).toBeGreaterThan(55);
      if (counts) expect(at).toBeLessThan(90);
      else expect(at).toBe(-1);
      b.clear();
    }
  }, 300_000);
});
