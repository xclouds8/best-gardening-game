// audio.js — all sound is WebAudio synthesis, no audio files, no network.
// Short oscillator blips for actions, a soft pad for the garden ambience.

let ctx = null;
let muted = false;
let padNodes = null;

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq, dur, type, vol, when = 0, slideTo = null) {
  if (muted) return;
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + when;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

export const audio = {
  get muted() { return muted; },
  toggleMute() {
    muted = !muted;
    if (muted) this.stopPad();
    else this.startPad();
    return muted;
  },
  unlock() { ac(); },
  plant() { tone(420, 0.12, 'triangle', 0.16, 0, 620); tone(840, 0.08, 'sine', 0.08, 0.05); },
  water() {
    if (muted) return;
    const a = ac();
    if (!a) return;
    // Splash: filtered noise burst.
    const len = a.sampleRate * 0.25;
    const buf = a.createBuffer(1, len, a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = a.createBufferSource();
    src.buffer = buf;
    const f = a.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 2400;
    const g = a.createGain(); g.gain.value = 0.14;
    src.connect(f).connect(g).connect(a.destination);
    src.start();
    tone(520, 0.18, 'sine', 0.06, 0.02, 300);
  },
  harvest() { tone(660, 0.1, 'triangle', 0.16); tone(880, 0.12, 'triangle', 0.16, 0.07); tone(1320, 0.16, 'sine', 0.1, 0.14); },
  coin() { tone(988, 0.09, 'square', 0.05); tone(1319, 0.14, 'square', 0.05, 0.07); },
  error() { tone(180, 0.15, 'sawtooth', 0.08, 0, 120); },
  endDay() { tone(523, 0.14, 'triangle', 0.12); tone(659, 0.14, 'triangle', 0.12, 0.1); tone(784, 0.22, 'triangle', 0.12, 0.2); },
  season() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'triangle', 0.12, i * 0.11)); },
  startPad() {
    if (muted || padNodes) return;
    const a = ac();
    if (!a) return;
    const g = a.createGain();
    g.gain.value = 0.035;
    g.connect(a.destination);
    const oscs = [261.6, 329.6, 392.0].map((f) => {
      const o = a.createOscillator();
      o.type = 'sine'; o.frequency.value = f;
      o.connect(g); o.start();
      return o;
    });
    padNodes = { g, oscs };
  },
  stopPad() {
    if (!padNodes) return;
    try { padNodes.oscs.forEach((o) => o.stop()); padNodes.g.disconnect(); } catch { /* already stopped */ }
    padNodes = null;
  },
};
