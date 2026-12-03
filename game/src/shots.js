// Deterministic screenshot staging (?shot=cover|start|race|finish). Each
// scene is the real game state, frozen mid-moment: same cars, same HUD,
// same track — only the clock is held still for the camera.
import { TRACK_LENGTH, nearestSample, pointAtFraction } from './track.js';

function place(car, fraction, lateral, speed, lap) {
  const spot = pointAtFraction(fraction, lateral);
  car.x = spot.x;
  car.y = spot.y;
  car.angle = spot.angle;
  car.vx = Math.cos(spot.angle) * speed;
  car.vy = Math.sin(spot.angle) * speed;
  car.sampleIndex = spot.index;
  car.prevDist = nearestSample(car.x, car.y, spot.index).dist;
  car.lap = lap;
  car.nextLapAt = lap * TRACK_LENGTH;
  car.progress = (lap - 1) * TRACK_LENGTH + fraction * TRACK_LENGTH;
  car.offTrack = false;
  car.wrongWay = false;
}

function pack(race, centre, lap, speeds) {
  const offsets = [
    [0, -30], [0.02, 36], [0.011, -54], [-0.013, 50],
    [-0.026, -16], [-0.04, 32], [-0.054, -46], [-0.068, 14],
  ];
  race.cars.forEach((car, i) => {
    const [df, lateral] = offsets[i];
    place(car, centre + df, lateral, speeds[i] || 430, lap);
  });
  const order = [...race.cars].sort((a, b) => b.progress - a.progress);
  order.forEach((car, i) => { car.position = i + 1; });
}

export function stageShot(race, shot) {
  race.staged = true;
  if (shot === 'start') {
    race.mode = 'title';
    return;
  }
  race.mode = 'race';
  if (shot === 'cover') {
    // Charging down the harbour straight toward the checkered line, lap 2,
    // third in a tight pack, grandstand and minimap in frame.
    pack(race, 0.02, 2, [512, 505, 498, 486, 470, 452, 438, 420]);
    race.time = 34.4;
    race.player.bestLap = 16.382;
    race.player.lastLap = 17.104;
    race.player.boostTimer = 0.9;
    race.stagedZoom = 0.68;
    race.message = 'LAP 2 / 3';
    race.messageTimer = 99;
  } else if (shot === 'race') {
    // Drifting the lighthouse hairpin on the final lap, boost lit.
    pack(race, 0.812, 3, [388, 372, 360, 348, 332, 318, 300, 284]);
    race.player.angle += 0.38;
    race.player.steer = -0.9;
    race.player.boostTimer = 1.2;
    race.time = 41.7;
    race.player.bestLap = 16.915;
    race.player.lastLap = 17.260;
    race.stagedZoom = 0.82;
    race.message = 'FINAL LAP!';
    race.messageTimer = 99;
    for (let i = 0; i < 26; i++) {
      race.particles.push({
        x: race.player.x - Math.cos(race.player.angle) * (20 + i * 3.2),
        y: race.player.y - Math.sin(race.player.angle) * (20 + i * 3.2) + Math.sin(i * 2.1) * 9,
        vx: 0, vy: 0, life: 0.9, maxLife: 1,
        color: i % 3 === 0 ? 'rgba(230,238,255,0.85)' : 'rgba(25,211,197,0.8)',
        size: 3 + (i % 4),
      });
    }
  } else if (shot === 'finish') {
    pack(race, 0.004, 3, [420, 405, 392, 378, 360, 344, 328, 310]);
    race.mode = 'finish';
    race.time = 52.218;
    const times = [52.218, 53.906, 55.331, 57.02, 58.44, 60.91, 63.63, 66.27];
    race.cars.forEach((car, i) => {
      car.finished = true;
      car.finishTime = times[i];
      car.bestLap = 16.4 + i * 0.83;
    });
    race.player.bestLap = 16.402;
    race.finalOrder = [...race.cars];
  }
}
