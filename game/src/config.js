// Aurora Coast GP — shared constants for the dusk harbour circuit.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2800;
export const WORLD_H = 1960;
export const TRACK_HALF = 96; // half the asphalt width, in world units
export const TOTAL_LAPS = 3;
export const RACER_COUNT = 8;

// The eight cars on the grid. The player always drives the aurora-teal car.
export const RACERS = [
  { name: 'YOU', color: '#19d3c5', trim: '#0b3b4a', skill: 1.0, player: true },
  { name: 'MIRA', color: '#ff5470', trim: '#4a1020', skill: 0.985 },
  { name: 'KOBO', color: '#ffb02e', trim: '#4a2c05', skill: 0.972 },
  { name: 'SABLE', color: '#8b7bff', trim: '#241a4d', skill: 0.961 },
  { name: 'REN', color: '#4da3ff', trim: '#0d2c52', skill: 0.949 },
  { name: 'IVY', color: '#58d977', trim: '#123d20', skill: 0.938 },
  { name: 'OTTO', color: '#f2f2f2', trim: '#333a45', skill: 0.926 },
  { name: 'LUNA', color: '#ff8ad8', trim: '#4d1238', skill: 0.914 },
];

// Control points of the circuit centreline, clockwise from the start straight
// on the south shore. The loop is deliberately readable in one glance: a long
// harbour straight, a lighthouse hairpin in the west, a fast northern sweep
// and a tightening eastern esses back down to the finish.
export const CONTROL_POINTS = [
  [760, 1560], [1250, 1600], [1750, 1560], [2180, 1420],
  [2400, 1160], [2320, 880], [2050, 700], [2150, 430],
  [1880, 270], [1450, 330], [1120, 240], [760, 330],
  [470, 560], [330, 900], [420, 1230], [560, 1460],
];

// Boost pads sit on the racing line at these fractions of a lap.
export const BOOST_AT = [0.16, 0.47, 0.78];

export const COLORS = {
  seaDeep: '#123a63',
  sea: '#1b5a8a',
  seaFoam: '#bfe9ff',
  sand: '#e8c98f',
  grass: '#2e7d5b',
  grassDark: '#256a4c',
  asphalt: '#343a46',
  asphaltEdge: '#f4f1e6',
  kerbRed: '#e23b3b',
  ink: '#101623',
  panel: 'rgba(13,20,36,0.82)',
  panelEdge: 'rgba(140,220,255,0.35)',
  text: '#f4f8ff',
  dim: '#a9bedd',
  gold: '#ffd166',
  teal: '#19d3c5',
};

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Smallest signed turn from angle a to angle b, in (-PI, PI].
export function angleDelta(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
