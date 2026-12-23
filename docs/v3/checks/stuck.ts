// Can a player get out of here? The real drifter, set down at a spot, tries sixteen
// headings for some seconds each, walking and then with a jump twice a second.
//   node_modules/.bin/tsx docs/v3/checks/stuck.ts <x> <y> <z> [seconds]
// Prints where each heading ends, and how many of them get more than 4 m away.
import './stub.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const S = (p: string): Promise<Any> => import(new URL('../../../src/' + p, import.meta.url).href);
const [X, Y, Z, SECS] = [...process.argv.slice(2).map(Number), 6];
const { RAPIER } = await S('physics/physics.ts');
const { hasBake, headlessWorld } = await S('world/headless.node.ts');
if (!hasBake()) throw new Error('no bake: npm run bake first');
await RAPIER.init();
const w = await headlessWorld();
const { footRunner } = await S('game/footrunner.node.ts');
const { input } = await S('game/../input.ts').catch(() => S('input/index.ts'));
const body = footRunner(w.physics);
w.physics.ensureTerrain({ x: X, y: Y, z: Z });
for (const jump of [false, true]) {
  let out = 0;
  for (let k = 0; k < 16; k++) {
    const yaw = (k / 16) * Math.PI * 2;
    body.place(X, Y, Z, yaw);
    const from = body.pos.clone();
    let air = 0;
    for (let f = 0; f < SECS * 60; f++) {
      if (jump && f % 30 === 0) input.inject.tap('jump');
      w.physics.ensureTerrain(body.pos);
      body.frame(1 / 60, yaw, true);
      if (!body.player.grounded) air++;
    }
    const d = Math.hypot(body.pos.x - from.x, body.pos.z - from.z);
    if (d > 4) out++;
    console.log(`${jump ? 'jumping' : 'running'} ${Math.round((yaw * 180) / Math.PI)} deg: ${d.toFixed(1)} m, ends ${[body.pos.x, body.pos.y, body.pos.z].map((v: number) => v.toFixed(1)).join(',')}, off the ground ${Math.round((100 * air) / (SECS * 60))}%`);
  }
  console.log(`${jump ? 'jumping' : 'running'}: ${out} of 16 headings get more than 4 m away`);
}
process.exit(0);
