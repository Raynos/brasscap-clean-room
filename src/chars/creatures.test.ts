import * as T from 'three';
import { it, expect } from 'vitest';
import { buildCreature, Wyrm } from './creatures';
import { Vulture } from './creaturesVulture';
import { Cougar } from './creaturesCougar';
import { Coyote } from './creaturesCoyote';
const kinds: [string, string, number, number, number][] = [
  ['coyote', 'ghost_coyote', 0.67, 0.62 * 0.42, 6000],
  ['canyon_wyrm', 'river_wyrm', 3.4 * 0.82, 0.34 * 1.25, 9000],
  ['deep_crawler', 'queensguard_crawler', 1.05 * 0.75, 1.05 * 0.55, 6000],
  ['cave_bat', 'ghost_bat', 0.4, 0.4, 6000],
  ['vulture', 'bone_picker', 0.7, 0.6, 6000],
  ['rattler', 'diamondback_king', 0.45, 0.4, 6000],
  ['scorpion', 'emperor_scorpion', 0.9 * 0.75, 0.9 * 0.55, 6000],
  ['cougar', 'painted_cougar', 0.77, 0.95 * 0.42, 6000],
];
for (const [id, rare, height, radius, cap] of kinds)
  it(id + ' keeps its hurt volume, three levels and a distinct rare outline', () => {
    const totals = [];
    for (const name of [id, rare]) {
      const c = buildCreature(name)!;
      expect(c.height).toBeCloseTo(height, 5);
      expect(c.radius).toBeCloseTo(radius, 5);
      const lod = c.root.children.find((o) => o instanceof T.LOD) as T.LOD;
      expect(lod.levels).toHaveLength(3);
      let bytes = c.rig.skeleton.boneMatrices!.byteLength;
      const camera = new T.PerspectiveCamera();
      for (const [i, entry] of lod.levels.entries()) {
        camera.position.z = entry.distance + 0.5;
        camera.updateMatrixWorld();
        lod.update(camera);
        const mesh = entry.object as T.SkinnedMesh;
        expect(mesh.visible).toBe(true);
        expect(lod.children.filter((o) => o.visible)).toHaveLength(1);
        expect(mesh.skeleton).toBe(c.rig.skeleton);
        const g = mesh.geometry;
        expect(g.index!.count / 3).toBeLessThanOrEqual([cap, 2000, 500][i]);
        if (!i) totals.push(g.index!.count);
        bytes += g.index!.array.byteLength;
        for (const a of Object.values(g.attributes)) bytes += a.array.byteLength;
      }
      expect(bytes).toBeLessThan(500000);
      c.act('leap', 0.5, 0.6);
      for (let j = 0; j < 160; j++) {
        if (j === 70) c.flinch(1.6);
        if (j === 84) c.die();
        c.update(1 / 60);
      }
      c.root.updateMatrixWorld(true);
      for (const b of c.rig.bones) expect(b.matrixWorld.elements.every(Number.isFinite)).toBe(true);
    }
    expect(totals[0]).not.toBe(totals[1]);
  });

for (const Animal of [Coyote, Cougar])
  it(Animal.name + ' grips through a turn at a walk, trot and run', () => {
    const c = new Animal(false, 1);
    const p = new T.Vector3(),
      land = Array.from({ length: 4 }, () => new T.Vector3());
    c.turn = 0.55;
    for (const hz of [30, 60])
      for (const speed of [1.8, 4.6, 8]) {
        c.speed = speed;
        let previous = 0,
          seen = 0;
        for (let i = 0; i < hz * 3; i++) {
          c.root.rotation.y += c.turn / hz;
          c.root.translateZ(speed / hz);
          c.update(1 / hz);
          c.root.updateMatrixWorld(true);
          for (let j = 0; j < 4; j++)
            if (c.contacts & (1 << j)) {
              c.rig.bones[11 + 4 * j].getWorldPosition(p);
              if (previous & (1 << j)) expect(p.distanceTo(land[j])).toBeLessThan(0.02);
              else land[j].copy(p);
            }
          previous = c.contacts;
          seen |= previous;
        }
        expect(seen).toBe(15);
      }
  });

