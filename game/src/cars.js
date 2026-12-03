// Car physics: one step of arcade driving shared by the player and the rivals.
// A car has a heading and a velocity; grip blends the velocity toward the
// heading, so a drift (handbrake) lets the tail hang out and leaves skid marks.

import { ROAD_HALF_WIDTH, RUNOFF } from './config.js';
import { nearestSample, sampleDelta } from './track.js';

/** Acceleration, world units per second squared. */
const ACCEL = 430;
/** Braking deceleration. */
const BRAKE = 720;
/** Reverse top speed. */
const REVERSE_TOP = 130;
/** How fast the car turns at full lock, radians per second at speed. */
const TURN_RATE = 2.7;
/** Grip: how fast velocity aligns to heading (per second). */
const GRIP = 7.5;
/** Grip while drifting: low, so the car slides. */
const DRIFT_GRIP = 2.2;
/** Extra steering while drifting. */
const DRIFT_STEER = 1.55;

/** Wrap an angle to (-PI, PI]. */
export function angleDiff(target, from) {
  return ((target - from + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
}

/** Make a car standing on the grid at a sample, facing along the track. */
export function createCar(track, sampleIndex, lateral, spec) {
  const s = track.samples[sampleIndex];
  const nx = Math.cos(s.angle + Math.PI / 2);
  const ny = Math.sin(s.angle + Math.PI / 2);
  return {
    name: spec.name,
    color: spec.color,
    accent: spec.accent,
    x: s.x + nx * lateral,
    y: s.y + ny * lateral,
    heading: s.angle,
    vx: 0,
    vy: 0,
    speed: 0,
    sampleIndex,
    // Continuous progress in samples. The grid stands just behind the start
    // line, so progress starts a few samples short of zero: crossing the
    // line starts lap 1, it does not complete it.
    progress: sampleIndex - track.count,
    lap: 0,
    checkpoints: [false, false, false],
    finished: false,
    finishTimeMs: 0,
    topSpeed: spec.topSpeed,
    skill: spec.skill ?? 1,
    offTrack: false,
    scraping: false,
    drifting: false,
    distance: 0,
  };
}

/**
 * Step one car for dt seconds. Input: { throttle: 0..1, brake: 0..1,
 * steer: -1..1, drift: boolean }. Returns events: off-track and wall scrape.
 */
export function stepCar(car, input, track, dt) {
  const events = { offTrack: false, scrape: false };
  const forward = Math.cos(car.heading) * car.vx + Math.sin(car.heading) * car.vy;
  let speed = forward;

  if (input.throttle > 0) speed += ACCEL * input.throttle * dt;
  if (input.brake > 0) {
    if (speed > 5) speed -= BRAKE * input.brake * dt;
    else speed -= ACCEL * 0.55 * input.brake * dt; // reversing
  }
  speed -= speed * 0.12 * dt; // rolling drag
  if (speed > car.topSpeed) speed = car.topSpeed;
  if (speed < -REVERSE_TOP) speed = -REVERSE_TOP;

  const speedFactor = Math.max(-1, Math.min(1, speed / 140));
  const steerBoost = input.drift ? DRIFT_STEER : 1;
  car.heading += input.steer * TURN_RATE * steerBoost * speedFactor * dt;

  // Blend velocity toward the heading: full grip on asphalt, loose in a drift.
  const grip = input.drift ? DRIFT_GRIP : GRIP;
  const blend = Math.min(1, grip * dt);
  const hx = Math.cos(car.heading);
  const hy = Math.sin(car.heading);
  car.vx += (hx * speed - car.vx) * blend;
  car.vy += (hy * speed - car.vy) * blend;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);
  car.distance += car.speed * dt;
  car.drifting = input.drift && car.speed > 120 && Math.abs(input.steer) > 0.25;

  // Where the car is on the track, and whether it has left the asphalt.
  const near = nearestSample(track, car.x, car.y, car.sampleIndex);
  const delta = sampleDelta(track, car.sampleIndex, near.index);
  if (delta > -40) car.progress += delta; // ignore a wild jump backwards
  car.sampleIndex = near.index;
  car.offTrack = near.distance > ROAD_HALF_WIDTH;
  if (car.offTrack) {
    events.offTrack = true;
    // Grass and gravel drag the car down hard.
    car.vx *= 1 - 0.9 * dt;
    car.vy *= 1 - 0.9 * dt;
    car.speed = Math.hypot(car.vx, car.vy);
  }
  // The wall: stop the car leaving the run-off, and cost it speed.
  const wall = ROAD_HALF_WIDTH + RUNOFF;
  if (near.distance > wall) {
    const s = track.samples[near.index];
    const ox = car.x - s.x;
    const oy = car.y - s.y;
    const d = Math.hypot(ox, oy) || 1;
    car.x = s.x + (ox / d) * wall;
    car.y = s.y + (oy / d) * wall;
    car.vx *= 0.55;
    car.vy *= 0.55;
    car.speed = Math.hypot(car.vx, car.vy);
    car.scraping = true;
    events.scrape = true;
  } else {
    car.scraping = false;
  }
  return events;
}
