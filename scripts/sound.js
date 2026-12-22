/* All sounds are synthesised with the Web Audio API, so there are no audio files.
   To use your own file instead, fetch + decodeAudioData it here and play it in the matching function. */
import { store } from './utils.js';

let ctx, master, noiseBuf;
let on = store.get('sound') !== 'off';

function ready() {
  if (!on) return false;
  if (!ctx) {
    if (!navigator.userActivation?.hasBeenActive && navigator.userActivation) return false;
    ctx = new AudioContext();
    master = ctx.createGain(); master.gain.value = 0.5;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
  return true;
}

function tone(from, to, dur, { type = 'sine', gain = 0.2, at = 0 } = {}) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function hiss(from, to, dur, { gain = 0.1, q = 1, at = 0 } = {}) {
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.25);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur);
}
/* Engine: detuned saws through a low-pass filter. It revs up, then settles away. */
function engine() {
  const t = ctx.currentTime, g = ctx.createGain(), f = ctx.createBiquadFilter();
  f.type = 'lowpass'; f.Q.value = 3;
  f.frequency.setValueAtTime(260, t); f.frequency.exponentialRampToValueAtTime(1500, t + 0.45); f.frequency.exponentialRampToValueAtTime(180, t + 2.2);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.08); g.gain.setValueAtTime(0.3, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
  for (const [k, d] of [[1, 0], [1, 9], [0.5, -6], [1.5, 4]]) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.detune.value = d;
    o.frequency.setValueAtTime(48 * k, t); o.frequency.exponentialRampToValueAtTime(168 * k, t + 0.42); o.frequency.exponentialRampToValueAtTime(62 * k, t + 1.5);
    o.connect(f); o.start(t); o.stop(t + 2.5);
  }
  f.connect(g).connect(master); hiss(200, 900, 1.6, { gain: 0.08 });
}
const guard = (fn) => (...a) => { if (ready()) fn(...a); };

export const sound = {
  get on() { return on; },
  set(v) { on = v; store.set('sound', v ? 'on' : 'off'); if (!v) sound.holdStop(); },

  squash: guard(() => tone(210, 120, 0.09, { type: 'triangle', gain: 0.3 })),                 // 1 press
  toggle: guard((v) => tone(v ? 300 : 460, v ? 620 : 230, 0.16, { type: 'triangle', gain: 0.3 })), // 1 release
  holdDone: guard(() => engine()),                                                            // 2 engine catches
  magnet: guard(() => tone(900, 1150, 0.05, { gain: 0.035 })),                                // 3
  glide: guard((dir) => { tone(dir > 0 ? 420 : 560, dir > 0 ? 560 : 420, 0.13, { gain: 0.14 }); hiss(1200, 2600, 0.14, { gain: 0.03 }); }), // 4
  handoff: guard((i) => tone(520 * 2 ** ([0, 2, 4, 7, 9, 12][i % 6] / 12), 540 * 2 ** ([0, 2, 4, 7, 9, 12][i % 6] / 12), 0.2, { gain: 0.07 })), // 5
  finish: guard(() => { hiss(900, 3800, 0.4, { gain: 0.05, q: 0.7 }); tone(392, 394, 0.4, { gain: 0.07 }); tone(587, 589, 0.5, { gain: 0.06, at: 0.05 }); }), // paint swatch
  start: guard(() => tone(330, 440, 0.12, { type: 'triangle', gain: 0.18 })),                 // 6 start
  done: guard(() => { tone(660, 665, 0.14, { gain: 0.18 }); tone(990, 995, 0.28, { gain: 0.18, at: 0.1 }); }), // 6 check
  error: guard(() => tone(220, 150, 0.22, { type: 'triangle', gain: 0.22 })),
  open: guard(() => { tone(280, 520, 0.14, { gain: 0.15 }); hiss(600, 2000, 0.13, { gain: 0.04 }); }),  // 7
  close: guard(() => tone(460, 260, 0.1, { gain: 0.1 })),
  expand: guard((v) => hiss(v ? 500 : 2400, v ? 2600 : 600, 0.24, { gain: 0.11, q: 2 })),     // 8
  tilt: guard((v) => hiss(500 + v * 500, 260, 0.2, { gain: 0.03 + v * 0.04, q: 0.8 })),       // 9
  heart: guard((v) => {                                                                       // 10
    if (!v) return tone(420, 180, 0.18, { gain: 0.16 });
    [0, 0.07, 0.13, 0.2].forEach((at, i) => tone(260 + i * 130, 620 + i * 190, 0.1, { gain: 0.17, at }));
  }),

  holdStart: guard(() => {                                                                    // 2 charging
    sound.holdStop();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = 38;           // starter motor
    const lp = ctx.createBiquadFilter(), trem = ctx.createOscillator(), depth = ctx.createGain();
    lp.type = 'lowpass'; lp.frequency.value = 520; trem.frequency.value = 11; depth.gain.value = 0.07;
    trem.connect(depth).connect(g.gain); trem.start(); trem.stop(ctx.currentTime + 6);
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + 0.1);
    o.connect(lp).connect(g).connect(master); o.start(); held = { o, g };
  }),
  holdLevel(p) { if (held) held.o.frequency.setTargetAtTime(38 + p * 26, ctx.currentTime, 0.03); },
  holdStop() {
    if (!held) return;
    const { o, g } = held; held = null;
    g.gain.cancelScheduledValues(ctx.currentTime);
    g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04); o.stop(ctx.currentTime + 0.25);
  }
};
let held = null;