it('folds the chest before the leap and opens the jaw on release', () => {
  const c = new Coyote(false, 1);
  const p = new T.Vector3();
  const high = c.rig.bones[1].getWorldPosition(p).y;
  c.act('leap', 0.5, 0.6);
  for (let i = 0; i < 29; i++) c.update(1 / 60);
  expect(c.rig.bones[1].getWorldPosition(p).y).toBeLessThan(high - 0.18);
  expect(c.rig.rot[9]).toBeGreaterThan(0.3);
  for (let i = 0; i < 5; i++) c.update(1 / 60);
  expect(c.rig.rot[9]).toBeGreaterThan(0.45);
});

it('raises the warning at the booked spot, keeps the cap buried and opens all four jaws on eruption', () => {
  const c = buildCreature('canyon_wyrm') as Wyrm;
  const spot = new T.Vector3(3, 0, 4),
    p = new T.Vector3();
  c.root.scale.setScalar(1.6);
  c.canyon!.warn(spot, 1);
  for (let i = 0; i < 60; i++) {
    c.root.position.lerpVectors(p.set(0, 0, 0), spot, Math.min(1, i / 30));
    c.root.rotation.y = i / 45;
    c.update(1 / 60);
    c.root.updateMatrixWorld(true);
    expect(c.head(p).y).toBeLessThan(-0.45);
    c.rig.bones[24].getWorldPosition(p);
    expect(Math.hypot(p.x - spot.x, p.z - spot.z)).toBeLessThan(0.001);
  }
  expect(p.y).toBeGreaterThan(0.08);
  c.sunk = 0;
  c.act('roar', 1, 0.9);
  for (let i = 0; i < 12; i++) c.update(1 / 60);
  c.root.updateMatrixWorld(true);
  expect(c.head(p).y).toBeGreaterThan(2);
  for (const b of c.rig.bones.slice(12, 16)) expect(b.quaternion.angleTo(new T.Quaternion())).toBeGreaterThan(0.68);
});

for (const id of ['queensguard_crawler', 'emperor_scorpion'])
  it(id + ' anchors all eight feet through scuttles and sidesteps', () => {
    const c = buildCreature(id) as import('./creaturesCrawler').DeepCrawler;
    const scale = id === 'emperor_scorpion' ? 1.23 : 1.3 * 1.12;
    c.root.scale.setScalar(scale);
    const land = Array.from({ length: 8 }, () => new T.Vector3()),
      p = new T.Vector3();
    c.turn = 0.7;
    let worst = 0;
    for (const hz of [30, 60])
      for (const side of [false, true])
        for (const speed of [1.4, 3.3, 6]) {
          c.speed = speed;
          let last = 0,
            all = 0;
          for (let i = 0; i < 2 * hz; i++) {
            c.root.rotation.y += c.turn / hz;
            if (side) c.root.translateX((scale * speed) / hz);
            else c.root.translateZ((scale * speed) / hz);
            c.update(1 / hz);
            c.root.updateMatrixWorld(true);
            for (let j = 0; j < 8; j++)
              if (c.contacts & (1 << j)) {
                c.rig.bones[3 + j * 3].getWorldPosition(p);
                if (last & (1 << j)) worst = Math.max(worst, p.distanceTo(land[j]));
                else land[j].copy(p);
              }
            all |= last = c.contacts;
          }
          expect(all).toBe(255);
        }
    expect(worst).toBeLessThan(0.02);
  });
for (const id of ['deep_crawler', 'scorpion'])
  it(id + ' opens both claws, draws five links back to sting, and sinks for a leap', () => {
    const c = buildCreature(id)!;
    const p = new T.Vector3();
    for (const name of ['claw', 'sting', 'leap'] as const) {
      c.act(name, 1, 0.6);
      for (let i = 0; i < 59; i++) c.update(1 / 60);
      if (name === 'claw') for (const i of [33, 36]) expect(c.rig.rot[3 * i]).toBeGreaterThan(0.78);
      if (name === 'leap') expect(c.rig.off[1]).toBeLessThan(-0.095);
      if (name === 'sting') {
        const b = c.rig.bones[30],
          back = b.getWorldPosition(p).z;
        for (let i = 0; i < 6; i++) c.update(1 / 60);
        expect(b.getWorldPosition(p).z - back).toBeGreaterThan(0.75);
      }
    }
  });

