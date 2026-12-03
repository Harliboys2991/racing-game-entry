// Race state and simulation: player physics with drift, seven AI drivers
// following the racing line, lap timing, positions and boost pads.
import { RACERS, TOTAL_LAPS, TRACK_HALF, angleDelta, clamp } from './config.js';
import { BOOST_PADS, SAMPLE_COUNT, TRACK_LENGTH, nearestSample, pointAtFraction, sampleAt } from './track.js';
import { boostSound, lapSound, thudSound } from './audio.js';

const PLAYER_TOP = 545; // world units per second on asphalt
const REVERSE_TOP = 150;
const OFFTRACK_TOP = 235;

export function createRace() {
  const cars = RACERS.map((spec, i) => {
    // Two-by-two grid just behind the finish line, player in fourth.
    const row = Math.floor(i / 2);
    const side = i % 2 === 0 ? -42 : 42;
    const slot = pointAtFraction(1 - (row * 64 + 70) / TRACK_LENGTH, side);
    return {
      spec,
      x: slot.x,
      y: slot.y,
      angle: slot.angle,
      vx: 0,
      vy: 0,
      steer: 0,
      sampleIndex: slot.index,
      lap: 1,
      nextLapAt: TRACK_LENGTH,
      progress: -((row * 64 + 70)),
      prevDist: null,
      lapStart: 0,
      lastLap: null,
      bestLap: null,
      finished: false,
      finishTime: null,
      boostTimer: 0,
      offTrack: false,
      wrongWay: false,
      laneBias: (i % 3 - 1) * 34,
      wobble: i * 1.7,
      position: i + 1,
    };
  });
  return {
    mode: 'title', // title | countdown | race | pause | help | finish
    cars,
    player: cars[0],
    time: 0,
    countdown: 0,
    countdownStep: 4,
    message: '',
    messageTimer: 0,
    particles: [],
    shake: 0,
    staged: false,
    finalOrder: [],
  };
}

export function startCountdown(race) {
  const fresh = createRace();
  race.cars = fresh.cars;
  race.player = fresh.player;
  race.time = 0;
  race.particles = [];
  race.shake = 0;
  race.finalOrder = [];
  race.mode = 'countdown';
  race.countdown = 3.6;
  race.countdownStep = 4;
  race.message = '';
  race.messageTimer = 0;
}

function speedOf(car) {
  return Math.hypot(car.vx, car.vy);
}

export function speedKmh(car) {
  return Math.round(speedOf(car) * 0.37);
}

function spawnParticles(race, x, y, color, count, spread, life) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.3 + Math.random() * 0.7) * spread;
    race.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: life * (0.6 + Math.random() * 0.7),
      maxLife: life,
      color,
      size: 2 + Math.random() * 4,
    });
  }
  if (race.particles.length > 420) race.particles.splice(0, race.particles.length - 420);
}

