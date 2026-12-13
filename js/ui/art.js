// 程序化美术：宣纸纹理、水墨山水、卡面晕染、圆相笔触
import { EL } from '../core/elements.js';
import { hashStr } from '../core/rng.js';
import { paintShanshui } from './shanshui.js';

// 生成结果缓存（LRU）：山水大图约 300KB/张只留 6 张，其余小图留 160 张，避免长局内存无限增长
const LIMIT = { ls: 6, other: 160 };
const lru = { ls: new Map(), other: new Map() };
const bucket = (k) => (k.startsWith('ls_') ? 'ls' : 'other');
const cache = {
  has: (k) => lru[bucket(k)].has(k),
  get(k) {
    const m = lru[bucket(k)];
    const v = m.get(k);
    m.delete(k);
    m.set(k, v);
    return v;
  },
  set(k, v) {
    const b = bucket(k);
    const m = lru[b];
    m.set(k, v);
    while (m.size > LIMIT[b]) m.delete(m.keys().next().value);
  },
};
function rand(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}
function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// ---------- 宣纸纹理（可平铺） ----------
export function paperTexture(dark = false) {
  const key = 'paper' + dark;
  if (cache.has(key)) return cache.get(key);
  const S = 256;
  const c = canvas(S, S),
    g = c.getContext('2d');
  const r = rand(dark ? 77 : 7);
  g.fillStyle = dark ? '#1d1c1a' : '#efe5cf';
  g.fillRect(0, 0, S, S);
  const img = g.getImageData(0, 0, S, S),
    d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * (dark ? 10 : 14);
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n * 0.9;
  }
  g.putImageData(img, 0, 0);
  // 纤维
  for (let i = 0; i < 160; i++) {
    const x = r() * S,
      y = r() * S,
      len = 6 + r() * 26,
      ang = r() * Math.PI;
    g.strokeStyle = dark ? `rgba(255,240,210,${0.02 + r() * 0.04})` : `rgba(120,95,60,${0.03 + r() * 0.06})`;
    g.lineWidth = 0.4 + r() * 0.8;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(ang) * len * 0.5 + (r() - 0.5) * 6, y + Math.sin(ang) * len * 0.5 + (r() - 0.5) * 6, x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    g.stroke();
  }
  // 斑点
  for (let i = 0; i < 40; i++) {
    g.fillStyle = dark ? `rgba(255,255,255,${r() * 0.03})` : `rgba(140,110,70,${r() * 0.05})`;
    g.beginPath();
    g.arc(r() * S, r() * S, r() * 2.2, 0, 7);
    g.fill();
  }
  const url = c.toDataURL('image/png');
  cache.set(key, url);
  return url;
}

// ---------- 水墨山水（画法见 shanshui.js） ----------
export function landscape(theme, W, H, seed = 1) {
  const key = `ls_${theme}_${W}x${H}_${seed}`;
  if (cache.has(key)) return cache.get(key);
  const k = Math.min(1.5, window.devicePixelRatio || 1);
  const url = paintShanshui(theme, W, H, seed, k).toDataURL('image/jpeg', 0.86);
  cache.set(key, url);
  return url;
}
// ---------- 卡面晕染 ----------
export function cardArt(el, variant = 0) {
  const key = `ca_${el}_${variant}`;
  if (cache.has(key)) return cache.get(key);
  const W = 240,
    H = 140;
  const c = canvas(W, H),
    g = c.getContext('2d');
  const E = EL[el] || EL.none;
  const r = rand(hashStr(el) + variant * 911);
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#f6efdc');
  bg.addColorStop(1, '#eadfc4');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // 墨晕
  for (let i = 0; i < 9; i++) {
    const x = r() * W,
      y = r() * H,
      rad = 20 + r() * 70;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, rgba(E.color, 0.22 + r() * 0.2));
    gr.addColorStop(1, rgba(E.color, 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
  }
  // 笔触
  g.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const cx = r() * W,
      cy = r() * H,
      rad = 30 + r() * 80,
      a0 = r() * 7,
      span = 1 + r() * 2.2;
    for (let k = 0; k < 6; k++) {
      g.strokeStyle = rgba(k % 3 ? E.deep : E.color, 0.05 + r() * 0.08);
      g.lineWidth = 1 + r() * 6;
      g.beginPath();
      g.arc(cx + (r() - 0.5) * 6, cy + (r() - 0.5) * 6, rad + k * 2, a0, a0 + span);
      g.stroke();
    }
  }
  // 元素纹样
  g.strokeStyle = rgba(E.deep, 0.12);
  g.fillStyle = rgba(E.deep, 0.1);
  if (el === 'water') for (let i = 0; i < 6; i++) wave(g, 0, 20 + i * 22 + r() * 6, W, 6 + r() * 4, r);
  if (el === 'fire') for (let i = 0; i < 7; i++) flame(g, r() * W, H + 10, 30 + r() * 60, r);
  if (el === 'wood') for (let i = 0; i < 10; i++) leaf(g, r() * W, r() * H, 6 + r() * 10, r() * 7);
  if (el === 'earth') for (let i = 0; i < 5; i++) { g.lineWidth = 1.2; g.beginPath(); const y = 30 + i * 24; g.moveTo(0, y); for (let x = 0; x <= W; x += 20) g.lineTo(x, y + (r() - 0.5) * 8); g.stroke(); }
  if (el === 'metal') for (let i = 0; i < 6; i++) { g.lineWidth = 0.8 + r() * 1.5; g.beginPath(); const x = r() * W; g.moveTo(x, 0); g.lineTo(x + 40 - r() * 80, H); g.stroke(); }
  if (el === 'none') for (let i = 0; i < 4; i++) { g.lineWidth = 1; g.beginPath(); g.arc(W / 2, H / 2, 20 + i * 18, 0, 7); g.stroke(); }
  // 飞白点
  for (let i = 0; i < 30; i++) {
    g.fillStyle = rgba(E.deep, r() * 0.12);
    g.beginPath();
    g.arc(r() * W, r() * H, r() * 1.8, 0, 7);
    g.fill();
  }
  const url = c.toDataURL('image/jpeg', 0.85);
  cache.set(key, url);
  return url;
}
function wave(g, x0, y, W, a, r) {
  g.lineWidth = 1 + r() * 1.5;
  g.beginPath();
  g.moveTo(x0, y);
  for (let x = x0; x <= W; x += 10) g.quadraticCurveTo(x + 5, y - a, x + 10, y);
  g.stroke();
}
function flame(g, x, y, h, r) {
  g.beginPath();
  g.moveTo(x - h * 0.2, y);
  g.quadraticCurveTo(x - h * 0.3, y - h * 0.5, x + (r() - 0.5) * 10, y - h);
  g.quadraticCurveTo(x + h * 0.3, y - h * 0.5, x + h * 0.2, y);
  g.fill();
}
function leaf(g, x, y, s, a) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.beginPath();
  g.moveTo(0, -s);
  g.quadraticCurveTo(s * 0.6, 0, 0, s);
  g.quadraticCurveTo(-s * 0.6, 0, 0, -s);
  g.fill();
  g.restore();
}

