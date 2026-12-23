// Cameras for the mine, the trestle and the fights on the way down.
import * as marks from './sets/marks';
import type { SceneDef } from './scene-def';

export const WAKES: SceneDef = {
  id: 'wakes', length: 16,
  shots: [
    { t: 0, frame: ['glove'], laid: { in: 'stone', from: [0.04, -0.18, 0.69], look: [0, 0.023, 0.04] }, fov: 40, tall: { fov: 59, laid: { look: [0, 0, 0.04] } } },
    { t: 3, frame: ['lamps'], laid: { in: 'lamps', from: [0.36, 0.17, 0.78], look: [-0.03, 0.19, 0], to: [0.28, 0.15, 0.6] }, fov: 46, tall: { fov: 58, laid: { from: [0.03, 0.23, 0.77], look: [-0.04, 0.24, 0], to: [0.02, 0.21, 0.57] } } },
    { t: 6, frame: ['eye'], laid: { in: 'seam', from: [0.04, 0, 1.72], look: [0, 0, 0.3], to: [0, 0, 3.1] }, fov: 34, tall: { fov: 68, laid: { to: [0, 0, 3.66] } } },
    { t: 10, frame: ['glasses'], laid: { in: 'rail', from: [0.16, 0.134, 0.65], look: [0, 0.126, 0] }, fov: 30, tall: { fov: 54 } },
    { t: marks.WAKES.mine, frame: ['sam+1.6'], laid: { in: 'hands', from: [0.04, 1.76, 1.12], look: [0, 1.63, 0] }, fov: 31, tall: { fov: 49 } },
  ],
};

const board = marks.ABOARD;
export const ABOARD: SceneDef = {
  id: 'aboard', length: board.end,
  shots: [
    { t: 0, frame: ['points'], laid: { in: 'strip', from: [24.6, 2.3, 0.55], look: [13, 1, 1.9] }, fov: 44, tall: { fov: 60 } },
    { t: board.wheels, frame: ['cab'], laid: { in: 'strip', from: [21.5, 4.6, 1.9], to: [17.29, 5.04, 2.35], look: [3.12, 1.48, 2.6], lookTo: [17.24, 1.54, 2.99], ease: 'even', fovTo: 27 }, fov: 34, tall: { fov: 50, laid: { fovTo: 39 } } },
    { t: board.brake, frame: ['coach'], laid: { in: 'strip', from: [10.2, 2.27, 5.35], look: [2.5, 5.34, 1.94], to: [8.1, 1.85, 4.14], lookTo: [4.39, 2.48, 2.24] }, fov: 44, tall: { fov: 65 } },
    { t: board.hands, frame: ['wrist'], laid: { in: 'strip', from: [8.6, 3.9, 2.55], look: [5.6, 1.5, 2.4], to: [7.71, 3.1, 2.75], lookTo: [5.6, 1.5, 2.68] }, fov: 32, tall: { fov: 46 } },
    { t: board.rear, frame: ['lamp'], laid: { in: 'strip', from: [-14, 4.6, 2.4], look: [-29, 0.6, 1.9], to: [-18.4, 3.3, 2.31] }, fov: 40, tall: { fov: 56 } },
    { t: board.wait, frame: ['you', 'step'], laid: { in: 'strip', from: [13.55, 12.2, 2.6], look: [6.45, 1.7, 1.05], hold: 0.68, to: [13.1, 10.4, 2.24], lookTo: [8.3, 5.12, 1.63], fovTo: 55 }, fov: 23, tall: { fov: 29, laid: { look: [6.45, 1.7, 1.7], fovTo: 63 } } },
  ],
  lines: [{ t: 0.3, id: '13.05' }, { t: 2.1, id: '13.06' }],
};

export const RISES: SceneDef = {
  id: 'rises', length: 6, free: true,
  shots: [
    { t: 0, frame: ['train'], laid: { in: 'span', from: [5, 56, -1.2], look: [5, 0, 0] }, fov: 39, tall: { fov: 56 } },
    { t: 2.5, frame: ['train'], laid: { in: 'sash', from: [-5.3, 2.82, -3.3], look: [13, 5, 1], lookTo: [13, 8.1, 1] }, fov: 43, tall: { fov: 55 } },
    { t: 3.52, frame: ['queen'], laid: { in: 'span', from: [2.3, 14.6, -3.6], look: [12, 12.4, 0.6], lookTo: [11, 21.3, 0.4] }, fov: 42, tall: { fov: 65 } },
  ],
};

