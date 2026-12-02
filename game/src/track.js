// Ember Ridge Rush — the Ember Ridge circuit: a closed loop built from a
// Catmull-Rom spline through hand-placed control points, sampled into a
// dense centerline. Everything that needs "where am I on the track"
// (physics, laps, AI, minimap) reads these samples.

import { CONFIG } from './config.js';

// Control points of the loop, in world pixels. The shape is the point:
// a long main straight, a fast right kink, a tight hairpin, then S-curves
// back to the start gantry. The list closes on itself.
const CONTROL = [
  [420, 900], [520, 520], [900, 320], [1380, 290], [1780, 380],
  [2080, 590], [2200, 980], [2010, 1340], [1640, 1520], [1360, 1330],
  [1120, 1520], [720, 1500], [450, 1240],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sample the spline densely: one point about every 8 px of track.
function buildSamples() {
  const pts = [];
  const n = CONTROL.length;
  const perSeg = 48;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let k = 0; k < perSeg; k++) {
      pts.push(catmullRom(p0, p1, p2, p3, k / perSeg));
    }
  }
  // Heading and cumulative distance for every sample.
  const count = pts.length;
  const samples = pts.map(([x, y], i) => {
    const next = pts[(i + 1) % count];
    const prev = pts[(i - 1 + count) % count];
    const dx = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    return { x, y, nx: -dy / len, ny: dx / len, angle: Math.atan2(dy, dx), dist: 0 };
  });
  let total = 0;
  for (let i = 0; i < count; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % count];
    total += Math.hypot(b.x - a.x, b.y - a.y);
    b.dist = total;
  }
  return { samples, length: total };
}

const { samples, length } = buildSamples();
export const TRACK_SAMPLES = samples;
export const TRACK_LENGTH = length;
export const SAMPLE_COUNT = samples.length;

// Checkpoints sit at 1/4, 1/2 and 3/4 of the lap so cutting the loop
// cannot count a lap: the start line only counts after all three.
export const CHECKPOINTS = [0.25, 0.5, 0.75].map((f) => Math.floor(f * SAMPLE_COUNT));

// Nearest-sample search, seeded from the caller's last index so a car
// moving forward only scans a small window ahead of where it was.
export function nearestSample(x, y, hint) {
  const span = 40;
  let best = hint;
  let bestD = Infinity;
  for (let o = -span; o <= span; o++) {
    const i = (hint + o + SAMPLE_COUNT) % SAMPLE_COUNT;
    const s = samples[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  // If the hint was stale (teleport / reset), fall back to a full scan.
  if (bestD > 120 * 120) {
    for (let i = 0; i < SAMPLE_COUNT; i++) {
      const s = samples[i];
      const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  const s = samples[best];
  const off = Math.abs((x - s.x) * s.nx + (y - s.y) * s.ny);
  return { index: best, distSq: bestD, offTrack: off, onTrack: off <= CONFIG.trackWidth / 2 };
}

// How sharply the track turns `ahead` samples past `index`, as a signed
// angle change: positive means the road bends left. The AI brakes on it.
export function curvatureAhead(index, ahead) {
  const a = samples[index].angle;
  const b = samples[(index + ahead) % SAMPLE_COUNT].angle;
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

// A point on the centerline `ahead` samples past `index`.
export function pointAhead(index, ahead) {
  return samples[(index + ahead) % SAMPLE_COUNT];
}

export function startPose(slot) {
  // Grid slots: two columns behind the start line, player at the back
  // so the opening lap is a fight through the field.
  const row = Math.floor(slot / 2);
  const col = slot % 2;
  const base = samples[0];
  const back = 26 + row * 34;
  const side = (col === 0 ? -1 : 1) * 26;
  return {
    x: base.x - Math.cos(base.angle) * back + base.nx * side,
    y: base.y - Math.sin(base.angle) * back + base.ny * side,
    angle: base.angle,
    sample: 0,
  };
}
