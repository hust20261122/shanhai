// 全合成音频：古琴拨弦（Karplus–Strong）、编钟、锣、鼓与噪声音效；五声音阶生成式背景音乐
// 省电：切后台 / 长时间闲置时淡出并挂起 AudioContext（音频线程停止唤醒）；音乐关闭且无音效时也挂起；
// 拨弦音色在生成缓冲时就做好低通，不再每个音符挂一个滤波器；调度器 200ms 一次、挂起时停表。
import { settings } from './state.js';

let ctx = null;
let master, sfxBus, musicBus, revIn, noiseBuf;
let asleep = false; // 闲置挂起中
let quietT = null; // 无音乐时的自动挂起计时
const cache = new Map();
// 五音对应五行：宫土 商金 角木 徵火 羽水
const EL_SEMI = { earth: 0, metal: 2, wood: 4, fire: 7, water: 9, none: 12 };
const PENTA = [0, 2, 4, 7, 9];
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

export function audioReady() {
  return !!ctx && ctx.state === 'running';
}
export function unlockAudio() {
  try {
    if (!ctx) init();
    if (ctx && ctx.state === 'suspended') ctx.resume();
  } catch (e) {
    /* 静默失败 */
  }
}
function init() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC({ latencyHint: 'interactive' });
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.ratio.value = 4;
  master = ctx.createGain();
  master.gain.value = MASTER;
  master.connect(comp).connect(ctx.destination);
  sfxBus = ctx.createGain();
  musicBus = ctx.createGain();
  sfxBus.connect(master);
  musicBus.connect(master);
  // 混响
  const conv = ctx.createConvolver();
  conv.buffer = impulse(2.2, 2.6); // 更短的冲激响应：卷积开销约减 1/3，听感几乎不变
  revIn = ctx.createGain();
  const revOut = ctx.createGain();
  revOut.gain.value = 0.42;
  revIn.connect(conv).connect(revOut).connect(master);
  // 噪声
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  applyVolumes();
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) {
      stopTimer();
      ctx.suspend();
    } else if (!asleep) {
      ctx.resume().then(startTimer, () => {});
    }
  });
}
const MASTER = 0.9;
export function applyVolumes() {
  if (!ctx) return;
  sfxBus.gain.value = settings.sfx * 0.9;
  musicBus.gain.value = settings.music * 0.5;
  // 音乐从 0 调高时补上背景乐；调到 0 时停掉（省下持续低音与调度）
  if (settings.music <= 0 && M.mode) {
    const want = M.mode;
    stopMusic();
    M.want = want;
  } else if (settings.music > 0 && !M.mode && M.want) playMusic(M.want);
  armQuiet();
}

// 闲置挂起 / 唤醒（由 idle.js 调用）
export function audioSleep() {
  if (!ctx || asleep || ctx.state !== 'running') return;
  asleep = true;
  const t = ctx.currentTime;
  master.gain.cancelScheduledValues(t);
  master.gain.setValueAtTime(master.gain.value, t);
  master.gain.linearRampToValueAtTime(0, t + 1.2);
  setTimeout(() => {
    if (asleep && ctx) {
      stopTimer();
      ctx.suspend();
    }
  }, 1300);
}
export function audioWake() {
  if (!ctx || !asleep) return;
  asleep = false;
  ctx.resume().then(() => {
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(0, t);
    master.gain.linearRampToValueAtTime(MASTER, t + 0.6);
    startTimer();
  }, () => {});
}
// 闲置多久后挂起音频：有音乐时 60 秒，没有音乐时 6 秒（只剩音效，挂起无感知）
export const audioQuietMs = () => (M.mode && settings.music > 0 ? 60000 : 6000);
// 没有音乐时，最后一个音效结束后几秒自动挂起
function armQuiet() {
  clearTimeout(quietT);
  if (!ctx || M.mode) return;
  quietT = setTimeout(() => {
    if (ctx && !M.mode && ctx.state === 'running' && !asleep) ctx.suspend();
  }, 5000);
}
function impulse(sec, decay) {
  const sr = ctx.sampleRate,
    len = Math.floor(sr * sec);
  const b = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return b;
}

