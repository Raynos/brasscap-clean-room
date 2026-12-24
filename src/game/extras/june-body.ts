// What June's horse is to the drifter's: a horse's length of something solid, laid along it. Of the rail's kind
// (physics.ts): the mare is stopped by it, a bullet, a ray and the camera's arm are not.
import { GROUPS_RAIL, RAPIER, type Physics } from '../../physics/physics';

const R = 0.4;
const HALF = 0.75;

export class HorseBody {
  private readonly rb: RAPIER.RigidBody;

  constructor(private readonly physics: Physics) {
    const w = physics.world;
    this.rb = w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -500, 0));
    const s = Math.SQRT1_2; // (a capsule stands up by itself: this one lies nose to tail)
    w.createCollider(RAPIER.ColliderDesc.capsule(HALF, R).setTranslation(0, 1.05, 0).setRotation({ x: s, y: 0, z: 0, w: s }).setCollisionGroups(GROUPS_RAIL), this.rb);
  }

  at(x: number, y: number, z: number, yaw: number): void {
    this.rb.setNextKinematicTranslation({ x, y, z });
    this.rb.setNextKinematicRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });
  }

  away(): void {
    this.rb.setNextKinematicTranslation({ x: 0, y: -500, z: 0 });
  }

  dispose(): void {
    this.physics.world.removeRigidBody(this.rb);
  }
}
