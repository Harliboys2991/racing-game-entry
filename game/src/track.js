// Circuit geometry: a Catmull-Rom loop sampled into evenly spaced points.
// Every car measures its progress against these samples, so lap counting,
// positions, the minimap and wrong-way detection all share one ruler.
import { BOOST_AT, CONTROL_POINTS, TRACK_HALF, WORLD_H, WORLD_W } from './config.js';

const SAMPLES_PER_SEGMENT = 36;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildSamples() {
  const pts = CONTROL_POINTS;
  const raw = [];
  for (let i = 0; i < pts.length; i++) {
    const p0 = pts[(i - 1 + pts.length) % pts.length];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    const p3 = pts[(i + 2) % pts.length];
    for (let j = 0; j < SAMPLES_PER_SEGMENT; j++) {
      raw.push(catmull(p0, p1, p2, p3, j / SAMPLES_PER_SEGMENT));
    }
  }
  // Arc lengths, tangents and a corner-speed hint for the AI drivers.
  const samples = raw.map(([x, y], i) => ({ x, y, dist: 0, angle: 0, curve: 0, index: i }));
  let total = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    a.dist = total;
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  for (let i = 0; i < samples.length; i++) {
    const prev = samples[(i - 6 + samples.length) % samples.length];
    const next = samples[(i + 6) % samples.length];
    samples[i].angle = Math.atan2(next.y - prev.y, next.x - prev.x);
  }
  for (let i = 0; i < samples.length; i++) {
    const here = samples[i].angle;
    let worst = 0;
    for (let k = 4; k <= 34; k += 5) {
      const ahead = samples[(i + k) % samples.length].angle;
      let d = Math.abs(ahead - here) % (Math.PI * 2);
      if (d > Math.PI) d = Math.PI * 2 - d;
      worst = Math.max(worst, d);
    }
    samples[i].curve = worst;
  }
  return { samples, length: total };
}

const built = buildSamples();
export const SAMPLES = built.samples;
export const TRACK_LENGTH = built.length;
export const SAMPLE_COUNT = SAMPLES.length;

export function sampleAt(index) {
  return SAMPLES[((index % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT];
}

// Point at a fraction of a lap (0 = start/finish line), with a lateral offset.
export function pointAtFraction(fraction, lateral = 0) {
  const idx = Math.floor((((fraction % 1) + 1) % 1) * SAMPLE_COUNT);
  const s = SAMPLES[idx];
  const nx = -Math.sin(s.angle);
  const ny = Math.cos(s.angle);
  return { x: s.x + nx * lateral, y: s.y + ny * lateral, angle: s.angle, index: idx };
}

// Nearest centreline sample to a world point. A local window around the car's
// last known sample keeps this cheap and stops progress jumping across the
// infield where the loop folds near itself.
export function nearestSample(x, y, hintIndex = -1) {
  let best = 0;
  let bestD = Infinity;
  const scan = (i) => {
    const s = SAMPLES[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  };
  if (hintIndex >= 0) {
    for (let k = -70; k <= 70; k++) scan(((hintIndex + k) % SAMPLE_COUNT + SAMPLE_COUNT) % SAMPLE_COUNT);
  } else {
    for (let i = 0; i < SAMPLE_COUNT; i++) scan(i);
  }
  const s = SAMPLES[best];
  const nx = -Math.sin(s.angle);
  const ny = Math.cos(s.angle);
  return {
    index: best,
    dist: s.dist,
    angle: s.angle,
    curve: s.curve,
    lateral: (x - s.x) * nx + (y - s.y) * ny,
    gap: Math.sqrt(bestD),
  };
}

export const BOOST_PADS = BOOST_AT.map((f) => pointAtFraction(f, 0));

// Deterministic decoration: trees, lamps, rocks and harbour clutter placed
// away from the asphalt so the island looks dressed but never blocks a car.
function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function scatter(count, seed, minGap, maxGap) {
  const rand = seededRandom(seed);
  const out = [];
  let guard = 0;
  while (out.length < count && guard < count * 60) {
    guard++;
    const x = 120 + rand() * (WORLD_W - 240);
    const y = 110 + rand() * (WORLD_H - 220);
    // Keep decoration on the island, never floating in the sea.
    const island = ((x - 1400) / 1220) ** 2 + ((y - 1020) / 850) ** 2;
    if (island > 0.9) continue;
    const near = nearestSample(x, y);
    if (near.gap < TRACK_HALF + minGap || near.gap > maxGap) continue;
    out.push({ x, y, r: 0.7 + rand() * 0.7, flip: rand() > 0.5 });
  }
  return out;
}

export const TREES = scatter(150, 1234567, 46, 620);
export const ROCKS = scatter(46, 7654321, 30, 420);
export const LAMPS = [];
for (let i = 0; i < SAMPLE_COUNT; i += 24) {
  const s = SAMPLES[i];
  const side = (i / 24) % 2 === 0 ? 1 : -1;
  LAMPS.push({
    x: s.x - Math.sin(s.angle) * (TRACK_HALF + 26) * side,
    y: s.y + Math.cos(s.angle) * (TRACK_HALF + 26) * side,
  });
}

// Fixed landmarks the screenshots can be recognised by.
export const LIGHTHOUSE = { x: 188, y: 1135 };
export const HARBOUR = { x: 1420, y: 1810 };
export const GRANDSTAND = pointAtFraction(0.045, -(TRACK_HALF + 150));
export const FINISH = SAMPLES[0];
