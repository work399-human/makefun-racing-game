// Ember Ridge Rush — the AI rivals. Each one steers at a point on the
// centerline ahead of it, brakes when the road ahead bends hard, and
// rubber-bands: a rival far behind the player runs a little faster, one
// far ahead eases off, so the field stays close for the whole race.

import { CONFIG } from './config.js';
import { curvatureAhead, pointAhead, SAMPLE_COUNT } from './track.js';

function angleDiff(target, current) {
  let d = target - current;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

// How far along the lap a car is, in samples from the start line.
function lapProgress(car, lap) {
  return lap * SAMPLE_COUNT + car.sample;
}

// Build the input a rival would press this frame, then hand it to the
// same physics step the player uses — no separate movement code.
export function aiInput(car, playerCar, playerLap) {
  const c = CONFIG;
  const myLap = car.race ? car.race.lap : 0;
  const gap = lapProgress(playerCar, playerLap) - lapProgress(car, myLap);
  // Rubber-band target speed: behind the player = faster, ahead = slower.
  let target = c.maxSpeed * c.aiBaseSpeed;
  if (gap > 0) target += Math.min(c.aiCatchup, gap / SAMPLE_COUNT * 1.2) * c.maxSpeed;
  else target -= Math.min(c.aiGiveUp, -gap / SAMPLE_COUNT * 0.8) * c.maxSpeed;

  // Look ahead: the farther ahead the target point, the smoother the line.
  const look = 26 + Math.floor(Math.abs(car.speed) / 40);
  const ahead = pointAhead(car.sample, look);
  const wantAngle = Math.atan2(ahead.y - car.y, ahead.x - car.x);
  const steer = angleDiff(wantAngle, car.angle);

  // Brake for the bend coming up: hard bend = slow down early, which is
  // what "corners reward braking early" means for the AI too.
  const bend = Math.abs(curvatureAhead(car.sample, 30)) + Math.abs(curvatureAhead(car.sample, 55)) * 0.7;
  const cornerCap = bend > 0.55 ? c.maxSpeed * 0.45 : bend > 0.3 ? c.maxSpeed * 0.68 : c.maxSpeed;
  if (car.speed > Math.min(target, cornerCap)) {
    return { up: 0, down: 1, left: steer < -0.08 ? 1 : 0, right: steer > 0.08 ? 1 : 0, brake: 0 };
  }
  return {
    up: 1,
    down: 0,
    left: steer < -0.08 ? 1 : 0,
    right: steer > 0.08 ? 1 : 0,
    brake: Math.abs(steer) > 0.55 && Math.abs(car.speed) > 260 ? 1 : 0,
  };
}
