// Aurora Coast GP — entry point. Fixed-step simulation, canvas rendering,
// screen flow (title → countdown → race → finish) and button handling.
import { VIEW_H, VIEW_W } from './config.js';
import { createRace, speedKmh, startCountdown, updateRace } from './world.js';
import { getButtons, render } from './render.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';
import { beep, ensureAudio, fanfare, setEngine, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const race = createRace();
race.helpFrom = 'title';
let lastCountdownStep = 4;
let announcedMode = '';

function announce(message) {
  status.textContent = message;
}

function beginRace() {
  ensureAudio();
  startCountdown(race);
  lastCountdownStep = 4;
  announce('Countdown started. Three laps around Aurora Coast.');
}

function handleAction(code) {
  ensureAudio();
  if (code === 'KeyM') {
    announce(toggleMute() ? 'Sound muted.' : 'Sound on.');
    return;
  }
  if (code === 'MouseDown') {
    const { x, y } = input.mouse;
    for (const b of getButtons(race.mode)) {
      if (x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h) continue;
      if (b.id === 'start' || b.id === 'again') beginRace();
      else if (b.id === 'help') {
        race.helpFrom = race.mode;
        race.mode = 'help';
      } else if (b.id === 'resume') {
        race.mode = race.helpFrom === 'title' ? 'title' : 'race';
      }
      return;
    }
    return;
  }
  if (race.mode === 'title') {
    if (code === 'Enter' || code === 'Space') beginRace();
    else if (code === 'KeyH') {
      race.helpFrom = 'title';
      race.mode = 'help';
    }
  } else if (race.mode === 'race' || race.mode === 'countdown') {
    if (code === 'KeyP' || code === 'Escape') {
      race.pausedFrom = race.mode;
      race.mode = 'pause';
    } else if (code === 'KeyH') {
      race.helpFrom = 'race';
      race.mode = 'help';
    } else if (code === 'KeyR') beginRace();
  } else if (race.mode === 'pause') {
    if (code === 'KeyP' || code === 'Escape' || code === 'Enter') race.mode = race.pausedFrom || 'race';
    else if (code === 'KeyR') beginRace();
  } else if (race.mode === 'help') {
    if (code === 'KeyH' || code === 'Escape' || code === 'Enter') {
      race.mode = race.helpFrom === 'title' ? 'title' : 'race';
    }
  } else if (race.mode === 'finish') {
    if (code === 'Enter' || code === 'KeyR') beginRace();
  }
}

const input = createInput(canvas, handleAction);

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) stageShot(race, shot);

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 120;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!race.staged) {
    accumulator += dt;
    while (accumulator >= STEP) {
      updateRace(race, input.read(), STEP);
      accumulator -= STEP;
    }
  }
  if (race.mode === 'countdown' && race.countdownStep !== lastCountdownStep) {
    lastCountdownStep = race.countdownStep;
    beep(race.countdownStep < 1);
  }
  if (race.mode !== announcedMode) {
    announcedMode = race.mode;
    if (race.mode === 'race') announce('Green light. Race started.');
    if (race.mode === 'finish') {
      fanfare();
      const place = race.finalOrder.findIndex((c) => c.spec.player) + 1;
      announce(`Race finished. You placed ${place} of 8.`);
    }
  }
  setEngine(Math.min(1, speedKmh(race.player) / 205), race.mode === 'race');
  render(ctx, race, input.mouse, now / 1000);
}
requestAnimationFrame(frame);

// A small handle for automated playtests; harmless in normal play.
window.__game = {
  race,
  start: beginRace,
  snapshot() {
    return {
      mode: race.mode,
      time: race.time,
      lap: race.player.lap,
      position: race.player.position,
      speedKmh: speedKmh(race.player),
      offTrack: race.player.offTrack,
      wrongWay: race.player.wrongWay,
      progress: race.player.progress,
      finished: race.player.finished,
    };
  },
};
