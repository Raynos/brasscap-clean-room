// Cameras for the mine, the trestle and the fights on the way down.
import type { SceneDef } from './scene-def';

export const WAKES: SceneDef = {
  id: 'wakes', length: 16,
  shots: [
    { t: 0, frame: ['glove'], laid: { in: 'stone', from: [0.04, -0.18, 0.69], look: [0, 0, 0.04] }, fov: 32, tall: { fov: 48 } },
    { t: 3, frame: ['lamps'], laid: { in: 'lamps', from: [0.03, 0.23, 0.77], look: [-0.04, 0.24, 0], to: [0.02, 0.21, 0.57] }, fov: 38, tall: { fov: 58 } },
    { t: 6, frame: ['eye'], laid: { in: 'seam', from: [0.04, 0, 1.72], look: [0, 0, 0.3], to: [0, 0, 3.1] }, fov: 34, tall: { fov: 68, laid: { to: [0, 0, 3.66] } } },
    { t: 10, frame: ['glasses'], laid: { in: 'rail', from: [0.16, 0.134, 0.65], look: [0, 0.126, 0] }, fov: 30, tall: { fov: 54 } },
    { t: 13, frame: ['sam+1.6'], laid: { in: 'hands', from: [0.04, 1.78, 1.77], look: [0, 1.47, 0] }, fov: 31, tall: { fov: 52 } },
  ],
};
