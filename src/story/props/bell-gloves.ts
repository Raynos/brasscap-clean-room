// In each hand socket the rope runs up +Y. The wrist is 85 mm behind
// it and 30 mm down. The two hands turn independently around the rope.
import * as THREE from 'three';
import type { Humanoid } from '../../chars/humanoid';
import { shaftGrip } from '../../chars/shaft';
import { disposeTree } from '../../render/dispose';
import { B } from '../../chars/skeleton';
import { at, forge, painted } from './plate';
import { hide } from './stuff';

const leather = 0x302328, crease = 0x1d1419;

/** A leather tube with two knuckle folds and a rounded, tapering tip. */
function finger(points: THREE.Vector3[], radius: number) {
  const path = new THREE.CatmullRomCurve3(points);
  const steps = 32, sides = 10;
  const g = new THREE.TubeGeometry(path, steps, radius, sides);
  const pos = g.attributes.position, n = g.attributes.normal;
  const fold = (x: number) => Math.exp(-x * x);
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const tip = Math.sqrt(1 - Math.max(0, (u - 0.9) / 0.1) ** 2);
    const joint = 0.11 * fold((u - 0.36) / 0.08) - 0.09 * fold((u - 0.43) / 0.027)
      + 0.07 * fold((u - 0.66) / 0.065) - 0.1 * fold((u - 0.72) / 0.03);
    const dr = radius * ((1.08 - 0.21 * u + joint) * tip - 1);
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      pos.setXYZ(k, pos.getX(k) + n.getX(k) * dr, pos.getY(k) + n.getY(k) * dr, pos.getZ(k) + n.getZ(k) * dr);
    }
  }
  g.computeVertexNormals();
  return painted(g, leather, 0.49);
}

function glove(side: number) {
  const v = (x: number, y: number, z: number) => new THREE.Vector3(side * x, y, z);
  const parts = [
    // Cover the wrist where the fitted palm turns in towards the rope.
    painted(new THREE.SphereGeometry(1, 14, 9).scale(.043, .042, .035), crease, .31, at(.026 * side, -.016, -.073)),
    painted(new THREE.SphereGeometry(1, 22, 14).scale(0.032, 0.045, 0.042), crease, 0.28, at(0.005 * side, -0.019, -0.065, -0.28)),
    painted(new THREE.SphereGeometry(1, 22, 14).scale(0.019, 0.047, 0.05), leather, 0.41, at(0.032 * side, -0.006, -0.034, -0.28, 0.2 * side)),
    finger([v(0.011, -0.006, -0.07), v(-0.014, 0.022, -0.049), v(-0.033, 0.034, -0.02),
      v(-0.04, 0.027, 0.002), v(-0.031, 0.018, 0.023)], 0.014),
  ];
  // Let the little finger fall short and the two middle fingers wrap
  // furthest round the hemp. The fingertips tuck under the thumb.
  for (let i = 0; i < 4; i++) {
    const y = 0.031 - i * 0.021;
    const end = [0.006, 0, 0.004, 0.016][i]!;
    parts.push(finger([v(0.033, y - 0.006, -0.028), v(0.036, y, -0.003),
      v(0.025, y, 0.025), v(0, y - 0.002, 0.035), v(-0.024, y - 0.004, 0.024),
      v(-0.032, y - 0.006, end - 0.012)], i === 3 ? 0.0095 : 0.0106));
  }
  return forge(hide(), parts);
}

/** Keep the bespoke rope grip on both bodies. A fresh near mesh can
 * arrive during the shot. Only the disposable actor loses its fingers. */
export function bellGloves() {
  const cut = new WeakSet<THREE.BufferGeometry>();
  const pair = [glove(1), glove(-1)];
  let current: Humanoid | undefined;

  function trim(g: THREE.BufferGeometry, fitted: boolean) {
    if (cut.has(g)) return;
    cut.add(g);
    const idx = g.index!, bone = g.attributes.skinIndex!, weight = g.attributes.skinWeight!;
    const hand = (i: number) => weight.getX(i) >= (fitted ? .45 : 1)
      && (bone.getX(i) === B.handL || bone.getX(i) === B.handR);
    const keep: number[] = [];
    for (let i = 0; i < idx.count; i += 3) {
      const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2);
      if (!(hand(a) && hand(b) && hand(c))) keep.push(a, b, c);
    }
    g.setIndex(keep);
  }

  return {
    fit(h: Humanoid) {
      if (current !== h) {
        current = h;
        for (const [i, side] of (['L', 'R'] as const).entries()) {
          const glove = pair[i]!;
          const socket = side === 'L' ? h.sockets.handL : h.sockets.handR;
          if (h.update) shaftGrip(glove, side);
          socket.add(glove);
        }
      }
      if (!h.update) trim(h.mesh.geometry, false);
      else for (const m of h.root.children) {
        if (m instanceof THREE.SkinnedMesh && m.name.endsWith('.flesh')) trim(m.geometry, true);
      }
    },
    dispose() {
      for (const glove of pair) disposeTree(glove);
    },
  };
}