it('folds the wrists, brings the feet through and flares near the bottom of the swoop', () => {
  const c = buildCreature('cave_bat')!,
    p = new T.Vector3();
  c.root.scale.setScalar(0.6);
  const positions = c.mesh.geometry.getAttribute('position');
  const span = () => {
    let min = Infinity,
      max = -Infinity;
    for (let i = 0; i < positions.count; i++) {
      p.fromBufferAttribute(positions, i);
      c.mesh.applyBoneTransform(i, p).applyMatrix4(c.mesh.matrixWorld);
      min = Math.min(min, p.x);
      max = Math.max(max, p.x);
    }
    return max - min;
  };
  const step = (frames: number) => {
    for (let i = 0; i < frames; i++) c.update(1 / 60);
    c.root.updateMatrixWorld(true);
  };
  step(60);
  const feet = () => c.rig.bones[3].localToWorld(p.set(0, -0.033, -0.124)).z;
  const start = feet();
  c.act('swoop', 1, 0.7);
  step(59);
  expect(span()).toBeLessThan(0.55);
  expect(c.head(p).y).toBeLessThan(-0.09);
  expect(feet() - start).toBeGreaterThan(0.08);
  step(5);
  expect(span()).toBeLessThan(0.55);
  step(16);
  expect(span()).toBeGreaterThan(0.9);
  expect(span()).toBeLessThan(0.98);
});

it('keeps the lifting shale on the warning ring as the buried wyrm moves onto it', async () => {
  const { arena, DT } = await import('../game/arena.node');
  const a = await arena({ level: 12 });
  const m = a.foe('canyon_wyrm', 0, 3, { idle: true });
  a.run(DT);
  const ridge = m.body.root.getObjectByName('ridge')!;
  const p = new T.Vector3();
  expect(m.attack({ kind: 'erupt', windup: 1, recover: 0.9, radius: 2.56, mult: 1.4 })).toBe(true);
  let worst = 0;
  for (let i = 0; i < 58; i++) {
    a.run(DT);
    ridge.getWorldPosition(p);
    worst = Math.max(worst, Math.hypot(p.x, p.z));
  }
  expect(m.burrowed).toBe(true);
  expect(Math.hypot(m.pos.x, m.pos.z)).toBeLessThan(0.001);
  expect(worst).toBeLessThan(0.001);
});

it('narrows the vulture silhouette, reaches with the talons and lands on both feet', () => {
  for (const picker of [false, true]) {
    const c = new Vulture(picker, 1),
      p = new T.Vector3();
    const { position, skinIndex } = c.mesh.geometry.attributes;
    const step = (frames: number) => {
      for (let i = 0; i < frames; i++) c.update(1 / 60);
      c.root.updateMatrixWorld(true);
      const box = new T.Box3(),
        toes = [new T.Box3(), new T.Box3()];
      for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i);
        c.mesh.applyBoneTransform(i, p);
        box.expandByPoint(p);
        const name = c.rig.bones[skinIndex.getX(i)].name;
        if (name.startsWith('claws')) toes[+name.endsWith('-1')].expandByPoint(p);
      }
      return { span: box.getSize(p).x, min: box.min.y, toes };
    };
    c.speed = 8;
    const glide = step(75);
    c.act('swoop', 1, 1);
    const dive = step(59);
    expect(dive.span).toBeLessThan(glide.span * 0.8);
    for (let j = 0; j < 2; j++) expect(dive.toes[j].max.z - glide.toes[j].max.z).toBeGreaterThan(0.17);
    step(75);
    c.perched = true;
    const perch = step(75);
    expect(perch.min).toBeGreaterThan(-0.003);
    for (const foot of perch.toes) expect(Math.abs(foot.min.y)).toBeLessThan(0.003);
  }
});

