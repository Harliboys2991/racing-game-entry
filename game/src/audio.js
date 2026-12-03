// Synthesised WebAudio only: engine hum, countdown beeps, boost whoosh,
// checkpoint chime and the finish fanfare. Nothing is loaded from disk.
let ctx = null;
let engineOsc = null;
let engineGain = null;
let muted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 55;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 620;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
  engineOsc.start();
  return ctx;
}

export function setEngine(speedRatio, racing) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  const target = muted || !racing ? 0 : 0.028 + speedRatio * 0.05;
  engineGain.gain.setTargetAtTime(target, t, 0.08);
  engineOsc.frequency.setTargetAtTime(52 + speedRatio * 165, t, 0.06);
}

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function beep(final) {
  tone(final ? 880 : 440, final ? 0.5 : 0.22, 'square', 0.07);
}

export function boostSound() {
  tone(300, 0.45, 'sawtooth', 0.06, 0, 980);
}

export function lapSound() {
  tone(659, 0.16, 'triangle', 0.12);
  tone(988, 0.24, 'triangle', 0.12, 0.13);
}

export function thudSound() {
  tone(90, 0.18, 'sine', 0.18, 0, 45);
}

export function fanfare() {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.42, 'triangle', 0.13, i * 0.16));
}

export function toggleMute() {
  muted = !muted;
  if (muted && engineGain && ctx) engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
  return muted;
}

export function isMuted() {
  return muted;
}
