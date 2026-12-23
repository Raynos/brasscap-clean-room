import * as THREE from 'three';
import type { Game } from '../../game/game';
import type { Vehicle } from '../../game/train';
import { buildBoxcar } from './rolling';
import { roadPanels } from './railway-car';
import type { RailwaySiding } from './railway-siding';

export const ROAD_CAR = 5;
const trainQuests = ['mq01', 'mq08', 'mq12', 'mq13'];
const cameraMatrix = new THREE.Matrix4();
const view = new THREE.Frustum();
const bounds = new THREE.Sphere();

/** The train slows through the Halt without reaching zero. Only change
 * cars during that pass and outside the lens, once per circuit. */
export class CarExchange {
  stage = -1;
  private exchanged = false;
  private readonly plain;
  private readonly home;

  constructor(private readonly car: Vehicle, siding: RailwaySiding) {
    this.plain = { geometry: car.model.mesh.geometry, running: car.model.running };
    const f = siding.frame;
    this.home = new THREE.Vector3(f.x, f.y, f.z);
  }

  update(g: Game, stage: number): boolean {
    const near = this.home.distanceToSquared(this.car.pos) < 18 ** 2;
    if (!near) this.exchanged = false;
    if (stage < 0 && this.stage < 0) return false;
    const pay = (g.extras as { payroll?: { busy: boolean } } | undefined)?.payroll?.busy;
    const log = g.rpg.quests;
    const busy = pay || g.train.scripted || g.story.opening.on
      || trainQuests.some(id => log.stateOf(id) === 'active')
      || g.trainFight.crew.some(slot => slot.mob && !slot.mob.dead)
      || !(log.stateOf('mq08') === 'done' || g.state.getFlag('train_owned')
        || g.state.getFlag('script:train:player_owned') || g.state.getFlag('script:train:bess_down'));

    if (stage < 0 || busy) {
      if (this.stage < 0) return false;
      this.switchTo(-1);
      this.exchanged = true;
      return true;
    }
    if (!near || this.exchanged || g.train.speed > 8.5 || g.train.riding) return false;
    const d = g.player.pos.distanceToSquared(this.home);
    const wanted = d > 150 ** 2 ? stage : -1;
    if (this.stage === wanted || d < 10 ** 2) return false;
    const cam = g.gfx.camera;
    view.setFromProjectionMatrix(cameraMatrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    if (view.intersectsSphere(bounds.set(this.home, 10)) || view.intersectsSphere(bounds.set(this.car.pos, 8))) return false;
    this.switchTo(wanted);
    this.exchanged = true;
    return true;
  }

  private switchTo(stage: number) {
    const m = this.car.model;
    if (this.stage >= 0) m.mesh.geometry.dispose();
    this.stage = stage;
    if (stage < 0) {
      m.mesh.geometry = this.plain.geometry;
      m.running = this.plain.running;
    } else {
      const skin = buildBoxcar(stage < 2 ? 0x674737 : 0x244434, 2, roadPanels(stage));
      m.mesh.geometry = skin.mesh.geometry;
      m.running = (...args) => {
        skin.brakeWheel!.rotation.y = m.brakeWheel!.rotation.y;
        skin.running(...args);
      };
    }
  }
}
