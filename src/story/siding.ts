// Three drifters, waiting. Tap one. The title's own live world with three
// bodies stood in it; the columns of the page are the thirds of the picture.
import * as THREE from 'three';
import type { Game } from '../game/game';
import { input } from '../input';
import { Actor } from './actors';
import { lights } from '../render/lit';
import { DRIFTERS } from './drifters';

const FOV = 34;
/** Main Street, below the title's camera. */
const AT = { x: 228, z: 62 };
/** A lamp held to each face, stronger for darker skin and a deeper hat, so all three read alike. */
const FILL = (skin: number): number => {
  const c = new THREE.Color(skin);
  const lum = 0.21 * c.r + 0.72 * c.g + 0.07 * c.b;
  return THREE.MathUtils.clamp(0.26 / lum, 0.4, 5);
};

export function showSiding(game: Game, onPick: (id: number) => void): void {
  const g = game;
  const y = g.terrain.heightAt(AT.x, AT.z);
  const people = DRIFTERS.map((d, i) => {
    const a = new Actor(d.look, 1 + i, g.gfx.scene).at(AT.x, y, AT.z, Math.PI);
    a.anim.carry = 'none';
    return a;
  });
  const fill = DRIFTERS.map((d) => lights.add(new THREE.Vector3(), 0xffe0bc, 2.6, { priority: 8, intensity: FILL(d.look.skin) }));
  const focus = new THREE.Vector3(AT.x, y, AT.z);
  let t = 0;
  g.hud.root.classList.add('at-title');
  g.titleCam = (real, cam) => {
    t += real;
    const tan = Math.tan((FOV * Math.PI) / 360);
    // upright, the width decides; wide, the height does
    const d = Math.max(3.3 / (2 * tan), 2.55 / (2 * tan * cam.aspect));
    const third = (2 * d * tan * cam.aspect) / 3;
    const gap = Math.min(third, 1.9);
    // (looking down the street the picture's left is the far side: +x)
    people.forEach((p, i) => {
      p.root.position.set(AT.x + (1 - i) * gap, g.terrain.heightAt(AT.x + (1 - i) * gap, AT.z), AT.z);
      p.update(real);
      // under the eye line and to one side, where it gets in beneath the brim
      fill[i]!.pos.set(p.root.position.x + 0.45, p.root.position.y + 1.62, AT.z - 0.85);
    });
    cam.position.set(AT.x + Math.sin(t * 0.3) * 0.05, y + 1.15, AT.z - d);
    cam.lookAt(AT.x, y + 1.05, AT.z);
    if (cam.fov !== FOV) {
      cam.fov = FOV;
      cam.updateProjectionMatrix();
    }
    return focus;
  };
  const el = document.createElement('div');
  el.className = 'siding boot-clear';
  el.innerHTML = '<h2>Who is it?</h2>';
  const end = (id: number) => {
    removeEventListener('keydown', key, true);
    for (const p of people) p.dispose();
    for (const l of fill) lights.remove(l);
    el.remove();
    onPick(id);
  };
  for (const d of DRIFTERS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.drifter = String(d.id);
    const n = document.createElement('b');
    n.textContent = d.name;
    const s = document.createElement('span');
    s.textContent = d.sub;
    b.append(n, s);
    b.addEventListener('click', () => end(d.id));
    el.append(b);
  }
  const key = (e: KeyboardEvent) => {
    e.stopPropagation();
    if (/^Digit[123]$/.test(e.code)) end(Number(e.code[5]) - 1);
  };
  addEventListener('keydown', key, true);
  input.take('title', true); // (the pad too: nothing opens over it. The page is loaded afresh from here)
  g.hud.root.append(el);
  el.querySelector('button')!.focus({ preventScroll: true });
}
