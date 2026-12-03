// Staged scenes for screenshots: each one sets the world to a real moment of
// a real race — the grid, mid-race, the finish — by playing the game's own
// step function, never by painting a picture of it. ?shot=start|play|end.

import { STEP } from './config.js';
import { createWorld, resetWorld, stepWorld } from './world.js';
import { createRandom } from './random.js';
import { driveRival } from './rivals.js';

/** Seconds of countdown the staged scenes fast-forward through. */
const COUNTDOWN_SECONDS = 3.1;

/** Drive the player's car the way a rival would: follow the racing line. */
function autopilot(world) {
  const player = world.cars[0];
  const drive = driveRival(player, world.track, world.random, player.progress, STEP);
  // The autopilot brakes a little later than a rival, like a keen player.
  return { ...drive, brake: drive.brake && player.speed > 300 ? 1 : 0 };
}

/** Run the countdown out, then drive for `seconds` of race time. */
function driveFor(world, seconds) {
  const steps = Math.ceil(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    if (world.screen === 'finished') break;
    stepWorld(world, world.screen === 'race' ? autopilot(world) : { throttle: 0, brake: 0, steer: 0, drift: false }, STEP);
  }
}

/** Stage one named scene and return the world to paint. */
export function stageShot(name) {
  const world = createWorld(createRandom(7));
  if (name === 'start') {
    world.screen = 'title';
    return { world, screen: 'title', best: 0 };
  }
  if (name === 'play') {
    resetWorld(world, 7);
    driveFor(world, COUNTDOWN_SECONDS + 9);
    return { world, screen: world.screen === 'finished' ? 'finished' : 'race', best: world.bestLapMs };
  }
  // 'end': drive the whole race until the player crosses the line.
  resetWorld(world, 7);
  driveFor(world, COUNTDOWN_SECONDS + 240);
  if (world.screen !== 'finished') {
    // The autopilot should have finished in ~2 minutes; if it has not, the
    // scene still shows the race rather than a faked result.
    return { world, screen: 'race', best: world.bestLapMs };
  }
  return { world, screen: 'finished', best: world.bestLapMs };
}
