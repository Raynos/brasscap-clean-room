import { expect, it } from 'vitest';
import { ahead, RUN } from '../story/opening-logic';
import { trackPath } from './layout';
import { RIDE_METRES, rideSpeed } from './ride-path';

it.each([20, 60, 120])('coasts inside the delivered track and pulls away after a long delay at %i fps', fps => {
  const L = trackPath().length, start = L - 22;
  let s = start, speed = RUN;
  const dt = 1 / fps;
  let furthest = 0;
  // Same acceleration and braking limits as the real locomotive. The story
  // sets the next target after movement, including across the loop seam.
  let want = RUN;
  for (let i = 0; i < 120 * fps; i++) {
    speed += Math.max(-2.6 * dt, Math.min(1.6 * dt, want - speed));
    s = (s + speed * dt) % L;
    furthest = Math.max(furthest, ahead(start, s, L));
    want = rideSpeed(start, s, L);
    if (i === 4 * fps) expect(speed).toBe(RUN);
    if (i === 10 * fps) expect(speed).toBeGreaterThan(3);
  }
  expect(speed).toBeGreaterThan(0);
  expect(furthest).toBeLessThan(RIDE_METRES);
  expect(furthest).toBeGreaterThan(RIDE_METRES - 2);
  for (let i = 0; i < 10 * fps; i++) speed += Math.min(1.6 * dt, RUN - speed);
  expect(speed).toBe(RUN);
});
