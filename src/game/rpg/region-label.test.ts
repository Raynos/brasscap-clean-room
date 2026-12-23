import { afterEach, expect, it } from 'vitest';
import { bus } from '../../core/events';
import { loadHeightField } from '../../world/heightfield.node';
import { shaft } from '../../world/mines';
import { POIS } from '../../world/pois';
import { LIFTS } from '../ride-solids';
import { liftSpeed } from '../rides';
import { REGION_NAMES, RegionMap } from './logic';
import { inWorkings, RegionLabel } from './region-label';
import { Rpg } from './rpg';

afterEach(() => bus.clear());

/** Run the same quarter-second region check as play, without a renderer. */
function journey() {
  const terrain = loadHeightField() ?? { heightAt: (_x: number, z: number) => z < 170 || z > 400 ? 250 : 19 };
  const regions = RegionMap.fromPois(POIS, undefined, (x, z) => terrain.heightAt(x, z));
  const pos = { x: 228, y: 250, z: 84 };
  const labels: string[] = [], visits: string[] = [], cards: string[] = [];
  const lift = { riding: false, aboard: () => false };
  const game = {
    terrain, player: { pos, grounded: true }, train: { riding: false }, rides: { lifts: [lift] },
    story: { director: { scene: false }, opening: { on: false } }, mobs: { inCombat: 0 },
    state: { level: 10, getFlag: () => false, setFlag() {} },
    hud: {
      hidden: false,
      hideRegion(hidden: boolean) { this.hidden = hidden; },
      dropBanners() {},
      setRegion(name: string) { if (labels.at(-1) !== name) labels.push(name); },
    },
  };
  const rpg = Object.assign(Object.create(Rpg.prototype), {
    game, regions, region: '', pendingRegion: '', regionLabel: new RegionLabel(), hidingPlaces: false,
    quests: { objectiveIndex: () => 1, stateOf: () => 'active' },
  });
  bus.on('region:entered', e => visits.push(e.regionId));
  bus.on('banner', e => cards.push(e.title));
  const tick = (n = 1) => {
    for (let i = 0; i < n; i++) {
      rpg.checkRegion(.25);
      rpg.syncPlaceVisibility();
    }
  };
  tick();
  return { game, pos, regions, tick, lift, labels, visits, cards };
}

it('holds Brasscap all the way down the Long Drop, including a wait in the stopped cage', () => {
  const { game, pos, regions, tick, lift, labels, visits, cards } = journey();
  const d = LIFTS.find(l => l.id === 'long_drop')!;
  const [bottom, top] = d.stops;
  Object.assign(pos, { x: d.x, z: d.z, y: top });
  lift.riding = true;
  const passed = new Set<string>();
  while (pos.y > bottom) {
    const speed = liftSpeed(pos.y - bottom, top - pos.y, d.speed);
    pos.y = Math.max(bottom, pos.y - speed * .25);
    passed.add(regions.at(pos));
    // Daylight takes the camera, then gives it back while the lift is moving.
    game.story.director.scene = pos.y > 180;
    tick();
    expect(game.hud.hidden).toBe(game.story.director.scene);
    expect(labels.at(-1)).toBe('Brasscap');
  }
  // This descent really crosses other regions, including one in the rock.
  expect(passed.has('consolidated')).toBe(true);
  expect(passed.has('perdition')).toBe(true);
  tick(20);
  expect(visits).toEqual(['brasscap']);
  expect(labels).toEqual(['Brasscap']);
  // At the bottom a ray can hit the fixed landing through the parked
  // floor. The boots are still inside until they clear the cage.
  lift.riding = false;
  lift.aboard = () => true;
  tick(12);
  expect(labels).toEqual(['Brasscap']);
  lift.aboard = () => false;
  pos.z += 2.5;
  tick(8); // first sight, then 1.75 s
  expect(visits).toEqual(['brasscap', 'sorrow']);
  expect(cards).toEqual(['Brasscap']);
  expect(labels).toEqual(['Brasscap']);
  tick();
  expect(labels).toEqual(['Brasscap', 'The Sorrow']);
  expect(cards).toEqual(labels);
});

it('does not count a jump between cars or a step off and back as a stay', () => {
  const { pos, tick, game, labels } = journey();
  game.train.riding = true;
  Object.assign(pos, { x: 196, y: 123, z: 278 });
  tick(20);
  game.train.riding = false;
  game.player.grounded = false;
  tick(12);
  game.player.grounded = true;
  tick(6);
  game.train.riding = true;
  tick();
  game.train.riding = false;
  tick(8);
  expect(labels).toEqual(['Brasscap']);
  tick();
  expect(labels).toEqual(['Brasscap', 'Perdition']);
});

it('drops an incompatible name on stepping out of a shaft, in both directions', () => {
  const { pos, tick, lift, labels, regions } = journey();
  const s = shaft('hollis_cage');
  Object.assign(pos, { x: s.x, z: s.z, y: s.stops[2] });
  tick(10);
  lift.riding = true;
  pos.y = s.stops[1]!;
  tick(15);
  expect(labels.at(-1)).toBe('The High Rim');
  pos.z += 2;
  lift.riding = false;
  // The unfiltered anchor for the 160 station is a surface name.
  expect(regions.at(pos)).toBe('high_rim');
  tick(8);
  expect(labels.at(-1)).toBe('');
  tick();
  expect(labels.at(-1)).toBe(REGION_NAMES.deep_workings);
  lift.riding = true;
  pos.y = s.stops[2]!;
  tick(15);
  lift.riding = false;
  tick(8);
  expect(labels.at(-1)).toBe('');
  tick();
  expect(labels.at(-1)).toBe('The High Rim');
});

it('distinguishes a mine gallery, an open shaft, the mesa and the covered coach road', () => {
  expect(inWorkings({ x: 240, y: 60, z: 98 }, 250)).toBe(true);
  expect(inWorkings({ x: 240, y: 250, z: 98 }, 250)).toBe(false);
  expect(inWorkings({ x: 186, y: 120, z: 96 }, 60)).toBe(true);
  expect(inWorkings({ x: 210, y: 127, z: 232 }, 250)).toBe(false);
});
