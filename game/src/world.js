// The race: grid, countdown, laps, positions and the finish. One job: turn
// car movement into a race — laps that count only after every checkpoint,
// a live running order, lap times, and a results table at the end.

import { CAR_COUNT, LAPS, PLAYER, PLAYER_TOP_SPEED, RIVAL_TOP_SPEEDS, RIVALS } from './config.js';
import { createTrack } from './track.js';
import { createCar, stepCar } from './cars.js';
import { driveRival } from './rivals.js';
import { createRandom } from './random.js';

export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;
export const EVENT_SCRAPE = 4;
export const EVENT_OFFTRACK = 8;

/** Countdown length before the lights go out, in seconds. */
const COUNTDOWN = 3;
/** Checkpoints at a quarter, a half and three quarters of a lap. */
const CHECKPOINTS = [0.25, 0.5, 0.75];

/** Place the grid: two rows of two, just behind the start line. */
function gridSpots(track) {
  const spots = [];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      spots.push({ sample: track.count - 14 - row * 16, lateral: col === 0 ? -22 : 22 });
    }
  }
  return spots;
}

/** A fresh race. `seed` fixes the rivals' wobble and the decorations. */
export function createWorld(random) {
  const track = createTrack();
  const spots = gridSpots(track);
  const cars = [];
  cars.push(createCar(track, spots[0].sample, spots[0].lateral, {
    ...PLAYER, topSpeed: PLAYER_TOP_SPEED, skill: 1,
  }));
  for (let i = 0; i < CAR_COUNT - 1; i++) {
    cars.push(createCar(track, spots[i + 1].sample, spots[i + 1].lateral, {
      ...RIVALS[i], topSpeed: RIVAL_TOP_SPEEDS[i],
    }));
  }
  return {
    track,
    cars,
    random: random ?? createRandom(7),
    screen: 'title', // title | countdown | race | finished
    countdownLeft: COUNTDOWN,
    raceTimeMs: 0,
    lapStartMs: 0,
    lapTimesMs: [],
    bestLapMs: 0,
    events: 0,
    winner: null,
    skidMarks: [],
    dust: [],
    sparks: [],
  };
}

/** Reset a world to a fresh race on the same seed. */
export function resetWorld(world, seed) {
  const fresh = createWorld(createRandom(seed ?? 7));
  Object.keys(fresh).forEach((k) => { world[k] = fresh[k]; });
  world.screen = 'countdown';
  world.countdownLeft = COUNTDOWN;
}

/** Running order: finished cars by finish time, then the rest by progress. */
export function runningOrder(world) {
  return [...world.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTimeMs - b.finishTimeMs;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}

/** The player's position, 1-based. */
export function playerPosition(world) {
  return runningOrder(world).indexOf(world.cars[0]) + 1;
}

/** Record a lap for a car when it crosses the line with all checkpoints hit. */
function checkLap(world, car) {
  const lapStart = car.lap * world.track.count;
  if (car.progress < lapStart + world.track.count) return 0;
  if (!car.checkpoints.every(Boolean)) return 0;
  car.lap += 1;
  car.checkpoints = [false, false, false];
  if (car === world.cars[0]) {
    const lapMs = world.raceTimeMs - world.lapStartMs;
    world.lapTimesMs.push(lapMs);
    world.lapStartMs = world.raceTimeMs;
    if (!world.bestLapMs || lapMs < world.bestLapMs) world.bestLapMs = lapMs;
    return EVENT_LAP;
  }
  return 0;
}

/** Mark checkpoints as a car passes them inside its current lap. */
function checkCheckpoints(world, car) {
  const lapStart = car.lap * world.track.count;
  CHECKPOINTS.forEach((fraction, i) => {
    if (car.progress >= lapStart + fraction * world.track.count) car.checkpoints[i] = true;
  });
}

/**
 * Step the race one fixed step. `input` is the player's { throttle, brake,
 * steer, drift }. Returns an event bitmask for the frame.
 */
export function stepWorld(world, input, dt) {
  let events = 0;
  if (world.screen === 'countdown') {
    world.countdownLeft -= dt;
    if (world.countdownLeft <= 0) {
      world.screen = 'race';
      world.raceTimeMs = 0;
      world.lapStartMs = 0;
    }
    return 0;
  }
  if (world.screen !== 'race') return 0;

  world.raceTimeMs += dt * 1000;
  const player = world.cars[0];
  for (const car of world.cars) {
    if (car.finished) continue;
    const drive = car === player ? input : driveRival(car, world.track, world.random, player.progress, dt);
    const carEvents = stepCar(car, drive, world.track, dt);
    if (car === player) {
      if (carEvents.scrape) events |= EVENT_SCRAPE;
      if (carEvents.offTrack) events |= EVENT_OFFTRACK;
    }
    // Skid marks where a car slides; dust where it leaves the asphalt.
    if (car.drifting) {
      world.skidMarks.push({ x: car.x, y: car.y, heading: car.heading, life: 1 });
      if (world.skidMarks.length > 500) world.skidMarks.shift();
    }
    if (car.offTrack && car.speed > 60) {
      world.dust.push({ x: car.x, y: car.y, life: 1 });
      if (world.dust.length > 120) world.dust.shift();
    }
    if (car.scraping) {
      world.sparks.push({ x: car.x, y: car.y, life: 1 });
      if (world.sparks.length > 60) world.sparks.shift();
    }
    checkCheckpoints(world, car);
    events |= checkLap(world, car);
    if (car.lap >= LAPS && !car.finished) {
      car.finished = true;
      car.finishTimeMs = world.raceTimeMs;
      if (car === player) {
        events |= EVENT_FINISH;
        world.screen = 'finished';
        world.winner = runningOrder(world)[0];
      }
    }
  }
  // Cars bump: no two may share the same piece of road. Push overlapping
  // pairs apart along the line between them, so the field spreads instead
  // of stacking on the racing line.
  for (let i = 0; i < world.cars.length; i++) {
    for (let j = i + 1; j < world.cars.length; j++) {
      const a = world.cars[i];
      const b = world.cars[j];
      if (a.finished || b.finished) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const minGap = 34;
      if (d > 0.01 && d < minGap) {
        const push = (minGap - d) / 2;
        const ux = dx / d;
        const uy = dy / d;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
      }
    }
  }
  // Fade the marks and particles.
  for (const mark of world.skidMarks) mark.life -= dt * 0.12;
  world.skidMarks = world.skidMarks.filter((m) => m.life > 0);
  for (const p of world.dust) p.life -= dt * 1.4;
  world.dust = world.dust.filter((p) => p.life > 0);
  for (const p of world.sparks) p.life -= dt * 2.2;
  world.sparks = world.sparks.filter((p) => p.life > 0);
  return events;
}

/** Format milliseconds as M:SS.mmm for the timing screens. */
export function formatTime(ms) {
  if (!ms || ms <= 0) return '--:--.---';
  const total = Math.floor(ms);
  const minutes = Math.floor(total / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const millis = total % 1000;
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}