// ---------- 基础发声 ----------
function pluckBuf(freq, dur = 2.4, bright = 0.45) {
  const key = `p${freq.toFixed(2)}_${bright}`;
  if (cache.has(key)) return cache.get(key);
  const sr = ctx.sampleRate,
    len = Math.floor(sr * dur),
    N = Math.max(2, Math.round(sr / freq));
  const buf = ctx.createBuffer(1, len, sr),
    d = buf.getChannelData(0);
  const ring = new Float32Array(N);
  let prev = 0;
  for (let i = 0; i < N; i++) {
    prev += (Math.random() * 2 - 1 - prev) * bright;
    ring[i] = prev;
  }
  const decay = freq > 700 ? 0.9935 : freq > 350 ? 0.9962 : 0.9978;
  let idx = 0,
    max = 0;
  for (let i = 0; i < len; i++) {
    const a = ring[idx],
      b = ring[(idx + 1) % N];
    ring[idx] = (a + b) * 0.5 * decay;
    d[i] = a;
    if (Math.abs(a) > max) max = Math.abs(a);
    idx = (idx + 1) % N;
  }
  const k = max > 0 ? 0.85 / max : 1;
  const fade = Math.floor(len * 0.15);
  // 烘焙一阶低通（≈3.8kHz），代替每个音符一个 BiquadFilter
  const a = 1 - Math.exp((-2 * Math.PI * 3800) / sr);
  let y = 0;
  for (let i = 0; i < len; i++) {
    y += a * (d[i] - y);
    d[i] = y * k * (i > len - fade ? (len - i) / fade : 1);
  }
  cache.set(key, buf);
  return buf;
}
function out(bus, gain, when, pan = 0, send = 0.25) {
  const g = ctx.createGain();
  g.gain.value = gain;
  let node = g;
  if (pan && ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    g.connect(p);
    node = p;
  }
  node.connect(bus);
  if (send > 0) {
    const s = ctx.createGain();
    s.gain.value = send;
    node.connect(s).connect(revIn);
  }
  return g;
}
function pluck(midi, { gain = 0.35, when = 0, bus = sfxBus, pan = 0, send = 0.3, bend = true, bright = 0.45, dur = 2.4 } = {}) {
  const t = ctx.currentTime + when;
  const src = ctx.createBufferSource();
  src.buffer = pluckBuf(mtof(midi), dur, bright);
  if (bend) {
    src.playbackRate.setValueAtTime(1.012, t);
    src.playbackRate.exponentialRampToValueAtTime(1, t + 0.12);
  }
  src.connect(out(bus, gain, t, pan, send));
  src.start(t);
}
function tone(freq, { type = 'sine', gain = 0.2, when = 0, attack = 0.005, dur = 0.4, bus = sfxBus, send = 0.2, glide, pan = 0 } = {}) {
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
  const g = out(bus, 0, t, pan, send);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  o.start(t);
  o.stop(t + dur + 0.05);
}
function noise({ gain = 0.2, when = 0, dur = 0.2, type = 'bandpass', freq = 1500, q = 1, sweep, attack = 0.003, bus = sfxBus, send = 0.15, pan = 0 } = {}) {
  const t = ctx.currentTime + when;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
  f.Q.value = q;
  const g = out(bus, 0, t, pan, send);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g);
  src.start(t, Math.random() * 1.5);
  src.stop(t + dur + 0.05);
}
function bell(freq, { gain = 0.18, when = 0, dur = 2.6, bus = sfxBus, send = 0.45 } = {}) {
  const ratios = [1, 2.76, 5.4, 8.93];
  const amps = [1, 0.45, 0.22, 0.1];
  ratios.forEach((r, i) => tone(freq * r, { gain: gain * amps[i], when, attack: 0.002, dur: dur / (1 + i * 0.6), bus, send }));
}
function gong(freq = 98, { gain = 0.22, when = 0, dur = 4, bus = sfxBus } = {}) {
  [1, 1.48, 1.93, 2.53, 3.1, 4.2].forEach((r, i) => tone(freq * r, { gain: gain / (1 + i * 0.8), when: when + i * 0.004, attack: 0.02 + i * 0.03, dur: dur * (1 - i * 0.1), bus, send: 0.5 }));
  noise({ gain: gain * 0.25, when, dur: 1.2, type: 'lowpass', freq: 900, bus, send: 0.4 });
}
function drum(freq = 110, { gain = 0.45, when = 0, bus = sfxBus } = {}) {
  tone(freq, { gain, when, attack: 0.002, dur: 0.45, glide: freq * 0.42, bus, send: 0.15 });
  noise({ gain: gain * 0.25, when, dur: 0.08, type: 'lowpass', freq: 1200, bus, send: 0.1 });
}

