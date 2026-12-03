// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, countdown,
// race, paused and finished.
//
// ?seed=N fixes the rivals' wobble. ?shot=start|play|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, LAPS, PLAYER_TOP_SPEED, SPEED_TO_KMH, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FINISH, EVENT_LAP, EVENT_OFFTRACK, EVENT_SCRAPE, playerPosition, resetWorld, stepWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, world);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best lap then lasts one visit.
  }
}

function runShot(name) {
  const scene = stageShot(name);
  let painted = 0;
  function paint() {
    renderer.draw(scene.world, scene.screen, scene.best || readBest());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    resetWorld(world, seed);
    accumulator = 0;
    screen = SCREEN_COUNTDOWN;
    announce('Lights out in three, two, one.');
  }

  function finishRace() {
    screen = SCREEN_OVER;
    if (world.bestLapMs && (!best || world.bestLapMs < best)) {
      best = world.bestLapMs;
      saveBest(best);
    }
    const pos = playerPosition(world);
    announce(`Finished ${pos}${pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'} of ${world.cars.length}. Press R to race again.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = sound.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
      startRace();
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      sound.start();
      startRace();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Racing.');
    }
  }

  function step() {
    const events = stepWorld(world, input.drive(), STEP);
    if (events & EVENT_FINISH) finishRace();
    else if (events & EVENT_LAP) {
      const lap = world.cars[0].lap;
      announce(lap >= LAPS ? 'Final lap.' : `Lap ${lap + 1} of ${LAPS}.`);
    } else if (events & EVENT_SCRAPE) announce('Wall scrape.');
    else if (events & EVENT_OFFTRACK) announce('Off track.');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE) {
      // The title shows the grid at rest; nothing moves yet.
    } else if (screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY)) {
        if (world.screen === 'race') screen = SCREEN_PLAY;
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const player = world.cars[0];
    sound.update(player.speed, PLAYER_TOP_SPEED, player.drifting || player.scraping, screen === SCREEN_PLAY);
    renderer.draw(world, screen, best);
  }

  // Leaving the tab pauses a running race rather than letting rivals pull away.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A small live hook for play-testing: lap, speed, position and a steering
  // hint (the signed angle to the next point on the racing line).
  window.__race = {
    get screen() { return screen; },
    get lap() { return world.cars[0].lap + 1; },
    get speedKmh() { return Math.round(world.cars[0].speed * SPEED_TO_KMH); },
    get position() { return playerPosition(world); },
    get raceTimeMs() { return world.raceTimeMs; },
    get finished() { return world.screen === 'finished'; },
    get steerHint() {
      const player = world.cars[0];
      const target = world.track.samples[(player.sampleIndex + 12) % world.track.count];
      const want = Math.atan2(target.y - player.y, target.x - player.x);
      let d = want - player.heading;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return d;
    },
  };

  announce('Ember Ridge Grand Prix. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
