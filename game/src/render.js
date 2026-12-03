// The renderer: everything the player sees, painted on one canvas. The whole
// track fits the frame, so the race reads in a single screenshot: the road,
// the cars, the lap counter, the speed readout and the chequered line.

import { LAPS, ROAD_HALF_WIDTH, SPEED_TO_KMH, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { formatTime, playerPosition } from './world.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'race';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'finished';

const VIEW_W = 1280;
const VIEW_H = 720;

/** Decorations that never move: trees, tyre stacks, the grandstand. */
function buildDecorations(track) {
  const random = createRandom(99);
  const trees = [];
  let guard = 0;
  while (trees.length < 46 && guard++ < 800) {
    const x = 40 + random() * (WORLD_WIDTH - 80);
    const y = 40 + random() * (WORLD_HEIGHT - 80);
    let clear = true;
    for (let i = 0; i < track.count; i += 6) {
      const s = track.samples[i];
      if ((s.x - x) * (s.x - x) + (s.y - y) * (s.y - y) < (ROAD_HALF_WIDTH + 70) * (ROAD_HALF_WIDTH + 70)) {
        clear = false;
        break;
      }
    }
    if (clear) trees.push({ x, y, r: 12 + random() * 10 });
  }
  return { trees };
}

/** Create a renderer on a canvas; it scales the world to fit the frame. */
export function createRenderer(canvas, world) {
  const ctx = canvas.getContext('2d');
  const decorations = buildDecorations(world.track);
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    const fit = Math.min(canvas.width / (WORLD_WIDTH + 80), canvas.height / (WORLD_HEIGHT + 80));
    scale = fit;
    offsetX = (canvas.width - WORLD_WIDTH * scale) / 2;
    offsetY = (canvas.height - WORLD_HEIGHT * scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  /** The road as one path through the centreline samples. */
  function traceRoad() {
    const s = world.track.samples;
    ctx.beginPath();
    ctx.moveTo(s[0].x, s[0].y);
    for (let i = 1; i < s.length; i++) ctx.lineTo(s[i].x, s[i].y);
    ctx.closePath();
  }

  function drawGrass() {
    ctx.fillStyle = '#2e6b34';
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    ctx.fillStyle = '#2a6230';
    for (let i = 0; i < 8; i++) {
      if (i % 2 === 0) ctx.fillRect(0, i * 125, WORLD_WIDTH, 62);
    }
    // Infield shadow: a soft darker patch inside the loop.
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.beginPath();
    ctx.ellipse(800, 520, 420, 200, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawRoad() {
    traceRoad();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#2b2f38';
    ctx.lineWidth = ROAD_HALF_WIDTH * 2 + 10;
    ctx.stroke();
    traceRoad();
    ctx.strokeStyle = '#3d434f';
    ctx.lineWidth = ROAD_HALF_WIDTH * 2;
    ctx.stroke();
    traceRoad();
    ctx.strokeStyle = '#565e6d';
    ctx.lineWidth = ROAD_HALF_WIDTH * 2 - 14;
    ctx.stroke();
    // Centre dashes, broken where the road is — they read as speed.
    traceRoad();
    ctx.strokeStyle = 'rgba(232,232,232,0.75)';
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 26]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawStartLine() {
    const s = world.track.samples[0];
    const dx = Math.cos(s.angle);
    const dy = Math.sin(s.angle);
    const nx = -dy;
    const ny = dx;
    const cols = 8;
    const rows = 2;
    const cell = (ROAD_HALF_WIDTH * 2) / cols;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const along = (r - 0.5) * 7;
        const across = -ROAD_HALF_WIDTH + c * cell;
        const cx = s.x + dx * along + nx * across;
        const cy = s.y + dy * along + ny * across;
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f5f5f5' : '#141414';
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(s.angle);
        ctx.fillRect(-4, -cell / 2, 8, cell + 1);
        ctx.restore();
      }
    }
  }

  function drawDecorations() {
    // Grandstand beside the start straight, facing the line.
    ctx.fillStyle = '#8d99ae';
    ctx.fillRect(560, 880, 320, 54);
    ctx.fillStyle = '#ef233c';
    ctx.fillRect(560, 880, 320, 12);
    ctx.fillStyle = '#edf2f4';
    for (let i = 0; i < 10; i++) {
      ctx.fillRect(572 + i * 30, 900, 16, 10);
      ctx.fillRect(572 + i * 30, 916, 16, 10);
    }
    // Tyre stacks guarding the hairpin's outside.
    const stack = (x, y) => {
      ctx.fillStyle = '#16181d';
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f5f5f5';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, Math.PI * 2);
      ctx.stroke();
    };
    stack(1470, 330);
    stack(1470, 390);
    stack(1440, 300);
    // Trees, each a dark canopy with a lighter crown.
    for (const t of decorations.trees) {
      ctx.fillStyle = '#1e4d2a';
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2f7a3d';
      ctx.beginPath();
      ctx.arc(t.x - t.r * 0.2, t.y - t.r * 0.2, t.r * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawSkidMarks(state) {
    for (const m of state.skidMarks) {
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.heading);
      ctx.fillStyle = `rgba(20,20,24,${0.5 * m.life})`;
      ctx.fillRect(-14, -8, 28, 3);
      ctx.fillRect(-14, 5, 28, 3);
      ctx.restore();
    }
  }

  function drawCar(car, isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.heading);
    // Speed streaks behind a fast car.
    if (car.speed > 380) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const y = -12 + i * 12;
        ctx.beginPath();
        ctx.moveTo(-20, y);
        ctx.lineTo(-20 - (car.speed - 380) * 0.06, y);
        ctx.stroke();
      }
    }
    // Shadow, body, nose and cockpit.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.roundRect(-15, -9, 34, 22, 6);
    ctx.fill();
    ctx.translate(-2, -1);
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.roundRect(-16, -10, 36, 20, 6);
    ctx.fill();
    ctx.fillStyle = car.accent;
    ctx.beginPath();
    ctx.roundRect(6, -7, 10, 14, 3);
    ctx.fill();
    ctx.fillStyle = '#101418';
    ctx.beginPath();
    ctx.roundRect(-2, -6, 8, 12, 3);
    ctx.fill();
    // Wheels.
    ctx.fillStyle = '#0c0d10';
    ctx.fillRect(-12, -13, 9, 5);
    ctx.fillRect(-12, 8, 9, 5);
    ctx.fillRect(9, -13, 9, 5);
    ctx.fillRect(9, 8, 9, 5);
    ctx.restore();
    // Name tag above the car, so rivals stay told apart.
    ctx.save();
    ctx.translate(car.x, car.y - 26);
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const w = ctx.measureText(car.name).width + 12;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -10, w, 17, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(car.name, 0, 3);
    ctx.restore();
    if (isPlayer) {
      ctx.save();
      ctx.translate(car.x, car.y);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawParticles(state) {
    for (const p of state.dust) {
      ctx.fillStyle = `rgba(210,190,150,${0.5 * p.life})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5 + (1 - p.life) * 8, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const p of state.sparks) {
      ctx.fillStyle = `rgba(255,200,60,${p.life})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** A HUD panel: dark chip, white text. */
  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(10,14,20,0.72)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
  }

  function drawHud(state, screen, bestLapMs) {
    const player = state.cars[0];
    const lap = Math.min(player.lap + 1, LAPS);
    const pos = playerPosition(state);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    // Top left: lap and position.
    panel(16, 14, 210, 86);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`LAP ${lap}/${LAPS}`, 32, 48);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`POS ${pos}/${state.cars.length}`, 32, 80);
    // Top centre: race clock and best lap.
    panel(VIEW_W / 2 - 130, 14, 260, 86);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(formatTime(state.raceTimeMs), VIEW_W / 2, 48);
    ctx.fillStyle = '#9fb3c8';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(`BEST ${formatTime(bestLapMs)}`, VIEW_W / 2, 78);
    ctx.textAlign = 'left';
    // Top right: speed, big enough to read at a glance.
    panel(VIEW_W - 226, 14, 210, 86);
    ctx.fillStyle = '#06d6a0';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(`${Math.round(player.speed * SPEED_TO_KMH)}`, VIEW_W - 210, 52);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('km/h', VIEW_W - 132, 52);
    ctx.fillStyle = player.offTrack ? '#ffb703' : '#9fb3c8';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(player.offTrack ? 'OFF TRACK — SLOW' : player.drifting ? 'DRIFT!' : 'ON TRACK', VIEW_W - 210, 80);
    // Bottom left: lap times.
    if (state.lapTimesMs.length > 0) {
      const h = 34 + state.lapTimesMs.length * 24;
      panel(16, VIEW_H - h - 14, 220, h);
      ctx.fillStyle = '#9fb3c8';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText('LAP TIMES', 30, VIEW_H - h + 8);
      ctx.fillStyle = '#ffffff';
      ctx.font = '16px system-ui, sans-serif';
      state.lapTimesMs.forEach((t, i) => {
        ctx.fillText(`Lap ${i + 1}`, 30, VIEW_H - h + 32 + i * 24);
        ctx.fillText(formatTime(t), 120, VIEW_H - h + 32 + i * 24);
      });
    }
    // Bottom centre: controls, kept off the road.
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('↑ accelerate · ↓ brake · ← → steer · SPACE drift · P pause · M sound', VIEW_W / 2, VIEW_H - 26);
    ctx.textAlign = 'left';
  }

  function drawCountdown(state) {
    const left = Math.ceil(state.countdownLeft);
    ctx.save();
    ctx.translate(VIEW_W / 2, VIEW_H / 2 - 60);
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < left ? '#e5484d' : '#2b2f38';
      ctx.beginPath();
      ctx.arc(-70 + i * 70, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(left > 0 ? String(left) : 'GO!', 0, 100);
    ctx.restore();
    ctx.textAlign = 'left';
  }

  function drawTitle(state, bestLapMs) {
    ctx.fillStyle = 'rgba(8,12,10,0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('EMBER RIDGE', VIEW_W / 2, 220);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText('G R A N D   P R I X', VIEW_W / 2, 268);
    ctx.fillStyle = '#d7e3ee';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Three laps round the ridge. Four cars. One chequered line.', VIEW_W / 2, 312);
    ctx.fillText('Brake early for the hairpin — the S-curves reward the brave.', VIEW_W / 2, 342);
    ctx.fillStyle = '#06d6a0';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Press SPACE or click to start', VIEW_W / 2, 410);
    ctx.fillStyle = '#9fb3c8';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('↑ accelerate · ↓ brake · ← → steer · SPACE drift · P pause · R restart', VIEW_W / 2, 448);
    if (bestLapMs) {
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText(`Best lap: ${formatTime(bestLapMs)}`, VIEW_W / 2, 486);
    }
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8,12,10,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('P to resume · R to restart', VIEW_W / 2, VIEW_H / 2 + 32);
    ctx.textAlign = 'left';
  }

  function drawResults(state) {
    ctx.fillStyle = 'rgba(8,12,10,0.68)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    const order = [...state.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTimeMs - b.finishTimeMs;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    const playerPos = order.indexOf(state.cars[0]) + 1;
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText(playerPos === 1 ? 'YOU WIN THE RIDGE!' : `FINISHED — ${playerPos}${playerPos === 2 ? 'nd' : playerPos === 3 ? 'rd' : 'th'} PLACE`, VIEW_W / 2, 150);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    let y = 210;
    order.forEach((car, i) => {
      const result = car.finished ? formatTime(car.finishTimeMs) : `Lap ${Math.min(car.lap + 1, LAPS)}/${LAPS}`;
      ctx.fillText(`${i + 1}.  ${car.name} — ${result}`, VIEW_W / 2, y);
      y += 38;
    });
    ctx.fillStyle = '#06d6a0';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(`Best lap: ${formatTime(state.bestLapMs)}`, VIEW_W / 2, y + 16);
    ctx.fillStyle = '#d7e3ee';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Press R to race again', VIEW_W / 2, y + 58);
    ctx.textAlign = 'left';
  }

  /** Paint one frame. `screen` is the screen to show; state holds the race. */
  function draw(state, screen, bestLapMs) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#1d3a24';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // World space: scale the track to fit, then HUD in view space.
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    drawGrass();
    drawRoad();
    drawStartLine();
    drawDecorations();
    drawSkidMarks(state);
    for (const car of state.cars) drawCar(car, car === state.cars[0]);
    drawParticles(state);
    // HUD space: fixed 1280x720 coordinates.
    ctx.setTransform(canvas.width / VIEW_W, 0, 0, canvas.height / VIEW_H, 0, 0);
    if (screen === SCREEN_TITLE) {
      drawHud(state, screen, bestLapMs);
      drawTitle(state, bestLapMs);
    } else if (screen === SCREEN_COUNTDOWN) {
      drawHud(state, screen, bestLapMs);
      drawCountdown(state);
    } else if (screen === SCREEN_PAUSED) {
      drawHud(state, screen, bestLapMs);
      drawPaused();
    } else if (screen === SCREEN_OVER) {
      drawHud(state, screen, bestLapMs);
      drawResults(state);
    } else {
      drawHud(state, screen, bestLapMs);
    }
  }

  return { draw, resize };
}
