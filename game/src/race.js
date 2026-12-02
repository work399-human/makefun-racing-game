// Ember Ridge Rush — the race itself: checkpoint-gated laps, live
// positions, lap times and the finish. A lap only counts when the car
// crossed the start line after passing every checkpoint, so cutting
// across the infield never scores.

import { CONFIG } from './config.js';
import { CHECKPOINTS, SAMPLE_COUNT } from './track.js';

export function makeRace(carCount) {
  const racers = [];
  for (let i = 0; i < carCount; i++) {
    racers.push({
      lap: 1,
      nextCheckpoint: 0,
      crossedLine: false,
      finished: false,
      finishTime: 0,
      lapStart: 0,
      lastLap: 0,
      bestLap: 0,
      totalProgress: 0,
    });
  }
  return {
    racers,
    raceTime: 0,
    started: false,
    countdownLeft: CONFIG.countdownMs,
    finished: false,
    winner: -1,
  };
}

function formatTime(ms) {
  if (!ms || ms <= 0) return '--:--.---';
  const total = Math.floor(ms);
  const minutes = Math.floor(total / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const millis = total % 1000;
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

// Call once per frame for every car, after its physics step.
export function updateRacer(race, index, car, dt) {
  const r = race.racers[index];
  if (r.finished) return;
  const prevSample = car.prevSample ?? car.sample;
  car.prevSample = car.sample;

  // Checkpoint: the car passed this checkpoint's sample since last frame.
  const cp = CHECKPOINTS[r.nextCheckpoint];
  if (passedSample(prevSample, car.sample, cp)) {
    r.nextCheckpoint += 1;
  }

  // Start line: wrapped from the end of the sample ring back to 0.
  if (prevSample > SAMPLE_COUNT - 60 && car.sample < 60) {
    if (r.nextCheckpoint >= CHECKPOINTS.length) {
      const lapTime = race.raceTime - r.lapStart;
      r.lastLap = lapTime;
      if (r.bestLap === 0 || lapTime < r.bestLap) r.bestLap = lapTime;
      r.lap += 1;
      r.lapStart = race.raceTime;
      r.nextCheckpoint = 0;
      if (r.lap > CONFIG.lapsToWin) {
        r.finished = true;
        r.finishTime = race.raceTime;
        if (race.winner === -1) race.winner = index;
      }
    }
  }
  // Overall progress for positions: laps done plus distance along lap.
  r.totalProgress = (Math.min(r.lap, CONFIG.lapsToWin + 1) - 1) * SAMPLE_COUNT
    + (r.finished ? SAMPLE_COUNT : car.sample);
}

// Did the car pass `target` while moving from `from` to `to` this frame?
function passedSample(from, to, target) {
  if (from <= to) return from < target && target <= to;
  return target > from || target <= to;
}

// 1-based live position of car `index` (1 = leading).
export function livePosition(race, index) {
  const mine = race.racers[index].totalProgress;
  let pos = 1;
  for (let i = 0; i < race.racers.length; i++) {
    if (i !== index && race.racers[i].totalProgress > mine) pos += 1;
  }
  return pos;
}

export { formatTime };
