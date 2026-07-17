// Âm thanh sinh bằng Web Audio (kiểu jsfxr) — không cần file asset.
// initAudio() phải được gọi từ 1 user gesture (nút Play) trước khi phát.

let ctx = null;

export function initAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

function tone({ freq, end = null, dur = 0.1, type = 'square', vol = 0.12, delay = 0 }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (end !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, end), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise({ dur = 0.3, vol = 0.15, delay = 0, lowpass = 800 }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  catchWater() { tone({ freq: 660, end: 990, dur: 0.08, type: 'square', vol: 0.08 }); },
  catchFert() {
    tone({ freq: 330, end: 440, dur: 0.09, type: 'triangle', vol: 0.14 });
    tone({ freq: 550, end: 740, dur: 0.12, type: 'triangle', vol: 0.12, delay: 0.07 });
  },
  miss() { tone({ freq: 200, end: 140, dur: 0.08, type: 'sawtooth', vol: 0.04 }); },
  stageUp() {
    [523, 659, 784, 1047].forEach((f, i) =>
      tone({ freq: f, dur: 0.12, type: 'square', vol: 0.1, delay: i * 0.07 }));
  },
  buy() {
    tone({ freq: 880, dur: 0.06, type: 'square', vol: 0.1 });
    tone({ freq: 1175, dur: 0.1, type: 'square', vol: 0.1, delay: 0.06 });
  },
  bucket() {
    tone({ freq: 300, end: 720, dur: 0.18, type: 'sine', vol: 0.12 });
    noise({ dur: 0.28, vol: 0.1, lowpass: 1400, delay: 0.04 });
  },
  deny() { tone({ freq: 160, end: 110, dur: 0.15, type: 'square', vol: 0.1 }); },
  overtime() {
    tone({ freq: 90, end: 60, dur: 0.5, type: 'sawtooth', vol: 0.16 });
    tone({ freq: 1320, dur: 0.09, type: 'square', vol: 0.08, delay: 0.1 });
    tone({ freq: 1320, dur: 0.09, type: 'square', vol: 0.08, delay: 0.28 });
  },
  disasterHit() {
    noise({ dur: 0.45, vol: 0.25, lowpass: 500 });
    tone({ freq: 130, end: 45, dur: 0.5, type: 'sawtooth', vol: 0.2 });
  },
  lose() {
    [392, 330, 262, 196].forEach((f, i) =>
      tone({ freq: f, dur: 0.16, type: 'triangle', vol: 0.12, delay: 0.35 + i * 0.13 }));
  },
  win() {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) =>
      tone({ freq: f, dur: 0.16, type: 'square', vol: 0.11, delay: i * 0.11 }));
    noise({ dur: 0.6, vol: 0.06, lowpass: 4000, delay: 0.5 });
  },
};
