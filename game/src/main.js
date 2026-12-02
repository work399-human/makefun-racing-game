// Ember Ridge Rush — entry point: the frame loop, the screens (title /
// countdown / racing / results), the camera that follows the player,
// and the wiring between input, physics, AI, race and rendering.

import { CONFIG, DRIVERS } from './config.js';
import { makeInput } from './input.js';
import { makeCar, stepCar } from './car.js';
import { aiInput } from './ai.js';
import { makeRace, updateRacer, livePosition, formatTime } from './race.js';
import { startPose, TRACK_SAMPLES } from './track.js';
import { drawGround, drawTrack, drawCar, drawHud, drawBanner, drawTitle, drawResults } from './render.js';
import { makeAudio } from './audio.js';
import { parseShot, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;

const input = makeInput();
const audio = makeAudio();
window.__input = input;
window.__trackSamples = TRACK_SAMPLES;

let cars = [];
let race = null;
let screen = 'title';
let paused = false;
let countdownLeft = CONFIG.countdownMs;
let lastBanner = '';
let bannerUntil = 0;
let fanfarePlayed = false;

function newRace() {
  cars = DRIVERS.map((driver, i) => makeCar(driver, i, startPose(i)));
  race = makeRace(DRIVERS.length);
  cars.forEach((car) => { car.race = race.racers[cars.indexOf(car)]; });
  screen = 'countdown';
  countdownLeft = CONFIG.countdownMs;
  lastBanner = '';
  fanfarePlayed = false;
}

// R puts the player back on the centreline at their current sample,
// facing along the track — the recovery from a bad off-track moment.
function resetPlayerToTrack() {
  const car = cars[0];
  const s = TRACK_SAMPLES[car.sample % TRACK_SAMPLES.length];
  car.x = s.x;
  car.y = s.y;
  car.angle = s.angle;
  car.speed = 0;
  car.slide = 0;
}

function showBanner(text, ms) {
  lastBanner = text;
  bannerUntil = performance.now() + ms;
}

function step(dt) {
  if (screen === 'countdown') {
    countdownLeft -= dt * 1000;
    if (countdownLeft <= 0) {
      screen = 'racing';
      race.started = true;
      race.raceTime = 0;
      race.racers.forEach((r) => { r.lapStart = 0; });
      showBanner('GO!', 900);
      audio.beep(880);
    }
    return;
  }
  if (screen !== 'racing') return;
  race.raceTime += dt * 1000;

  // Player.
  stepCar(cars[0], input, dt);
  // Rivals.
  for (let i = 1; i < cars.length; i++) {
    stepCar(cars[i], aiInput(cars[i], cars[0], race.racers[0].lap), dt);
  }
  // Laps, checkpoints, positions.
  const prevCp = race.racers[0].nextCheckpoint;
  const prevLap = race.racers[0].lap;
  cars.forEach((car, i) => updateRacer(race, i, car, dt));
  const me = race.racers[0];
  if (me.nextCheckpoint > prevCp) audio.beep(660);
  if (me.lap > prevLap && me.lap <= CONFIG.lapsToWin) {
    audio.beep(990);
    showBanner(me.lap === CONFIG.lapsToWin ? 'FINAL LAP' : `LAP ${me.lap}`, 1400);
  }
  if (me.finished && !fanfarePlayed) {
    fanfarePlayed = true;
    audio.fanfare();
    showBanner('FINISH!', 2000);
  }
  // Once every racer is home, or the player finished, show results after
  // a short beat so the FINISH banner reads.
  if (me.finished && performance.now() > bannerUntil) {
    screen = 'results';
  }
  audio.update(cars[0].speed, cars[0].dust > 0.4 || Math.abs(cars[0].slide) > 30);
}

function draw() {
  const player = cars[0];
  // Camera: centred on the player, clamped to the world.
  const camX = Math.max(0, Math.min(CONFIG.worldWidth - W, player.x - W / 2));
  const camY = Math.max(0, Math.min(CONFIG.worldHeight - H, player.y - H / 2));
  ctx.save();
  ctx.translate(-camX, -camY);
  drawGround(ctx, { x: camX, y: camY, w: W, h: H });
  drawTrack(ctx);
  // Draw the back markers first so the player reads on top.
  const order = [...cars].sort((a, b) => (a === player ? 1 : b === player ? -1 : 0));
  order.forEach((car) => drawCar(ctx, car));
  ctx.restore();

  window.__cars = cars;
  if (screen === 'title') {
    drawTitle(ctx, W, H, cars);
  } else if (screen === 'countdown') {
    drawHud(ctx, W, H, race, player, livePosition(race, 0));
    const n = Math.ceil(countdownLeft / 1000);
    drawBanner(ctx, W, H, n > 0 ? String(n) : 'GO!', '');
  } else if (screen === 'racing') {
    drawHud(ctx, W, H, race, player, livePosition(race, 0));
    if (paused) drawBanner(ctx, W, H, 'PAUSED', 'Press P to resume');
    else if (performance.now() < bannerUntil) drawBanner(ctx, W, H, lastBanner, '');
  } else if (screen === 'results') {
    drawResults(ctx, W, H, race, cars);
  }
}

function handleKeys() {
  if (input.consume('Enter')) {
    audio.unlock();
    if (screen === 'title' || screen === 'results') newRace();
  }
  if (input.consume('KeyR')) {
    if (screen === 'racing') resetPlayerToTrack();
    else newRace();
  }
  if (input.consume('KeyP')) {
    if (screen === 'racing') paused = !paused;
  }
  if (input.consume('KeyM')) {
    audio.toggleMute();
  }
  const click = input.consumeClick();
  if (click) {
    audio.unlock();
    if (screen === 'title') {
      // Start button: centred, 340x74 at y 300..374 in canvas pixels.
      const rect = canvas.getBoundingClientRect();
      const x = (click.x - rect.left) * (W / rect.width);
      const y = (click.y - rect.top) * (H / rect.height);
      if (x > W / 2 - 170 && x < W / 2 + 170 && y > 300 && y < 374) newRace();
    }
  }
}

let last = performance.now();
let shotStaged = false;
let shotFrozen = false;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (!shotStaged) {
    shotStaged = true;
    const shot = parseShot();
    if (shot) {
      newRace();
      screen = stageShot(shot, cars, race);
      if (screen === 'racing') race.started = true;
      shotFrozen = true;
    } else {
      newRace();
      screen = 'title';
    }
  }

  handleKeys();
  if (!paused && !shotFrozen) step(dt);
  draw();

  // Test hook: the playtest script reads this to confirm the game state.
  window.__gameState = {
    screen,
    lap: race.racers[0].lap,
    pos: livePosition(race, 0),
    speed: Math.round(cars[0].speed),
    sample: cars[0].sample,
    time: Math.round(race.raceTime),
    bestLap: race.racers[0].bestLap,
    paused,
  };
  window.__shotReady = true;
  requestAnimationFrame(frame);
}

newRace();
screen = 'title';
requestAnimationFrame(frame);