// ---------- 音效 ----------
let lastChainMidi = 0;
// 可发声：上下文存在且未切后台；若因无音乐而自动挂起，就地恢复（挂起期间 currentTime 冻结，排好的音会在恢复后立即响起）
function on() {
  if (!ctx || settings.sfx <= 0 || document.hidden) return false;
  if (ctx.state !== 'running') {
    if (ctx.state === 'closed') return false;
    asleep = false;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(MASTER, ctx.currentTime);
    ctx.resume().then(startTimer, () => {});
  }
  armQuiet();
  return true;
}
export const sfx = {
  click() { if (!on()) return; tone(1250, { type: 'triangle', gain: 0.06, dur: 0.06, send: 0.05 }); tone(620, { type: 'sine', gain: 0.05, dur: 0.08, send: 0.05 }); },
  hover() { if (!on()) return; tone(1800, { gain: 0.015, dur: 0.04, send: 0 }); },
  draw() { if (!on()) return; noise({ gain: 0.05, dur: 0.12, freq: 2600, sweep: 5200, q: 0.8, send: 0.05 }); },
  shuffle() { if (!on()) return; for (let i = 0; i < 6; i++) noise({ gain: 0.04, when: i * 0.04, dur: 0.06, freq: 3000 + i * 200, q: 1, send: 0 }); },
  card(el = 'none') {
    if (!on()) return;
    noise({ gain: 0.07, dur: 0.09, freq: 1800, sweep: 900, q: 0.7, send: 0.05 });
    pluck(60 + EL_SEMI[el], { gain: 0.22, when: 0.02 });
  },
  sheng(el, n) {
    if (!on()) return;
    let m = 60 + EL_SEMI[el];
    if (n <= 2) lastChainMidi = 0;
    while (m <= lastChainMidi) m += 12;
    if (m > 96) m -= 24;
    lastChainMidi = m;
    pluck(m, { gain: 0.38, bright: 0.6 });
    pluck(m + 12, { gain: 0.12, when: 0.06, bright: 0.7 });
    bell(mtof(m + 24), { gain: 0.05, when: 0.02, dur: 1.4 });
  },
  unity() {
    if (!on()) return;
    const seq = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    seq.forEach((s, i) => pluck(55 + s, { gain: 0.26, when: i * 0.045, bright: 0.6 }));
    gong(73, { gain: 0.3, when: 0.1 });
    bell(mtof(84), { gain: 0.12, when: 0.5, dur: 3.5 });
    bell(mtof(91), { gain: 0.08, when: 0.62, dur: 3.5 });
  },
  hit(power = 1, el = 'none') {
    if (!on()) return;
    const g = Math.min(0.5, 0.18 + power * 0.03);
    noise({ gain: g, dur: 0.12, type: 'bandpass', freq: 900, q: 0.8, send: 0.12 });
    tone(140, { gain: g * 0.9, dur: 0.22, glide: 55, send: 0.08 });
    if (el === 'metal') noise({ gain: 0.12, dur: 0.18, type: 'highpass', freq: 3500, sweep: 7000, send: 0.2 });
    if (el === 'fire') noise({ gain: 0.12, dur: 0.35, type: 'lowpass', freq: 2200, sweep: 400, send: 0.2 });
    if (el === 'water') tone(700, { gain: 0.08, dur: 0.2, glide: 1500, send: 0.3 });
    if (el === 'wood') tone(880, { type: 'triangle', gain: 0.06, dur: 0.08, send: 0.1 });
    if (el === 'earth') noise({ gain: 0.16, dur: 0.4, type: 'lowpass', freq: 300, send: 0.15 });
  },
  slash() { if (!on()) return; noise({ gain: 0.16, dur: 0.16, type: 'highpass', freq: 1800, sweep: 8000, q: 0.6, send: 0.15 }); },
  hurt() { if (!on()) return; tone(220, { type: 'sawtooth', gain: 0.07, dur: 0.25, glide: 110, send: 0.1 }); noise({ gain: 0.2, dur: 0.15, freq: 600, send: 0.1 }); },
  block() { if (!on()) return; noise({ gain: 0.1, dur: 0.12, freq: 2400, q: 6, send: 0.2 }); tone(1180, { type: 'triangle', gain: 0.05, dur: 0.25, send: 0.3 }); },
  blocked() { if (!on()) return; tone(900, { type: 'triangle', gain: 0.08, dur: 0.18, send: 0.25 }); noise({ gain: 0.1, dur: 0.08, freq: 3000, q: 4 }); },
  heal() { if (!on()) return; [0, 4, 7, 12].forEach((s, i) => tone(mtof(72 + s), { gain: 0.06, when: i * 0.06, dur: 0.6, send: 0.5 })); },
  buff() { if (!on()) return; [0, 4, 7].forEach((s, i) => pluck(67 + s, { gain: 0.16, when: i * 0.05 })); },
  debuff() { if (!on()) return; tone(400, { type: 'triangle', gain: 0.08, dur: 0.4, glide: 260, send: 0.3 }); },
  burn() { if (!on()) return; noise({ gain: 0.14, dur: 0.5, type: 'lowpass', freq: 1500, sweep: 300, send: 0.2 }); },
  coin() { if (!on()) return; bell(2093, { gain: 0.07, dur: 0.6 }); bell(2637, { gain: 0.05, when: 0.07, dur: 0.6 }); },
  relic() { if (!on()) return; bell(mtof(81), { gain: 0.1, dur: 1.4 }); },
  potion() { if (!on()) return; for (let i = 0; i < 4; i++) tone(500 + Math.random() * 600, { gain: 0.05, when: i * 0.05, dur: 0.12, glide: 1400, send: 0.3 }); },
  sword() { if (!on()) return; noise({ gain: 0.1, dur: 0.18, type: 'highpass', freq: 2500, sweep: 9000, send: 0.2 }); tone(1600 + Math.random() * 300, { gain: 0.025, dur: 0.3, send: 0.4 }); },
  swordAdd() { if (!on()) return; bell(mtof(86), { gain: 0.06, dur: 1 }); noise({ gain: 0.06, dur: 0.2, type: 'highpass', freq: 5000, send: 0.3 }); },
  heat() { if (!on()) return; noise({ gain: 0.08, dur: 0.3, type: 'bandpass', freq: 700, q: 2, send: 0.1 }); },
  explode() { if (!on()) return; drum(70, { gain: 0.6 }); noise({ gain: 0.35, dur: 1, type: 'lowpass', freq: 2500, sweep: 200, send: 0.4 }); gong(65, { gain: 0.12 }); },
  seed() { if (!on()) return; tone(660, { type: 'triangle', gain: 0.05, dur: 0.1, glide: 990, send: 0.2 }); },
  bloom() { if (!on()) return; [0, 4, 7, 11, 14].forEach((s, i) => pluck(72 + s, { gain: 0.15, when: i * 0.04, bright: 0.65 })); },
  turn() { if (!on()) return; bell(mtof(72), { gain: 0.1, dur: 1.8 }); },
  enemyTurn() { if (!on()) return; drum(90, { gain: 0.35 }); drum(90, { gain: 0.25, when: 0.18 }); },
  death() { if (!on()) return; noise({ gain: 0.2, dur: 0.9, type: 'lowpass', freq: 1200, sweep: 120, send: 0.4 }); tone(180, { gain: 0.12, dur: 0.8, glide: 60, send: 0.3 }); },
  victory() { if (!on()) return; [0, 2, 4, 7, 9, 12, 16, 19, 24].forEach((s, i) => pluck(60 + s, { gain: 0.26, when: i * 0.07, bright: 0.6 })); bell(mtof(84), { gain: 0.1, when: 0.65, dur: 3 }); },
  defeat() { if (!on()) return; gong(55, { gain: 0.3 }); [12, 9, 7, 4, 0].forEach((s, i) => pluck(57 + s, { gain: 0.2, when: 0.3 + i * 0.22 })); },
  error() { if (!on()) return; tone(200, { type: 'square', gain: 0.04, dur: 0.12, send: 0 }); tone(150, { type: 'square', gain: 0.04, when: 0.08, dur: 0.12, send: 0 }); },
  page() { if (!on()) return; noise({ gain: 0.06, dur: 0.25, freq: 1800, sweep: 3600, q: 0.5, send: 0.1 }); },
  stamp() { if (!on()) return; drum(160, { gain: 0.25 }); noise({ gain: 0.1, dur: 0.06, freq: 800 }); },
  gong() { if (!on()) return; gong(82, { gain: 0.25 }); },
};