export const FALLS: SceneDef = {
  id: 'falls', length: 8,
  shots: [
    { t: 0, frame: ['queen'], laid: { in: 'roof', hold: 0.31, from: [-3.3, 0.76, -0.91], look: [11, 2.45, -0.15], to: [4.3, 2.15, -4.45], lookTo: [12, -16.5, 1.15] }, fov: 50, tall: { fov: 69 } },
    { t: marks.FALLS.wave, frame: ['wave'], laid: { in: 'span', from: [-5.1, 1.3, -5.6], look: [1, 1.5, -1.25], to: [-6.37, 1.35, -5.96], ease: 'even' }, fov: 50, tall: { fov: 62 } },
    { t: marks.FALLS.river, frame: ['river'], laid: { in: 'span', from: [21, 1.43, -10.9], look: [10, 0.52, 0] }, fov: 41, tall: { fov: 53 } },
  ],
};

export const CROWE: SceneDef = {
  id: 'crowe', length: 12,
  shots: [
    { t: 0, frame: ['picks'], laid: { in: 'line', from: [-3.4, 1.38, 2.29], look: [-0.67, 1.13, 0.36], to: [-1.28, 1.36, 2.22], lookTo: [0.24, 1.36, 0.3], ease: 'even' }, fov: 37, tall: { fov: 56, laid: { from: [-3.32, 1.42, 1.48], to: [-1.35, 1.36, 1.63] } } },
    { t: marks.CROWE.valve, frame: ['crowe'], laid: { in: 'armor', from: [-0.42, 0.17, 1.91], look: [0, 0.36, 0.36], to: [-0.41, 0.54, 4.63], lookTo: [0, 1.54, 1.51] }, fov: 43, tall: { fov: 58, laid: { lookTo: [0, 1.41, 1.51] } } },
    { t: 6, frame: ['crowe+2.13'], laid: { in: 'visor', from: [0.018, 0.03, 0.48], look: [0, 0.026, 0.112], to: [0.009, 0.03, 0.432] }, fov: 24, tall: { fov: 62 } },
    { t: 9, frame: ['sam+1.4'], laid: { in: 'crank', from: [-1.52, 1.55, 1.32], look: [-0.05, 1.36, 0.18], to: [-1.18, 1.51, 1.05], lookTo: [-0.08, 1.46, 0.18] }, fov: 42, tall: { fov: 61, laid: { look: [0.07, 1.29, 0.29], lookTo: [0.04, 1.35, 0.27] } } },
    { t: marks.CROWE.ratchet, frame: ['crowe'], laid: { in: 'armor', from: [-0.1, 0.29, 5.64], look: [-0.04, 1.26, 1.47] }, fov: 42, tall: { fov: 52, laid: { look: [-0.04, 1.22, 1.47] } } },
  ],
  lines: [{ t: marks.CROWE.glass, id: '12.32' }, { t: 10.18, id: '12.33' }],
  events: [{ t: marks.CROWE.ratchet, do: 'name:Tinplate Crowe' }],
};

export const SCALES: SceneDef = {
  id: 'scales', length: 10,
  shots: [
    { t: 0, frame: ['water'], laid: { in: 'bank', from: [-1.36, 2.35, 2.26], look: [0, 1.77, 0.23], to: [-0.61, 1.16, 2.06], lookTo: [0.02, 0.69, 0.19] }, fov: 36, tall: { fov: 54 } },
    { t: marks.SCALES.gulp, frame: ['pim', 'lamp'], laid: { in: 'bank', from: [1.89, 1.08, 1.68], look: [0.16, 1.44, 0.86], to: [1.47, 1.39, 2.23], lookTo: [0, 1.68, 0.69] }, fov: 48, tall: { fov: 63, laid: { look: [0.16, 1.21, 0.86] } } },
    { t: 7, frame: ['pim', 'wall'], laid: { in: 'bank', from: [0.21, 1.64, 6.58], look: [0, 2.01, 0.04] }, fov: 45, tall: { fov: 59, laid: { look: [0, 2.42, 0.04] } } },
  ],
};