// ---------- 圆相（enso） ----------
export function enso(size, color = '#1c1a17', seed = 1, opts = {}) {
  const key = `enso_${size}_${color}_${seed}_${opts.width || 0}`;
  if (cache.has(key)) return cache.get(key);
  const k = Math.min(2, window.devicePixelRatio || 1);
  const c = canvas(size * k, size * k),
    g = c.getContext('2d');
  g.scale(k, k);
  const r = rand(seed * 7919 + 13);
  const cx = size / 2,
    cy = size / 2,
    R = size * 0.42;
  const a0 = -Math.PI * 0.62 + (r() - 0.5) * 0.6;
  const span = Math.PI * (1.72 + r() * 0.18);
  const maxW = opts.width || size * 0.075;
  const steps = 160;
  for (let hair = 0; hair < 14; hair++) {
    const ho = (hair / 13 - 0.5) * maxW;
    g.strokeStyle = rgba(color, 0.12 + r() * 0.1);
    g.lineCap = 'round';
    let prev = null;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const w = maxW * (t < 0.08 ? 0.7 + t * 4 : 1.05 - t * 0.85);
      if (Math.abs(ho) > w / 2) {
        prev = null;
        continue;
      }
      if (t > 0.6 && r() < (t - 0.6) * 0.5) {
        prev = null;
        continue;
      } // 飞白
      const a = a0 + span * t;
      const rr = R + ho + Math.sin(t * 9 + seed) * size * 0.006;
      const x = cx + Math.cos(a) * rr,
        y = cy + Math.sin(a) * rr;
      if (prev) {
        g.lineWidth = 1.2 + r() * 1.4;
        g.beginPath();
        g.moveTo(prev[0], prev[1]);
        g.lineTo(x, y);
        g.stroke();
      }
      prev = [x, y];
    }
  }
  // 起笔墨团
  const sx = cx + Math.cos(a0) * R,
    sy = cy + Math.sin(a0) * R;
  const gr = g.createRadialGradient(sx, sy, 0, sx, sy, maxW * 0.9);
  gr.addColorStop(0, rgba(color, 0.55));
  gr.addColorStop(1, rgba(color, 0));
  g.fillStyle = gr;
  g.beginPath();
  g.arc(sx, sy, maxW * 0.9, 0, 7);
  g.fill();
  const url = c.toDataURL('image/png');
  cache.set(key, url);
  return url;
}

// ---------- 墨团（按钮/印章底） ----------
export function inkBlot(w, h, color = '#1c1a17', seed = 3) {
  const key = `blot_${w}_${h}_${color}_${seed}`;
  if (cache.has(key)) return cache.get(key);
  const c = canvas(w * 2, h * 2),
    g = c.getContext('2d');
  g.scale(2, 2);
  const r = rand(seed);
  for (let i = 0; i < 26; i++) {
    const x = w * (0.08 + r() * 0.84),
      y = h * (0.2 + r() * 0.6);
    g.fillStyle = rgba(color, 0.08 + r() * 0.12);
    g.beginPath();
    g.ellipse(x, y, w * (0.1 + r() * 0.2), h * (0.2 + r() * 0.25), (r() - 0.5) * 0.4, 0, 7);
    g.fill();
  }
  g.strokeStyle = rgba(color, 0.5);
  g.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    g.lineWidth = h * (0.3 + r() * 0.35);
    g.globalAlpha = 0.08 + r() * 0.08;
    g.beginPath();
    g.moveTo(w * 0.08, h * (0.4 + r() * 0.2));
    g.quadraticCurveTo(w * 0.5, h * (0.3 + r() * 0.4), w * 0.92, h * (0.4 + r() * 0.2));
    g.stroke();
  }
  g.globalAlpha = 1;
  const url = c.toDataURL('image/png');
  cache.set(key, url);
  return url;
}