it('sets the rattler in an S before contact, keeps the rattle anchored and reaches 1.2 m at the bite', () => {
  for (const id of ['rattler', 'diamondback_king']) {
    const c = buildCreature(id)!,
      p = new T.Vector3();
    const bones = c.rig.bones,
      tail = bones[c.rig.index.rattle],
      a = c.mesh.geometry.attributes;
    const sample = (frames: number) => {
      for (let i = 0; i < frames; i++) c.update(1 / 60);
      c.root.updateMatrixWorld(true);
      let min = Infinity,
        max = 0,
        high = -Infinity;
      for (let k = 0; k < a.position.count; k++)
        if (a.skinIndex.getX(k) === c.rig.index.rattle) {
          p.fromBufferAttribute(a.position, k);
          c.mesh.applyBoneTransform(k, p);
          min = Math.min(min, p.distanceTo(tail.position));
          max = Math.max(max, p.distanceTo(tail.position));
          high = Math.max(high, p.y);
        }
      expect(min).toBeLessThan(0.06);
      expect(max).toBeLessThan(0.39);
      return high;
    };
    sample(12);
    c.act('bite', 1, 0.6);
    c.speed = 2.67;
    expect(sample(55)).toBeGreaterThan(0.19);
    expect(c.head(p).y).toBeGreaterThan(0.58);
    expect(p.z).toBeLessThan(0.32);
    expect(bones[c.rig.index.jaw].rotation.x).toBeGreaterThan(0.85);
    sample(5);
    expect(c.head(p).z).toBeCloseTo(1.2, 2);
    expect(tail.position.z).toBeLessThan(0.14);
    c.die();
    expect(sample(60)).toBeLessThan(0.15);
  }
});

it('flattens the ears before the cougar springs, then leads with both forepaws', () => {
  for (const painted of [false, true]) {
    const c = new Cougar(painted, 1),
      p = new T.Vector3();
    const step = (n: number) => {
      for (let i = 0; i < n; i++) c.update(1 / 60);
      c.root.updateMatrixWorld(true);
    };
    const joint = (i: number) => c.rig.bones[i].getWorldPosition(p);
    step(10);
    const height = joint(1).y,
      fore = joint(11).z;
    c.act('leap', 0.8, 0.8);
    step(47);
    expect(height - joint(1).y).toBeGreaterThan(0.2);
    expect(c.rig.rot[12]).toBeLessThan(-1);
    expect(c.rig.rot[15]).toBeLessThan(-1);
    expect(joint(25).y).toBeGreaterThan(0.15);
    c.airborne = true;
    step(9);
    expect(c.contacts).toBe(0);
    for (const i of [11, 15]) {
      expect(joint(i).z).toBeGreaterThan(fore + 0.15);
      expect(joint(i).y).toBeGreaterThan(0.09);
    }
    c.airborne = false;
    step(56);
    c.die();
    step(80);
    const tail = joint(25).clone();
    step(12);
    expect(joint(25).distanceTo(tail)).toBeLessThan(0.001);
  }
});

it('shows an open scorpion pincer at rest, spreads wider, then closes at the strike', () => {
  for (const id of ['scorpion', 'emperor_scorpion']) {
    const c = buildCreature(id)!,
      { position, skinIndex } = c.mesh.geometry.attributes;
    const p = new T.Vector3(),
      tip = new T.Vector3(),
      thumb = new T.Vector3();
    const gap = (frames: number) => {
      for (let i = 0; i < frames; i++) c.update(1 / 60);
      c.root.updateMatrixWorld(true);
      let low = Infinity;
      for (let j = 0; j < position.count; j++) {
        const b = skinIndex.getX(j);
        if (b < 31) continue;
        p.fromBufferAttribute(position, j);
        const z = p.z;
        c.mesh.applyBoneTransform(j, p);
        if (b === 32 && z > 1.246) tip.copy(p);
        if (b === 33 && z > 1.21) thumb.copy(p);
        low = Math.min(low, p.y);
      }
      expect(low).toBeGreaterThan(-0.01);
      return tip.distanceTo(thumb);
    };
    expect(gap(17)).toBeGreaterThan(0.14);
    c.act('claw', 1, 0.25);
    expect(gap(59)).toBeGreaterThan(0.34);
    expect(gap(5)).toBeLessThan(0.05);
    c.die();
    expect(gap(70)).toBeGreaterThan(0.1);
  }
});

