// Same late save, fixed sunset and lens as the Narrows paint-over.
import { browserUrlAsync, connect, closeSession } from './cdp.mjs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const session = 'camp-' + process.pid;
process.env.AGENT_BROWSER_IDLE_TIMEOUT = '1800000';
process.env.AGENT_BROWSER_ARGS = '--mute-audio,--enable-unsafe-webgpu';
const p = await connect(await browserUrlAsync(session));
const source = (file) => readFileSync('tools/media/' + file + '.js', 'utf8');
const tag = process.argv[2] ?? 'camp';
mkdirSync('.shots', { recursive: true });
try {
  await p.viewport(402, 874, 3);
  await p.initScript('window.__MEDIA_OPTS={touch:true,virtualNow:true};' + source('init'));
  await p.open('http://127.0.0.1:5315/?media&opening=none&tier=phone&touch');
  await p.eval(source('runner') + '\n' + source('adapter') + '\n(()=>{' + source('shots') + '\nMEDIA.shots=MEDIA_SHOTS;})()');
  // The director resolves a legacy cine request on the next frame.
  // Submit the whole pose at once, before it reads that request.
  await p.eval(`MEDIA.A.applyHold = function() {
    if (!this._hold?.pos || !this.g) return
    const {pos,at,fov} = this._hold, V = this.THREE.Vector3
    this.g.cam.cine = {from:new V(...pos), at:new V(...at), fov, cut:true}
  }; true`);
  const status = await p.eval('MEDIA.start("golden/camp","p",{fast:true,real:3}); MEDIA.done', 240000);
  if (status !== 'done') throw Error(await p.eval('MEDIA.error'));
  console.log(await p.eval('[innerWidth,innerHeight,devicePixelRatio,MEDIA.A.g.gfx.tier.name]'));
  const shot = async (name) => writeFileSync('.shots/' + tag + '-' + name + '.jpg', await p.shot(402, 874, 0.75, 94));
  if (process.argv.includes('--inside')) await inside(p, shot);
  else {
    await shot('narrows');
    for (const [name, pos, at, park] of [
      ['narrows-far', [353, 26, 206], [387, 21, 191], [376, 18, 196]],
      ['bend', [257, 21, 246], [267, 19, 270], [261, 18, 254]],
      ['bend-far', [248, 25, 231], [265, 19, 269], [261, 18, 254]],
      ['rock', [130, 23, 355], [131, 20, 378], [133, 19, 364]],
      ['rock-far', [124, 27, 335], [131, 20, 378], [133, 19, 364]],
      ['path', [372.5, 19.8, 194], [379, 18.8, 192], [376, 18, 196]],
    ]) {
      await p.eval(
        `(async()=>{
      const [x,y,z]=${JSON.stringify(park)}, at=${JSON.stringify(at)}
      MEDIA.A.place(x,z,Math.atan2(at[0]-x,at[2]-z),y)
      MEDIA.cam({pos:${JSON.stringify(pos)},at,fov:55})
      await MEDIA.step(16)
      return true
    })()`,
        90000,
      );
      await shot(name);
    }
  }
} finally {
  p.close();
  await closeSession(session);
}

