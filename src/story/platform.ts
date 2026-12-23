// Waiting at Underhalt, facing along the line (0) or towards the cars (-π/2).
// The bench and crates are on the flat freight deck, not the curving strip.
import { Vector3 } from 'three';
import { frame } from '../world/rail-survey';
import { DECK, DIRT, heading, station, STRIP } from './underhalt';

type Spot = [a: number, o: number, turn: number, seat?: number];

const strip: Spot[] = [
  [-6.68, 4.7, -1.25], [-6.12, 3.17, -0.15], [-5.64, 4.02, -2.27], [-5.28, 3.1, -0.57], [-6.28, 5.4, -1.62],
  [-4.7, 4.8, -0.87], [-4.0, 5.11, -2.17], [-3.93, 3.71, -1.6], [-3.39, 3.04, 0.2], [-3.18, 4.82, -1.65],
  [-0.89, 3.21, -0.8], [-0.15, 3.52, -2.4], [0.54, 3.04, -0.7], [0.12, 4.33, -1.62], [0.57, 5.2, -1.16],
  [1.44, 3.68, -1.32], [2.21, 3.13, -2.38], [2.93, 3.45, -1.05], [3.53, 4.85, -1.93], [4.24, 5.39, -1.24],
];

const deck: Spot[] = [
  [-2.99, 6.87, -0.9], [-2.24, 6.98, -2.38], [-1.37, 7.13, -1.3], [-0.57, 7.42, -1.08],
  [-0.1, 8.2, -1.57, 0.46], [0.57, 8.2, -1.57, 0.46], [1.23, 8.2, -1.57, 0.46],
  [0.42, 9.13, -0.8], [0.86, 10.34, -1.1], [1.21, 9.56, -2.24], [1.14, 11.03, -1.82],
  [3.65, 8.87, -1.24], [4.44, 9.14, -2.05], [5.25, 8.97, -1.23], [5.86, 9.61, -1.68],
  [6.67, 9.96, -1.57, 0.75], [5.65, 10.87, -1.26],
];

const ground: Spot[] = [
  [-0.92, 13.2, -0.46], [-0.13, 13.9, -1.1], [0.57, 14.75, -1.17],
  [4.02, 14.27, -1.84], [4.81, 13.62, -2.51], [5.64, 13.95, -1.98],
];

export function freight(a: number, o: number, y: number): Vector3 {
  const f = frame(STRIP);
  return new Vector3(f.x + a * f.tx - o * f.nx, f.y + y, f.z + a * f.tz - o * f.nz);
}

export function waitingPlaces() {
  return [
    ...strip.map(([a, o, turn]) => ({ at: station([a, o, DECK]), yaw: heading(a) + turn, seat: 0 })),
    ...deck.map(([a, o, turn, seat = 0]) => ({ at: freight(a, o, DECK), yaw: heading(0) + turn, seat })),
    ...ground.map(([a, o, turn]) => ({ at: freight(a, o, DIRT), yaw: heading(0) + turn, seat: 0 })),
  ];
}

/** In order along the step. Will has one arm over each shoulder. */
export function helpers() {
  return [1.69, 2.2, 2.71].map(a => freight(a, 14.52, DIRT));
}
