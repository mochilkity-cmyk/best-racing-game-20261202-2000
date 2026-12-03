// Rival drivers: each follows the racing line with its own pace and nerve.
// They brake early for tight corners, carry speed through sweepers, and stay
// close to the player with a little rubber-banding so the field never spreads.

import { angleDiff } from './cars.js';

/** How far ahead, in samples, a rival aims its steering. */
const LOOKAHEAD_BASE = 10;
/** Extra lookahead per unit of speed. */
const LOOKAHEAD_SPEED = 0.03;

/**
 * Drive one rival for a step. `playerProgress` is the player's continuous
 * progress, used to keep the field close: a rival behind gains a little
 * pace, one ahead loses a little.
 */
export function driveRival(car, track, random, playerProgress, dt) {
  const n = track.count;
  const lookahead = Math.round(LOOKAHEAD_BASE + car.speed * LOOKAHEAD_SPEED);
  const target = track.samples[(car.sampleIndex + lookahead) % n];
  const wantAngle = Math.atan2(target.y - car.y, target.x - car.x);
  const steer = Math.max(-1, Math.min(1, angleDiff(wantAngle, car.heading) * 2.4));

  // Target speed: the corner ahead sets it, the rival's skill scales it.
  const corner = track.samples[(car.sampleIndex + lookahead + 8) % n].cornerSpeed;
  let targetSpeed = Math.min(car.topSpeed, corner) * car.skill;
  // Rubber-band: up to 6% quicker when behind the player, 5% slower ahead.
  const gap = (playerProgress - car.progress) / n;
  const band = Math.max(-0.05, Math.min(0.06, gap * 0.12));
  targetSpeed *= 1 + band;
  // A touch of human wobble, seeded so the same race always plays the same.
  targetSpeed *= 0.985 + random() * 0.03;

  const throttle = car.speed < targetSpeed ? 1 : 0;
  const brake = car.speed > targetSpeed + 25 ? 1 : 0;
  return { throttle, brake, steer, drift: false };
}