async function inside(p, shot) {
  // These are the three fires, stockade radii and gate bearings in camps.ts.
  // A saved shot is from the threshold, the fight or looking back out.
  const sites = [
    [
      'narrows',
      392,
      196,
      18,
      13.5,
      -Math.PI / 2,
      [
        ['crates', 397.2, 185.4],
        ['powder', 387.6, 184.6],
        ['tent', 382.4, 197.4],
        ['saddle rail', 402.4, 186.8],
      ],
    ],
    [
      'widows_bend',
      264,
      270,
      16.8,
      12.6,
      -0.72,
      [
        ['crates', 269.76, 261.01],
        ['coach', 275.8, 275.6],
        ['tent', 266.6, 259.8],
        ['still', 256.6, 262.6],
      ],
    ],
    [
      'gate_rock',
      128,
      378,
      18,
      13,
      -0.61,
      [
        ['crates', 136.2, 380],
        ['powder', 131, 369.4],
        ['tent', 119.2, 373.2],
        ['store', 145.5, 368.6],
      ],
    ],
  ];
  await p.eval('(' + installSurvey.toString() + ')()');

  for (const site of sites) {
    const info = await p.eval('insideCamp(' + JSON.stringify(site) + ')', 90000);
    console.log(JSON.stringify(info));
    await shot(site[0] + '-entry');
    for (const key of ['yard', 'cover', 'exit', 'flank']) {
      const visibility = await p.eval('MEDIA.A.clear(); takeCamp("' + key + '")', 90000);
      if (Array.isArray(visibility)) console.log(site[0], key, JSON.stringify(visibility));
      await shot(site[0] + '-' + key);
    }
  }
}

