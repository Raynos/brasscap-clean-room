import { Group, Mesh } from 'three';
import { expect, it } from 'vitest';
import { castsDynamic, LAYER_SHADOW_MOVE } from '../render/shadows';
import { casting } from './cast';

it('takes somebody’s shadow away and gives back what cast it and nothing else, whatever their level did meanwhile', () => {
  const [root, far, near] = [new Group(), new Mesh(), new Mesh()];
  root.add(far, near);
  near.userData.casts = false;
  castsDynamic(root);
  const casts = () => [far, near].map((o) => o.layers.isEnabled(LAYER_SHADOW_MOVE));
  expect(casts()).toEqual([true, false]);
  casting(root, false);
  expect(casts()).toEqual([false, false]);
  far.layers.enable(LAYER_SHADOW_MOVE); // (chars/folk/foe.ts, at another level)
  casting(root, false);
  expect(casts()).toEqual([false, false]);
  casting(root, true);
  casting(root, true);
  expect(casts()).toEqual([true, false]);
});
