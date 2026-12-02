// Ember Ridge Rush — drawing the world: sunset canyon ground, the
// asphalt loop with kerbs and a start gantry, tyre walls, trees and
// grandstands, and the cars themselves with speed you can see (dust,
// drift smoke, brake glow). All art is canvas shapes, no images.

import { CONFIG } from './config.js';
import { TRACK_SAMPLES, SAMPLE_COUNT } from './track.js';

function distToTrack(x, y) {
  let best = Infinity;
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const s = TRACK_SAMPLES[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

// Deterministic scenery: seeded so the same track always grows the same
// trees and rocks. A tiny mulberry32, seeded once at load.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry32(20261202);
const TREES = [];
const ROCKS = [];
// Scenery stays clear of the asphalt: nothing grows within the runoff.
for (let i = 0; i < 90; i++) {
  const x = rng() * CONFIG.worldWidth;
  const y = rng() * CONFIG.worldHeight;
  if (distToTrack(x, y) > CONFIG.trackWidth / 2 + 46) {
    TREES.push({ x, y, r: 9 + rng() * 12, hue: rng() });
  }
}
for (let i = 0; i < 46; i++) {
  const x = rng() * CONFIG.worldWidth;
  const y = rng() * CONFIG.worldHeight;
  if (distToTrack(x, y) > CONFIG.trackWidth / 2 + 40) {
    ROCKS.push({ x, y, r: 6 + rng() * 14 });
  }
}

function trackPath(ctx, offset) {
  ctx.beginPath();
  TRACK_SAMPLES.forEach((s, i) => {
    const x = s.x + s.nx * offset;
    const y = s.y + s.ny * offset;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

// The ground: warm dirt with a subtle vignette, drawn once per frame
// under everything else. The camera transform is already applied.
export function drawGround(ctx, cam) {
  const g = ctx.createLinearGradient(0, 0, 0, CONFIG.worldHeight);
  g.addColorStop(0, '#4a2c1c');
  g.addColorStop(0.55, '#5d3a22');
  g.addColorStop(1, '#3d2417');
  ctx.fillStyle = g;
  ctx.fillRect(cam.x - 100, cam.y - 100, cam.w + 200, cam.h + 200);
  // Distant ridge silhouettes, drawn in world space along the top edge.
  ctx.fillStyle = 'rgba(58, 28, 52, 0.55)';
  ctx.beginPath();
  ctx.moveTo(0, 260);
  for (let x = 0; x <= CONFIG.worldWidth; x += 130) {
    ctx.lineTo(x, 150 + Math.sin(x * 0.004) * 70 + Math.cos(x * 0.0013) * 50);
  }
  ctx.lineTo(CONFIG.worldWidth, 260);
  ctx.closePath();
  ctx.fill();
}

export function drawTrack(ctx) {
  // Dirt runoff ring, then asphalt, then edge lines.
  trackPath(ctx, 0);
  ctx.lineWidth = CONFIG.trackWidth + 44;
  ctx.strokeStyle = '#7a5230';
  ctx.lineJoin = 'round';
  ctx.stroke();
  trackPath(ctx, 0);
  ctx.lineWidth = CONFIG.trackWidth;
  ctx.strokeStyle = '#33333c';
  ctx.stroke();
  // Centre dashes.
  ctx.setLineDash([26, 34]);
  trackPath(ctx, 0);
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(240, 240, 230, 0.75)';
  ctx.stroke();
  ctx.setLineDash([]);
  // Red/white kerbs on both edges, drawn as short dashes along the rim.
  for (const side of [-1, 1]) {
    for (let i = 0; i < SAMPLE_COUNT; i += 6) {
      const s = TRACK_SAMPLES[i];
      const nx = s.nx * side;
      const ny = s.ny * side;
      const ex = s.x + nx * (CONFIG.trackWidth / 2 + 4);
      const ey = s.y + ny * (CONFIG.trackWidth / 2 + 4);
      ctx.fillStyle = (Math.floor(i / 6) % 2 === 0) ? '#e33' : '#f5f0e6';
      ctx.beginPath();
      ctx.arc(ex, ey, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Tyre walls: dark rings just outside the kerbs at the hairpin.
  ctx.fillStyle = '#1d1d22';
  for (let i = 300; i < 420; i += 8) {
    const s = TRACK_SAMPLES[i];
    ctx.beginPath();
    ctx.arc(s.x + s.nx * (CONFIG.trackWidth / 2 + 26), s.y + s.ny * (CONFIG.trackWidth / 2 + 26), 9, 0, Math.PI * 2);
    ctx.fill();
  }
  drawStartLine(ctx);
  drawGrandstand(ctx);
}

// Checkered start/finish line plus the gantry over it.
function drawStartLine(ctx) {
  const s = TRACK_SAMPLES[0];
  const half = CONFIG.trackWidth / 2;
  const cols = 8;
  const rows = 3;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const across = -half + (c + 0.5) * (CONFIG.trackWidth / cols);
      const along = (r - 1) * 7;
      const x = s.x + s.nx * across + Math.cos(s.angle) * along;
      const y = s.y + s.ny * across + Math.sin(s.angle) * along;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#fff';
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(s.angle);
      ctx.fillRect(-4, -CONFIG.trackWidth / cols / 2, 8, CONFIG.trackWidth / cols);
      ctx.restore();
    }
  }
  // Gantry posts and banner.
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(s.x - s.nx * (half + 8), s.y - s.ny * (half + 8));
  ctx.lineTo(s.x - s.nx * (half + 8), s.y - s.ny * (half + 8) - 46);
  ctx.moveTo(s.x + s.nx * (half + 8), s.y + s.ny * (half + 8));
  ctx.lineTo(s.x + s.nx * (half + 8), s.y + s.ny * (half + 8) - 46);
  ctx.stroke();
  ctx.fillStyle = '#ff7a1a';
  ctx.fillRect(s.x - s.nx * (half + 8), s.y - s.ny * (half + 8) - 52, CONFIG.trackWidth + 16, 14);
  ctx.fillStyle = '#1a0f14';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBER RIDGE', s.x, s.y - s.ny * (half + 8) - 41);
  ctx.textAlign = 'left';
}

// A grandstand and a few trees beside the main straight.
function drawGrandstand(ctx) {
  const s = TRACK_SAMPLES[12];
  const gx = s.x + s.nx * (CONFIG.trackWidth / 2 + 90);
  const gy = s.y + s.ny * (CONFIG.trackWidth / 2 + 90);
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(s.angle);
  ctx.fillStyle = '#8a6d3b';
  ctx.fillRect(-90, -46, 180, 92);
  ctx.fillStyle = '#c9a86a';
  for (let r = 0; r < 4; r++) ctx.fillRect(-84, -40 + r * 22, 168, 14);
  ctx.fillStyle = '#ff7a1a';
  ctx.fillRect(-90, -52, 180, 10);
  ctx.restore();
  // Scattered trees and rocks, kept clear of the asphalt by the wall gap.
  for (const t of TREES) {
    ctx.fillStyle = t.hue > 0.5 ? '#3f6b2a' : '#2f5230';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(t.x + 3, t.y + 4, t.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#6e6a63';
  for (const r of ROCKS) {
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// One car: a top-down silhouette with a nose, cabin, rear wing, number
// roundel and brake glow, plus dust when it slides or runs off-track.
export function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Drift smoke / dust puffs behind the car.
  if (car.dust > 0.1) {
    ctx.fillStyle = `rgba(214, 186, 150, ${0.35 * car.dust})`;
    for (let i = 0; i < 3; i++) {
      const bx = -26 - i * 9 - car.speed * 0.02 * i;
      ctx.beginPath();
      ctx.arc(bx, (i - 1) * 12, 7 + i * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 4, 24, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  ctx.fillStyle = car.driver.color;
  roundRect(ctx, -24, -11, 48, 22, 7);
  ctx.fill();
  // Nose stripe and cabin.
  ctx.fillStyle = car.driver.dark;
  ctx.fillRect(8, -11, 16, 22);
  ctx.fillStyle = '#20242e';
  roundRect(ctx, -6, -8, 16, 16, 4);
  ctx.fill();
  // Rear wing.
  ctx.fillStyle = car.driver.dark;
  ctx.fillRect(-27, -13, 5, 26);
  // Brake glow when slowing hard.
  if (car.speed > 60 && car.steerVis !== 0) {
    ctx.fillStyle = 'rgba(255, 60, 30, 0.8)';
    ctx.fillRect(-29, -9, 3, 5);
    ctx.fillRect(-29, 4, 3, 5);
  }
  // Number roundel on the roof.
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(2, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111';
  ctx.font = 'bold 8px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.driver.label[0]), 2, 0.5);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---- HUD (screen space): big, readable even when the screenshot is shrunk ----

export function drawHud(ctx, W, H, race, playerCar, position) {
  const r = race.racers[0];
  ctx.save();
  // Top bar.
  ctx.fillStyle = 'rgba(12, 8, 12, 0.72)';
  ctx.fillRect(0, 0, W, 64);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(r.lap, CONFIG.lapsToWin)}/${CONFIG.lapsToWin}`, 18, 42);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`POS ${position}/4`, 190, 42);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(`TIME ${formatTimeShort(race.raceTime)}`, 330, 40);
  ctx.fillStyle = '#cfe8ff';
  ctx.fillText(`BEST ${formatTimeShort(r.bestLap)}`, 560, 40);
  ctx.fillStyle = '#9dff6e';
  ctx.fillText(`LAST ${formatTimeShort(r.lastLap)}`, 800, 40);
  // Speed, bottom right, big.
  const kmh = Math.round(Math.abs(playerCar.speed) * 0.32);
  ctx.fillStyle = 'rgba(12, 8, 12, 0.72)';
  roundRect(ctx, W - 250, H - 108, 232, 92, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 52px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(kmh), W - 66, H - 42);
  ctx.font = 'bold 18px sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('km/h', W - 26, H - 42);
  // Speed bar under the number.
  ctx.fillStyle = '#333';
  ctx.fillRect(W - 232, H - 30, 196, 10);
  ctx.fillStyle = kmh > 170 ? '#ff5a3c' : '#ffd23e';
  ctx.fillRect(W - 232, H - 30, 196 * Math.min(1, kmh / 205), 10);
  ctx.textAlign = 'left';
  drawMinimap(ctx, W, H, race);
  ctx.restore();
}

function formatTimeShort(ms) {
  if (!ms || ms <= 0) return '--:--.---';
  const total = Math.floor(ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const mm = total % 1000;
  return `${m}:${String(s).padStart(2, '0')}.${String(mm).padStart(3, '0')}`;
}

// Minimap: the whole loop shrunk into the top-right corner, with a dot
// per car — the player in white, rivals in their colours.
function drawMinimap(ctx, W, H, race) {
  const mw = 210;
  const mh = 132;
  const mx = W - mw - 16;
  const my = 76;
  ctx.fillStyle = 'rgba(12, 8, 12, 0.72)';
  roundRect(ctx, mx - 8, my - 8, mw + 16, mh + 16, 10);
  ctx.fill();
  const sx = mw / CONFIG.worldWidth;
  const sy = mh / CONFIG.worldHeight;
  ctx.strokeStyle = '#e8e4da';
  ctx.lineWidth = 5;
  ctx.beginPath();
  TRACK_SAMPLES.forEach((s, i) => {
    const x = mx + s.x * sx;
    const y = my + s.y * sy;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  // Car dots, passed in through window.__cars by main.js.
  const cars = window.__cars || [];
  cars.forEach((car, i) => {
    ctx.fillStyle = i === 0 ? '#fff' : car.driver.color;
    ctx.beginPath();
    ctx.arc(mx + car.x * sx, my + car.y * sy, i === 0 ? 6 : 5, 0, Math.PI * 2);
    ctx.fill();
    if (i === 0) {
      ctx.strokeStyle = '#ff7a1a';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  });
}

// Centre banner text (countdown, FINAL LAP, FINISH) with a dark plate.
export function drawBanner(ctx, W, H, text, sub) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 84px sans-serif';
  const w = ctx.measureText(text).width + 90;
  ctx.fillStyle = 'rgba(12, 8, 12, 0.78)';
  roundRect(ctx, (W - w) / 2, H / 2 - 130, w, 150, 18);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(text, W / 2, H / 2 - 24);
  if (sub) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(sub, W / 2, H / 2 + 6);
  }
  ctx.restore();
}

// Title screen: the game name, the grid, controls and a Start button
// the mouse can click. The camera sits above the start line.
export function drawTitle(ctx, W, H, cars) {
  ctx.save();
  ctx.fillStyle = 'rgba(16, 8, 10, 0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 92px sans-serif';
  ctx.fillText('EMBER RIDGE RUSH', W / 2, 150);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('3 LAPS  ·  4 DRIVERS  ·  ONE SUNSET CANYON', W / 2, 200);
  ctx.font = '22px sans-serif';
  ctx.fillStyle = '#ffe9c4';
  ctx.fillText('Arrows / WASD to drive  ·  SPACE handbrake drift  ·  R reset  ·  P pause  ·  M mute', W / 2, 250);
  // Start button.
  ctx.fillStyle = '#ff7a1a';
  roundRect(ctx, W / 2 - 170, 300, 340, 74, 14);
  ctx.fill();
  ctx.fillStyle = '#1a0f14';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('START RACE', W / 2, 349);
  // The grid, listed by driver.
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText('ON THE GRID', W / 2, 440);
  cars.forEach((car, i) => {
    const y = 478 + i * 34;
    ctx.fillStyle = car.driver.color;
    ctx.beginPath();
    ctx.arc(W / 2 - 130, y - 7, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${car.driver.name}`, W / 2 - 108, y);
    ctx.textAlign = 'center';
  });
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#c9b8a8';
  ctx.fillText('Press ENTER or click START RACE', W / 2, 640);
  ctx.restore();
}

// Results screen: total time, best lap, positions, restart hint.
export function drawResults(ctx, W, H, race, cars) {
  ctx.save();
  ctx.fillStyle = 'rgba(16, 8, 10, 0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  const player = race.racers[0];
  const pos = livePositionOf(race, 0);
  ctx.fillStyle = pos === 1 ? '#ffd23e' : '#fff';
  ctx.font = 'bold 72px sans-serif';
  ctx.fillText(pos === 1 ? 'YOU WIN!' : `FINISH — P${pos}`, W / 2, 150);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`TOTAL ${formatTimeShort(player.finishTime)}   BEST LAP ${formatTimeShort(player.bestLap)}`, W / 2, 210);
  // Standings.
  const order = cars.map((car, i) => ({ i, p: race.racers[i].totalProgress, t: race.racers[i].finishTime }))
    .sort((a, b) => b.p - a.p || a.t - b.t);
  ctx.font = 'bold 26px sans-serif';
  order.forEach((row, rank) => {
    const y = 280 + rank * 44;
    const car = cars[row.i];
    ctx.fillStyle = car.driver.color;
    ctx.beginPath();
    ctx.arc(W / 2 - 150, y - 8, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.fillText(`${rank + 1}. ${car.driver.name}`, W / 2 - 128, y);
    ctx.textAlign = 'right';
    ctx.fillText(formatTimeShort(row.t), W / 2 + 170, y);
    ctx.textAlign = 'center';
  });
  ctx.fillStyle = '#ffe9c4';
  ctx.font = '22px sans-serif';
  ctx.fillText('Press ENTER or R to race again', W / 2, 500);
  ctx.restore();
}

function livePositionOf(race, index) {
  const mine = race.racers[index].totalProgress;
  let pos = 1;
  for (let i = 0; i < race.racers.length; i++) {
    if (i !== index && race.racers[i].totalProgress > mine) pos += 1;
  }
  return pos;
}