// Runs inside the capture page, using the same ground, static ray filters
// and player radius as the game. Guards are reset before each combat view.
async function installSurvey() {
  const { SPAWNS } = await import('/src/game/data/spawns.ts');
  const A = MEDIA.A,
    ph = A.g.physics,
    V = A.THREE.Vector3;
  A.god(true);
  A.marks(false);
  const { RAPIER, QUERY_WORLD_ONLY } = await import('/src/physics/physics.ts');
  const bodies = A.g.cam.bodies;
  const update = bodies.update.bind(bodies);
  let view;
  bodies.update = (dt, lens, a, b, how, keep) => {
    view = { how, lens: lens.toArray(), end: keep?.[0] ?? a.clone().lerp(b, 0.5).toArray() };
    return update(dt, lens, a, b, how, keep);
  };
  window.insideCamp = async ([name, x, z, y, r, a, kit]) => {
    const u = Math.cos(a),
      v = Math.sin(a);
    const pt = (side, h, dist) => new V(x + side * v + dist * u, y + h, z - side * u + dist * v);
    // Look back from the fire side so the stack's top and the ground
    // between it and the gate are both visible.
    const [cx, cz] = kit[0].slice(1);
    const face = { narrows: 0.3, widows_bend: -0.85, gate_rock: 1.9 - Math.PI }[name];
    const nearCover = new V(cx + Math.sin(face) * 5.6 + Math.cos(face) * 1.55, y + 2.35, cz + Math.cos(face) * 5.6 - Math.sin(face) * 1.55);
    const views = {
      entry: [pt(0, 2.2, r + 7.6), pt(0, 1.45, r - 4), pt(0, 0, r + (name === 'widows_bend' ? 1.85 : 4.4))],
      cover: [nearCover, new V(cx, y + 0.9, cz).lerp(nearCover, 0.29), pt(0, 0, r - 5)],
      yard: [pt(0, 2.1, r - 0.7), pt(0, 1.1, 0), pt(0, 0, r - 3.5)],
      exit: [pt(0, 2.05, 1.6), pt(0, 1.3, r), pt(0.4, 0, 4.5)],
      flank: [pt(-7.5, 2.35, 3.2), pt(5, 1.1, 3.9), pt(-4.6, 0, 3.3)],
    };
    const guards = SPAWNS.filter((s) => s.camp === 'sorrow.' + name);
    A.clear();
    window.takeCamp = async (key) => {
      const [eye, at, mark] = views[key];
      A.place(mark.x, mark.z, Math.atan2(at.x - mark.x, at.z - mark.z), y);
      MEDIA.cam({ pos: eye.toArray(), at: at.toArray(), fov: 70 });
      // Hold the measured lens after the director has settled the rig.
      // A vista or a passing train can otherwise take the first frames.
      A.g.titleCam = (_, camera) => {
        camera.position.copy(eye);
        camera.lookAt(at);
        camera.fov = 70;
        camera.updateProjectionMatrix();
        return at;
      };
      await MEDIA.step(key === 'exit' || key === 'entry' ? 36 : 15);
      if (key === 'yard' || key === 'flank') {
        for (const s of guards) A.spawn(s.def, s.x, s.z, { y: s.y, yaw: s.yaw });
        await MEDIA.step(9);
        if (A.g.gfx.camera.position.distanceTo(eye) > 0.01) throw Error('combat camera moved');
        return [
          view,
          ...A.g.mobs.list.map((mob) => {
            const p = mob.wpos;
            const f = bodies.faded.get(mob.body.root);
            return [mob.def.id, p.toArray(), p.distanceTo(eye), f?.alpha ?? 1, mob.body.materials.map((m) => m.uniforms?.uOpacity?.value)];
          }),
        ];
      }
      if (A.g.gfx.camera.position.distanceTo(eye) > 0.01) throw Error('camp camera moved');
      return true;
    };
    await takeCamp('entry');
    const floor = (px, pz) => ph.groundY(px, y + 0.4, pz, 3);
    const from = guards.map((s) => new V(s.x, floor(s.x, s.z) + 1.45, s.z));
    const blocked = (to) => from.filter((f) => !ph.lineOfSight(f, to)).length;
    const lanes = [],
      barriers = new Map();
    const centre = (c) => {
      const o = c.translation();
      return [o.x, o.y, o.z].map((n) => n.toFixed(2)).join(',');
    };
    const capsule = new RAPIER.Capsule(0.56, 0.3);
    const upright = { x: 0, y: 0, z: 0, w: 1 };
    for (let j = -20; j <= 20; j++) {
      const side = j / 10,
        start = pt(side, 0, r + 2.1),
        dir = new V(-u, 0, -v);
      start.y += 0.91;
      const hit = ph.world.castShape(start, upright, dir, capsule, 0, 5, true, undefined, QUERY_WORLD_ONLY);
      if (!hit) lanes.push(side);
      else if (Math.abs(side) <= 1.3) {
        const k = centre(hit.collider);
        barriers.set(k, [barriers.get(k)?.[0] ?? side, side]);
      }
    }
    const cover = kit.map(([label, px, pz]) => {
      const dx = px - x,
        dz = pz - z,
        L = Math.hypot(dx, dz);
      // Count only hits on the intended piece. A point across the
      // stockade is not cover inside the yard, even if all four rays stop.
      const target = ph.raycast(new V(px, y + 2.7, pz), new V(0, -1, 0), 2.45, QUERY_WORLD_ONLY);
      if (!target) return [label, null];
      const targetId = target.collider.handle;
      const samples = [];
      for (const step of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05])
        for (let j = 3; j <= 15; j++) {
          const bx = px + ((dx * j) / 5 - dz * step) / L,
            bz = pz + ((dz * j) / 5 + dx * step) / L;
          if (Math.hypot(bx - x, bz - z) > r - 0.42) continue;
          const ground = floor(bx, bz);
          if (!Number.isFinite(ground) || Math.abs(y - ground) > 0.3) continue;
          const base = new V(bx, ground + 0.34, bz);
          if (ph.sphereCast(base, new V(0, 1, 0), 0.3, 1.08) < 1.07) continue;
          const to = base.setY(ground + 1.15);
          const hits = () =>
            from.filter((f) => {
              const dir = to.clone().sub(f);
              const dist = dir.length();
              return ph.raycast(f, dir.normalize(), dist, QUERY_WORLD_ONLY)?.collider.handle === targetId;
            }).length;
          const chest = hits();
          to.y = ground + 1.65;
          samples.push([+bx.toFixed(2), +bz.toFixed(2), chest, hits()]);
        }
      samples.sort((a, b) => b[2] - a[2] || b[3] - a[3]);
      return [label, samples[0], samples.length];
    });
    return {
      name,
      guards: guards.map((s) => s.def),
      gate: [lanes[0], lanes.at(-1), lanes.length],
      barriers: Array.from(barriers),
      entry: blocked(pt(0, 1.15, r - 3.5)),
      cover,
    };
  };
  return true;
}
