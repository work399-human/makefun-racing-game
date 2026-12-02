// Ember Ridge Rush — car physics: one arcade car model shared by the
// player and the AI. Speed lives along the car's heading; steering turns
// the heading harder the faster the car goes; the handbrake trades grip
// for a slide. Off-track driving drags the car down and kicks up dust.

import { CONFIG } from './config.js';
import { nearestSample, TRACK_SAMPLES } from './track.js';

export function makeCar(driver, slot, pose) {
  return {
    driver,
    x: pose.x,
    y: pose.y,
    angle: pose.angle,
    speed: 0,
    // Velocity is implicit: the car always moves along its heading at
    // `speed`, with lateral slide modelled by `slide` (sideways velocity).
    slide: 0,
    sample: pose.sample,
    offTrack: false,
    dust: 0,
    steerVis: 0,
  };
}

// Drive one physics step. `input` is { up, down, left, right, brake }
// with each field 0 or 1; `dt` is seconds, clamped by the caller.
export function stepCar(car, input, dt) {
  const c = CONFIG;
  const drifting = input.brake === 1;

  // Longitudinal: engine, brake, reverse, drag.
  if (input.up) car.speed += c.engineAccel * dt;
  if (input.down) {
    if (car.speed > 5) car.speed -= c.brakeAccel * dt;
    else car.speed -= c.reverseAccel * dt;
  }
  if (car.speed > c.maxSpeed) car.speed = c.maxSpeed;
  if (car.speed < -c.maxReverse) car.speed = -c.maxReverse;
  const drag = car.offTrack ? c.offTrackDrag : c.drag;
  car.speed -= car.speed * drag * dt * 0.6;
  if (!input.up && !input.down && Math.abs(car.speed) < 4) car.speed = 0;

  // Steering: only bites while moving, and scales down at top speed so
  // the car stays controllable on the straight.
  const steerInput = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  const speedFactor = Math.min(1, Math.abs(car.speed) / 220);
  const highSpeedDamp = 1 - 0.4 * Math.min(1, Math.abs(car.speed) / c.maxSpeed);
  const direction = car.speed >= 0 ? 1 : -1;
  const turn = steerInput * c.steerRate * speedFactor * highSpeedDamp * direction;
  car.angle += turn * dt;

  // Lateral slide: the handbrake loosens the grip so the tail steps out.
  const grip = drifting ? c.driftGrip : c.grip;
  car.slide += -car.slide * grip * dt;
  if (drifting && Math.abs(car.speed) > 120) {
    car.slide += steerInput * 90 * dt;
    car.dust = 1;
  } else if (car.dust > 0) {
    car.dust = Math.max(0, car.dust - dt * 2);
  }

  // Integrate: forward motion plus the sideways slide.
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  car.x += (fx * car.speed - fy * car.slide) * dt;
  car.y += (fy * car.speed + fx * car.slide) * dt;

  // Track position: nearest sample, off-track flag, and the wall.
  const near = nearestSample(car.x, car.y, car.sample);
  car.sample = near.index;
  car.offTrack = !near.onTrack;
  if (car.offTrack) car.dust = Math.max(car.dust, 0.5);
  // Soft wall: push the car back inside the tyre wall and strip only
  // the part of its velocity that points out of the track, so a scrape
  // costs a little speed but the car slides along the wall instead of
  // grinding to a halt against it.
  const wall = CONFIG.trackWidth / 2 + 26;
  if (near.offTrack > wall) {
    const s = TRACK_SAMPLES[near.index];
    const push = near.offTrack - wall;
    const side = Math.sign((car.x - s.x) * s.nx + (car.y - s.y) * s.ny) || 1;
    car.x -= s.nx * side * push;
    car.y -= s.ny * side * push;
    // Velocity in world space, then remove the outward normal part.
    const fx2 = Math.cos(car.angle);
    const fy2 = Math.sin(car.angle);
    let vx = fx2 * car.speed - fy2 * car.slide;
    let vy = fy2 * car.speed + fx2 * car.slide;
    const vn = (vx * s.nx + vy * s.ny) * side;
    if (vn > 0) {
      vx -= s.nx * side * vn;
      vy -= s.ny * side * vn;
      car.speed = (vx * fx2 + vy * fy2) * 0.97;
      car.slide = (-vx * fy2 + vy * fx2) * 0.5;
    }
    car.sample = near.index;
  }
  car.steerVis = steerInput;
  return car;
}
