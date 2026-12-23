import { expect, it } from 'vitest';
import { groundOf, type Under } from './underfoot';

const on = (o: Partial<Under>): Under => ({ on: 'land', up: 1, under: false, y: 250, water: 8.2, ...o });

it('tells dirt, rock, boards, tin and water apart', () => {
  expect(groundOf(on({}))).toBe('sand');
  expect(groundOf(on({ up: 0.7 }))).toBe('rock');
  expect(groundOf(on({ under: true }))).toBe('rock');
  expect(groundOf(on({ on: 'built' }))).toBe('wood');
  expect(groundOf(on({ on: 'built', stone: true }))).toBe('rock');
  expect(groundOf(on({ y: 8 }))).toBe('water');
  // Crowe's hall, two metres under the river's level
  expect(groundOf(on({ y: 6.1, under: true }))).toBe('rock');
  expect(groundOf(on({ on: 'train', car: 'coach', deck: 4 }))).toBe('metal');
  expect(groundOf(on({ on: 'train', car: 'coach', deck: 1.2 }))).toBe('wood');
  expect(groundOf(on({ on: 'train', car: 'flatcar', deck: 1.2 }))).toBe('wood');
  expect(groundOf(on({ on: 'train', car: 'tender', deck: 3 }))).toBe('metal');
});