it('Old Thunder shows both tooth rows before the bite and reaches the marked arc at impact', () => {
  const c = buildCreature('boss_old_thunder') as Wyrm;
  expect(c.height).toBeCloseTo(3.4 * 0.82);
  expect(c.radius).toBeCloseTo(0.34 * 1.25);
  const g = c.mesh.geometry,
    a = g.attributes;
  expect(g.index!.count / 3).toBeLessThanOrEqual(12000);
  expect(c.rig.bones[12]!.name).toBe('jaw');
  c.root.scale.setScalar(4.5);
  const run = (n: number) => {
    for (let i = 0; i < n; i++) c.update(1 / 60);
    c.root.updateMatrixWorld(true);
  };
  run(60);
  expect(c.head(new T.Vector3()).y).toBeLessThan(-1);
  c.sunk = 0;
  run(90);
  // Find both upper canine tips on the actual skin, behind the nose.
  const tips: number[] = [];
  for (let i = 0; i < a.position!.count; i++) {
    const z = a.position!.getZ(i),
      y = a.position!.getY(i);
    if (a.skinIndex!.getX(i) === 11 && z > 0.151 && y > 3.545 && y < 3.56 && a.color!.getX(i) > 0.6) tips.push(i);
  }
  expect(tips.length).toBeGreaterThan(8);
  for (const move of ['bite', 'slam'] as const) {
    const wind = move === 'bite' ? 1 : 1.4;
    c.act(move, wind, 0.9);
    run(42);
    expect(c.rig.bones[12]!.rotation.x).toBeGreaterThan(move === 'bite' ? 0.72 : 0.48);
    run(60 * wind - 42);
    for (const i of tips) {
      const p = c.mesh.localToWorld(c.mesh.getVertexPosition(i, new T.Vector3()));
      expect(p.z).toBeLessThan(move === 'bite' ? 8 : 6);
      expect(p.z).toBeGreaterThan(move === 'bite' ? 7.1 : 5);
      expect(p.y).toBeGreaterThan(0);
      expect(p.y).toBeLessThan(move === 'bite' ? 1.75 : 1.1);
    }
    run(66);
  }
});

it('keeps the yellow rope knotted to the elder as it hangs and goes slack', () => {
  const c = buildCreature('boss_old_thunder') as Wyrm,
    b = c.rig.bones;
  c.root.scale.setScalar(4.5);
  c.root.position.set(134, 8, 96);
  c.sunk = 0;
  const knot = new T.Vector3();
  let fall = 0;
  for (let j = 0; j < 210; j++) {
    if (j === 70) c.act('slam', 1.4, 1);
    c.root.rotation.y = 0.007 * j;
    c.update(1 / 60);
    c.root.updateMatrixWorld(true);
    b[10]!.localToWorld(knot.set(0.287, 0, 0.19));
    expect(b[25]!.getWorldPosition(new T.Vector3()).distanceTo(knot)).toBeLessThan(0.0001);
    for (let k = 26; k <= 33; k++) expect(b[k]!.position.distanceTo(b[k - 1]!.position)).toBeCloseTo(0.226, 5);
    if (j === 62) fall = knot.y - b[33]!.getWorldPosition(new T.Vector3()).y;
  }
  expect(fall).toBeGreaterThan(4);
});

it('lifts eight chipped slabs with separate bed colours in the elder’s one skin', () => {
  const c = buildCreature('boss_old_thunder') as Wyrm;
  const g = c.mesh.geometry;
  const { skinIndex, color, position } = g.attributes;
  const heights = Array.from({ length: 8 }, () => new Set<number>());
  const colours = heights.map(() => new Set<number>());
  for (let v = 0; v < position.count; v++) {
    const i = skinIndex.getX(v) - 16;
    if (i < 0 || i >= 8) continue;
    heights[i].add(Math.round(position.getY(v) * 4.5 * 100));
    colours[i].add(Math.round(color.getX(v) * 255));
  }
  for (let i = 0; i < 8; i++) {
    expect(heights[i].size).toBeGreaterThan(12);
    expect(colours[i].size).toBeGreaterThan(8);
  }
  if (process.env.QUEEN) console.log('Old Thunder triangles', g.index!.count / 3);
  expect(g.index!.count / 3).toBeLessThanOrEqual(12000);
});
