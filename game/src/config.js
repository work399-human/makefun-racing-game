// Ember Ridge Rush — tuning constants, one place for every number the
// physics, race and AI modules share. Change a value here and the whole
// game retunes; no other file holds a magic number for these.

export const CONFIG = {
  lapsToWin: 3,
  rivalCount: 3,
  trackWidth: 118,
  kerbWidth: 10,
  // Car physics (pixels and seconds).
  engineAccel: 430,
  brakeAccel: 720,
  reverseAccel: 260,
  maxSpeed: 640,
  maxReverse: 170,
  drag: 0.55,
  offTrackDrag: 2.6,
  grip: 7.5,
  driftGrip: 2.4,
  steerRate: 2.4,
  // AI rubber-banding: rivals speed up when behind, ease off when ahead.
  aiBaseSpeed: 0.86,
  aiCatchup: 0.16,
  aiGiveUp: 0.10,
  // Countdown and race timing.
  countdownMs: 3000,
  // World size in pixels; the camera follows the player inside it.
  worldWidth: 2600,
  worldHeight: 1800,
};

// The four drivers. The player is index 0; the rest are AI rivals.
export const DRIVERS = [
  { name: 'YOU', color: '#ff7a1a', dark: '#c24e00', label: 'EMBER' },
  { name: 'NOVA', color: '#19c8c2', dark: '#0a7d78', label: 'TEAL' },
  { name: 'VEX', color: '#a06bff', dark: '#6b34c9', label: 'VIOLET' },
  { name: 'PIP', color: '#8dff3a', dark: '#57a812', label: 'LIME' },
];
