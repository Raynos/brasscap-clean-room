import * as THREE from 'three';
import { expect, it } from 'vitest';
import { buildBoxcar } from './rolling';
import { CarExchange, ROAD_CAR } from './railway-exchange';
import { CAR, CREW, deckFrame } from '../../game/trainfight';
import type { Vehicle } from '../../game/train';
import type { Game } from '../../game/game';
import type { RailwaySiding } from './railway-siding';

function scenario() {
  const model = buildBoxcar(0x8a6a30, 2);
  const car = { model, pos: new THREE.Vector3(5.8, 0, 0) } as Vehicle;
  const home = { frame: { x: 0, y: 0, z: 0 } } as RailwaySiding;
  const exchange = new CarExchange(car, home);
  const camera = new THREE.PerspectiveCamera(73, 402 / 874, 0.1, 520);
  const player = { pos: new THREE.Vector3(0, 0, 164) };
  const aim = (away: boolean) => {
    camera.position.copy(player.pos);
    camera.rotation.y = away ? Math.PI : 0;
    camera.updateMatrixWorld();
  };
  aim(true);
  const active = new Set<string>();
  const crew: { mob: { dead: boolean } }[] = [];
  const g = {
    train: { speed: 5.2, scripted: false }, player, gfx: { camera },
    extras: { payroll: { busy: false } }, story: { opening: { on: false } },
    trainFight: { crew }, rpg: { quests: { stateOf: (id: string) => active.has(id) ? 'active' : id === 'mq08' ? 'done' : 'none' } },
    state: { getFlag: () => undefined },
  };
  return { car, model, g, exchange, aim, active, update: (stage = 4) => exchange.update(g as unknown as Game, stage) };
}

it('takes the siding car away and brings it back on separate unseen slow passes', () => {
  const { car, model, g, exchange, aim, update } = scenario();
  const plain = model.mesh.geometry, boxes = model.boxes, decks = model.decks;
  const post = CREW.filter(x => x.car === ROAD_CAR);
  expect(ROAD_CAR).toBe(CAR.boxcar2);
  expect(post).toMatchObject([{ id: 'box2_gun', deck: 0, x: 0.2, z: -3.2, yaw: Math.PI }]);
  const frame = deckFrame(model, 0);
  expect(update(-1)).toBe(false);
  aim(false);
  expect(update()).toBe(false);
  aim(true);
  g.train.speed = 12.8;
  expect(update()).toBe(false);
  g.train.speed = 5.2;
  g.player.pos.z = 150;
  expect(update()).toBe(false);
  g.player.pos.z = 151;
  expect(update()).toBe(true);
  expect(exchange.stage).toBe(4);
  expect(model.mesh.geometry).not.toBe(plain);
  expect(model.length).toBe(10.6);
  expect(model.boxes).toBe(boxes);
  expect(model.decks).toBe(decks);
  expect(deckFrame(model, 0)).toEqual(frame);
  g.player.pos.z = 40;
  expect(update()).toBe(false);
  car.pos.z = 120;
  expect(update()).toBe(false);
  car.pos.z = 0;
  aim(false);
  expect(update()).toBe(false);
  aim(true);
  expect(update()).toBe(true);
  expect(exchange.stage).toBe(-1);
  expect(model.mesh.geometry).toBe(plain);
  expect(deckFrame(model, 0)).toEqual(frame);
});

it.each(['mq01', 'mq08', 'mq12', 'mq13', 'payroll', 'crew', 'opening'])('returns the plain roof before %s can use it', reason => {
  const { car, model, g, update, active, exchange } = scenario();
  const plain = model.mesh.geometry;
  expect(update(0)).toBe(true);
  car.pos.z = 200;
  if (reason === 'payroll') g.extras.payroll.busy = true;
  else if (reason === 'opening') g.story.opening.on = true;
  else if (reason === 'crew') g.trainFight.crew.push({ mob: { dead: false } });
  else active.add(reason);
  expect(update()).toBe(true);
  expect(exchange.stage).toBe(-1);
  expect(model.mesh.geometry).toBe(plain);
});
