// The track: a closed loop sampled from the control points, plus every query
// the cars and the renderer need — nearest point, progress, corner speed.

import { CONTROL_POINTS, ROAD_HALF_WIDTH } from './config.js';

/** Distance between two neighbouring dense samples, in world units. */
const SAMPLE_SPACING = 4;
/** How many dense samples each side of the last one the lookup scans. */
const LOOKUP_WINDOW = 220;

/** Catmull-Rom point on the closed loop at parameter t (segment + fraction). */
function catmullRom(points, t) {
  const n = points.length;
  const segment = Math.floor(t);
  const f = t - segment;
  const p0 = points[(segment - 1 + n) % n];
  const p1 = points[segment % n];
  const p2 = points[(segment + 1) % n];
  const p3 = points[(segment + 2) % n];
  const f2 = f * f;
  const f3 = f2 * f;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * f + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * f2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * f3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * f + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * f2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * f3),
  ];
}

/** Resample the smooth loop so every dense sample is SAMPLE_SPACING apart. */
function buildSamples() {
  const raw = [];
  const segments = CONTROL_POINTS.length;
  const perSegment = 32;
  for (let s = 0; s < segments; s++) {
    for (let i = 0; i < perSegment; i++) raw.push(catmullRom(CONTROL_POINTS, s + i / perSegment));
  }
  const dense = [raw[0].slice()];
  let ax = raw[0][0];
  let ay = raw[0][1];
  let carry = 0; // distance from the last dense point to the anchor (ax, ay)
  for (let i = 1; i <= raw.length; i++) {
    const b = raw[i % raw.length];
    let dx = b[0] - ax;
    let dy = b[1] - ay;
    let len = Math.hypot(dx, dy);
    while (carry + len >= SAMPLE_SPACING) {
      const step = SAMPLE_SPACING - carry;
      const t = step / len;
      ax += dx * t;
      ay += dy * t;
      dense.push([ax, ay]);
      dx = b[0] - ax;
      dy = b[1] - ay;
      len = Math.hypot(dx, dy);
      carry = 0;
    }
    carry += len;
    ax = b[0];
    ay = b[1];
  }
  return dense;
}

/** Wrap an index into the sample ring. */
function wrap(track, i) {
  const n = track.samples.length;
  return ((i % n) + n) % n;
}

/** Create the track: dense samples with heading and a safe corner speed each. */
export function createTrack() {
  const points = buildSamples();
  const n = points.length;
  const samples = points.map(([x, y], i) => {
    const next = points[(i + 1) % n];
    const prev = points[(i - 1 + n) % n];
    return { x, y, angle: Math.atan2(next[1] - prev[1], next[0] - prev[0]), cornerSpeed: 560 };
  });
  // Corner speed from how sharply the centreline turns ahead: a tight bend
  // ahead of a sample lowers the speed a car can carry through it.
  for (let i = 0; i < n; i++) {
    const ahead = samples[(i + 14) % n];
    const here = samples[i];
    const turn = Math.abs(((ahead.angle - here.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    const bend = turn / (14 * SAMPLE_SPACING); // radians per world unit
    samples[i].cornerSpeed = Math.max(170, Math.min(560, 560 - bend * 52000));
  }
  let length = 0;
  for (let i = 0; i < n; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % n];
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return { samples, count: n, length, roadHalfWidth: ROAD_HALF_WIDTH };
}

/** Nearest sample to a point, scanning a window around a previous index. */
export function nearestSample(track, x, y, hint) {
  const n = track.count;
  let best = hint ?? 0;
  let bestDist = Infinity;
  const start = hint === undefined ? 0 : hint - LOOKUP_WINDOW;
  const end = hint === undefined ? n : hint + LOOKUP_WINDOW;
  for (let k = start; k < end; k++) {
    const i = wrap(track, k);
    const s = track.samples[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return { index: best, distance: Math.sqrt(bestDist) };
}

/** Signed progress delta between two sample indices, in samples. */
export function sampleDelta(track, from, to) {
  const n = track.count;
  let d = to - from;
  if (d > n / 2) d -= n;
  if (d < -n / 2) d += n;
  return d;
}
