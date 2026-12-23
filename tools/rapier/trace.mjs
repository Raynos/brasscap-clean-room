// Record actual results, including signed zero, in a fixed byte order.
import { afterAll, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import R from '@dimforge/rapier3d-compat';

const trimmed = process.env.PHYSICS_BUILD === 'trimmed';
if (trimmed !== (R.init.length === 1)) throw Error('Physics build alias did not take effect');
if (trimmed) await R.init(readFileSync('vendor/rapier/rapier_wasm3d_bg.wasm'));
else await R.init();

const hash = createHash('sha256'), buffer = Buffer.allocUnsafe(65536);
let at = 0, bytes = 0;
function put(...values) {
  for (const v of values) {
    if (at === buffer.length) { hash.update(buffer); at = 0; }
    buffer.writeDoubleLE(v, at);
    at += 8;
    bytes += 8;
  }
}
function point(v) { put(v?.x ?? 0, v?.y ?? 0, v?.z ?? 0); }
function record(proto, key, log) {
  const call = proto[key];
  proto[key] = function (...args) {
    const out = call.apply(this, args);
    log(out, this, args);
    return out;
  };
}
for (const key of ['castRay', 'castRayAndGetNormal', 'castShape']) record(R.World.prototype, key, v => {
  put(key.length, v ? 1 : 0, v?.timeOfImpact ?? v?.time_of_impact ?? 0, v?.collider?.handle ?? 0);
  point(v?.normal);
  point(v?.normal1);
  point(v?.normal2);
  point(v?.witness1);
  point(v?.witness2);
});
record(R.KinematicCharacterController.prototype, 'computedMovement', point);
record(R.RigidBody.prototype, 'translation', point);
record(R.World.prototype, 'step', (_, world) => {
  put(world.colliders.len(), world.bodies.len());
  world.forEachRigidBody(b => {
    put(b.handle);
    b.translation(); // captured by the hook above
    point(b.linvel());
    point(b.angvel());
    const q = b.rotation();
    point(q);
    put(q.w);
  });
});
for (const key of ['setTranslation', 'setNextKinematicTranslation'])
  record(R.RigidBody.prototype, key, (_, body, args) => point(args[0]));

afterAll(() => {
  if (!bytes) throw Error('No physics results recorded');
  hash.update(buffer.subarray(0, at));
  const file = basename(expect.getState().testPath) + '.' + process.env.PHYSICS_BUILD;
  writeFileSync(join(process.env.PHYSICS_RESULTS, file), bytes + ' ' + hash.digest('hex') + '\n');
});
