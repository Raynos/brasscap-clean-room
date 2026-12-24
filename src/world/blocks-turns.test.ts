// What the blocks leave out of a round is only what a whole round would have found the same (`see`), or something
// drawn a little longer than it need be (`hide`): never a thing that should be in the picture and is not.
import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { setTier, tier } from '../base/tier';
import { Blocks, piece } from './blocks';

const box = new THREE.BoxGeometry(6, 5, 6).toNonIndexed();
box.setIndex([...Array(box.attributes.position!.count).keys()]);

/** Some 200 things over 900 m, the same for each world made. */
function world(): { blocks: Blocks; things: THREE.Mesh[]; group: THREE.Group } {
  const blocks = new Blocks();
  const mat = new THREE.MeshBasicMaterial();
  const things: THREE.Mesh[] = [];
  const group = new THREE.Group();
  for (let i = 0; i < 200; i++) {
    const g = box.clone().translate(((i * 137) % 900) - 450, i % 3 ? 0 : 30, ((i * 311) % 890) - 445);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat);
    things.push(m);
    blocks.add('all', piece(m, g.boundingBox!));
  }
  const made = blocks.build(() => ({ type: 'mesh' }));
  group.add(...things, ...made);
  things.push(...(made as THREE.Mesh[]));
  Blocks.all.length = 0;
  return { blocks, things, group };
}
const state = (w: { things: THREE.Mesh[] }): string => w.things.map((o) => (o.visible ? (o.layers.isEnabled(0) ? 'x' : 's') : '.')).join('');

afterEach(() => {
  Blocks.land = null;
  setTier(false);
});

describe('turns', () => {
  it('shows after a short round what it shows after a whole one, however he turns and walks', () => {
    const a = world();
    const b = world();
    const cam = new THREE.PerspectiveCamera(60, 0.46, 0.1, 3000);
    const fr = new THREE.Frustum();
    let skipped = 0;
    const seen = new Set<string>();
    const visit = (a.blocks as any).visit;
    let went = 0;
    (a.blocks as any).visit = function (n: any, ...rest: any[]) {
      if ((this.roots as any[]).includes(n)) went++;
      return visit.call(this, n, ...rest);
    };
    for (let f = 0; f < 400; f++) {
      cam.position.set(Math.sin(f / 60) * 200, 12, f * 0.9 - 180);
      // slowly, then whipped round, then still
      cam.rotation.y = f < 150 ? f * 0.01 : f < 200 ? 1.5 + (f - 150) * 0.35 : 19;
      cam.updateMatrixWorld();
      fr.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      if (f % 8 === 0) for (const w of [a, b]) w.blocks.update(cam.position);
      (b.blocks as any).stale = true;
      went = 0;
      a.blocks.see(fr);
      b.blocks.see(fr);
      skipped += (a.blocks as any).roots.length - went;
      expect(state(a), `frame ${f}`).toBe(state(b));
      seen.add(state(a));
    }
    // (and it was a journey, with something left out)
    expect(seen.size).toBeGreaterThan(20);
    expect(skipped).toBeGreaterThan(400 * (a.blocks as any).roots.length * 0.4);
  });

  it('asks less of what is in plain view, and never takes away what is to be seen', () => {
    setTier(true);
    expect(tier.clearIn).toBeGreaterThan(1);
    let looks = 0;
    // a ridge along x = 0 with gaps in it, over ground at 0
    Blocks.land = (x, z) => (looks++, Math.abs(x) < 15 && Math.abs(Math.sin(z / 40)) > 0.3 ? 45 : -1);
    const lazy = world();
    const full = world();
    const at = new THREE.Vector3(-120, 3, -150);
    let hidden = 0;
    let late = 0;
    let [few, all] = [0, 0];
    for (let step = 0; step < 300; step++) {
      at.z += 0.6;
      looks = 0;
      lazy.blocks.update(at);
      few += looks;
      // each piece asked by itself, now
      const other = full.blocks as any;
      const was = tier.clearIn;
      (tier as { clearIn: number }).clearIn = 1;
      other.next = -1;
      looks = 0;
      full.blocks.update(at);
      all += looks / 4;
      (tier as { clearIn: number }).clearIn = was;
      const p = (lazy.blocks as any).all as { hid?: boolean }[];
      const q = other.all as { hid?: boolean }[];
      for (let i = 0; i < p.length; i++) {
        if (p[i]!.hid) hidden++;
        // (hidden here and in view there: only for as long as a quarter's turn takes to come round)
        if (p[i]!.hid && !q[i]!.hid) late++;
      }
    }
    expect(hidden).toBeGreaterThan(5000);
    expect(late / hidden).toBeLessThan(0.02);
    // (on the real land, along Main Street, 20,000 looks at the map a call for 47,000; here most is hidden, and that is always asked)
    expect(few).toBeLessThan(all * 0.85);
    // he stands: within a few askings all is as a whole round has it
    for (let i = 0; i < tier.hideIn * tier.clearIn + 1; i++) lazy.blocks.update(at);
    expect(((lazy.blocks as any).all as { hid?: boolean }[]).map((p) => !!p.hid)).toEqual(((full.blocks as any).all as { hid?: boolean }[]).map((p) => !!p.hid));
  });
});