// ---------- 背景音乐（生成式） ----------
const M = { mode: null, want: null, timer: null, next: 0, step: 0, prev: 64, drones: [] };
function startTimer() {
  if (M.mode && !M.timer && ctx && ctx.state === 'running') {
    M.timer = setInterval(tick, 200);
    tick();
  }
}
function stopTimer() {
  if (M.timer) clearInterval(M.timer);
  M.timer = null;
}
const MODES = {
  calm: { bpm: 66, root: 60, scale: PENTA, density: 0.32, low: 48, high: 81, drum: false, drone: [36, 43], flute: 0.04 },
  battle: { bpm: 92, root: 57, scale: [0, 3, 5, 7, 10], density: 0.45, low: 50, high: 79, drum: true, drone: [33, 40], flute: 0 },
  boss: { bpm: 100, root: 57, scale: [0, 3, 5, 7, 10], density: 0.5, low: 45, high: 76, drum: true, heavy: true, drone: [33, 40, 45], flute: 0 },
  night: { bpm: 60, root: 62, scale: PENTA, density: 0.25, low: 50, high: 84, drum: false, drone: [38, 45], flute: 0.06 },
};
function scaleNotes(m) {
  const out = [];
  for (let o = -3; o <= 3; o++) for (const s of m.scale) {
    const n = m.root + o * 12 + s;
    if (n >= m.low && n <= m.high) out.push(n);
  }
  return out;
}
export function playMusic(mode) {
  if (!ctx) return;
  M.want = mode;
  if (M.mode === mode) return;
  stopMusic();
  M.want = mode;
  if (!mode || settings.music <= 0) return armQuiet();
  clearTimeout(quietT);
  if (ctx.state === 'suspended' && !document.hidden) {
    asleep = false;
    master.gain.setValueAtTime(MASTER, ctx.currentTime);
    ctx.resume().then(startTimer, () => {});
  }
  M.mode = mode;
  const m = MODES[mode];
  M.notes = scaleNotes(m);
  M.prev = M.notes[Math.floor(M.notes.length / 2)];
  M.next = ctx.currentTime + 0.3;
  M.step = 0;
  // 持续低音
  for (const d of m.drone) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = mtof(d);
    const g = ctx.createGain();
    g.gain.value = 0;
    g.gain.linearRampToValueAtTime(0.05 / m.drone.length, ctx.currentTime + 3);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07 + Math.random() * 0.05;
    const lg = ctx.createGain();
    lg.gain.value = 0.02 / m.drone.length;
    lfo.connect(lg).connect(g.gain);
    o.connect(g).connect(musicBus);
    const s = ctx.createGain();
    s.gain.value = 0.3;
    g.connect(s).connect(revIn);
    o.start();
    lfo.start();
    M.drones.push({ o, g, lfo });
  }
  startTimer();
}
export function stopMusic() {
  stopTimer();
  M.want = null;
  if (ctx)
    for (const d of M.drones) {
      try {
        d.g.gain.cancelScheduledValues(ctx.currentTime);
        d.g.gain.setValueAtTime(d.g.gain.value, ctx.currentTime);
        d.g.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.2);
        d.o.stop(ctx.currentTime + 1.3);
        d.lfo.stop(ctx.currentTime + 1.3);
      } catch (e) {}
    }
  M.drones = [];
  M.mode = null;
}
function walk() {
  const ns = M.notes;
  let i = ns.indexOf(M.prev);
  if (i < 0) i = Math.floor(ns.length / 2);
  const r = Math.random();
  const stepSize = r < 0.45 ? 1 : r < 0.75 ? 2 : r < 0.9 ? 0 : 3;
  const dir = Math.random() < (i > ns.length * 0.65 ? 0.7 : i < ns.length * 0.3 ? 0.3 : 0.5) ? -1 : 1;
  i = Math.max(0, Math.min(ns.length - 1, i + dir * stepSize));
  M.prev = ns[i];
  return ns[i];
}
function tick() {
  if (!ctx || !M.mode || ctx.state !== 'running') return;
  const m = MODES[M.mode];
  const eighth = 60 / m.bpm / 2;
  if (M.next < ctx.currentTime) M.next = ctx.currentTime + 0.05; // 恢复后不补播积压的音符
  while (M.next < ctx.currentTime + 0.6) {
    const t = M.next - ctx.currentTime;
    const beat = M.step % 8;
    const bar = Math.floor(M.step / 8);
    // 旋律：句子式，偶数小节更密
    const dens = m.density * (bar % 4 === 3 ? 0.5 : 1) * (beat % 2 === 0 ? 1.3 : 0.7);
    if (Math.random() < dens) {
      const n = walk();
      pluck(n, { gain: 0.16 + Math.random() * 0.06, when: Math.max(0, t), bus: musicBus, pan: (Math.random() - 0.5) * 0.6, send: 0.45, bright: 0.38 });
      if (Math.random() < 0.12) pluck(n - 12, { gain: 0.08, when: Math.max(0, t + 0.01), bus: musicBus, send: 0.5, bright: 0.3 });
    }
    // 低音
    if (beat === 0 && (bar % 2 === 0 || m.drum)) pluck(m.root - 24 + (bar % 4 === 2 ? 7 : 0), { gain: 0.14, when: Math.max(0, t), bus: musicBus, send: 0.35, bright: 0.25, dur: 3 });
    // 鼓
    if (m.drum) {
      if (beat === 0) drum(m.heavy ? 70 : 85, { gain: m.heavy ? 0.3 : 0.18, when: Math.max(0, t), bus: musicBus });
      if (m.heavy && beat === 5) drum(80, { gain: 0.16, when: Math.max(0, t), bus: musicBus });
      if (beat === 4) noise({ gain: 0.03, when: Math.max(0, t), dur: 0.05, freq: 4000, q: 2, bus: musicBus, send: 0.1 });
      if (m.heavy && beat === 0 && bar % 4 === 0) gong(55, { gain: 0.08, when: Math.max(0, t), bus: musicBus });
    }
    // 笛
    if (m.flute && beat === 0 && Math.random() < m.flute) {
      const n = walk() + 12;
      flute(n, Math.max(0, t), eighth * (4 + Math.floor(Math.random() * 4)));
    }
    M.next += eighth * (beat % 2 === 0 ? 1.04 : 0.96); // 轻微摇摆
    M.step++;
  }
}
function flute(midi, when, dur) {
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(mtof(midi) * 0.985, t);
  o.frequency.exponentialRampToValueAtTime(mtof(midi), t + 0.15);
  const vib = ctx.createOscillator();
  vib.frequency.value = 5.2;
  const vg = ctx.createGain();
  vg.gain.setValueAtTime(0, t);
  vg.gain.linearRampToValueAtTime(mtof(midi) * 0.008, t + dur * 0.5);
  vib.connect(vg).connect(o.frequency);
  const g = out(musicBus, 0, t, 0.2, 0.6);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.05, t + 0.18);
  g.gain.setValueAtTime(0.05, t + dur * 0.7);
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  o.start(t);
  vib.start(t);
  o.stop(t + dur + 0.1);
  vib.stop(t + dur + 0.1);
  noise({ gain: 0.008, when, dur, type: 'bandpass', freq: mtof(midi) * 2, q: 8, bus: musicBus, send: 0.4, attack: 0.1 });
}

export function haptic(ms = 12) {
  if (settings.haptics && navigator.vibrate) {
    try {
      navigator.vibrate(ms);
    } catch (e) {}
  }
}
