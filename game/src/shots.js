// Ember Ridge Rush — deterministic screenshot staging. `?shot=start`,
// `?shot=play` or `?shot=end` (plus an optional `seed`) freezes the game
// into a composed scene for the screenshots, so the cover shows the
// title and the grid, the race shot shows a mid-pack fight, and the
// finish shot shows the results. Nothing here runs during normal play.

import { CONFIG } from './config.js';
import { TRACK_SAMPLES, SAMPLE_COUNT } from './track.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function placeOnTrack(car, sampleIndex, lateral, speed) {
  const s = TRACK_SAMPLES[sampleIndex % SAMPLE_COUNT];
  car.x = s.x + s.nx * lateral;
  car.y = s.y + s.ny * lateral;
  car.angle = s.angle;
  car.sample = sampleIndex % SAMPLE_COUNT;
  car.speed = speed;
  car.dust = 0.7;
}

export function parseShot() {
  const q = new URLSearchParams(window.location.search);
  const shot = q.get('shot');
  if (!shot) return null;
  const seed = Number(q.get('seed') || '20261202');
  return { shot, seed };
}

// Stage one of the three scenes. Returns the screen the game should show.
export function stageShot(shot, cars, race) {
  const rng = mulberry32(shot.seed);
  if (shot.shot === 'start') {
    return 'title';
  }
  if (shot.shot === 'play') {
    // Lap 2, mid-pack fight: the player sits 2nd, a rival alongside,
    // dust in the air, speed high.
    const mid = Math.floor(SAMPLE_COUNT * 0.42);
    placeOnTrack(cars[0], mid, -18, 520);
    placeOnTrack(cars[1], mid + 6, 22, 540);
    placeOnTrack(cars[2], mid - 30, -30, 480);
    placeOnTrack(cars[3], mid - 70, 25, 460);
    race.racers.forEach((r, i) => {
      r.lap = 2;
      r.nextCheckpoint = 1;
      r.lapStart = 0;
      r.bestLap = 74230 + i * 1300;
      r.lastLap = 75800 + i * 900;
      r.totalProgress = SAMPLE_COUNT + cars[i].sample;
    });
    race.raceTime = 96120;
    race.started = true;
    return 'racing';
  }
  if (shot.shot === 'end') {
    // The player has just crossed the line to win; rivals trail behind.
    const line = SAMPLE_COUNT - 4;
    placeOnTrack(cars[0], line, 0, 610);
    placeOnTrack(cars[1], line - 40, -25, 560);
    placeOnTrack(cars[2], line - 90, 20, 530);
    placeOnTrack(cars[3], line - 150, -20, 500);
    race.racers.forEach((r, i) => {
      r.lap = CONFIG.lapsToWin + 1;
      r.finished = i === 0;
      r.finishTime = i === 0 ? 234560 : 0;
      r.bestLap = 74100 + i * 1200;
      r.lastLap = 74900 + i * 1100;
      r.totalProgress = CONFIG.lapsToWin * SAMPLE_COUNT + cars[i].sample;
    });
    race.raceTime = 234560;
    race.winner = 0;
    return 'results';
  }
  return 'title';
}
