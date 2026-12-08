// Every sound is synthesised here with the Web Audio API: no files, nothing
// to load, and the crowd is a looped noise bed whose volume follows the play.

let ctx = null;
let master = null;
let crowdGain = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startCrowd();
}

function noiseBuffer(seconds) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    last = 0.97 * last + 0.03 * white; // a soft, rounded hiss, not pure white
    data[i] = last * 6 + white * 0.25;
  }
  return buf;
}

// The stands: a band-passed noise loop that rises when the ball is dangerous.
function startCrowd() {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(2);
  src.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 640;
  band.Q.value = 0.7;
  crowdGain = ctx.createGain();
  crowdGain.gain.value = 0.02;
  src.connect(band).connect(crowdGain).connect(master);
  src.start();
}

// level 0..1: the crowd's excitement.
export function setCrowd(level) {
  if (!crowdGain) return;
  const v = Math.max(0.008, Math.min(1, level) * 0.11);
  crowdGain.gain.setTargetAtTime(v, ctx.currentTime, 0.18);
}

function tone({ freq = 440, slide = 0, dur = 0.15, type = 'sine', vol = 0.25, delay = 0 }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide !== 0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function thump({ dur = 0.12, vol = 0.5, cutoff = 900 }) {
  if (!ctx) return;
  const t0 = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(0.2);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

export const sfx = {
  kick(power = 1) {
    thump({ dur: 0.09 + 0.08 * power, vol: 0.35 + 0.35 * power, cutoff: 720 + 500 * power });
    tone({ freq: 150, slide: -80, dur: 0.07, type: 'triangle', vol: 0.2 });
  },
  pass() {
    thump({ dur: 0.07, vol: 0.28, cutoff: 1100 });
  },
  tackle() {
    thump({ dur: 0.1, vol: 0.4, cutoff: 500 });
    tone({ freq: 90, slide: -40, dur: 0.1, type: 'square', vol: 0.12 });
  },
  save() {
    thump({ dur: 0.12, vol: 0.5, cutoff: 1500 });
    tone({ freq: 320, slide: -180, dur: 0.16, type: 'triangle', vol: 0.2 });
  },
  whistle() {
    tone({ freq: 2100, slide: 240, dur: 0.5, type: 'sine', vol: 0.14 });
    tone({ freq: 2650, slide: 320, dur: 0.5, type: 'sine', vol: 0.1 });
  },
  goal() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => tone({ freq: f, dur: 0.3, type: 'triangle', vol: 0.22, delay: i * 0.09 }));
    thump({ dur: 0.25, vol: 0.5, cutoff: 700 });
  },
  ui() {
    tone({ freq: 660, dur: 0.07, type: 'square', vol: 0.08 });
  },
};