function updateProgress(race, car, dt) {
  const near = nearestSample(car.x, car.y, car.sampleIndex);
  car.sampleIndex = near.index;
  car.offTrack = Math.abs(near.lateral) > TRACK_HALF;
  if (car.prevDist !== null) {
    let delta = near.dist - car.prevDist;
    if (delta < -TRACK_LENGTH / 2) delta += TRACK_LENGTH;
    if (delta > TRACK_LENGTH / 2) delta -= TRACK_LENGTH;
    // Cap the step at what the car's speed could cover, so cutting a
    // corner cannot inflate progress by jumping samples.
    const maxStep = speedOf(car) * dt * 1.15 + 1;
    if (Math.abs(delta) < 90) car.progress += clamp(delta, -maxStep, maxStep);
  }
  car.prevDist = near.dist;
  const headingDot = Math.cos(car.angle - near.angle);
  car.wrongWay = headingDot < -0.35 && speedOf(car) > 70;

  // Laps count once, at rising progress thresholds, so being shoved back
  // and forth over the line can never count the same lap twice.
  while (race.mode === 'race' && car.progress >= car.nextLapAt) {
    const lapTime = race.time - car.lapStart;
    car.nextLapAt += TRACK_LENGTH;
    car.lap = Math.min(car.lap + 1, TOTAL_LAPS);
    if (lapTime > 6) {
      car.lastLap = lapTime;
      if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
    }
    car.lapStart = race.time;
    if (car.nextLapAt > TOTAL_LAPS * TRACK_LENGTH && !car.finished) {
      car.finished = true;
      car.finishTime = race.time;
      if (car.spec.player) finishRace(race);
    } else if (car.spec.player) {
      lapSound();
      race.message = car.lap === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${car.lap} / ${TOTAL_LAPS}`;
      race.messageTimer = 2.2;
    }
  }
  return near;
}

function finishRace(race) {
  race.mode = 'finish';
  race.finalOrder = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}

function drivePlayer(race, car, input, dt) {
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  let forward = car.vx * fx + car.vy * fy;
  let lateral = -car.vx * fy + car.vy * fx;

  const top = (car.offTrack ? OFFTRACK_TOP : PLAYER_TOP) * (car.boostTimer > 0 ? 1.28 : 1);
  if (input.up) forward += (car.boostTimer > 0 ? 460 : 375) * dt;
  if (input.down) forward -= (forward > 12 ? 520 : 210) * dt;
  forward -= forward * (input.up ? 0.12 : 0.55) * dt;
  if (car.offTrack) forward -= forward * 0.9 * dt;
  forward = clamp(forward, -REVERSE_TOP, top);

  const steerInput = (input.left ? -1 : 0) + (input.right ? 1 : 0) + input.mouseSteer;
  car.steer += (clamp(steerInput, -1, 1) - car.steer) * Math.min(1, dt * 10);
  const speedRatio = clamp(Math.abs(forward) / PLAYER_TOP, 0, 1);
  const turnRate = car.steer * (1.15 + speedRatio * 1.55) * (input.handbrake ? 1.45 : 1);
  if (Math.abs(forward) > 6) {
    car.angle += turnRate * dt * Math.sign(forward) * clamp(Math.abs(forward) / 130, 0, 1);
  }

  // Grip: lateral velocity bleeds away; the handbrake keeps the slide alive.
  const grip = input.handbrake ? 2.1 : 7.5;
  lateral -= lateral * Math.min(1, grip * dt);
  if (input.handbrake && Math.abs(lateral) > 60 && Math.random() < 0.75) {
    spawnParticles(race, car.x - fx * 22, car.y - fy * 22, 'rgba(230,238,255,0.8)', 2, 46, 0.55);
  }
  if (car.offTrack && Math.abs(forward) > 90 && Math.random() < 0.6) {
    spawnParticles(race, car.x, car.y, 'rgba(214,188,130,0.85)', 2, 60, 0.6);
  }

  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  car.vx = nfx * forward - nfy * lateral;
  car.vy = nfy * forward + nfx * lateral;
}

function driveAI(race, car, dt) {
  const speed = speedOf(car);
  const lookAhead = Math.round(14 + speed * 0.055);
  const targetSample = sampleAt(car.sampleIndex + lookAhead);
  let lane = car.laneBias + Math.sin(race.time * 0.35 + car.wobble) * 16;
  // Overtake: if another car sits just ahead, aim for the other side of it
  // instead of shoving it down the straight.
  const headingX = Math.cos(car.angle);
  const headingY = Math.sin(car.angle);
  for (const other of race.cars) {
    if (other === car) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const ahead = dx * headingX + dy * headingY;
    const side = -dx * headingY + dy * headingX;
    if (ahead > 0 && ahead < 120 && Math.abs(side) < 58) {
      lane += side >= 0 ? -78 : 78;
    }
  }
  lane = clamp(lane, -72, 72);
  const tx = targetSample.x - Math.sin(targetSample.angle) * lane;
  const ty = targetSample.y + Math.cos(targetSample.angle) * lane;
  const desired = Math.atan2(ty - car.y, tx - car.x);
  const turn = clamp(angleDelta(car.angle, desired), -1, 1);
  car.steer = turn;
  car.angle += turn * 3.05 * dt * clamp(speed / 160, 0.55, 1);

  // Corner speed from the curvature ahead, scaled by driver skill and a
  // gentle rubber-band so the pack stays in sight of the player.
  const curve = Math.max(targetSample.curve, sampleAt(car.sampleIndex + 26).curve);
  let top = PLAYER_TOP * car.spec.skill * clamp(1.18 - curve * 0.45, 0.55, 1.02);
  const gap = car.progress - race.player.progress;
  if (gap > 900) top *= 0.94;
  if (gap < -900) top *= 1.05;
  if (car.offTrack) top = Math.min(top, OFFTRACK_TOP + 70);
  if (car.boostTimer > 0) top *= 1.22;

  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  let forward = car.vx * fx + car.vy * fy;
  forward += clamp(top - forward, -460 * dt, 272 * dt);
  car.vx = fx * forward;
  car.vy = fy * forward;
}

function collideCars(race) {
  const cars = race.cars;
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = 44;
      if (d2 > min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const push = ((min - d) / d) * 0.5;
      a.x -= dx * push;
      a.y -= dy * push;
      b.x += dx * push;
      b.y += dy * push;
      const rel = Math.abs((a.vx - b.vx) * dx / d + (a.vy - b.vy) * dy / d);
      if (rel > 130 && (a.spec.player || b.spec.player)) {
        thudSound();
        race.shake = Math.min(9, rel * 0.03);
        spawnParticles(race, (a.x + b.x) / 2, (a.y + b.y) / 2, 'rgba(255,209,102,0.9)', 8, 90, 0.4);
      }
      a.vx *= 0.94; a.vy *= 0.94;
      b.vx *= 0.94; b.vy *= 0.94;
    }
  }
}

function checkBoostPads(race, car) {
  if (car.boostTimer > 0.4) return;
  for (const pad of BOOST_PADS) {
    if (Math.hypot(car.x - pad.x, car.y - pad.y) < 58) {
      car.boostTimer = 1.6;
      if (car.spec.player) {
        boostSound();
        race.message = 'BOOST!';
        race.messageTimer = Math.max(race.messageTimer, 0.9);
      }
      spawnParticles(race, car.x, car.y, 'rgba(25,211,197,0.9)', 14, 120, 0.5);
      return;
    }
  }
}

export function updateRace(race, input, dt) {
  if (race.messageTimer > 0) race.messageTimer -= dt;
  race.shake = Math.max(0, race.shake - dt * 22);
  for (const p of race.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  race.particles = race.particles.filter((p) => p.life > 0);

  if (race.mode === 'countdown') {
    race.countdown -= dt;
    const step = Math.ceil(race.countdown - 0.6);
    if (step !== race.countdownStep && step >= 0) race.countdownStep = step;
    if (race.countdown <= 0) {
      race.mode = 'race';
      race.time = 0;
      for (const car of race.cars) car.lapStart = 0;
      race.message = 'GO!';
      race.messageTimer = 1.1;
    }
    return;
  }
  if (race.mode !== 'race') return;

  race.time += dt;
  for (const car of race.cars) {
    if (car.boostTimer > 0) {
      car.boostTimer -= dt;
      if (Math.random() < 0.8) {
        spawnParticles(race, car.x - Math.cos(car.angle) * 26, car.y - Math.sin(car.angle) * 26, 'rgba(25,211,197,0.75)', 2, 34, 0.38);
      }
    }
    if (car.spec.player) drivePlayer(race, car, input, dt);
    else driveAI(race, car, dt);
    car.x += car.vx * dt;
    car.y += car.vy * dt;
    // Soft outer barrier: the island edge pushes cars back to the grass.
    const near = updateProgress(race, car, dt);
    if (Math.abs(near.lateral) > TRACK_HALF + 92) {
      const s = sampleAt(near.index);
      const nx = -Math.sin(s.angle);
      const ny = Math.cos(s.angle);
      const limit = (TRACK_HALF + 92) * Math.sign(near.lateral);
      car.x = s.x + nx * limit;
      car.y = s.y + ny * limit;
      car.vx *= 0.55;
      car.vy *= 0.55;
      if (car.spec.player && speedOf(car) > 160) {
        thudSound();
        race.shake = 6;
      }
    }
    checkBoostPads(race, car);
  }
  collideCars(race);

  const order = [...race.cars].sort((a, b) => b.progress - a.progress);
  order.forEach((car, i) => { car.position = i + 1; });
}

export { SAMPLE_COUNT, TRACK_LENGTH };
