// FILEJET — synthesized UI sounds (no audio files, instant, tiny)
let ctx = null, enabled = true;
function ac() { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } } if (ctx.state === 'suspended') ctx.resume(); return ctx; }
function tone(freq, dur, { type = 'sine', vol = 0.12, at = 0, slide = 0, attack = 0.006 } = {}) {
  const a = ac(); if (!a) return;
  const t = a.currentTime + at;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, { vol = 0.06, at = 0, from = 800, to = 4000 } = {}) {
  const a = ac(); if (!a) return;
  const t = a.currentTime + at, n = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = a.createBufferSource(); s.buffer = buf;
  const f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(a.destination); s.start(t);
}
export const sfx = {
  set enabled(v) { enabled = !!v; }, get enabled() { return enabled; },
  pop() { if (!enabled) return; tone(660, 0.09, { type: 'triangle', vol: 0.08, slide: 240 }); },
  tick() { if (!enabled) return; tone(1400, 0.035, { type: 'square', vol: 0.025 }); },
  tap() { if (!enabled) return; tone(520, 0.06, { type: 'sine', vol: 0.07, slide: 120 }); },
  whoosh() { if (!enabled) return; noise(0.42, { vol: 0.07, from: 500, to: 5000 }); tone(300, 0.35, { vol: 0.04, slide: 500 }); },
  chime() { if (!enabled) return; [784, 988, 1319].forEach((f, i) => tone(f, 0.5, { type: 'sine', vol: 0.07, at: i * 0.075 })); },
  knock() { if (!enabled) return; tone(440, 0.12, { type: 'triangle', vol: 0.12 }); tone(587, 0.16, { type: 'triangle', vol: 0.12, at: 0.14 }); },
  link() { if (!enabled) return; tone(523, 0.12, { vol: 0.08 }); tone(784, 0.22, { vol: 0.08, at: 0.09 }); },
  error() { if (!enabled) return; tone(220, 0.2, { type: 'sawtooth', vol: 0.04, slide: -80 }); },
  scan() { if (!enabled) return; tone(1800, 0.05, { vol: 0.05 }); tone(2400, 0.07, { vol: 0.05, at: 0.06 }); }
};
